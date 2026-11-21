-- ============================================================
-- FIX: Tambahkan kolom yang kurang di tabel settings
-- Jalankan di Supabase Dashboard > SQL Editor
-- ============================================================

-- Tambah kolom arisan_aktif (jika belum ada)
ALTER TABLE settings 
ADD COLUMN IF NOT EXISTS arisan_aktif BOOLEAN DEFAULT true;

-- Tambah kolom custom_fields (jika belum ada)
ALTER TABLE settings 
ADD COLUMN IF NOT EXISTS custom_fields JSONB DEFAULT '[]'::jsonb;

-- Tambah kolom aturan pinjaman baru (jika belum ada)
ALTER TABLE settings
ADD COLUMN IF NOT EXISTS pinjaman_max_cicilan INTEGER DEFAULT 12;

ALTER TABLE settings
ADD COLUMN IF NOT EXISTS pinjaman_boleh_aktif_ganda BOOLEAN DEFAULT true;

-- Tambah kolom integrasi SINOMAN yang juga masih muncul sebagai missing column
ALTER TABLE settings
ADD COLUMN IF NOT EXISTS sinoman_integration JSONB DEFAULT '{"enabled":false,"iuran_id":"","per_family_member":false,"require_sinoman_member_no":false}'::jsonb;

-- Verifikasi
SELECT
  tenant_id,
  arisan_aktif,
  custom_fields,
  pinjaman_max_cicilan,
  pinjaman_boleh_aktif_ganda,
  sinoman_integration
FROM settings
LIMIT 5;
