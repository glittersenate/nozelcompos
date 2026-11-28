-- Create temp_uploads table for CSV preview and correction workflow
CREATE TABLE IF NOT EXISTS public.temp_uploads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  file_name TEXT NOT NULL,
  raw_csv_content TEXT NOT NULL,
  parsed_data JSONB,
  data_issues JSONB,
  suggested_mappings JSONB,
  warnings JSONB,
  status TEXT DEFAULT 'pending',
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better query performance
CREATE INDEX idx_temp_uploads_user_id ON public.temp_uploads(user_id);
CREATE INDEX idx_temp_uploads_status ON public.temp_uploads(status);
CREATE INDEX idx_temp_uploads_expires_at ON public.temp_uploads(expires_at);

-- Enable RLS
ALTER TABLE public.temp_uploads ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Users can only see their own temp uploads"
  ON public.temp_uploads FOR SELECT
  USING (auth.uid()::text = user_id);

CREATE POLICY "Users can create temp uploads"
  ON public.temp_uploads FOR INSERT
  WITH CHECK (auth.uid()::text = user_id);

CREATE POLICY "Users can update their own temp uploads"
  ON public.temp_uploads FOR UPDATE
  USING (auth.uid()::text = user_id)
  WITH CHECK (auth.uid()::text = user_id);

CREATE POLICY "Users can delete their own temp uploads"
  ON public.temp_uploads FOR DELETE
  USING (auth.uid()::text = user_id);

-- Create trigger to update updated_at
CREATE OR REPLACE FUNCTION public.update_temp_uploads_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_temp_uploads_updated_at
  BEFORE UPDATE ON public.temp_uploads
  FOR EACH ROW
  EXECUTE FUNCTION public.update_temp_uploads_timestamp();
