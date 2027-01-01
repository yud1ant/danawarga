-- =====================================================================
-- SQL 74: persiapan menutup akses baca. HANYA menambah fungsi; akses baca BELUM ditutup.
--
--   dw_boleh_baca         -> HP bertanya: jawaban kosong ini memang kosong, atau saya tidak berhak?
--                            Dipakai supaya data di HP tidak tertimpa daftar kosong (kas tampak Rp 0).
--   dw_tambah_akun_warga  -> admin membuat akun warga baru, tanpa perlu membaca akun komunitas lain.
--   dw_langganan_notif    -> mendaftarkan HP untuk notifikasi, tanpa perlu membaca langganan orang lain.
--
-- Tidak mengubah tabel, saldo, transaksi, atau izin yang sudah ada. Butuh SQL 23 dan 46.
-- Jalankan SEBELUM aplikasi versi baru ditayangkan. Aman dijalankan ulang.
-- Pembatalan: supabase-siap-tutup-baca-74-rollback.sql
-- =====================================================================
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $cek$
BEGIN
  IF to_regprocedure('danawarga_rls.dw_is_member(text)') IS NULL
     OR to_regprocedure('danawarga_rls.dw_my_warga_ids(text)') IS NULL THEN
    RAISE EXCEPTION 'SQL 23 belum terpasang. Tidak ada yang diubah.';
  END IF;
  IF to_regprocedure('danawarga_private.kunci_uang_keluarga(text, text[])') IS NULL THEN
    RAISE EXCEPTION 'SQL 46 belum terpasang. Tidak ada yang diubah.';
  END IF;
END $cek$;

