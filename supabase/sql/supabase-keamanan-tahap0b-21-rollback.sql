-- SQL 21 (rollback): membatalkan supabase-keamanan-tahap0b-21-install.sql.
-- Mengembalikan keadaan persis seperti sebelum install (policy, hak, dan trigger).

BEGIN;
SET LOCAL lock_timeout = '5s';

-- 0d. Lepas kunci kolom
DROP TRIGGER IF EXISTS aa_lock_membership_identity ON public.memberships;
DROP TRIGGER IF EXISTS aa_lock_account_identity ON public.accounts;
DROP TRIGGER IF EXISTS aa_lock_warga_tenant ON public.warga;
DROP FUNCTION IF EXISTS danawarga_private.lock_membership_identity();
DROP FUNCTION IF EXISTS danawarga_private.lock_account_identity();
DROP FUNCTION IF EXISTS danawarga_private.lock_warga_tenant();

-- 0c. Kembalikan DELETE / TRUNCATE
GRANT DELETE, TRUNCATE ON TABLE
  public.accounts, public.memberships, public.komunitas,
  public.settings, public.funds, public.warga
TO anon, authenticated;

-- 0b. Kembalikan policy lama (sama persis dengan sebelum 19 Des)
DROP POLICY IF EXISTS "Allow all for anon" ON public.notification_broadcasts;
CREATE POLICY "Allow all for anon" ON public.notification_broadcasts FOR ALL USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Allow all for anon" ON public.notification_broadcast_targets;
CREATE POLICY "Allow all for anon" ON public.notification_broadcast_targets FOR ALL USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Allow all for anon" ON public.arisan_history;
CREATE POLICY "Allow all for anon" ON public.arisan_history FOR ALL USING (true);
DROP POLICY IF EXISTS "Allow all for anon" ON public.arisan_participants;
CREATE POLICY "Allow all for anon" ON public.arisan_participants FOR ALL USING (true);
DROP POLICY IF EXISTS "Allow all for anon" ON public.platform_donations;
CREATE POLICY "Allow all for anon" ON public.platform_donations FOR ALL USING (true);
DROP POLICY IF EXISTS "Allow all for anon" ON public.super_settings;
CREATE POLICY "Allow all for anon" ON public.super_settings FOR ALL USING (true);

COMMIT;
