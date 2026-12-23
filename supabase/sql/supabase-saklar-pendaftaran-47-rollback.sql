-- Pembatalan SQL 47: saklar pendaftaran dilepas, pendaftaran kembali selalu dibuka di server.
-- Catatan di superadmin_audit dibiarkan. Tidak menyentuh saldo, transaksi, atau data warga.
BEGIN;
SET LOCAL lock_timeout = '5s';
DO $lepas$
DECLARE
  v_def   text := pg_get_functiondef((SELECT p.oid FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                                       WHERE n.nspname = 'public' AND p.proname = 'dw_register_community'));
  v_sisip constant text := '  IF pendaftaran_ditolak() IS NOT NULL THEN RETURN reg_fail(pendaftaran_ditolak(), ''ditutup''); END IF; -- SQL 47' || E'\n';
BEGIN
  v_def := replace(v_def, v_sisip, '');
  IF position('pendaftaran_ditolak()' IN v_def) > 0 THEN
    RAISE EXCEPTION 'Pemeriksaan SQL 47 tidak bisa dilepas otomatis. Semua dibatalkan.';
  END IF;
  EXECUTE v_def;
END $lepas$;
DROP FUNCTION IF EXISTS public.dw_superadmin_pendaftaran(text, boolean, text);
DROP FUNCTION IF EXISTS public.dw_pendaftaran_info();
DROP FUNCTION IF EXISTS danawarga_private.pendaftaran_ditolak();
DROP TABLE IF EXISTS danawarga_private.saklar_pendaftaran;
NOTIFY pgrst, 'reload schema';
COMMIT;
