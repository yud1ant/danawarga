-- ============================================================
-- FIX: Tambahkan kolom yang kurang di tabel funds
-- Jalankan di Supabase Dashboard > SQL Editor
-- ============================================================

-- Tambah kolom persen_cadangan (jika belum ada)
ALTER TABLE funds 
ADD COLUMN IF NOT EXISTS persen_cadangan NUMERIC DEFAULT 0;

-- Tambah kolom bisa_dipinjam (jika belum ada)
ALTER TABLE funds 
ADD COLUMN IF NOT EXISTS bisa_dipinjam BOOLEAN DEFAULT true;

-- Tambah kolom is_arisan (jika belum ada)
ALTER TABLE funds 
ADD COLUMN IF NOT EXISTS is_arisan BOOLEAN DEFAULT false;

-- Tambah kolom arisan_id (jika belum ada)
ALTER TABLE funds 
ADD COLUMN IF NOT EXISTS arisan_id TEXT;

-- Verifikasi
SELECT id, nama, saldo, persen_cadangan, bisa_dipinjam, is_arisan FROM funds LIMIT 5;
