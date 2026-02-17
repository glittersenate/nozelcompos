-- Copilot Analytics Table
-- Tracks copilot usage events for monitoring and rollout

CREATE TABLE copilot_analytics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  analysis_id UUID,
  event_type TEXT NOT NULL,
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_copilot_analytics_user ON copilot_analytics(user_id);
CREATE INDEX idx_copilot_analytics_event ON copilot_analytics(event_type);
CREATE INDEX idx_copilot_analytics_created ON copilot_analytics(created_at);
