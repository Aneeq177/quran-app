import pool from "./db";

export interface Verse {
  id: number;
  surah_number: number;
  verse_number: number;
  text_english: string;
  citation: string;
  keywords: string[];
  created_at: Date;
}

/** Insert a single verse. Returns the inserted row. */
export async function insertVerse(
  surahNumber: number,
  verseNumber: number,
  textEnglish: string,
  keywords: string[] = []
): Promise<Verse> {
  const citation = `${surahNumber}:${verseNumber}`;
  const { rows } = await pool.query<Verse>(
    `INSERT INTO verses (surah_number, verse_number, text_english, citation, keywords)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (surah_number, verse_number) DO UPDATE
       SET text_english = EXCLUDED.text_english,
           keywords     = EXCLUDED.keywords
     RETURNING *`,
    [surahNumber, verseNumber, textEnglish, citation, keywords]
  );
  return rows[0];
}

/** Insert multiple verses in a single transaction. */
export async function insertVersesBatch(
  verses: { surahNumber: number; verseNumber: number; textEnglish: string; keywords?: string[] }[]
): Promise<Verse[]> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const results: Verse[] = [];

    for (const v of verses) {
      const citation = `${v.surahNumber}:${v.verseNumber}`;
      const { rows } = await client.query<Verse>(
        `INSERT INTO verses (surah_number, verse_number, text_english, citation, keywords)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (surah_number, verse_number) DO UPDATE
           SET text_english = EXCLUDED.text_english,
               keywords     = EXCLUDED.keywords
         RETURNING *`,
        [v.surahNumber, v.verseNumber, v.textEnglish, citation, v.keywords ?? []]
      );
      results.push(rows[0]);
    }

    await client.query("COMMIT");
    return results;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Full-text search on English translations.
 * Uses PostgreSQL ts_rank for relevance ordering.
 */
export async function searchVerses(
  query: string,
  limit: number = 10
): Promise<(Verse & { rank: number })[]> {
  const { rows } = await pool.query<Verse & { rank: number }>(
    `SELECT *,
            ts_rank(to_tsvector('english', text_english), plainto_tsquery('english', $1)) AS rank
     FROM verses
     WHERE to_tsvector('english', text_english) @@ plainto_tsquery('english', $1)
     ORDER BY rank DESC
     LIMIT $2`,
    [query, limit]
  );
  return rows;
}

/** Log a user question and its best match. */
export async function logQuestion(
  userQuestion: string,
  bestMatchVerseId: number | null,
  relevanceScore: number | null
): Promise<void> {
  await pool.query(
    `INSERT INTO questions (user_question, best_match_verse_id, relevance_score)
     VALUES ($1, $2, $3)`,
    [userQuestion, bestMatchVerseId, relevanceScore]
  );
}
