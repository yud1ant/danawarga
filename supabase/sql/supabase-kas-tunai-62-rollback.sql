-- Pembatalan SQL 62. Catatan tempat uang (hitungan, pindah uang) ikut terhapus.
-- Saldo, dompet, transaksi, dan pinjaman tidak disentuh.
BEGIN;
SET LOCAL lock_timeout = '5s';
DROP TRIGGER IF EXISTS zzz_kas_jaga ON public.transaksi;
DROP FUNCTION IF EXISTS danawarga_private.kas_jaga();
DROP FUNCTION IF EXISTS public.dw_kas_lihat(text), public.dw_kas_hitung(text, uuid, numeric, numeric, numeric, numeric),
  public.dw_kas_pindah(text, uuid, text, numeric, date, text), public.dw_kas_pindah_batal(text, uuid), public.dw_kas_tandai(text, text, text);
DROP FUNCTION IF EXISTS danawarga_private.kas_posisi(text), danawarga_private.kas_gerak(text, uuid),
  danawarga_private.kas_pelaku(), danawarga_private.kas_larangan(text);
DROP TABLE IF EXISTS danawarga_private.kas_tanda, danawarga_private.kas_pindah, danawarga_private.kas_hitung;
ALTER TABLE public.settings DROP COLUMN IF EXISTS kas_tunai_aktif;
NOTIFY pgrst, 'reload schema';
COMMIT;
