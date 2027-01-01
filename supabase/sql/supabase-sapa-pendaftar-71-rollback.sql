-- Membatalkan SQL 71. Yang hilang hanya nomor WhatsApp pendaftar dan rekap langkah yang membingungkan.
-- Komunitas, akun, warga, dan saldo tidak tersentuh.
BEGIN;
DROP FUNCTION IF EXISTS public.dw_kontak_pendaftar(text, text), public.dw_bingung_mulai(text, text, text), public.dw_superadmin_sapa(text, text, text, text);
DROP TABLE IF EXISTS danawarga_private.kontak_pendaftar, danawarga_private.bingung_mulai;
COMMIT;
NOTIFY pgrst, 'reload schema';
