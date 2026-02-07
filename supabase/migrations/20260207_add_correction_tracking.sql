-- Correction files tracking table
CREATE TABLE IF NOT EXISTS public.correction_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  check_id uuid NOT NULL REFERENCES public.compliance_checks(id) ON DELETE CASCADE,
  payroll_system text NOT NULL CHECK (payroll_system IN ('gusto', 'rippling', 'adp', 'quickbooks', 'generic')),
  total_corrections integer NOT NULL DEFAULT 0,
  total_adjustment_amount numeric(10,2) NOT NULL DEFAULT 0,
  downloaded_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes for efficient queries
CREATE INDEX IF NOT EXISTS idx_correction_files_check_id 
  ON public.correction_files(check_id);

CREATE INDEX IF NOT EXISTS idx_correction_files_payroll_system 
  ON public.correction_files(payroll_system);

CREATE INDEX IF NOT EXISTS idx_correction_files_downloaded_at 
  ON public.correction_files(downloaded_at DESC);

-- RLS policies
ALTER TABLE public.correction_files ENABLE ROW LEVEL SECURITY;

-- Users can view correction files for their own checks
CREATE POLICY "Correction files select" ON public.correction_files
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.compliance_checks c 
      WHERE c.id = correction_files.check_id AND c.user_id = auth.uid()::text
    )
  );

-- Users can insert correction files for their own checks
CREATE POLICY "Correction files insert" ON public.correction_files
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.compliance_checks c 
      WHERE c.id = correction_files.check_id AND c.user_id = auth.uid()::text
    )
  );
