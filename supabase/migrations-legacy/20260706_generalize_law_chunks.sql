-- Rename table ca_law_chunks to law_chunks
ALTER TABLE IF EXISTS ca_law_chunks RENAME TO law_chunks;

-- Rename ivfflat index
ALTER INDEX IF EXISTS ca_law_chunks_embedding_idx RENAME TO law_chunks_embedding_idx;

-- Drop old CA-only search function
DROP FUNCTION IF EXISTS match_ca_law_chunks;

-- Create state-generic search function with filter_state parameter
CREATE OR REPLACE FUNCTION match_law_chunks(
  query_embedding vector(1536),
  match_count integer DEFAULT 6,
  filter_effective_date date DEFAULT NULL,
  filter_city text DEFAULT NULL,
  filter_state text DEFAULT NULL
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
  FROM law_chunks c
  WHERE
    (filter_effective_date IS NULL OR (
      c.effective_date <= filter_effective_date 
      AND (c.expires_date IS NULL OR c.expires_date > filter_effective_date)
    ))
    AND (
      (filter_city IS NULL AND c.city IS NULL) OR
      (filter_city IS NOT NULL AND (c.city IS NULL OR c.city = filter_city))
    )
    AND (
      filter_state IS NULL OR c.state = filter_state
    )
  ORDER BY
    c.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;
