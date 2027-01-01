-- =====================================================================
-- SQL 75: pembatas akses baca, dengan saklar per komunitas. Saat dipasang SEMUA SAKLAR MATI,
-- jadi tidak ada yang berubah sampai saklarnya dinyalakan.
--
-- Bila saklar komunitas NYALA, data di bawah ini hanya terbaca oleh anggota aktif komunitas itu
-- yang sudah konfirmasi password:
--   warga, memberships, accounts, transaksi, funds, loans, payments, withdrawals,
--   transfer_reports, dawis_collections, loan_unlocks
--   push_subscriptions -> tidak terbaca dari HP siapa pun (hanya server).
-- Data milik sendiri (akun, keanggotaan, baris warga) selalu terbaca pemiliknya.
--
-- Saklar (jalankan di SQL Editor):
--   SELECT danawarga_private.kunci_baca_saklar('<id komunitas>', true);  -- tutup satu komunitas
--   SELECT danawarga_private.kunci_baca_saklar('SEMUA', true);           -- tutup semua, termasuk yang baru
--   SELECT danawarga_private.kunci_baca_saklar('SEMUA', false);          -- buka lagi semuanya
--
-- Tidak mengubah satu baris data pun: saldo, transaksi, dan izin yang sudah ada tetap.
-- Butuh SQL 74 dan aplikasi build 20270101145854750 ke atas. Aman dijalankan ulang.
-- Pembatalan: supabase-tutup-baca-75-rollback.sql
-- =====================================================================
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $cek$
BEGIN
  IF to_regprocedure('public.dw_boleh_baca(text)') IS NULL
     OR to_regclass('danawarga_private.kunci_baca_saklar_tenant') IS NULL THEN
    RAISE EXCEPTION 'SQL 74 belum terpasang. Tidak ada yang diubah.';
  END IF;
END $cek$;

CREATE OR REPLACE FUNCTION danawarga_private.kunci_baca_saklar(p_tenant text, p_nyala boolean)
RETURNS text LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE v_tenant text := btrim(coalesce(p_tenant, ''));
BEGIN
  IF p_nyala IS NULL THEN RAISE EXCEPTION 'Isi true atau false.'; END IF;
  IF upper(v_tenant) = 'SEMUA' THEN
    DELETE FROM danawarga_private.kunci_baca_saklar_tenant WHERE tenant_id <> '*';
    v_tenant := '*';
  ELSIF NOT EXISTS (SELECT 1 FROM public.komunitas WHERE id = v_tenant) THEN
    RAISE EXCEPTION 'Komunitas "%" tidak ditemukan.', v_tenant;
  END IF;
  INSERT INTO danawarga_private.kunci_baca_saklar_tenant AS s (tenant_id, nyala, diubah_pada)
  VALUES (v_tenant, p_nyala, now())
  ON CONFLICT (tenant_id) DO UPDATE SET nyala = EXCLUDED.nyala, diubah_pada = now();
  RETURN CASE WHEN v_tenant = '*' THEN 'Semua komunitas (termasuk yang baru)' ELSE 'Komunitas ' || v_tenant END
         || ': akses baca ' || CASE WHEN p_nyala THEN 'TERTUTUP untuk orang luar' ELSE 'TERBUKA' END;
END $$;
REVOKE ALL ON FUNCTION danawarga_private.kunci_baca_saklar(text, boolean) FROM public, anon, authenticated;

-- Dihitung SEKALI per permintaan (dipanggil lewat (SELECT ...)), bukan per baris.
CREATE OR REPLACE FUNCTION danawarga_rls.dw_baca_bawaan_tertutup()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT danawarga_private.kunci_baca_nyala('*')
$$;

