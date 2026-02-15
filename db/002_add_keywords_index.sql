-- Migration 002: Add GIN index on keywords array for array-contains queries
-- e.g. WHERE keywords @> ARRAY['mercy']

BEGIN;

CREATE INDEX IF NOT EXISTS idx_verses_keywords
    ON verses USING GIN (keywords);

COMMIT;
