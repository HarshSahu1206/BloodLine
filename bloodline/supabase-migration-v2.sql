-- ========================================
-- BLOOD CONNECT - DB HARDENING & V2 MIGRATION
-- ========================================

-- 1. NOTIFICATIONS TABLE (Idempotent creation)
CREATE TABLE IF NOT EXISTS notifications (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  request_id UUID NOT NULL,
  donor_id UUID NOT NULL,
  channel TEXT NOT NULL,
  status TEXT DEFAULT 'pending',
  response_status TEXT DEFAULT 'no_response',
  sent_at TIMESTAMPTZ DEFAULT NOW(),
  delivered_at TIMESTAMPTZ,
  read_at TIMESTAMPTZ,
  metadata JSONB DEFAULT '{}',

  CONSTRAINT fk_notifications_request FOREIGN KEY (request_id) REFERENCES requests(id) ON DELETE CASCADE,
  CONSTRAINT fk_notifications_donor FOREIGN KEY (donor_id) REFERENCES donors(id) ON DELETE CASCADE,
  CONSTRAINT chk_channel CHECK (channel IN ('email', 'sms', 'in-app')),
  CONSTRAINT chk_status CHECK (status IN ('pending', 'sent', 'delivered', 'failed', 'read')),
  CONSTRAINT chk_response CHECK (response_status IN ('no_response', 'accepted', 'declined'))
);

-- 2. REQUESTS TABLE UPDATES
ALTER TABLE requests ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ;
ALTER TABLE requests ADD COLUMN IF NOT EXISTS cancelled_by UUID REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE requests ADD COLUMN IF NOT EXISTS cancellation_reason TEXT;

-- Normalize Statuses on Requests Table (PendingVerification, Verified, Broadcasted, Cancelled, Fulfilled, Expired)
-- If a strict constraint isn't already applied, we can apply one or update the frontend to strictly use these strings.

-- 3. ENSURE FOREIGN KEYS
-- Ensuring donors.id references users.id (assuming 1:1 mapped)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_donors_users'
    ) THEN
        ALTER TABLE donors ADD CONSTRAINT fk_donors_users FOREIGN KEY (id) REFERENCES users(id) ON DELETE CASCADE;
    END IF;
END $$;

-- Ensuring requests.requester_id references users.id
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_requests_requester'
    ) THEN
        -- Only add if requester_id exists and isn't already constrained
        ALTER TABLE requests ADD CONSTRAINT fk_requests_requester FOREIGN KEY (requester_id) REFERENCES users(id) ON DELETE CASCADE;
    END IF;
END $$;

-- 4. INDICES FOR PERFORMANCE
CREATE INDEX IF NOT EXISTS idx_requests_requester_id ON requests(requester_id);
CREATE INDEX IF NOT EXISTS idx_requests_status ON requests(status);
CREATE INDEX IF NOT EXISTS idx_requests_created_at ON requests(created_at);
CREATE INDEX IF NOT EXISTS idx_donors_blood_group ON donors(blood_group);
CREATE INDEX IF NOT EXISTS idx_donors_city ON donors(city);
CREATE INDEX IF NOT EXISTS idx_notifications_request_id ON notifications(request_id);
CREATE INDEX IF NOT EXISTS idx_notifications_donor_id ON notifications(donor_id);

-- 5. ROW LEVEL SECURITY (RLS)
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
-- Requesters can see notifications for their requests
CREATE POLICY "Requesters can view notifications for their requests"
  ON notifications FOR SELECT
  USING (EXISTS (SELECT 1 FROM requests WHERE id = request_id AND requester_id = auth.uid()));

-- Donors can view and update their own notifications
CREATE POLICY "Donors can view their own notifications"
  ON notifications FOR SELECT
  USING (donor_id = auth.uid());

CREATE POLICY "Donors can update their own notification responses"
  ON notifications FOR UPDATE
  USING (donor_id = auth.uid());

-- Requests policies
ALTER TABLE requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view active requests"
  ON requests FOR SELECT
  USING (status != 'Cancelled');

CREATE POLICY "Requesters can view all their requests"
  ON requests FOR SELECT
  USING (requester_id = auth.uid());

CREATE POLICY "Requesters can insert their requests"
  ON requests FOR INSERT
  WITH CHECK (requester_id = auth.uid());

CREATE POLICY "Requesters can update their requests"
  ON requests FOR UPDATE
  USING (requester_id = auth.uid());