-- Bawaan terbuka: daftar komunitas yang DILARANG untuk pemanggil. Bawaan tertutup: yang DIIZINKAN.
CREATE OR REPLACE FUNCTION danawarga_rls.dw_baca_komunitas()
RETURNS text[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  WITH saya AS (
    SELECT DISTINCT m.tenant_id FROM public.memberships m
     WHERE m.account_id = danawarga_rls.dw_account_id() AND danawarga_rls.dw_is_member(m.tenant_id))
  SELECT CASE WHEN danawarga_private.kunci_baca_nyala('*')
    THEN coalesce((SELECT array_agg(x.t) FROM (
           SELECT tenant_id AS t FROM saya
           UNION SELECT s.tenant_id FROM danawarga_private.kunci_baca_saklar_tenant s WHERE s.tenant_id <> '*' AND NOT s.nyala) x), '{}'::text[])
    ELSE coalesce((SELECT array_agg(s.tenant_id) FROM danawarga_private.kunci_baca_saklar_tenant s
           WHERE s.tenant_id <> '*' AND s.nyala AND s.tenant_id NOT IN (SELECT tenant_id FROM saya)), '{}'::text[])
  END
$$;

-- Sama, untuk akun (tabel accounts tidak punya kolom komunitas).
CREATE OR REPLACE FUNCTION danawarga_rls.dw_baca_akun()
RETURNS text[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  WITH k AS (SELECT danawarga_rls.dw_baca_komunitas() AS daftar)
  SELECT CASE WHEN danawarga_private.kunci_baca_nyala('*')
    THEN coalesce((SELECT array_agg(DISTINCT m.account_id) FROM public.memberships m, k WHERE m.tenant_id = ANY (k.daftar)), '{}'::text[])
    ELSE coalesce((SELECT array_agg(DISTINCT m.account_id) FROM public.memberships m, k
           WHERE m.tenant_id = ANY (k.daftar) AND m.account_id IS NOT NULL
             -- Masih satu komunitas dengan saya di tempat lain: tetap terbaca.
             AND NOT EXISTS (SELECT 1 FROM public.memberships n WHERE n.account_id = m.account_id AND danawarga_rls.dw_is_member(n.tenant_id))), '{}'::text[])
  END
$$;

-- Komunitas yang tertutup bagi semua orang untuk data langganan notifikasi (hanya server yang membaca).
CREATE OR REPLACE FUNCTION danawarga_rls.dw_baca_notif_tertutup()
RETURNS text[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT coalesce(array_agg(tenant_id), '{}'::text[]) FROM danawarga_private.kunci_baca_saklar_tenant WHERE tenant_id <> '*' AND nyala
$$;

REVOKE ALL ON FUNCTION danawarga_rls.dw_baca_notif_tertutup(), danawarga_rls.dw_baca_bawaan_tertutup(), danawarga_rls.dw_baca_komunitas(), danawarga_rls.dw_baca_akun() FROM public;
GRANT EXECUTE ON FUNCTION danawarga_rls.dw_baca_notif_tertutup(), danawarga_rls.dw_baca_bawaan_tertutup(), danawarga_rls.dw_baca_komunitas(), danawarga_rls.dw_baca_akun() TO anon, authenticated, service_role;

-- Aturan PEMBATAS: berlaku di atas izin yang sudah ada, tanpa menghapusnya.
DO $pasang$
DECLARE
  t text;
  c_boleh CONSTANT text := 'CASE WHEN (SELECT danawarga_rls.dw_baca_bawaan_tertutup()) '
    || 'THEN coalesce(%1$s = ANY ((SELECT %2$s)::text[]), false) '
    || 'ELSE coalesce(%1$s, '''') <> ALL ((SELECT %2$s)::text[]) END';
  v_komunitas text := format(c_boleh, 'tenant_id', 'danawarga_rls.dw_baca_komunitas()');
BEGIN
  FOREACH t IN ARRAY ARRAY['accounts', 'memberships', 'warga', 'push_subscriptions', 'transaksi', 'funds', 'loans', 'payments',
                           'withdrawals', 'transfer_reports', 'dawis_collections', 'loan_unlocks'] LOOP
    IF NOT (SELECT c.relrowsecurity FROM pg_class c WHERE c.oid = ('public.' || t)::regclass) THEN
      RAISE EXCEPTION 'RLS tabel % mati. Dibatalkan, tidak ada yang diubah.', t;
    END IF;
    EXECUTE format('DROP POLICY IF EXISTS dw_tutup_baca ON public.%I', t);
    EXECUTE format('CREATE POLICY dw_tutup_baca ON public.%I AS RESTRICTIVE FOR SELECT TO anon, authenticated USING (%s)', t,
      CASE t
        WHEN 'accounts' THEN 'id = (SELECT danawarga_rls.dw_account_id()) OR ' || format(c_boleh, 'id', 'danawarga_rls.dw_baca_akun()')
        WHEN 'memberships' THEN 'account_id = (SELECT danawarga_rls.dw_account_id()) OR ' || v_komunitas
        WHEN 'warga' THEN 'account_id = (SELECT danawarga_rls.dw_account_id()) OR ' || v_komunitas
        WHEN 'push_subscriptions' THEN 'NOT (SELECT danawarga_rls.dw_baca_bawaan_tertutup()) AND tenant_id <> ALL ((SELECT danawarga_rls.dw_baca_notif_tertutup())::text[])'
        ELSE v_komunitas END);
  END LOOP;
END $pasang$;

COMMIT;

-- Hasil yang benar: 12 | 0
SELECT (SELECT count(*) FROM pg_policies WHERE schemaname = 'public' AND policyname = 'dw_tutup_baca' AND permissive = 'RESTRICTIVE') AS aturan_harus_12,
       (SELECT count(*) FROM public.komunitas k WHERE danawarga_private.kunci_baca_nyala(k.id)) AS komunitas_tertutup_harus_0;
