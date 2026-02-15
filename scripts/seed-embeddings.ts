import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
import { Pool } from "pg";
import { fetchVersesByRange } from "../lib/tanzilClient";
import { embedBatch } from "../lib/embeddings/huggingFaceClient";

// HF free tier batch size — keep batches small to avoid timeouts
const BATCH_SIZE = 32;

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error("ERROR: DATABASE_URL is not set in .env.local");
    process.exit(1);
  }
  if (!process.env.HUGGINGFACE_API_KEY) {
    console.error("ERROR: HUGGINGFACE_API_KEY is not set in .env.local");
    process.exit(1);
  }

  const pool = new Pool({ connectionString: databaseUrl });

  console.log("=== Quran Verse Embedding Seeder ===\n");

  // 1. Fetch all verses from Quran.com API
  console.log("Step 1: Fetching all verses from Quran.com API...");
  const verses = await fetchVersesByRange(1, 114);
  console.log(`  Fetched ${verses.length} verses\n`);

  if (verses.length === 0) {
    console.error("No verses fetched. Check your internet connection.");
    process.exit(1);
  }

  // 2. Insert all verses into the database
  console.log("Step 2: Inserting verses into database...");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const v of verses) {
      await client.query(
        `INSERT INTO verses (surah_number, verse_number, text_english, citation)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (surah_number, verse_number) DO UPDATE
           SET text_english = EXCLUDED.text_english`,
        [v.surahNumber, v.verseNumber, v.textEnglish, v.verseKey]
      );
    }
    await client.query("COMMIT");
    console.log(`  Inserted/updated ${verses.length} verses\n`);
  } finally {
    client.release();
  }

  // 3. Generate embeddings in batches
  console.log("Step 3: Generating embeddings via Hugging Face API...");
  console.log(`  Model: sentence-transformers/all-MiniLM-L6-v2`);
  console.log(`  Batch size: ${BATCH_SIZE}`);
  console.log(`  Total batches: ${Math.ceil(verses.length / BATCH_SIZE)}\n`);

  const startTime = Date.now();

  for (let i = 0; i < verses.length; i += BATCH_SIZE) {
    const batch = verses.slice(i, i + BATCH_SIZE);
    const texts = batch.map((v) => v.textEnglish);

    // Generate embeddings for this batch
    const embeddings = await embedBatch(texts);

    // Update each verse with its embedding
    const updateClient = await pool.connect();
    try {
      await updateClient.query("BEGIN");
      for (let j = 0; j < batch.length; j++) {
        const v = batch[j];
        const embeddingStr = `[${embeddings[j].join(",")}]`;
        await updateClient.query(
          `UPDATE verses SET embedding = $1
           WHERE surah_number = $2 AND verse_number = $3`,
          [embeddingStr, v.surahNumber, v.verseNumber]
        );
      }
      await updateClient.query("COMMIT");
    } finally {
      updateClient.release();
    }

    const done = Math.min(i + BATCH_SIZE, verses.length);
    const pct = ((done / verses.length) * 100).toFixed(1);
    const elapsed = (Date.now() - startTime) / 1000;
    const rate = done / elapsed;
    const eta = ((verses.length - done) / rate).toFixed(0);
    process.stdout.write(
      `\r  Progress: ${done}/${verses.length} (${pct}%) | ${elapsed.toFixed(0)}s elapsed | ETA: ${eta}s   `
    );
  }

  console.log("\n\n  All embeddings generated and stored.\n");

  // 4. Verify
  const { rows } = await pool.query(
    "SELECT COUNT(*) as total, COUNT(embedding) as with_embedding FROM verses"
  );
  console.log(`Verification:`);
  console.log(`  Total verses: ${rows[0].total}`);
  console.log(`  With embeddings: ${rows[0].with_embedding}`);

  const elapsed = ((Date.now() - startTime) / 1000 / 60).toFixed(1);
  console.log(`\nDone in ${elapsed} minutes.`);

  await pool.end();
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
