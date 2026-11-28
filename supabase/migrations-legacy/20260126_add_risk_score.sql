-- Add risk_score column to compliance_checks table
ALTER TABLE compliance_checks ADD COLUMN IF NOT EXISTS risk_score INTEGER;

-- Add check constraint to ensure risk_score is between 0 and 100
ALTER TABLE compliance_checks ADD CONSTRAINT check_risk_score_range 
  CHECK (risk_score IS NULL OR (risk_score >= 0 AND risk_score <= 100));

-- Add index for efficient risk score queries
CREATE INDEX IF NOT EXISTS idx_compliance_checks_risk_score 
  ON compliance_checks(risk_score);

-- Add comment documenting the field
COMMENT ON COLUMN compliance_checks.risk_score IS 
  'Compliance risk score (0-100): weighted sum of violations by severity (critical=25pts, high=10pts, medium=5pts, low=2pts)';
