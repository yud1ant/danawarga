-- SQL 32 rollback: hapus kolom settings.iuran_aktif. Komunitas yang mematikan iuran akan
-- melihat menu iuran lagi. Tidak menyentuh saldo/transaksi.
BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE public.settings DROP COLUMN IF EXISTS iuran_aktif;
NOTIFY pgrst, 'reload schema';
COMMIT;
