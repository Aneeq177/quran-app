import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { embedText } from "@/lib/embeddings/huggingFaceClient";
import {
  rankVersesByRelevance,
  type CandidateVerse,
} from "@/lib/ranking/claudeRanker";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { question } = body;

    if (!question || question.trim().length === 0) {
      return NextResponse.json({ error: "Question required" }, { status: 400 });
    }

    console.log(`\n🔍 Processing: "${question}"`);

    // 1. Embed the user's question via Hugging Face
    const queryEmbedding = await embedText(question);
    console.log(`✓ Query embedded (${queryEmbedding.length} dimensions)`);

    // 2. Find top 30 most similar verses using pgvector cosine distance
    const embeddingStr = `[${queryEmbedding.join(",")}]`;
    const { rows } = await pool.query<{
      citation: string;
      text_english: string;
      similarity: number;
    }>(
      `SELECT citation, text_english,
              1 - (embedding <=> $1::vector) AS similarity
       FROM verses
       WHERE embedding IS NOT NULL
       ORDER BY embedding <=> $1::vector
       LIMIT 30`,
      [embeddingStr]
    );

    if (rows.length === 0) {
      return NextResponse.json({
        question,
        verses: [],
        fallback: true,
        fallbackMessage:
          "No verses found. Make sure embeddings are seeded (npm run embeddings:seed).",
      });
    }

    console.log(
      `✓ Found ${rows.length} similar verses (top similarity: ${rows[0].similarity.toFixed(4)})`
    );

    // 3. Send candidates to Claude for relevance ranking
    const candidates: CandidateVerse[] = rows.map((r) => ({
      citation: r.citation,
      textEnglish: r.text_english,
    }));

    const rankingResult = await rankVersesByRelevance(question, candidates);

    // 4. Filter to relevant verses (score >= 40) and take top 5
    const topVerses = rankingResult.rankedVerses
      .filter((v) => v.directlyRelated)
      .slice(0, 5);

    if (topVerses.length === 0) {
      return NextResponse.json({
        question,
        verses: [],
        fallback: true,
        fallbackMessage:
          "No directly relevant verses found for this question. Try rephrasing.",
      });
    }

    console.log(`✓ Returning ${topVerses.length} ranked verses`);

    // 5. Map to frontend response shape
    const verses = topVerses.map((v) => {
      const [surah, verse] = v.citation.split(":").map(Number);
      return {
        surah,
        verse,
        text: v.textEnglish,
        citation: v.citation,
        relevance_score: v.score,
        reasoning: v.reasoning || null,
      };
    });

    return NextResponse.json({
      question,
      verses,
      fallback: false,
      fallbackMessage: null,
    });
  } catch (error) {
    console.error("Search error:", error);
    return NextResponse.json(
      { error: "Internal error. Please try again." },
      { status: 500 }
    );
  }
}
