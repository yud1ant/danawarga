-- Pembatalan SQL 65 (Surat Warga). Menghapus fungsinya; surat dan template DIPERTAHANKAN terenkripsi
-- dan muncul lagi bila SQL 65 dijalankan ulang. Penjaga peran kembali seperti SQL 58.
BEGIN;
SET LOCAL lock_timeout = '5s';
CREATE OR REPLACE FUNCTION danawarga_private.data_warga_dijaga(p_tenant text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT EXISTS (SELECT 1 FROM danawarga_private.data_warga_setelan s WHERE s.tenant_id = p_tenant) AND NOT danawarga_private.kunci_uang_nyala(p_tenant)
$$;
DO $$
DECLARE f regprocedure;
BEGIN
  FOR f IN SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
            WHERE (n.nspname = 'public' AND p.proname LIKE 'dw\_surat\_%') OR (n.nspname = 'danawarga_private' AND p.proname LIKE 'surat\_%') LOOP
    EXECUTE format('DROP FUNCTION %s', f);
  END LOOP;
END $$;
UPDATE public.settings SET surat_aktif = NULL WHERE surat_aktif IS NOT NULL;
COMMIT;
NOTIFY pgrst, 'reload schema';
SELECT count(*) AS fungsi_harus_0 FROM pg_proc WHERE proname LIKE 'dw\_surat\_%';
