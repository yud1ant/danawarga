-- ============================================================
-- FIX: Tambahkan kolom untuk Biaya Admin Minimal di pengaturan
-- Jalankan di Supabase Dashboard > SQL Editor
-- ============================================================

-- Tambah kolom admin_fee_minimal di tabel settings
ALTER TABLE settings 
ADD COLUMN IF NOT EXISTS admin_fee_minimal NUMERIC DEFAULT 0;

-- Pastikan kolom admin_fee dan admin_fee_lunas ada di tabel loans (opsional jika sebelumnya belum ditambahkan)
ALTER TABLE loans 
ADD COLUMN IF NOT EXISTS admin_fee NUMERIC DEFAULT 0;

ALTER TABLE loans 
ADD COLUMN IF NOT EXISTS admin_fee_lunas BOOLEAN DEFAULT false;

-- Verifikasi
SELECT tenant_id, admin_fee_persen, admin_fee_minimal FROM settings LIMIT 5;
SELECT id, jumlah, admin_fee, admin_fee_lunas FROM loans LIMIT 5;
