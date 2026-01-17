-- Add violation_severities column to analysis_cache if it doesn't exist
ALTER TABLE public.analysis_cache 
ADD COLUMN IF NOT EXISTS violation_severities JSONB NOT NULL DEFAULT '{}';

-- Create index if needed
CREATE INDEX IF NOT EXISTS idx_analysis_cache_violation_severities ON public.analysis_cache(violation_severities);
