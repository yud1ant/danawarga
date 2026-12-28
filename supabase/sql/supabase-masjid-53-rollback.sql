-- Pembatalan SQL 53. Menghapus rencana keuangan masjid dan link laporan; saldo & transaksi tidak disentuh.
BEGIN;
SET LOCAL lock_timeout = '5s';
DROP FUNCTION IF EXISTS public.dw_laporan_jumat_lihat(text);
DROP FUNCTION IF EXISTS public.dw_laporan_jumat_link(text, date);
DROP FUNCTION IF EXISTS danawarga_private.laporan_jumat_aktif(text);
DROP TABLE IF EXISTS danawarga_private.laporan_jumat_link;
ALTER TABLE public.settings DROP COLUMN IF EXISTS masjid;
COMMIT;
NOTIFY pgrst, 'reload schema';
