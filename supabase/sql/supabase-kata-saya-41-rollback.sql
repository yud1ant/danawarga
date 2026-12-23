-- Pembatalan SQL 41: kembali ke keadaan semula (terkunci tanpa izin). Pesan tidak dihapus.
BEGIN;
SET LOCAL lock_timeout = '5s';
DROP TRIGGER IF EXISTS ab_kata_saya_jaga ON public.kata_saya;
DROP FUNCTION IF EXISTS danawarga_private.kata_saya_jaga();
DROP POLICY IF EXISTS ks_baca ON public.kata_saya;
DROP POLICY IF EXISTS ks_kirim ON public.kata_saya;
DROP POLICY IF EXISTS ks_ubah ON public.kata_saya;
GRANT ALL ON public.kata_saya TO anon, authenticated;
COMMIT;
