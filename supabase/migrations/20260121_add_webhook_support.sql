-- Add webhook_url to api_keys
ALTER TABLE public.api_keys ADD COLUMN webhook_url TEXT;

-- Webhook logs table
CREATE TABLE public.webhook_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  api_key_id UUID NOT NULL REFERENCES public.api_keys(id) ON DELETE CASCADE,
  check_id TEXT NOT NULL,
  webhook_url TEXT NOT NULL,
  payload JSONB NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'success', 'failed')),
  attempts INTEGER NOT NULL DEFAULT 0,
  last_attempt_at TIMESTAMPTZ,
  response_status INTEGER,
  response_body TEXT,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_webhook_logs_api_key_id ON public.webhook_logs(api_key_id);
CREATE INDEX IF NOT EXISTS idx_webhook_logs_check_id ON public.webhook_logs(check_id);
CREATE INDEX IF NOT EXISTS idx_webhook_logs_status ON public.webhook_logs(status);

CREATE TRIGGER trg_webhook_logs_set_updated_at
BEFORE UPDATE ON public.webhook_logs
FOR EACH ROW
EXECUTE PROCEDURE public.set_updated_at();