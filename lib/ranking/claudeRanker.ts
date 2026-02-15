import Anthropic from "@anthropic-ai/sdk";

// ── Types ───────────────────────────────────────────────────────────

/** Input verse shape — compatible with both DB verses and API verses. */
export interface CandidateVerse {
  citation: string;     // e.g. "2:255"
  textEnglish: string;
}

/** A verse with its AI-assigned relevance score and reasoning. */
export interface RankedVerse {
  citation: string;
  textEnglish: string;
  score: number;            // 0–100
  reasoning: string;
  directlyRelated: boolean; // false if score < 40
}

/** Full ranking response including the top-match explanation. */
export interface RankingResult {
  rankedVerses: RankedVerse[];
  topMatchReasoning: string | null;
  allBelowThreshold: boolean;
}

// ── Constants ───────────────────────────────────────────────────────

const RELEVANCE_THRESHOLD = 40;
const MODEL = "claude-sonnet-4-5-20250929";
const MAX_TOKENS = 4096;
const MAX_RETRIES = 2;
const RETRY_BASE_DELAY_MS = 1000;

// ── Cache ───────────────────────────────────────────────────────────

interface CacheEntry {
  result: RankingResult;
  expiresAt: number;
}

const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes
const cache = new Map<string, CacheEntry>();

function buildCacheKey(question: string, verses: CandidateVerse[]): string {
  const versePart = verses.map((v) => v.citation).sort().join(",");
  return `${question.toLowerCase().trim()}|${versePart}`;
}

function getCached(key: string): RankingResult | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.result;
}

function setCache(key: string, result: RankingResult): void {
  cache.set(key, { result, expiresAt: Date.now() + CACHE_TTL_MS });
}

// ── Client ──────────────────────────────────────────────────────────

function getClient(): Anthropic {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error(
      "ANTHROPIC_API_KEY is not set. Add it to .env.local to enable AI ranking."
    );
  }
  return new Anthropic({ apiKey });
}

// ── Prompt construction ─────────────────────────────────────────────

const SYSTEM_PROMPT = `You are a knowledgeable Islamic scholar and Quran specialist. Your task is to evaluate how directly a set of Quranic verses addresses a user's question.

For each verse you must provide:
1. A relevance score from 0 to 100:
   - 90-100: The verse directly and specifically answers the question
   - 70-89:  The verse is highly relevant and closely related
   - 50-69:  The verse is moderately relevant with a clear thematic connection
   - 30-49:  The verse is tangentially related
   - 0-29:   The verse has little or no relevance to the question
2. A brief reasoning (1-2 sentences) explaining why you assigned that score

For the highest-scoring verse, provide a more detailed explanation (2-3 sentences) of how it addresses the question.

IMPORTANT: Respond ONLY with valid JSON in this exact format, no other text:
{
  "rankings": [
    {
      "citation": "2:255",
      "score": 85,
      "reasoning": "Brief explanation here."
    }
  ],
  "topMatchReasoning": "Detailed explanation of why the top verse best answers the question."
}`;

function buildUserPrompt(
  question: string,
  verses: CandidateVerse[]
): string {
  const verseList = verses
    .map((v, i) => `${i + 1}. [${v.citation}] "${v.textEnglish}"`)
    .join("\n");

  return `**User's Question:** "${question}"

**Candidate Verses:**
${verseList}

Rate each verse's relevance to the question. Return JSON only.`;
}

// ── Parsing ─────────────────────────────────────────────────────────

interface ClaudeRanking {
  citation: string;
  score: number;
  reasoning: string;
}

interface ClaudeResponse {
  rankings: ClaudeRanking[];
  topMatchReasoning: string;
}

function parseResponse(
  raw: string,
  candidates: CandidateVerse[]
): RankingResult {
  // Extract JSON from response (handle markdown code blocks)
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error("Claude response did not contain valid JSON.");
  }

  const parsed: ClaudeResponse = JSON.parse(jsonMatch[0]);

  if (!Array.isArray(parsed.rankings)) {
    throw new Error("Claude response missing 'rankings' array.");
  }

  // Build a lookup of candidate text by citation
  const candidateMap = new Map(
    candidates.map((v) => [v.citation, v.textEnglish])
  );

  const rankedVerses: RankedVerse[] = parsed.rankings
    .map((r) => ({
      citation: r.citation,
      textEnglish: candidateMap.get(r.citation) ?? "",
      score: Math.max(0, Math.min(100, Math.round(r.score))),
      reasoning: r.reasoning ?? "",
      directlyRelated: r.score >= RELEVANCE_THRESHOLD,
    }))
    .sort((a, b) => b.score - a.score);

  const allBelowThreshold = rankedVerses.every(
    (v) => v.score < RELEVANCE_THRESHOLD
  );

  return {
    rankedVerses,
    topMatchReasoning: allBelowThreshold
      ? "None of the candidate verses directly address this question."
      : (parsed.topMatchReasoning ?? rankedVerses[0]?.reasoning ?? null),
    allBelowThreshold,
  };
}

// ── Retry helper ────────────────────────────────────────────────────

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ── Main function ───────────────────────────────────────────────────

/**
 * Use Claude to score how relevant each candidate verse is to a user's question.
 *
 * - Sends all verses in a single prompt for consistent relative scoring
 * - Retries on rate-limit (429) and server errors (5xx)
 * - Caches results for 30 minutes on identical question + verse sets
 * - Returns verses sorted by score (highest first)
 */
export async function rankVersesByRelevance(
  userQuestion: string,
  candidateVerses: CandidateVerse[]
): Promise<RankingResult> {
  if (candidateVerses.length === 0) {
    return { rankedVerses: [], topMatchReasoning: null, allBelowThreshold: true };
  }

  // Check cache
  const cacheKey = buildCacheKey(userQuestion, candidateVerses);
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const client = getClient();
  const userPrompt = buildUserPrompt(userQuestion, candidateVerses);

  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const message = await client.messages.create({
        model: MODEL,
        max_tokens: MAX_TOKENS,
        messages: [{ role: "user", content: userPrompt }],
        system: SYSTEM_PROMPT,
      });

      // Extract text from response
      const textBlock = message.content.find((b) => b.type === "text");
      if (!textBlock || textBlock.type !== "text") {
        throw new Error("No text content in Claude response.");
      }

      const result = parseResponse(textBlock.text, candidateVerses);
      setCache(cacheKey, result);
      return result;
    } catch (err: unknown) {
      lastError = err instanceof Error ? err : new Error(String(err));

      // Retry on rate limit or server errors
      const status =
        err instanceof Anthropic.APIError ? err.status : undefined;
      const isRetryable = status === 429 || (status !== undefined && status >= 500);

      if (isRetryable && attempt < MAX_RETRIES) {
        const delay = RETRY_BASE_DELAY_MS * Math.pow(2, attempt);
        console.warn(
          `Claude API error (${status}), retrying in ${delay}ms (attempt ${attempt + 1}/${MAX_RETRIES})...`
        );
        await sleep(delay);
        continue;
      }

      break;
    }
  }

  throw lastError ?? new Error("rankVersesByRelevance failed unexpectedly.");
}
