import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
import { Pool } from "pg";
import * as fs from "fs";
import * as path from "path";

async function migrate() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error("ERROR: DATABASE_URL environment variable is not set.");
    console.error("Copy .env.local.example to .env.local and configure it.");
    process.exit(1);
  }

  const pool = new Pool({ connectionString: databaseUrl });

  // Track which migrations have been applied
  await pool.query(`
    CREATE TABLE IF NOT EXISTS _migrations (
      id          SERIAL PRIMARY KEY,
      filename    VARCHAR(255) NOT NULL UNIQUE,
      applied_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  // Find all .sql migration files in order
  const dbDir = path.join(__dirname, ".");
  const files = fs.readdirSync(dbDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  for (const file of files) {
    // Check if already applied
    const { rows } = await pool.query(
      "SELECT id FROM _migrations WHERE filename = $1",
      [file]
    );

    if (rows.length > 0) {
      console.log(`  SKIP  ${file} (already applied)`);
      continue;
    }

    // Run the migration
    const sql = fs.readFileSync(path.join(dbDir, file), "utf-8");
    try {
      await pool.query(sql);
      await pool.query(
        "INSERT INTO _migrations (filename) VALUES ($1)",
        [file]
      );
      console.log(`  OK    ${file}`);
    } catch (err) {
      console.error(`  FAIL  ${file}`);
      console.error(err);
      process.exit(1);
    }
  }

  console.log("\nAll migrations applied.");
  await pool.end();
}

migrate();
