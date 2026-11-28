-- Create analysis cache table for storing fingerprinted employee analysis results
CREATE TABLE public.analysis_cache (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  employee_fingerprint TEXT NOT NULL,
  employee_name TEXT NOT NULL,
  violations_detected INTEGER NOT NULL,
  violation_types TEXT[] NOT NULL DEFAULT '{}',
  violation_severities JSONB NOT NULL DEFAULT '{}',
  severity_breakdown JSONB NOT NULL DEFAULT '{"critical": 0, "high": 0, "medium": 0, "low": 0}',
  checked_by TEXT NOT NULL CHECK (checked_by IN ('rules', 'ai')),
  confidence_score NUMERIC(5,2) NOT NULL CHECK (confidence_score >= 0 AND confidence_score <= 100),
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, employee_fingerprint)
);

-- Create indexes for fast lookups and analytics
CREATE INDEX IF NOT EXISTS idx_analysis_cache_user_id ON public.analysis_cache(user_id);
CREATE INDEX IF NOT EXISTS idx_analysis_cache_user_fingerprint ON public.analysis_cache(user_id, employee_fingerprint);
CREATE INDEX IF NOT EXISTS idx_analysis_cache_created_at ON public.analysis_cache(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analysis_cache_checked_by ON public.analysis_cache(checked_by);

-- Enable Row Level Security
ALTER TABLE public.analysis_cache ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Users can only SELECT their own cache entries
CREATE POLICY analysis_cache_select ON public.analysis_cache
  FOR SELECT
  USING (user_id = auth.uid()::text);

-- RLS Policy: Users can only INSERT their own cache entries
CREATE POLICY analysis_cache_insert ON public.analysis_cache
  FOR INSERT
  WITH CHECK (user_id = auth.uid()::text);

-- RLS Policy: Users can only UPDATE their own cache entries
CREATE POLICY analysis_cache_update ON public.analysis_cache
  FOR UPDATE
  USING (user_id = auth.uid()::text)
  WITH CHECK (user_id = auth.uid()::text);

-- RLS Policy: Users can only DELETE their own cache entries
CREATE POLICY analysis_cache_delete ON public.analysis_cache
  FOR DELETE
  USING (user_id = auth.uid()::text);

-- Add set_updated_at trigger for automatic timestamp updates
CREATE TRIGGER trg_analysis_cache_set_updated_at
BEFORE UPDATE ON public.analysis_cache
FOR EACH ROW
EXECUTE PROCEDURE public.set_updated_at();
