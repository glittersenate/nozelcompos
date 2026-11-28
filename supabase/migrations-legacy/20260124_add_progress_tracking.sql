-- Add progress tracking fields to compliance_checks table
ALTER TABLE compliance_checks ADD COLUMN IF NOT EXISTS progress_percentage INTEGER DEFAULT 0;
ALTER TABLE compliance_checks ADD COLUMN IF NOT EXISTS current_employee_index INTEGER DEFAULT 0;
ALTER TABLE compliance_checks ADD COLUMN IF NOT EXISTS current_phase TEXT;
ALTER TABLE compliance_checks ADD COLUMN IF NOT EXISTS phase_details JSONB;

-- Add check constraints for progress_percentage
ALTER TABLE compliance_checks ADD CONSTRAINT check_progress_percentage CHECK (progress_percentage >= 0 AND progress_percentage <= 100);

-- Create indexes for efficient progress queries
CREATE INDEX IF NOT EXISTS idx_compliance_checks_progress ON compliance_checks(progress_percentage);
CREATE INDEX IF NOT EXISTS idx_compliance_checks_id_progress ON compliance_checks(id, progress_percentage);

-- Add comment documenting the phase values
COMMENT ON COLUMN compliance_checks.current_phase IS 'Processing phase: initializing, cache_lookup, rules_analysis, ai_processing, finalizing, completed';
COMMENT ON COLUMN compliance_checks.phase_details IS 'Phase-specific metadata: {employees_in_phase: int, phase_progress: int, ...}';
