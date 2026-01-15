-- Add batch_id to compliance_checks table
ALTER TABLE public.compliance_checks 
ADD COLUMN batch_id uuid;

-- Create index for batch queries
CREATE INDEX IF NOT EXISTS idx_compliance_checks_batch_id 
ON public.compliance_checks(batch_id);

-- Create batch_uploads table to track batch metadata
CREATE TABLE IF NOT EXISTS public.batch_uploads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  total_files integer NOT NULL,
  completed_files integer NOT NULL DEFAULT 0,
  failed_files integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'processing' CHECK (status IN ('processing', 'completed', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_batch_uploads_user_id 
ON public.batch_uploads(user_id);

-- Add RLS policies for batch_uploads
ALTER TABLE public.batch_uploads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Batch uploads select" ON public.batch_uploads
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Batch uploads insert" ON public.batch_uploads
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "Batch uploads update" ON public.batch_uploads
  FOR UPDATE USING (user_id = auth.uid());