-- Saklar tutup baca per komunitas ('*' = bawaan). Semua MATI; baru dipakai oleh SQL berikutnya.
CREATE TABLE IF NOT EXISTS danawarga_private.kunci_baca_saklar_tenant (
  tenant_id   text PRIMARY KEY,
  nyala       boolean NOT NULL DEFAULT false,
  diubah_pada timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE danawarga_private.kunci_baca_saklar_tenant ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE danawarga_private.kunci_baca_saklar_tenant FROM public, anon, authenticated;
INSERT INTO danawarga_private.kunci_baca_saklar_tenant (tenant_id, nyala) VALUES ('*', false)
ON CONFLICT (tenant_id) DO NOTHING;

CREATE OR REPLACE FUNCTION danawarga_private.kunci_baca_nyala(p_tenant text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT coalesce(
    (SELECT s.nyala FROM danawarga_private.kunci_baca_saklar_tenant s WHERE s.tenant_id = p_tenant),
    (SELECT s.nyala FROM danawarga_private.kunci_baca_saklar_tenant s WHERE s.tenant_id = '*'),
    false)
$$;
REVOKE ALL ON FUNCTION danawarga_private.kunci_baca_nyala(text) FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.dw_boleh_baca(p_tenant text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT NOT danawarga_private.kunci_baca_nyala(p_tenant) OR danawarga_rls.dw_is_member(p_tenant)
$$;

-- Jawaban: 'ok' (tersimpan, atau sudah tersimpan pada percobaan sebelumnya) / 'dipakai' (username milik orang lain).
CREATE OR REPLACE FUNCTION public.dw_tambah_akun_warga(p_tenant text, p_akun jsonb)
RETURNS text LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  v_id       text := btrim(coalesce(p_akun ->> 'id', ''));
  v_username text := btrim(coalesce(p_akun ->> 'username', ''));
  v_ada      text;
BEGIN
  IF danawarga_rls.dw_account_id() IS NULL OR NOT danawarga_rls.dw_has_role(p_tenant, ARRAY['admin']) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', HINT = 'kunci_uang',
      MESSAGE = CASE WHEN danawarga_rls.dw_account_id() IS NULL
        THEN 'Belum tersimpan: HP ini perlu konfirmasi password dulu. Tutup lalu buka lagi aplikasinya, masukkan password, kemudian ulangi.'
        ELSE 'Belum tersimpan: hanya admin komunitas ini yang bisa menambah warga.' END,
      DETAIL = 'accounts INSERT tolak:' || CASE WHEN danawarga_rls.dw_account_id() IS NULL THEN 'tanpa_kartu' ELSE 'bukan_admin' END;
  END IF;
  IF v_id = '' OR v_username = '' THEN RAISE EXCEPTION 'Data akun tidak lengkap.'; END IF;

  SELECT a.id INTO v_ada FROM public.accounts a WHERE a.username = v_username;
  IF FOUND THEN
    IF v_ada <> v_id THEN RETURN 'dipakai'; END IF;
    -- Percobaan ulang dari form yang sama: password yang diganti ikut dipakai, hanya selama akun
    -- itu baru dibuat dan belum menjadi anggota komunitas mana pun.
    UPDATE danawarga_private.credentials c
       SET password_hash = danawarga_private.hash_password(p_akun ->> 'password', 10), updated_at = now()
     WHERE c.username = v_username AND c.account_id = v_id AND coalesce(p_akun ->> 'password', '') <> ''
       AND EXISTS (SELECT 1 FROM public.accounts a WHERE a.id = v_id AND a.created_at > now() - interval '1 hour')
       AND NOT EXISTS (SELECT 1 FROM public.memberships m WHERE m.account_id = v_id);
    RETURN 'ok';
  END IF;

  -- Password ditangkap trigger server menjadi hash, tidak disimpan di tabel ini.
  INSERT INTO public.accounts (id, username, password, nama, no_hp, created_at)
  VALUES (v_id, v_username, p_akun ->> 'password', p_akun ->> 'nama', p_akun ->> 'no_hp', now());
  RETURN 'ok';
EXCEPTION WHEN unique_violation THEN
  -- Dua HP menyimpan username yang sama pada saat bersamaan.
  RETURN CASE WHEN EXISTS (SELECT 1 FROM public.accounts a WHERE a.username = v_username AND a.id = v_id) THEN 'ok' ELSE 'dipakai' END;
END $$;

CREATE OR REPLACE FUNCTION public.dw_langganan_notif(p_tenant text, p_warga_id text, p_role text, p_langganan jsonb, p_perangkat text)
RETURNS void LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  v_endpoint text := btrim(coalesce(p_langganan ->> 'endpoint', ''));
  v_roles    text[] := danawarga_rls.dw_roles(p_tenant);
  v_role     text := lower(btrim(coalesce(p_role, '')));
BEGIN
  IF NOT danawarga_rls.dw_is_member(p_tenant) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Notifikasi belum aktif: konfirmasi password dulu di HP ini, lalu coba lagi.';
  END IF;
  IF NOT coalesce(p_warga_id = ANY (danawarga_private.kunci_uang_keluarga(p_tenant, danawarga_rls.dw_my_warga_ids(p_tenant))), false) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Notifikasi belum aktif: data warga tidak cocok dengan akun ini.';
  END IF;
  IF v_endpoint !~ '^https://' OR length(p_langganan::text) > 8000 THEN RAISE EXCEPTION 'Data langganan tidak valid.'; END IF;

  -- Peran dari server, supaya warga tidak bisa menerima notifikasi untuk pengurus.
  IF NOT v_role = ANY (v_roles) THEN
    v_role := coalesce((SELECT r FROM unnest(ARRAY['admin', 'bendahara', 'koordinator', 'kolektor', 'warga', 'penabung']) WITH ORDINALITY u(r, n)
                         WHERE r = ANY (v_roles) ORDER BY n LIMIT 1), 'warga');
  END IF;

  -- Satu HP satu langganan: akun yang terakhir dipakai di HP itu yang menerima.
  INSERT INTO public.push_subscriptions AS p (tenant_id, user_id, role, endpoint, subscription, user_agent, aktif, last_seen_at)
  VALUES (p_tenant, p_warga_id, v_role, v_endpoint, p_langganan, left(p_perangkat, 500), true, now())
  ON CONFLICT (endpoint) DO UPDATE
    SET tenant_id = EXCLUDED.tenant_id, user_id = EXCLUDED.user_id, role = EXCLUDED.role, subscription = EXCLUDED.subscription,
        user_agent = EXCLUDED.user_agent, aktif = true, last_seen_at = now();
END $$;

REVOKE ALL ON FUNCTION public.dw_boleh_baca(text), public.dw_tambah_akun_warga(text, jsonb),
  public.dw_langganan_notif(text, text, text, jsonb, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dw_boleh_baca(text), public.dw_tambah_akun_warga(text, jsonb),
  public.dw_langganan_notif(text, text, text, jsonb, text) TO anon, authenticated;

COMMIT;
NOTIFY pgrst, 'reload schema';

-- Hasil yang benar: 3 | 0 | true
SELECT
  (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname IN ('dw_boleh_baca', 'dw_tambah_akun_warga', 'dw_langganan_notif')) AS fungsi_harus_3,
  (SELECT count(*) FROM public.komunitas k WHERE danawarga_private.kunci_baca_nyala(k.id)) AS baca_tertutup_harus_0,
  (SELECT bool_and(public.dw_boleh_baca(k.id)) FROM public.komunitas k) AS semua_masih_terbuka_harus_true;
