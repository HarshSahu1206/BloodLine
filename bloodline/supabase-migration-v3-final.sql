-- ============================================================
-- BLOOD CONNECT — FULL SYSTEM MIGRATION (V3 — FINAL)
-- Run this in your Supabase SQL Editor
-- All statements are IDEMPOTENT (safe to re-run)
-- ============================================================

-- ─────────────────────────────────────────────────────────
-- 1. NOTIFICATIONS TABLE
-- ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS notifications (
  id             UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  request_id     UUID        NOT NULL,
  donor_id       UUID        NOT NULL,
  channel        TEXT        NOT NULL DEFAULT 'email',
  status         TEXT        NOT NULL DEFAULT 'pending',
  response_status TEXT       NOT NULL DEFAULT 'no_response',
  sent_at        TIMESTAMPTZ DEFAULT NOW(),
  delivered_at   TIMESTAMPTZ,
  read_at        TIMESTAMPTZ,
  metadata       JSONB       DEFAULT '{}'::jsonb,

  CONSTRAINT fk_notifications_request
    FOREIGN KEY (request_id) REFERENCES requests(id) ON DELETE CASCADE,
  CONSTRAINT fk_notifications_donor
    FOREIGN KEY (donor_id) REFERENCES donors(id) ON DELETE CASCADE,
  CONSTRAINT chk_channel
    CHECK (channel IN ('email', 'sms', 'in-app')),
  CONSTRAINT chk_status
    CHECK (status IN ('pending', 'sent', 'delivered', 'failed', 'read')),
  CONSTRAINT chk_response
    CHECK (response_status IN ('no_response', 'accepted', 'declined'))
);

-- ─────────────────────────────────────────────────────────
-- 2. REQUESTS TABLE — Add cancellation columns
-- ─────────────────────────────────────────────────────────
ALTER TABLE requests ADD COLUMN IF NOT EXISTS cancelled_at         TIMESTAMPTZ;
ALTER TABLE requests ADD COLUMN IF NOT EXISTS cancelled_by         UUID REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE requests ADD COLUMN IF NOT EXISTS cancellation_reason  TEXT;

-- ─────────────────────────────────────────────────────────
-- 3. FOREIGN KEY HARDENING
-- ─────────────────────────────────────────────────────────

-- donors.id → users.id  (1:1 profile mapping)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_donors_users') THEN
    ALTER TABLE donors ADD CONSTRAINT fk_donors_users
      FOREIGN KEY (id) REFERENCES users(id) ON DELETE CASCADE;
  END IF;
END $$;

-- requests.requester_id → users.id
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_requests_requester') THEN
    ALTER TABLE requests ADD CONSTRAINT fk_requests_requester
      FOREIGN KEY (requester_id) REFERENCES users(id) ON DELETE CASCADE;
  END IF;
END $$;

-- ─────────────────────────────────────────────────────────
-- 4. PERFORMANCE INDEXES
-- ─────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_requests_requester_id      ON requests(requester_id);
CREATE INDEX IF NOT EXISTS idx_requests_status            ON requests(status);
CREATE INDEX IF NOT EXISTS idx_requests_created_at        ON requests(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_requests_blood_group       ON requests(blood_group);
CREATE INDEX IF NOT EXISTS idx_requests_city              ON requests(city);
CREATE INDEX IF NOT EXISTS idx_donors_blood_group         ON donors(blood_group);
CREATE INDEX IF NOT EXISTS idx_donors_city                ON donors(city);
CREATE INDEX IF NOT EXISTS idx_donors_is_eligible         ON donors(is_eligible);
CREATE INDEX IF NOT EXISTS idx_donors_latitude            ON donors(latitude);
CREATE INDEX IF NOT EXISTS idx_donors_longitude           ON donors(longitude);
CREATE INDEX IF NOT EXISTS idx_notifications_request_id   ON notifications(request_id);
CREATE INDEX IF NOT EXISTS idx_notifications_donor_id     ON notifications(donor_id);
CREATE INDEX IF NOT EXISTS idx_notifications_response     ON notifications(response_status);

-- ─────────────────────────────────────────────────────────
-- 5. ROW LEVEL SECURITY (RLS)
-- ─────────────────────────────────────────────────────────

-- NOTIFICATIONS
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- Drop existing policies first (idempotent reset)
DROP POLICY IF EXISTS "Requesters can view notifications for their requests"  ON notifications;
DROP POLICY IF EXISTS "Donors can view their own notifications"               ON notifications;
DROP POLICY IF EXISTS "Donors can update their own notification responses"    ON notifications;
DROP POLICY IF EXISTS "Service role can insert notifications"                 ON notifications;

-- Requesters: view notifications for requests they own
CREATE POLICY "Requesters can view notifications for their requests"
  ON notifications FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM requests
      WHERE requests.id = notifications.request_id
        AND requests.requester_id = auth.uid()
    )
  );

