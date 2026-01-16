-- API Keys table for external developer access
CREATE TABLE IF NOT EXISTS public.api_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  rate_limit_tier TEXT NOT NULL DEFAULT 'free' CHECK (rate_limit_tier IN ('free', 'pro', 'enterprise')),
  api_calls_count INTEGER NOT NULL DEFAULT 0,
  last_used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_api_keys_user_id ON public.api_keys(user_id);
CREATE INDEX IF NOT EXISTS idx_api_keys_key ON public.api_keys(key);
CREATE INDEX IF NOT EXISTS idx_api_keys_created_at ON public.api_keys(created_at DESC);

-- Trigger for updated_at
CREATE TRIGGER trg_api_keys_set_updated_at
BEFORE UPDATE ON public.api_keys
FOR EACH ROW
EXECUTE PROCEDURE public.set_updated_at();

-- Row Level Security
ALTER TABLE public.api_keys ENABLE ROW LEVEL SECURITY;

-- Policies: users can only manage their own API keys
CREATE POLICY "API keys select" ON public.api_keys
  FOR SELECT USING (user_id = auth.uid()::text);

CREATE POLICY "API keys insert" ON public.api_keys
  FOR INSERT WITH CHECK (user_id = auth.uid()::text);

CREATE POLICY "API keys update" ON public.api_keys
  FOR UPDATE USING (user_id = auth.uid()::text);

CREATE POLICY "API keys delete" ON public.api_keys
  FOR DELETE USING (user_id = auth.uid()::text);
