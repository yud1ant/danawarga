-- Pembatalan SQL 58 (Data Warga). Menghapus fungsi dan penjaga peran; data dan kuncinya DIPERTAHANKAN.
-- Isian warga yang sudah masuk tetap tersimpan terenkripsi dan muncul lagi bila SQL 58 dijalankan ulang.
BEGIN;
SET LOCAL lock_timeout = '5s';
DO $$
DECLARE t text; f regprocedure;
BEGIN
  FOREACH t IN ARRAY ARRAY['memberships', 'warga', 'accounts'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS zzx_data_warga_jaga ON public.%I', t);
    EXECUTE format('DROP TRIGGER IF EXISTS zzx_data_warga_jaga_tambah ON public.%I', t);
  END LOOP;
  FOR f IN SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
            WHERE (n.nspname = 'public' AND p.proname LIKE 'dw\_data\_warga\_%') OR (n.nspname = 'danawarga_private' AND p.proname LIKE 'data\_warga\_%') LOOP
    EXECUTE format('DROP FUNCTION %s', f);
  END LOOP;
END $$;
UPDATE public.settings SET data_warga_aktif = NULL WHERE data_warga_aktif IS NOT NULL;
COMMIT;
NOTIFY pgrst, 'reload schema';
SELECT count(*) AS fungsi_harus_0 FROM pg_proc WHERE proname LIKE 'dw\_data\_warga\_%';
