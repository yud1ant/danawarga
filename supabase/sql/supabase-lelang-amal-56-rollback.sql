-- Pembatalan SQL 56. Menghapus semua lelang dan kesanggupannya. Saldo dan transaksi (termasuk yang
-- berasal dari lelang) tidak disentuh.
BEGIN;
SET LOCAL lock_timeout = '5s';
DROP FUNCTION IF EXISTS public.dw_lelang_daftar(text);
DROP FUNCTION IF EXISTS public.dw_lelang_simpan(text, uuid, jsonb);
DROP FUNCTION IF EXISTS public.dw_lelang_ikut(text, uuid, uuid, integer, boolean, text, text, text);
DROP FUNCTION IF EXISTS public.dw_lelang_atur(text, text, uuid);
DROP FUNCTION IF EXISTS public.dw_lelang_lihat(text);
DROP FUNCTION IF EXISTS public.dw_lelang_niat(text, uuid, integer, text);
DROP FUNCTION IF EXISTS danawarga_private.lelang_isi(uuid);
DROP FUNCTION IF EXISTS danawarga_private.lelang_peserta(text);
DROP FUNCTION IF EXISTS danawarga_private.lelang_aktif(text);
DROP TABLE IF EXISTS danawarga_private.lelang_ikut;
DROP TABLE IF EXISTS danawarga_private.lelang_barang;
DROP TABLE IF EXISTS danawarga_private.lelang;
COMMIT;
NOTIFY pgrst, 'reload schema';
