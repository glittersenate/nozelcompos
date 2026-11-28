-- Create compliance_patterns table for pattern-based skip logic
CREATE TABLE IF NOT EXISTS compliance_patterns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  pattern_signature TEXT NOT NULL,
  state TEXT NOT NULL,
  hours_range TEXT NOT NULL,
  pay_range TEXT NOT NULL,
  classification TEXT NOT NULL,
  pay_type TEXT NOT NULL,
  violation_types TEXT[] NOT NULL DEFAULT '{}',
  severity_breakdown JSONB NOT NULL DEFAULT '{"critical": 0, "high": 0, "medium": 0, "low": 0}',
  occurrence_count INTEGER NOT NULL DEFAULT 1,
  accuracy_rate NUMERIC(5,2) NOT NULL DEFAULT 0,
  total_predictions INTEGER NOT NULL DEFAULT 0,
  correct_predictions INTEGER NOT NULL DEFAULT 0,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, pattern_signature)
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_compliance_patterns_user_id ON compliance_patterns(user_id);
CREATE INDEX IF NOT EXISTS idx_compliance_patterns_user_signature ON compliance_patterns(user_id, pattern_signature);
CREATE INDEX IF NOT EXISTS idx_compliance_patterns_state ON compliance_patterns(state);
CREATE INDEX IF NOT EXISTS idx_compliance_patterns_accuracy ON compliance_patterns(accuracy_rate DESC);
CREATE INDEX IF NOT EXISTS idx_compliance_patterns_occurrence ON compliance_patterns(occurrence_count DESC);

-- Enable Row Level Security
ALTER TABLE compliance_patterns ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Users can view their own compliance patterns"
  ON compliance_patterns
  FOR SELECT
  USING (user_id = auth.uid()::text);

CREATE POLICY "Users can insert their own compliance patterns"
  ON compliance_patterns
  FOR INSERT
  WITH CHECK (user_id = auth.uid()::text);

CREATE POLICY "Users can update their own compliance patterns"
  ON compliance_patterns
  FOR UPDATE
  USING (user_id = auth.uid()::text);

CREATE POLICY "Users can delete their own compliance patterns"
  ON compliance_patterns
  FOR DELETE
  USING (user_id = auth.uid()::text);

-- Create trigger for automatic timestamp updates
CREATE OR REPLACE FUNCTION set_updated_at_patterns()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER compliance_patterns_updated_at
BEFORE UPDATE ON compliance_patterns
FOR EACH ROW
EXECUTE FUNCTION set_updated_at_patterns();
