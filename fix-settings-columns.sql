-- ══════════════════════════════════════════════════════════════
-- FIX: settings table missing columns (causes 400 on upsert)
-- Jalankan di Supabase Dashboard → SQL Editor
-- ══════════════════════════════════════════════════════════════

-- Tambah semua kolom yang ada di INIT_SETTINGS tapi belum ada di tabel
ALTER TABLE settings ADD COLUMN IF NOT EXISTS nama_komunitas TEXT DEFAULT 'DANAWARGA';
ALTER TABLE settings ADD COLUMN IF NOT EXISTS nama_rt TEXT DEFAULT '';
ALTER TABLE settings ADD COLUMN IF NOT EXISTS kota_komunitas TEXT DEFAULT '';
ALTER TABLE settings ADD COLUMN IF NOT EXISTS ketua_komunitas TEXT DEFAULT '';
ALTER TABLE settings ADD COLUMN IF NOT EXISTS bendahara_komunitas TEXT DEFAULT '';
ALTER TABLE settings ADD COLUMN IF NOT EXISTS tanda_tangan_qr_aktif BOOLEAN DEFAULT true;
ALTER TABLE settings ADD COLUMN IF NOT EXISTS jenis_komunitas TEXT DEFAULT 'RT/RW';
ALTER TABLE settings ADD COLUMN IF NOT EXISTS sebutan_anggota TEXT DEFAULT 'Warga';
ALTER TABLE settings ADD COLUMN IF NOT EXISTS sebutan_koordinator TEXT DEFAULT 'Koordinator';
ALTER TABLE settings ADD COLUMN IF NOT EXISTS cadangan_persen DECIMAL DEFAULT 30;
ALTER TABLE settings ADD COLUMN IF NOT EXISTS gunakan_koordinator BOOLEAN DEFAULT true;
ALTER TABLE settings ADD COLUMN IF NOT EXISTS jumlah_koordinator INTEGER DEFAULT 5;
ALTER TABLE settings ADD COLUMN IF NOT EXISTS koordinator_list JSONB DEFAULT '[]';
ALTER TABLE settings ADD COLUMN IF NOT EXISTS sp_aktif BOOLEAN DEFAULT true;
ALTER TABLE settings ADD COLUMN IF NOT EXISTS ll_aktif BOOLEAN DEFAULT true;
ALTER TABLE settings ADD COLUMN IF NOT EXISTS iuran_mulai TEXT DEFAULT '';
ALTER TABLE settings ADD COLUMN IF NOT EXISTS faq JSONB DEFAULT '[]';
ALTER TABLE settings ADD COLUMN IF NOT EXISTS about_app TEXT DEFAULT '';
ALTER TABLE settings ADD COLUMN IF NOT EXISTS qris_image TEXT DEFAULT '';
ALTER TABLE settings ADD COLUMN IF NOT EXISTS rek_aktif BOOLEAN DEFAULT false;
ALTER TABLE settings ADD COLUMN IF NOT EXISTS rek_bank TEXT DEFAULT '';
ALTER TABLE settings ADD COLUMN IF NOT EXISTS rek_nomor TEXT DEFAULT '';
ALTER TABLE settings ADD COLUMN IF NOT EXISTS rek_nama TEXT DEFAULT '';
ALTER TABLE settings ADD COLUMN IF NOT EXISTS syarat_pinjaman_menabung BOOLEAN DEFAULT false;
ALTER TABLE settings ADD COLUMN IF NOT EXISTS pinjaman_min_saldo DECIMAL DEFAULT 0;
ALTER TABLE settings ADD COLUMN IF NOT EXISTS sk_pinjaman TEXT DEFAULT '';
ALTER TABLE settings ADD COLUMN IF NOT EXISTS sk_penabung TEXT DEFAULT '';
ALTER TABLE settings ADD COLUMN IF NOT EXISTS slideshow_images JSONB DEFAULT '[]';
ALTER TABLE settings ADD COLUMN IF NOT EXISTS pengumuman JSONB DEFAULT '[]';
ALTER TABLE settings ADD COLUMN IF NOT EXISTS shu_aktif BOOLEAN DEFAULT false;
ALTER TABLE settings ADD COLUMN IF NOT EXISTS loan_interest_mode TEXT DEFAULT 'admin';
ALTER TABLE settings ADD COLUMN IF NOT EXISTS loan_interest_rate DECIMAL DEFAULT 0;

-- Verifikasi struktur final
SELECT column_name, data_type, is_nullable 
FROM information_schema.columns 
WHERE table_name = 'settings' 
ORDER BY ordinal_position;
