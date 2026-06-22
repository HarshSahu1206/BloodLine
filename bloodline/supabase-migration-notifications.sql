-- ========================================
-- BLOOD CONNECT - NOTIFICATIONS TRACKING
-- ========================================
-- This migration creates tables for the intelligent donor notification system.

-- 1. Create notifications table
CREATE TABLE IF NOT EXISTS notifications (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  request_id UUID REFERENCES requests(id) ON DELETE CASCADE NOT NULL,
  donor_id UUID REFERENCES donors(id) ON DELETE CASCADE NOT NULL,
  channel TEXT CHECK (channel IN ('email', 'sms', 'in-app')) NOT NULL,
  status TEXT CHECK (status IN ('pending', 'sent', 'delivered', 'failed', 'read')) DEFAULT 'pending',
  response_status TEXT CHECK (response_status IN ('no_response', 'accepted', 'declined')) DEFAULT 'no_response',
  sent_at TIMESTAMPTZ DEFAULT NOW(),
  delivered_at TIMESTAMPTZ,
  read_at TIMESTAMPTZ,
  metadata JSONB DEFAULT '{}'
);

-- 2. Create indices for faster lookups
CREATE INDEX IF NOT EXISTS idx_notifications_request_id ON notifications(request_id);
CREATE INDEX IF NOT EXISTS idx_notifications_donor_id ON notifications(donor_id);

-- 3. Enable RLS
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- 4. Create Policies
-- Donors can view their own notifications
CREATE POLICY "Donors can view their own notifications"
  ON notifications FOR SELECT
  USING (auth.uid() = donor_id);

-- Only admins/system can insert/update, but we will allow the service role (backend) to bypass RLS.
-- If users need to update response_status, they can do so via an API route.
