-- ============================================================
-- DanaWargaX Push Notifications - 04 RLS Policies
-- Jalankan setelah 01 Tables.
--
-- Project saat ini memakai policy MVP "Allow all for anon" di banyak tabel.
-- Policy ini mengikuti pola tersebut agar frontend bisa menyimpan subscription.
-- Edge Function dengan SUPABASE_SERVICE_ROLE_KEY tetap bisa bypass RLS.
-- ============================================================

ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_broadcasts ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_broadcast_targets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all for anon" ON push_subscriptions;
CREATE POLICY "Allow all for anon"
ON push_subscriptions
FOR ALL
USING (true)
WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all for anon" ON notification_broadcasts;
CREATE POLICY "Allow all for anon"
ON notification_broadcasts
FOR ALL
USING (true)
WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all for anon" ON notification_broadcast_targets;
CREATE POLICY "Allow all for anon"
ON notification_broadcast_targets
FOR ALL
USING (true)
WITH CHECK (true);

