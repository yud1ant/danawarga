-- Pembatalan SQL 74. JANGAN dijalankan selama aplikasi versi baru masih tayang:
-- tambah warga dan pendaftaran notifikasi memakai fungsi ini. Data tidak disentuh.
BEGIN;
DROP FUNCTION IF EXISTS public.dw_boleh_baca(text);
DROP FUNCTION IF EXISTS public.dw_tambah_akun_warga(text, jsonb);
DROP FUNCTION IF EXISTS public.dw_langganan_notif(text, text, text, jsonb, text);
DROP FUNCTION IF EXISTS danawarga_private.kunci_baca_nyala(text);
DROP TABLE IF EXISTS danawarga_private.kunci_baca_saklar_tenant;
COMMIT;