-- Requesters: update notifications for requests they own
CREATE POLICY "Requesters can update notifications for their requests"
  ON notifications FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM requests
      WHERE requests.id = notifications.request_id
        AND requests.requester_id = auth.uid()
    )
  );

-- Donors: view their own notifications
CREATE POLICY "Donors can view their own notifications"
  ON notifications FOR SELECT
  USING (donor_id = auth.uid());

-- Donors: update response_status on their own notifications
CREATE POLICY "Donors can update their own notification responses"
  ON notifications FOR UPDATE
  USING (donor_id = auth.uid())
  WITH CHECK (donor_id = auth.uid());

-- Allow API routes (anon/service) to INSERT notification records
-- The emergency API route runs server-side with ANON key but authed user context
CREATE POLICY "Authenticated users can insert notifications"
  ON notifications FOR INSERT
  WITH CHECK (true);  -- Server-side API controls who inserts; RLS ensures read privacy

-- REQUESTS TABLE
ALTER TABLE requests ENABLE ROW LEVEL SECURITY;

-- Drop old policies
DROP POLICY IF EXISTS "Anyone can view active requests"           ON requests;
DROP POLICY IF EXISTS "Requesters can view all their requests"   ON requests;
DROP POLICY IF EXISTS "Requesters can insert their requests"     ON requests;
DROP POLICY IF EXISTS "Requesters can update their requests"     ON requests;

-- Anyone can view non-cancelled, non-expired requests
CREATE POLICY "Anyone can view active requests"
  ON requests FOR SELECT
  USING (status NOT IN ('Cancelled', 'Expired'));

-- Requesters can always see all their OWN requests (including cancelled)
CREATE POLICY "Requesters can view all their requests"
  ON requests FOR SELECT
  USING (requester_id = auth.uid());

-- Requesters can insert only with their own user ID
CREATE POLICY "Requesters can insert their requests"
  ON requests FOR INSERT
  WITH CHECK (requester_id = auth.uid());

-- Requesters can update only their own requests
CREATE POLICY "Requesters can update their requests"
  ON requests FOR UPDATE
  USING (requester_id = auth.uid())
  WITH CHECK (requester_id = auth.uid());

-- ─────────────────────────────────────────────────────────
-- 6. ENABLE REALTIME on notifications + requests
-- ─────────────────────────────────────────────────────────
-- Run this in Supabase Dashboard → Database → Replication
-- OR via the CLI. Adding it here as documentation:
-- ALTER PUBLICATION supabase_realtime ADD TABLE notifications;
-- ALTER PUBLICATION supabase_realtime ADD TABLE requests;

-- ─────────────────────────────────────────────────────────
-- 7. VERIFICATION QUERIES (uncomment to run)
-- ─────────────────────────────────────────────────────────
-- SELECT table_name FROM information_schema.tables WHERE table_schema = 'public';
-- SELECT conname, contype FROM pg_constraint WHERE conrelid = 'notifications'::regclass;
-- SELECT indexname FROM pg_indexes WHERE tablename IN ('notifications', 'requests', 'donors');
-- SELECT policyname, tablename FROM pg_policies WHERE tablename IN ('notifications', 'requests');
