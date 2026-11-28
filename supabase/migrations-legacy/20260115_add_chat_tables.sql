-- Chat sessions table
CREATE TABLE IF NOT EXISTS chat_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  analysis_id TEXT,
  title TEXT DEFAULT 'New Chat',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Chat messages table
CREATE TABLE IF NOT EXISTS chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chat_session_id UUID NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  citations JSONB DEFAULT '[]'::jsonb,
  file_urls TEXT[],
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create storage bucket for chat files (run this separately if needed)
-- INSERT INTO storage.buckets (id, name, public) 
-- VALUES ('chat-files', 'chat-files', true);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_chat_sessions_user_id ON chat_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_chat_sessions_analysis_id ON chat_sessions(analysis_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_session_id ON chat_messages(chat_session_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_created_at ON chat_messages(created_at);

-- Enable Row Level Security
ALTER TABLE chat_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;

-- Policies for chat_sessions
CREATE POLICY "Users can view their own chat sessions" 
  ON chat_sessions FOR SELECT 
  USING (user_id = current_user);

CREATE POLICY "Users can create their own chat sessions" 
  ON chat_sessions FOR INSERT 
  WITH CHECK (user_id = current_user);

CREATE POLICY "Users can update their own chat sessions" 
  ON chat_sessions FOR UPDATE 
  USING (user_id = current_user);

CREATE POLICY "Users can delete their own chat sessions" 
  ON chat_sessions FOR DELETE 
  USING (user_id = current_user);

-- Policies for chat_messages (inherit from parent chat_session)
CREATE POLICY "Users can view messages from their chat sessions" 
  ON chat_messages FOR SELECT 
  USING (
    EXISTS (
      SELECT 1 FROM chat_sessions 
      WHERE chat_sessions.id = chat_messages.chat_session_id 
      AND chat_sessions.user_id = current_user
    )
  );

CREATE POLICY "Users can create messages in their chat sessions" 
  ON chat_messages FOR INSERT 
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM chat_sessions 
      WHERE chat_sessions.id = chat_messages.chat_session_id 
      AND chat_sessions.user_id = current_user
    )
  );

CREATE POLICY "Users can update messages in their chat sessions" 
  ON chat_messages FOR UPDATE 
  USING (
    EXISTS (
      SELECT 1 FROM chat_sessions 
      WHERE chat_sessions.id = chat_messages.chat_session_id 
      AND chat_sessions.user_id = current_user
    )
  );

CREATE POLICY "Users can delete messages in their chat sessions" 
  ON chat_messages FOR DELETE 
  USING (
    EXISTS (
      SELECT 1 FROM chat_sessions 
      WHERE chat_sessions.id = chat_messages.chat_session_id 
      AND chat_sessions.user_id = current_user
    )
  );
