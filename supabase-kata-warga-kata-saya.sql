-- ============================================================
-- DANAWARGA - Kata Warga + Kata Saya
-- Jalankan di Supabase SQL Editor.
-- Aman untuk database yang sudah punya tabel kata_warga lama.
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- 1. KATA WARGA
-- ============================================================

CREATE TABLE IF NOT EXISTS kata_warga (
  id TEXT PRIMARY KEY,
  tenant_id TEXT REFERENCES komunitas(id) ON DELETE CASCADE,
  "senderId" TEXT,
  "senderName" TEXT,
  text TEXT NOT NULL DEFAULT '',
  "timestamp" TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE kata_warga ADD COLUMN IF NOT EXISTS tenant_id TEXT;
ALTER TABLE kata_warga ADD COLUMN IF NOT EXISTS "senderId" TEXT;
ALTER TABLE kata_warga ADD COLUMN IF NOT EXISTS "senderName" TEXT;
ALTER TABLE kata_warga ADD COLUMN IF NOT EXISTS text TEXT DEFAULT '';
ALTER TABLE kata_warga ADD COLUMN IF NOT EXISTS "timestamp" TIMESTAMPTZ DEFAULT NOW();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.table_constraints
    WHERE constraint_name = 'kata_warga_tenant_id_fkey'
      AND table_name = 'kata_warga'
  ) THEN
    ALTER TABLE kata_warga
      ADD CONSTRAINT kata_warga_tenant_id_fkey
      FOREIGN KEY (tenant_id) REFERENCES komunitas(id) ON DELETE CASCADE;
  END IF;
END $$;

-- Backfill dari schema lama jika kolom snake_case masih ada.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'kata_warga' AND column_name = 'sender_id'
  ) THEN
    UPDATE kata_warga
    SET "senderId" = COALESCE("senderId", sender_id);
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'kata_warga' AND column_name = 'sender_name'
  ) THEN
    UPDATE kata_warga
    SET "senderName" = COALESCE("senderName", sender_name);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_kata_warga_tenant ON kata_warga(tenant_id);
CREATE INDEX IF NOT EXISTS idx_kata_warga_timestamp ON kata_warga("timestamp");

ALTER TABLE kata_warga ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'kata_warga'
      AND policyname = 'Allow all for anon'
  ) THEN
    CREATE POLICY "Allow all for anon" ON kata_warga FOR ALL USING (true) WITH CHECK (true);
  END IF;
END $$;

-- ============================================================
-- 2. KATA SAYA
-- ============================================================

CREATE TABLE IF NOT EXISTS kata_saya (
  id TEXT PRIMARY KEY,
  tenant_id TEXT REFERENCES komunitas(id) ON DELETE CASCADE,
  community_id TEXT,
  user_id TEXT,
  warga_id TEXT,
  "senderId" TEXT,
  "senderName" TEXT,
  message TEXT NOT NULL,
  admin_reply TEXT DEFAULT '',
  replied_by TEXT,
  replied_by_name TEXT DEFAULT '',
  replied_at TIMESTAMPTZ,
  read_by_admin_at TIMESTAMPTZ,
  reply_read_by_user_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE kata_saya ADD COLUMN IF NOT EXISTS tenant_id TEXT;
ALTER TABLE kata_saya ADD COLUMN IF NOT EXISTS community_id TEXT;
ALTER TABLE kata_saya ADD COLUMN IF NOT EXISTS user_id TEXT;
ALTER TABLE kata_saya ADD COLUMN IF NOT EXISTS warga_id TEXT;
ALTER TABLE kata_saya ADD COLUMN IF NOT EXISTS "senderId" TEXT;
ALTER TABLE kata_saya ADD COLUMN IF NOT EXISTS "senderName" TEXT;
ALTER TABLE kata_saya ADD COLUMN IF NOT EXISTS message TEXT;
ALTER TABLE kata_saya ADD COLUMN IF NOT EXISTS admin_reply TEXT DEFAULT '';
ALTER TABLE kata_saya ADD COLUMN IF NOT EXISTS replied_by TEXT;
ALTER TABLE kata_saya ADD COLUMN IF NOT EXISTS replied_by_name TEXT DEFAULT '';
ALTER TABLE kata_saya ADD COLUMN IF NOT EXISTS replied_at TIMESTAMPTZ;
ALTER TABLE kata_saya ADD COLUMN IF NOT EXISTS read_by_admin_at TIMESTAMPTZ;
ALTER TABLE kata_saya ADD COLUMN IF NOT EXISTS reply_read_by_user_at TIMESTAMPTZ;
ALTER TABLE kata_saya ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE kata_saya ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.table_constraints
    WHERE constraint_name = 'kata_saya_tenant_id_fkey'
      AND table_name = 'kata_saya'
  ) THEN
    ALTER TABLE kata_saya
      ADD CONSTRAINT kata_saya_tenant_id_fkey
      FOREIGN KEY (tenant_id) REFERENCES komunitas(id) ON DELETE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_kata_saya_tenant ON kata_saya(tenant_id);
CREATE INDEX IF NOT EXISTS idx_kata_saya_sender ON kata_saya("senderId");
CREATE INDEX IF NOT EXISTS idx_kata_saya_warga ON kata_saya(warga_id);
CREATE INDEX IF NOT EXISTS idx_kata_saya_created_at ON kata_saya(created_at);
CREATE INDEX IF NOT EXISTS idx_kata_saya_unread_admin ON kata_saya(tenant_id, read_by_admin_at);
CREATE INDEX IF NOT EXISTS idx_kata_saya_unread_reply ON kata_saya("senderId", reply_read_by_user_at);

ALTER TABLE kata_saya ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'kata_saya'
      AND policyname = 'Allow all for anon'
  ) THEN
    CREATE POLICY "Allow all for anon" ON kata_saya FOR ALL USING (true) WITH CHECK (true);
  END IF;
END $$;

-- ============================================================
-- 3. UPDATED_AT TRIGGER
-- ============================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_kata_saya_updated_at ON kata_saya;
CREATE TRIGGER update_kata_saya_updated_at
  BEFORE UPDATE ON kata_saya
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- 4. REALTIME
-- ============================================================

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'kata_warga'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE kata_warga;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'kata_saya'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE kata_saya;
  END IF;
END $$;

-- ============================================================
-- 5. CEK STRUKTUR
-- ============================================================

SELECT table_name, column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('kata_warga', 'kata_saya')
ORDER BY table_name, ordinal_position;
