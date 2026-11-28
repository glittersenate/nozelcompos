-- Add Merge.dev integration columns to users table
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS merge_account_token text,
ADD COLUMN IF NOT EXISTS payroll_provider text DEFAULT 'csv',
ADD COLUMN IF NOT EXISTS connected_at timestamptz,
ADD COLUMN IF NOT EXISTS last_sync_at timestamptz;

ALTER TABLE compliance_checks
ADD COLUMN IF NOT EXISTS source text DEFAULT 'csv';
