-- Rollback SQL 35: hapus fungsi reset password admin oleh superadmin.
-- Password yang sudah direset TIDAK kembali ke password lama.
-- Tabel log superadmin_audit sengaja dibiarkan (jejak reset tetap ada);
-- hapus manual bila memang tidak diperlukan.
BEGIN;
DROP FUNCTION IF EXISTS public.dw_superadmin_reset_admin_password(text, text, text);
DROP FUNCTION IF EXISTS public.dw_superadmin_tenant_admins(text, text);
DROP FUNCTION IF EXISTS danawarga_private.tenant_admin_list(text);
NOTIFY pgrst, 'reload schema';
COMMIT;

SELECT
  (SELECT count(*) FROM pg_proc WHERE proname IN ('dw_superadmin_tenant_admins', 'dw_superadmin_reset_admin_password', 'tenant_admin_list')) AS fungsi_tersisa_harus_0,
  (SELECT sum(saldo) FROM public.funds) AS total_saldo_semua_dana;
