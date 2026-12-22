-- SQL 30: kunci privasi Keuangan Pribadi (21 Des 2026).
-- Analisa: ANALISIS-PRIVASI-KEUANGAN-PRIBADI-2026-12-21.md
--
-- Sebelum: policy "Allow All" (USING true) + anon boleh S/I/U/D → siapa pun yang memegang
-- kunci aplikasi bisa membaca/mengubah catatan keuangan pribadi semua orang.
-- Sesudah: hanya pemilik yang memegang kartu identitas (Fase B) yang bisa membaca/menulis/
-- menghapus barisnya sendiri. Pemilik = warga_id baris termasuk warga milik akun di kartu
-- (danawarga_rls.dw_my_warga_ids, dari SQL 23).
--
-- TIDAK mengubah atau menghapus baris apa pun. Saldo/transaksi komunitas tidak tersentuh.
-- Butuh SQL 23 (schema danawarga_rls). Aman dipasang ulang.
-- Pembatalan: supabase-privasi-keuangan-pribadi-30-rollback.sql
-- Pengecekan: supabase-privasi-keuangan-pribadi-30-check.sql

BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$
DECLARE
  t text;
BEGIN
  IF to_regprocedure('danawarga_rls.dw_my_warga_ids(text)') IS NULL THEN
    RAISE EXCEPTION 'SQL 23 (danawarga_rls.dw_my_warga_ids) belum terpasang';
  END IF;

  FOREACH t IN ARRAY ARRAY['personal_finance_setups', 'personal_finance_monthly_targets', 'personal_finance_transactions'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);

    -- Policy lama yang membuka semua.
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'Allow All on setups', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'Allow All on targets', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'Allow All on transactions', t);

    -- Hanya pemilik ber-kartu.
    EXECUTE format('DROP POLICY IF EXISTS pf_pemilik ON public.%I', t);
    EXECUTE format($p$
      CREATE POLICY pf_pemilik ON public.%I
        FOR ALL TO authenticated
        USING (warga_id = ANY (danawarga_rls.dw_my_warga_ids(tenant_id)))
        WITH CHECK (warga_id = ANY (danawarga_rls.dw_my_warga_ids(tenant_id)))
    $p$, t);

    -- Lapis kedua: HP tanpa kartu (anon) tidak punya hak sama sekali.
    EXECUTE format('REVOKE ALL ON public.%I FROM anon', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', t);
  END LOOP;
END $$;

COMMIT;
