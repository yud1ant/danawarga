-- ============================================================
-- FIX: Tambahkan kolom 'status' ke tabel komunitas
-- Jalankan di Supabase Dashboard > SQL Editor
-- ============================================================

-- Tambah kolom status (jika belum ada)
ALTER TABLE komunitas 
ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'active';

-- Pastikan semua komunitas yang sudah ada punya status 'active'
UPDATE komunitas SET status = 'active' WHERE status IS NULL;

-- Verifikasi
SELECT id, nama, status FROM komunitas;
