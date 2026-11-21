-- ============================================================
-- FIX: Tambahkan kolom 'goals' dan 'jenis_simpanan' untuk fitur
--      Kantong Impian Keluarga & multi-jenis simpanan
-- Jalankan di Supabase Dashboard > SQL Editor
-- ============================================================

-- 1. Tambah kolom 'goals' di tabel family_groups (JSON Array)
--    Menyimpan daftar kantong impian milik keluarga.
--    Contoh isi: [{"id":"goal_xxx","nama":"Liburan Bali","target":5000000,"created_at":"..."}]
ALTER TABLE family_groups
ADD COLUMN IF NOT EXISTS goals JSONB DEFAULT '[]'::jsonb;

-- Pastikan data lama (yang NULL) jadi array kosong
UPDATE family_groups SET goals = '[]'::jsonb WHERE goals IS NULL;

-- 2. Tambah kolom 'jenis_simpanan' di tabel transaksi
--    Membedakan setoran: 'reguler', 'keluarga', atau ID kantong impian (misal: 'goal_xyz123')
ALTER TABLE transaksi
ADD COLUMN IF NOT EXISTS jenis_simpanan TEXT DEFAULT 'reguler';

-- Pastikan data transaksi lama sudah punya nilai default
UPDATE transaksi SET jenis_simpanan = 'reguler' WHERE jenis_simpanan IS NULL;

-- 3. Tambah kolom 'jenis_simpanan' di tabel withdrawals
--    Menandai penarikan berasal dari kantong mana: 'reguler', 'keluarga', atau ID kantong impian
ALTER TABLE withdrawals
ADD COLUMN IF NOT EXISTS jenis_simpanan TEXT DEFAULT 'reguler';

-- Pastikan data penarikan lama sudah punya nilai default
UPDATE withdrawals SET jenis_simpanan = 'reguler' WHERE jenis_simpanan IS NULL;

-- ============================================================
-- Verifikasi (opsional, jalankan untuk cek hasilnya)
-- ============================================================
SELECT id, nama, goals FROM family_groups LIMIT 5;
SELECT id, jenis_txn, jenis_simpanan FROM transaksi LIMIT 5;
SELECT id, status, jenis_simpanan FROM withdrawals LIMIT 5;
