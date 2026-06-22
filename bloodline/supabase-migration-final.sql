-- ========================================
-- BLOOD CONNECT SUPABASE MIGRATION
-- ========================================
-- STEP 1: RUN ALL THESE QUERIES FIRST
-- ========================================

-- Add role column to users table (if not exists)
ALTER TABLE users ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'member';

-- Add total_donations column to donors table
ALTER TABLE donors ADD COLUMN IF NOT EXISTS total_donations INTEGER DEFAULT 0;

-- Create activity_log table if it doesn't exist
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

-- Drop existing policies before recreating
DROP POLICY IF EXISTS "Users can view their own activity" ON activity_log;
DROP POLICY IF EXISTS "Users can log their own activity" ON activity_log;
DROP POLICY IF EXISTS "Admins can manage activity_log" ON activity_log;

-- Add RLS policies
CREATE POLICY "Users can view their own activity"
  ON activity_log FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can log their own activity"
  ON activity_log FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can manage activity_log"
  ON activity_log FOR ALL
  USING (EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin'));


-- ========================================
-- STEP 2: GET YOUR USER ID
-- ========================================
-- RUN THIS QUERY FIRST TO FIND YOUR UUID
-- (replace with your actual email if needed)
SELECT id, email, role FROM users WHERE email = 'sahuharsh031@gmail.com';

-- ========================================
-- STEP 3: SET YOURSELF AS ADMIN
-- ========================================
-- COPY THE ID FROM STEP 2 AND PASTE IT HERE IN PLACE OF 'YOUR_ACTUAL_UUID'
-- THEN RUN THIS QUERY:
-- UPDATE users SET role = 'admin' WHERE id = 'YOUR_ACTUAL_UUID';


-- ========================================
-- SHORTCUT: IF YOU'RE THE LATEST USER
-- ========================================
-- (instead of steps 2 & 3, you can run this if you just signed up)
-- UPDATE users SET role = 'admin' WHERE id = (SELECT id FROM users ORDER BY created_at DESC LIMIT 1);


-- ========================================
-- STEP 4: VERIFY IT WORKED
-- ========================================
-- RUN THIS TO CHECK YOUR ROLE IS NOW 'admin'
SELECT id, email, role FROM users WHERE email = 'sahuharsh031@gmail.com';
