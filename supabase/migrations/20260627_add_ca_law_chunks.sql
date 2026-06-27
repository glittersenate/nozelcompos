-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- Create ca_law_chunks table
CREATE TABLE IF NOT EXISTS ca_law_chunks (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    source text NOT NULL,
    title text NOT NULL,
    jurisdiction text NOT NULL,
    state text NOT NULL,
    city text,
    effective_date date NOT NULL,
    expires_date date,
    version text NOT NULL,
    keywords text[] NOT NULL,
    category text NOT NULL,
    wage_order integer,
    section text,
    content text NOT NULL,
    embedding vector(1536),
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now(),
    CONSTRAINT unique_source_version UNIQUE (source, version)
);

-- Add ivfflat index on the embedding column
CREATE INDEX IF NOT EXISTS ca_law_chunks_embedding_idx 
ON ca_law_chunks 
USING ivfflat (embedding vector_cosine_ops) 
WITH (lists = 100);

-- Create match_ca_law_chunks RPC function
CREATE OR REPLACE FUNCTION match_ca_law_chunks(
  query_embedding vector(1536),
  match_count integer DEFAULT 6,
  filter_effective_date date DEFAULT NULL,
  filter_city text DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  source text,
  title text,
  jurisdiction text,
  state text,
  city text,
  effective_date date,
  expires_date date,
  version text,
  keywords text[],
  category text,
  wage_order integer,
  section text,
  content text,
  similarity float
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT
    c.id,
    c.source,
    c.title,
    c.jurisdiction,
    c.state,
    c.city,
    c.effective_date,
    c.expires_date,
    c.version,
    c.keywords,
    c.category,
    c.wage_order,
    c.section,
    c.content,
    (1 - (c.embedding <=> query_embedding))::float AS similarity
  FROM ca_law_chunks c
  WHERE
    (filter_effective_date IS NULL OR (
      c.effective_date <= filter_effective_date 
      AND (c.expires_date IS NULL OR c.expires_date > filter_effective_date)
    ))
    AND (
      (filter_city IS NULL AND c.city IS NULL) OR
      (filter_city IS NOT NULL AND (c.city IS NULL OR c.city = filter_city))
    )
  ORDER BY
    c.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;
