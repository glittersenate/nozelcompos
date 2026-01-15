-- Add metadata column to chat_messages for tracking suggestion clicks
ALTER TABLE chat_messages ADD COLUMN metadata JSONB DEFAULT '{}'::jsonb;

-- Create index for metadata queries
CREATE INDEX IF NOT EXISTS idx_chat_messages_metadata ON chat_messages USING gin(metadata);
