import { Pool } from "pg";

const SAMPLE_VERSES = [
  {
    surah: 1,
    verse: 1,
    text: "In the name of Allah, the Most Gracious, the Most Merciful.",
    keywords: ["bismillah", "mercy", "grace", "opening"],
  },
  {
    surah: 2,
    verse: 255,
    text: "Allah! There is no deity except Him, the Ever-Living, the Sustainer of existence. Neither drowsiness overtakes Him nor sleep. To Him belongs whatever is in the heavens and whatever is on the earth. Who is it that can intercede with Him except by His permission? He knows what is before them and what will be after them, and they encompass not a thing of His knowledge except for what He wills. His Kursi extends over the heavens and the earth, and their preservation tires Him not. And He is the Most High, the Most Great.",
    keywords: ["ayatul-kursi", "throne", "knowledge", "power", "protection"],
  },
  {
    surah: 36,
    verse: 58,
    text: "Peace! - a word from a Merciful Lord.",
    keywords: ["peace", "mercy", "yasin", "paradise"],
  },
  {
    surah: 94,
    verse: 5,
    text: "For indeed, with hardship will be ease.",
    keywords: ["hardship", "ease", "patience", "comfort"],
  },
  {
    surah: 112,
    verse: 1,
    text: "Say, He is Allah, the One.",
    keywords: ["tawhid", "oneness", "ikhlas", "monotheism"],
  },
];

async function seed() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error("ERROR: DATABASE_URL environment variable is not set.");
    process.exit(1);
  }

  const pool = new Pool({ connectionString: databaseUrl });

  console.log("Seeding verses...\n");

  for (const v of SAMPLE_VERSES) {
    const citation = `${v.surah}:${v.verse}`;
    await pool.query(
      `INSERT INTO verses (surah_number, verse_number, text_english, citation, keywords)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (surah_number, verse_number) DO UPDATE
         SET text_english = EXCLUDED.text_english,
             keywords     = EXCLUDED.keywords`,
      [v.surah, v.verse, v.text, citation, v.keywords]
    );
    console.log(`  OK  ${citation} - ${v.text.slice(0, 50)}...`);
  }

  console.log(`\nSeeded ${SAMPLE_VERSES.length} verses.`);
  await pool.end();
}

seed();
