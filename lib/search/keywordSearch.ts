import pool from "@/lib/db";
import { insertVerse, type Verse as DbVerse } from "@/lib/verses";
import { searchVersesByKeyword as searchApi } from "@/lib/tanzilClient";

// ── Types ───────────────────────────────────────────────────────────

export interface KeywordSearchResult {
  id: number;
  surahNumber: number;
  verseNumber: number;
  citation: string;
  textEnglish: string;
  keywords: string[];
  rank: number;
  source: "db" | "api";
}

export type SearchMode = "AND" | "OR";

// ── English stop words to strip before building tsquery ─────────────

const STOP_WORDS = new Set([
  "a", "an", "the", "is", "are", "was", "were", "be", "been", "being",
  "have", "has", "had", "do", "does", "did", "will", "would", "shall",
  "should", "may", "might", "can", "could", "must", "about", "above",
  "after", "again", "all", "am", "and", "any", "at", "below", "between",
  "both", "but", "by", "down", "during", "each", "few", "for", "from",
  "further", "get", "got", "he", "her", "here", "hers", "herself", "him",
  "himself", "his", "how", "i", "if", "in", "into", "it", "its", "itself",
  "just", "me", "more", "most", "my", "myself", "no", "nor", "not", "now",
  "of", "off", "on", "once", "only", "or", "other", "our", "ours",
  "ourselves", "out", "over", "own", "s", "same", "she", "so", "some",
  "such", "t", "than", "that", "their", "theirs", "them", "themselves",
  "then", "there", "these", "they", "this", "those", "through", "to",
  "too", "under", "until", "up", "very", "we", "what", "when", "where",
  "which", "while", "who", "whom", "why", "with", "you", "your", "yours",
  "yourself", "yourselves",
]);

// ── Query preprocessing ─────────────────────────────────────────────

/**
 * Clean and tokenize a raw user query:
 * 1. Lowercase and strip punctuation
 * 2. Remove English stop words
 * 3. Return non-empty tokens
 */
function preprocessQuery(raw: string): string[] {
  return raw
    .toLowerCase()
    .replace(/[^\w\s-]/g, " ")   // strip punctuation except hyphens
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOP_WORDS.has(t));
}

/**
 * Build a PostgreSQL tsquery string from tokens.
 *
 *  AND mode → "mercy & forgiveness"   (all words must appear)
 *  OR  mode → "mercy | forgiveness"   (any word can appear)
 *
 * Each token is passed through the 'english' dictionary for stemming
 * by using to_tsquery with the built expression.
 */
function buildTsQuery(tokens: string[], mode: SearchMode): string {
  if (tokens.length === 0) return "";
  const op = mode === "AND" ? " & " : " | ";
  // Wrap each token so PostgreSQL stems it through the english dictionary
  return tokens.join(op);
}

// ── Main search function ────────────────────────────────────────────

/**
 * Search Quran verses by keyword using PostgreSQL full-text search.
 *
 * Strategy:
 * 1. Preprocess the query (lowercase, remove stop words)
 * 2. Try FTS against the local `verses` table
 * 3. If the DB returns no results (table empty or no matches),
 *    fall back to the Quran.com API, cache results into DB, then re-query
 *
 * @param query   Raw user search string
 * @param options Optional: mode (AND/OR), limit (default 20)
 */
export async function searchVersesKeyword(
  query: string,
  options: { mode?: SearchMode; limit?: number } = {}
): Promise<KeywordSearchResult[]> {
  const { mode = "OR", limit = 20 } = options;

  const tokens = preprocessQuery(query);
  if (tokens.length === 0) return [];

  const tsQueryStr = buildTsQuery(tokens, mode);

  // ── 1. Try PostgreSQL FTS ───────────────────────────────────────
  const dbResults = await queryFts(tsQueryStr, limit);
  if (dbResults.length > 0) {
    return dbResults.map((r) => ({ ...r, source: "db" as const }));
  }

  // ── 2. DB empty or no match → fall back to API ──────────────────
  const apiResults = await searchApi(query);
  if (apiResults.length === 0) return [];

  // Cache API results into the database for future FTS hits
  for (const v of apiResults) {
    const [surah, verse] = v.verseKey.split(":").map(Number);
    await insertVerse(surah, verse, v.textEnglish);
  }

  // ── 3. Re-query DB (now populated) ─────────────────────────────
  //    Also try OR mode as a relaxed fallback if AND returned nothing
  let freshResults = await queryFts(tsQueryStr, limit);
  if (freshResults.length === 0 && mode === "AND") {
    const orQuery = buildTsQuery(tokens, "OR");
    freshResults = await queryFts(orQuery, limit);
  }

  return freshResults.map((r) => ({ ...r, source: "api" as const }));
}

// ── FTS helper ──────────────────────────────────────────────────────

type FtsRow = Omit<KeywordSearchResult, "source">;

async function queryFts(
  tsQueryStr: string,
  limit: number
): Promise<FtsRow[]> {
  if (!tsQueryStr) return [];

  try {
    const { rows } = await pool.query<DbVerse & { rank: number }>(
      `SELECT *,
              ts_rank_cd(
                to_tsvector('english', text_english),
                to_tsquery('english', $1),
                32  -- normalize by document length
              ) AS rank
       FROM verses
       WHERE to_tsvector('english', text_english) @@ to_tsquery('english', $1)
       ORDER BY rank DESC
       LIMIT $2`,
      [tsQueryStr, limit]
    );

    return rows.map((r) => ({
      id: r.id,
      surahNumber: r.surah_number,
      verseNumber: r.verse_number,
      citation: r.citation,
      textEnglish: r.text_english,
      keywords: r.keywords,
      rank: r.rank,
    }));
  } catch {
    // If the verses table doesn't exist yet, treat as empty
    return [];
  }
}
