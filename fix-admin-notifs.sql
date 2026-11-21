-- ══════════════════════════════════════════════════════════════
-- FIX: admin_notifs missing columns (tenant_id, isNew)
-- Jalankan di Supabase Dashboard → SQL Editor
-- ══════════════════════════════════════════════════════════════

-- 1. Tambahkan kolom tenant_id
ALTER TABLE admin_notifs ADD COLUMN IF NOT EXISTS tenant_id TEXT;

-- 2. Tambahkan foreign key constraint (hanya jika belum ada)
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'admin_notifs_tenant_id_fkey'
  ) THEN
    ALTER TABLE admin_notifs 
      ADD CONSTRAINT admin_notifs_tenant_id_fkey 
      FOREIGN KEY (tenant_id) REFERENCES komunitas(id) ON DELETE CASCADE;
  END IF;
END $$;

-- 3. Buat index untuk performa
CREATE INDEX IF NOT EXISTS idx_admin_notifs_tenant ON admin_notifs(tenant_id);

-- 4. Tambah kolom isNew (untuk flag notifikasi baru)
ALTER TABLE admin_notifs ADD COLUMN IF NOT EXISTS isNew BOOLEAN DEFAULT true;

-- 5. Verifikasi: cek struktur tabel
SELECT column_name, data_type, is_nullable 
FROM information_schema.columns 
WHERE table_name = 'admin_notifs' 
ORDER BY ordinal_position;
