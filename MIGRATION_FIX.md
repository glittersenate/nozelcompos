# Migration Fix Required

## Issue

The `batch_id` column in `compliance_checks` table is missing because migrations haven't been applied to Supabase.

## Solution

Run this SQL in Supabase SQL Editor:

```sql
-- Add batch_id to compliance_checks if it doesn't exist
ALTER TABLE public.compliance_checks
ADD COLUMN IF NOT EXISTS batch_id uuid;

-- Create index for batch queries
CREATE INDEX IF NOT EXISTS idx_compliance_checks_batch_id
ON public.compliance_checks(batch_id);

-- Create batch_uploads table
CREATE TABLE IF NOT EXISTS public.batch_uploads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  total_files integer NOT NULL,
  completed_files integer NOT NULL DEFAULT 0,
  failed_files integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'processing' CHECK (status IN ('processing', 'completed', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_batch_uploads_user_id
ON public.batch_uploads(user_id);

ALTER TABLE public.batch_uploads ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist, then create new ones
DROP POLICY IF EXISTS "Batch uploads select" ON public.batch_uploads;
CREATE POLICY "Batch uploads select" ON public.batch_uploads
  FOR SELECT USING (user_id = auth.uid()::text);

DROP POLICY IF EXISTS "Batch uploads insert" ON public.batch_uploads;
CREATE POLICY "Batch uploads insert" ON public.batch_uploads
  FOR INSERT WITH CHECK (user_id = auth.uid()::text);

DROP POLICY IF EXISTS "Batch uploads update" ON public.batch_uploads;
CREATE POLICY "Batch uploads update" ON public.batch_uploads
  FOR UPDATE USING (user_id = auth.uid()::text);
```

## Steps to Fix

1. Go to Supabase Dashboard
2. Navigate to SQL Editor
3. Create a new query
4. Copy & paste the SQL above
5. Execute it
6. Try uploading again

Once executed, the `batch_id` column will exist and the error will be resolved!
