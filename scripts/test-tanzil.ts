/**
 * Quick smoke test for the Tanzil client.
 * Run: npx tsx scripts/test-tanzil.ts
 */
import { getVerse, searchVersesByKeyword, fetchVersesByRange } from "../lib/tanzilClient";

async function main() {
  console.log("=== 1. Get a specific verse (Ayatul Kursi — 2:255) ===\n");
  const ayatulKursi = await getVerse(2, 255);
  if (ayatulKursi) {
    console.log(`  ${ayatulKursi.verseKey}`);
    console.log(`  Arabic:  ${ayatulKursi.textArabic.slice(0, 80)}...`);
    console.log(`  English: ${ayatulKursi.textEnglish.slice(0, 80)}...`);
  }

  console.log("\n=== 2. Search by keyword: 'mercy' ===\n");
  const results = await searchVersesByKeyword("mercy");
  for (const r of results.slice(0, 3)) {
    console.log(`  ${r.verseKey} — ${r.textEnglish.slice(0, 70)}...`);
  }

  console.log("\n=== 3. Fetch full surah range (112–114, last 3 surahs) ===\n");
  const verses = await fetchVersesByRange(112, 114);
  console.log(`  Fetched ${verses.length} verses across surahs 112-114`);
  for (const v of verses.slice(0, 5)) {
    console.log(`  ${v.verseKey}: ${v.textEnglish}`);
  }

  console.log("\n=== 4. Cache test — re-fetching 2:255 (should be instant) ===\n");
  const start = Date.now();
  await getVerse(2, 255);
  console.log(`  Cached fetch took ${Date.now() - start}ms`);

  console.log("\nDone.");
}

main().catch(console.error);
