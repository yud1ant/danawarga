-- Rollback SQL 25: hapus saklar Tabungan Keluarga (semua komunitas kembali ke perilaku lama).
ALTER TABLE public.settings DROP COLUMN IF EXISTS tabungan_keluarga_aktif;
