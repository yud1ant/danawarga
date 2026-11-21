-- ============================================================
-- DanaWargaX - Push Notification Tables
-- Jalankan di Supabase Dashboard -> SQL Editor -> New Query -> Run
-- ============================================================

-- UUID helper, mengikuti pola schema project yang sudah memakai uuid_generate_v4().
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- 1. Device/browser push subscription
-- ============================================================
-- Menyimpan alamat push tiap device/browser yang mengaktifkan notifikasi.
-- Catatan:
-- - subscription berisi endpoint, keys.p256dh, keys.auth dari browser.
-- - endpoint dibuat UNIQUE supaya device yang sama tidak dobel.
-- - VAPID_PRIVATE_KEY jangan disimpan di tabel ini; simpan di Supabase Secrets.

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  role TEXT,
  endpoint TEXT NOT NULL UNIQUE,
  subscription JSONB NOT NULL,
  user_agent TEXT,
  aktif BOOLEAN DEFAULT true,
  last_seen_at TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_tenant
ON push_subscriptions(tenant_id);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user
ON push_subscriptions(user_id);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_tenant_user
ON push_subscriptions(tenant_id, user_id);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_aktif
ON push_subscriptions(aktif);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_role
ON push_subscriptions(role);

-- ============================================================
-- 2. Broadcast log
-- ============================================================
-- Riwayat pengiriman broadcast/pengingat.
-- Contoh type:
-- - iuran_reminder
-- - announcement
-- - loan_status
-- - transfer_status
--
-- Contoh target_mode:
-- - user_ids
-- - all_warga
-- - roles
-- - tunggakan

CREATE TABLE IF NOT EXISTS notification_broadcasts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id TEXT NOT NULL,
  sender_id TEXT,
  sender_role TEXT,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  url TEXT DEFAULT '/',
  target_mode TEXT NOT NULL,
  target_count INTEGER DEFAULT 0,
  success_count INTEGER DEFAULT 0,
  failed_count INTEGER DEFAULT 0,
  error_summary TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notification_broadcasts_tenant
ON notification_broadcasts(tenant_id);

CREATE INDEX IF NOT EXISTS idx_notification_broadcasts_type
ON notification_broadcasts(type);

CREATE INDEX IF NOT EXISTS idx_notification_broadcasts_created_at
ON notification_broadcasts(created_at DESC);

-- ============================================================
-- 3. Optional target detail log
-- ============================================================
-- Menyimpan ringkasan target per warga untuk audit sederhana.
-- Ini membantu kalau admin bertanya "kemarin terkirim ke siapa saja?"

CREATE TABLE IF NOT EXISTS notification_broadcast_targets (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  broadcast_id UUID REFERENCES notification_broadcasts(id) ON DELETE CASCADE,
  tenant_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  status TEXT DEFAULT 'pending',
  error_message TEXT,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notification_broadcast_targets_broadcast
ON notification_broadcast_targets(broadcast_id);

CREATE INDEX IF NOT EXISTS idx_notification_broadcast_targets_user
ON notification_broadcast_targets(tenant_id, user_id);

-- ============================================================
-- 4. updated_at trigger for push_subscriptions
-- ============================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
AS '
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
';

DO '
BEGIN
  IF to_regclass(''public.push_subscriptions'') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS update_push_subscriptions_updated_at ON push_subscriptions;
    CREATE TRIGGER update_push_subscriptions_updated_at
    BEFORE UPDATE ON push_subscriptions
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  END IF;
END;
';

-- ============================================================
-- 5. Row Level Security
-- ============================================================
-- Project saat ini memakai policy MVP "Allow all for anon" di banyak tabel.
-- Policy di bawah mengikuti pola tersebut supaya frontend bisa menyimpan
-- subscription dari browser. Nanti bisa diperketat setelah auth/RLS matang.
--
-- Edge Function dengan SUPABASE_SERVICE_ROLE_KEY tetap bisa bypass RLS.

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

-- ============================================================
-- 6. Realtime publication
-- ============================================================
-- Tidak wajib untuk push. Dibiarkan non-realtime agar tidak menambah noise.
-- Kalau nanti ingin UI riwayat broadcast realtime, jalankan manual:
--
-- ALTER PUBLICATION supabase_realtime ADD TABLE notification_broadcasts;
-- ALTER PUBLICATION supabase_realtime ADD TABLE notification_broadcast_targets;

-- ============================================================
-- 7. Secrets yang perlu ditambahkan di Supabase Edge Function Secrets
-- ============================================================
-- Ini TIDAK bisa dijalankan lewat SQL Editor sebagai table data.
-- Tambahkan lewat Dashboard -> Edge Functions -> Secrets:
--
-- VAPID_PUBLIC_KEY=BHjHSdsUgvZ02y-uwi0URzQRZ5OGQ-UMY6COJnqijBsnLIOxiPJWsDChFoYWUbadph0Y7-CqDnA-GqHS01VS2kE
-- VAPID_PRIVATE_KEY=mc8-w_q6AOAvKvUYDlBT4cfrT-fnmFydR-oyMNfzzU0
-- VAPID_SUBJECT=mailto:email-admin-yang-valid

-- Selesai.
