-- Copilot Actions Table
-- Tracks all copilot command executions for audit trails and analytics

CREATE TABLE copilot_actions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL REFERENCES users(id),
  analysis_id UUID REFERENCES compliance_checks(id),
  command_text TEXT NOT NULL,
  parsed_intent JSONB NOT NULL,
  violations_count INTEGER NOT NULL,
  total_adjustment_amount NUMERIC(10, 2),
  action_taken TEXT CHECK (action_taken IN ('csv_only', 'both', 'cancelled', 'preview_only')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for common queries
CREATE INDEX idx_copilot_actions_user ON copilot_actions(user_id);
CREATE INDEX idx_copilot_actions_analysis ON copilot_actions(analysis_id);
CREATE INDEX idx_copilot_actions_created ON copilot_actions(created_at DESC);
