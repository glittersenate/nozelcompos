-- Create temp_uploads table for storing raw CSV + detected issues before analysis
CREATE TABLE IF NOT EXISTS temp_uploads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  raw_csv_content TEXT NOT NULL,
  parsed_data JSONB NOT NULL, -- EmployeeRecord[]
  data_issues JSONB NOT NULL, -- { negativePayRows, missingNameRows, invalidHoursRows, partialRows, anomalies }
  suggested_mappings JSONB DEFAULT '{}',
  warnings TEXT[] DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'corrected', 'uploaded', 'expired')),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Add indexes for efficient queries
CREATE INDEX IF NOT EXISTS idx_temp_uploads_user_id ON temp_uploads(user_id);
CREATE INDEX IF NOT EXISTS idx_temp_uploads_status ON temp_uploads(status);
CREATE INDEX IF NOT EXISTS idx_temp_uploads_expires_at ON temp_uploads(expires_at);

-- Enable RLS
ALTER TABLE temp_uploads ENABLE ROW LEVEL SECURITY;

-- RLS policies: users can only access their own temp uploads
CREATE POLICY temp_uploads_user_access ON temp_uploads
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Create trigger to auto-update updated_at
CREATE OR REPLACE FUNCTION update_temp_uploads_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER temp_uploads_update_timestamp
  BEFORE UPDATE ON temp_uploads
  FOR EACH ROW
  EXECUTE FUNCTION update_temp_uploads_timestamp();
