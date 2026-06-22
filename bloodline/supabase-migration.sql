-- Add role column to users table (if not exists)
ALTER TABLE users ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'member';

-- Add total_donations column to donors table
ALTER TABLE donors ADD COLUMN IF NOT EXISTS total_donations INTEGER DEFAULT 0;

-- Create activity_log table
CREATE TABLE IF NOT EXISTS activity_log (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  activity_type TEXT CHECK (activity_type IN ('donation', 'request', 'camp')) NOT NULL,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create index on activity_log for faster queries
CREATE INDEX IF NOT EXISTS idx_activity_log_user_id ON activity_log(user_id);

-- Enable RLS on activity_log
ALTER TABLE activity_log ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for activity_log
-- Users can read their own activity
CREATE POLICY "Users can view their own activity"
  ON activity_log FOR SELECT
  USING (auth.uid() = user_id);

-- Users can insert their own activity
CREATE POLICY "Users can log their own activity"
  ON activity_log FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Admins can manage activity_log
CREATE POLICY "Admins can manage activity_log"
  ON activity_log FOR ALL
  USING (EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin'));
