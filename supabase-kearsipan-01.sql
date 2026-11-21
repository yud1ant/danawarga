-- Modul Kearsipan DanaWarga
-- Jalankan sekali di Supabase SQL Editor sebelum memakai menu Kearsipan.

CREATE TABLE IF NOT EXISTS community_archives (
  id TEXT PRIMARY KEY,
  tenant_id TEXT REFERENCES komunitas(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT DEFAULT 'Lainnya',
  document_date DATE DEFAULT CURRENT_DATE,
  visibility TEXT DEFAULT 'public',
  description TEXT DEFAULT '',
  file JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT REFERENCES warga(id),
  created_by_name TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_community_archives_tenant
ON community_archives(tenant_id);

CREATE INDEX IF NOT EXISTS idx_community_archives_visibility
ON community_archives(visibility);

ALTER TABLE community_archives ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all for anon" ON community_archives;
CREATE POLICY "Allow all for anon"
ON community_archives
FOR ALL
USING (true)
WITH CHECK (true);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_trigger
    WHERE tgname = 'update_community_archives_updated_at'
  ) THEN
    CREATE TRIGGER update_community_archives_updated_at
    BEFORE UPDATE ON community_archives
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  END IF;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE community_archives;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
