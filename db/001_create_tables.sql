-- Migration 001: Create verses and questions tables
-- Run: psql $DATABASE_URL -f db/001_create_tables.sql

BEGIN;

-- Verses table: stores Quran verses with English translations
CREATE TABLE IF NOT EXISTS verses (
    id              SERIAL PRIMARY KEY,
    surah_number    INTEGER NOT NULL CHECK (surah_number BETWEEN 1 AND 114),
    verse_number    INTEGER NOT NULL CHECK (verse_number >= 1),
    text_english    TEXT NOT NULL,
    citation        VARCHAR(20) NOT NULL,  -- e.g. "2:255"
    keywords        TEXT[] DEFAULT '{}',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE (surah_number, verse_number)
);

-- Full-text search index on English translation
CREATE INDEX IF NOT EXISTS idx_verses_text_search
    ON verses USING GIN (to_tsvector('english', text_english));

-- Index for surah lookups
CREATE INDEX IF NOT EXISTS idx_verses_surah
    ON verses (surah_number);

-- Questions table: tracks user search history
CREATE TABLE IF NOT EXISTS questions (
    id                  SERIAL PRIMARY KEY,
    user_question       TEXT NOT NULL,
    best_match_verse_id INTEGER REFERENCES verses(id) ON DELETE SET NULL,
    relevance_score     REAL CHECK (relevance_score BETWEEN 0 AND 1),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for recent queries
CREATE INDEX IF NOT EXISTS idx_questions_created
    ON questions (created_at DESC);

COMMIT;
