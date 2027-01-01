-- Pembatalan SQL 75: akses baca kembali seperti sebelumnya. Data tidak disentuh.
-- Kalau hanya ingin membuka sementara, cukup: SELECT danawarga_private.kunci_baca_saklar('SEMUA', false);
BEGIN;
DO $lepas$
DECLARE t text;
BEGIN
  FOR t IN SELECT tablename FROM pg_policies WHERE schemaname = 'public' AND policyname = 'dw_tutup_baca' LOOP
    EXECUTE format('DROP POLICY dw_tutup_baca ON public.%I', t);
  END LOOP;
END $lepas$;
DELETE FROM danawarga_private.kunci_baca_saklar_tenant WHERE tenant_id <> '*';
UPDATE danawarga_private.kunci_baca_saklar_tenant SET nyala = false, diubah_pada = now();
DROP FUNCTION IF EXISTS danawarga_rls.dw_baca_notif_tertutup(), danawarga_rls.dw_baca_akun(), danawarga_rls.dw_baca_komunitas(), danawarga_rls.dw_baca_bawaan_tertutup();
DROP FUNCTION IF EXISTS danawarga_private.kunci_baca_saklar(text, boolean);
COMMIT;
