-- Rollback SQL 24 (Fase B Tahap 2C, loket pendaftaran).
-- Hanya menghapus fungsi. Akun, warga, dan komunitas yang sudah terdaftar lewat loket TETAP ada.
-- Jalankan HANYA setelah aplikasi dikembalikan ke versi sebelum 2C (halaman lama tidak memakai loket).

BEGIN;
DROP FUNCTION IF EXISTS public.dw_join_info(text, text);
DROP FUNCTION IF EXISTS public.dw_join(text, text, text, text, text, text, jsonb);
DROP FUNCTION IF EXISTS public.dw_join_existing(text, text, text, text);
DROP FUNCTION IF EXISTS public.dw_register_community(text, jsonb, text, text, text, text, boolean);
DROP FUNCTION IF EXISTS danawarga_private.reg_prove_account(text, text);
DROP FUNCTION IF EXISTS danawarga_private.reg_referrer(text, text);
DROP FUNCTION IF EXISTS danawarga_private.reg_fail(text, text);
DROP FUNCTION IF EXISTS danawarga_private.reg_uid();
COMMIT;
