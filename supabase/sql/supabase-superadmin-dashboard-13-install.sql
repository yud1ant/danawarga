-- =====================================================================
-- DANAWARGA - Dashboard superadmin dari server (file 13: install)
-- Syarat: supabase-password-security-12-install.sql sudah dijalankan.
--
-- Yang dilakukan:
--   1. Login superadmin (dw_superadmin_login) sekarang juga memberi TOKEN SESI
--      acak (berlaku 24 jam). Yang disimpan di server hanya hash token-nya.
--   2. dw_superadmin_overview(token): ringkasan semua komunitas untuk
--      dashboard & halaman Tenant. Ditolak jika token tidak sah / kedaluwarsa.
--      Hanya hitungan & data identitas komunitas; TANPA password, saldo,
--      atau isi transaksi.
--   3. dw_superadmin_logout(token): mengakhiri sesi.
--
-- Aplikasi versi sekarang tetap jalan (login superadmin hanya mendapat
-- field tambahan "token" yang belum dipakai).
-- Tidak mengubah data apa pun; tidak menyentuh tabel keuangan / saldo.
-- Aman dijalankan ulang.
-- =====================================================================

BEGIN;

DO $$
BEGIN
  IF to_regclass('danawarga_private.login_attempts') IS NULL THEN
    RAISE EXCEPTION 'Jalankan supabase-password-security-12-install.sql dulu. Tidak ada yang diubah.';
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS danawarga_private.superadmin_sessions (
  token_hash text PRIMARY KEY,
  admin_id   text NOT NULL,
  username   text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
REVOKE ALL ON danawarga_private.superadmin_sessions FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION danawarga_private.token_hash(p_token text)
RETURNS text LANGUAGE sql IMMUTABLE
SET search_path = pg_catalog, extensions, public AS $$
  SELECT encode(digest(coalesce(p_token, ''), 'sha256'), 'hex');
$$;

-- Username superadmin jika token sah & aktif; NULL jika tidak.
CREATE OR REPLACE FUNCTION danawarga_private.superadmin_from_token(p_token text)
RETURNS text LANGUAGE plpgsql VOLATILE
SET search_path = pg_catalog, public, danawarga_private AS $$
DECLARE v_username text;
BEGIN
  IF coalesce(length(p_token), 0) < 32 THEN RETURN NULL; END IF;
  DELETE FROM superadmin_sessions WHERE expires_at <= now();
  SELECT s.username INTO v_username
    FROM superadmin_sessions s
    JOIN super_admin_auth a ON a.id = s.admin_id AND a.aktif IS TRUE
   WHERE s.token_hash = token_hash(p_token) AND s.expires_at > now();
  RETURN v_username;
END $$;

-- Login superadmin: sama seperti file 12, ditambah token sesi.
CREATE OR REPLACE FUNCTION public.dw_superadmin_login(p_username text, p_password text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, extensions, public, danawarga_private AS $$
DECLARE
  v_key   text := 'sa:' || btrim(coalesce(p_username, ''));
  v_msg   text;
  v_token text;
  s       record;
BEGIN
  v_msg := lock_message(v_key);
  IF v_msg IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'error', v_msg); END IF;

  SELECT id, username, password_hash INTO s FROM super_admin_auth
   WHERE username = btrim(coalesce(p_username, '')) AND aktif IS TRUE;
  IF FOUND AND check_password(p_password, s.password_hash) THEN
    PERFORM record_attempt(v_key, true);
    v_token := encode(gen_random_bytes(32), 'hex');
    INSERT INTO superadmin_sessions(token_hash, admin_id, username, expires_at)
    VALUES (token_hash(v_token), s.id, s.username, now() + interval '24 hours');
    RETURN jsonb_build_object('ok', true, 'id', s.id, 'username', s.username,
                              'token', v_token, 'expires_at', now() + interval '24 hours');
  END IF;

  PERFORM record_attempt(v_key, false);
  RETURN jsonb_build_object('ok', false, 'error', coalesce(lock_message(v_key), 'Username atau password salah.'));
END $$;

CREATE OR REPLACE FUNCTION public.dw_superadmin_logout(p_token text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, danawarga_private AS $$
BEGIN
  DELETE FROM superadmin_sessions WHERE token_hash = token_hash(p_token);
  RETURN jsonb_build_object('ok', true);
END $$;

CREATE OR REPLACE FUNCTION public.dw_superadmin_overview(p_token text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, danawarga_private AS $$
DECLARE
  v_admin   text;
  v_tenants jsonb;
  v_summary jsonb;
BEGIN
  v_admin := superadmin_from_token(p_token);
  IF v_admin IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'unauthorized', true,
                              'error', 'Sesi superadmin tidak sah atau sudah habis. Silakan login lagi.');
  END IF;

  WITH w AS (
    SELECT tenant_id,
           count(*)                                  AS warga_total,
           count(*) FILTER (WHERE aktif IS NOT FALSE
                              AND coalesce(status, 'approved') NOT IN ('pending', 'pending_join', 'rejected', 'ditolak')) AS warga_aktif
      FROM warga GROUP BY tenant_id
  ), t AS (
    SELECT tenant_id, count(*) AS txn_total, max(created_at) AS txn_terakhir,
           count(*) FILTER (WHERE created_at > now() - interval '30 days') AS txn_30_hari
      FROM transaksi GROUP BY tenant_id
  ), adm AS (
    SELECT DISTINCT ON (tenant_id) tenant_id, nama AS admin_nama, hp AS admin_username, hp2 AS admin_no_hp
      FROM warga
     WHERE 'admin' = ANY(roles) AND aktif IS NOT FALSE
     ORDER BY tenant_id, created_at NULLS LAST
  ), r AS (
    SELECT k.id,
           coalesce(nullif(s.nama_komunitas, ''), nullif(k.nama, ''), k.id) AS nama,
           nullif(s.nama_rt, '')               AS nama_rt,
           nullif(s.jenis_komunitas, '')       AS jenis,
           coalesce(k.status, 'active')        AS status,
           k.created_at,
           adm.admin_nama, adm.admin_username, adm.admin_no_hp,
           coalesce(w.warga_total, 0)          AS warga_total,
           coalesce(w.warga_aktif, 0)          AS warga_aktif,
           coalesce(t.txn_total, 0)            AS txn_total,
           coalesce(t.txn_30_hari, 0)          AS txn_30_hari,
           t.txn_terakhir
      FROM komunitas k
      LEFT JOIN settings s ON s.tenant_id = k.id
      LEFT JOIN w   ON w.tenant_id = k.id
      LEFT JOIN t   ON t.tenant_id = k.id
      LEFT JOIN adm ON adm.tenant_id = k.id
  )
  SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.created_at DESC NULLS LAST), '[]'::jsonb),
         jsonb_build_object(
           'komunitas',            count(*),
           'komunitas_aktif',      count(*) FILTER (WHERE status = 'active'),
           'komunitas_aktif_30',   count(*) FILTER (WHERE txn_30_hari > 0),
           'komunitas_tanpa_warga',count(*) FILTER (WHERE warga_total = 0),
           'warga_total',          coalesce(sum(warga_total), 0),
           'warga_aktif',          coalesce(sum(warga_aktif), 0),
           'transaksi_total',      coalesce(sum(txn_total), 0),
           'transaksi_30_hari',    coalesce(sum(txn_30_hari), 0))
    INTO v_tenants, v_summary
    FROM r;

  v_summary := v_summary || jsonb_build_object(
    'akun',          (SELECT count(*) FROM accounts),
    'donasi_jumlah', (SELECT count(*) FROM platform_donations),
    'donasi_total',  (SELECT coalesce(sum(nominal), 0) FROM platform_donations));

  RETURN jsonb_build_object('ok', true, 'generated_at', now(), 'summary', v_summary, 'tenants', v_tenants);
END $$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA danawarga_private FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.dw_superadmin_login(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.dw_superadmin_logout(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.dw_superadmin_overview(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dw_superadmin_login(text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dw_superadmin_logout(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dw_superadmin_overview(text) TO anon, authenticated;

COMMIT;
