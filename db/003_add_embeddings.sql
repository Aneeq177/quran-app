-- Migration 003: Add pgvector embeddings to verses table
-- Requires pgvector extension (pre-enabled on Neon)

BEGIN;

CREATE EXTENSION IF NOT EXISTS vector;

-- Add embedding column (384 dimensions for all-MiniLM-L6-v2)
ALTER TABLE verses
  ADD COLUMN IF NOT EXISTS embedding vector(384);

-- HNSW index for fast cosine similarity search
CREATE INDEX IF NOT EXISTS idx_verses_embedding
  ON verses USING hnsw (embedding vector_cosine_ops);

COMMIT;
