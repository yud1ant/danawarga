-- =====================================================================
-- SQL 35: Superadmin reset password admin komunitas
-- ---------------------------------------------------------------------
-- 1. dw_superadmin_tenant_admins(token, tenant)  -> daftar admin aktif
--    satu komunitas (nama, username, terkunci/tidak). Tanpa password.
-- 2. dw_superadmin_reset_admin_password(token, tenant, username)
--    -> buat password sementara acak 8 karakter, simpan HASH-nya di
--       credentials, buka kunci 5x salah, kosongkan password_changed_at
--       (sama seperti reset oleh admin, supaya pemilik diingatkan ganti).
--       Password sementara hanya dikembalikan sekali ke layar superadmin.
-- 3. danawarga_private.superadmin_audit -> catatan siapa/kapan/komunitas/
--    akun yang direset. Password TIDAK dicatat.
--
-- Tidak menyentuh saldo, transaksi, warga, memberships, maupun tabel
-- lain. Yang berubah hanya baris credentials akun admin yang direset.
-- Aman dijalankan ulang.
-- =====================================================================
BEGIN;

CREATE TABLE IF NOT EXISTS danawarga_private.superadmin_audit (
  id          bigserial PRIMARY KEY,
  superadmin  text NOT NULL,
  aksi        text NOT NULL,
  tenant_id   text,
  target      text,
  created_at  timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON danawarga_private.superadmin_audit FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE danawarga_private.superadmin_audit_id_seq FROM PUBLIC, anon, authenticated;

-- Admin aktif satu komunitas (dari warga.roles maupun memberships.roles).
CREATE OR REPLACE FUNCTION danawarga_private.tenant_admin_list(p_tenant_id text)
RETURNS TABLE (username text, nama text)
LANGUAGE sql STABLE
SET search_path = pg_catalog, public, danawarga_private AS $$
  SELECT DISTINCT ON (x.username) x.username, x.nama
    FROM (
      SELECT btrim(w.hp) AS username, w.nama, 1 AS prio
        FROM warga w
       WHERE w.tenant_id = p_tenant_id
         AND 'admin' = ANY(w.roles) AND w.aktif IS NOT FALSE
         AND coalesce(w.status, 'approved') NOT IN ('pending', 'pending_join', 'rejected', 'ditolak')
         AND coalesce(btrim(w.hp), '') <> ''
      UNION ALL
      SELECT btrim(a.username), coalesce(nullif(a.nama, ''), w2.nama), 2
        FROM memberships m
        JOIN accounts a ON a.id = m.account_id
        LEFT JOIN warga w2 ON w2.id = m.warga_id AND w2.tenant_id = m.tenant_id
       WHERE m.tenant_id = p_tenant_id
         AND 'admin' = ANY(m.roles) AND m.aktif IS NOT FALSE
         AND coalesce(m.status, 'approved') NOT IN ('pending', 'pending_join', 'rejected', 'ditolak')
         AND coalesce(btrim(a.username), '') <> ''
    ) x
   ORDER BY x.username, x.prio;
$$;

CREATE OR REPLACE FUNCTION public.dw_superadmin_tenant_admins(p_token text, p_tenant_id text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, danawarga_private AS $$
DECLARE
  v_sa text := superadmin_from_token(p_token);
BEGIN
  IF v_sa IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'unauthorized', true,
      'error', 'Sesi superadmin tidak sah atau sudah habis. Silakan login lagi.');
  END IF;
  RETURN jsonb_build_object('ok', true, 'admins', coalesce((
    SELECT jsonb_agg(jsonb_build_object(
             'username', l.username,
             'nama', l.nama,
             'terkunci', coalesce(la.locked_until > now(), false),
             'punya_password', c.username IS NOT NULL
           ) ORDER BY l.nama NULLS LAST, l.username)
      FROM tenant_admin_list(p_tenant_id) l
      LEFT JOIN credentials c ON c.username = l.username
      LEFT JOIN login_attempts la ON la.key = 'u:' || l.username
  ), '[]'::jsonb));
END $$;

CREATE OR REPLACE FUNCTION public.dw_superadmin_reset_admin_password(
  p_token text, p_tenant_id text, p_username text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, extensions, public, danawarga_private AS $$
DECLARE
  v_sa      text := superadmin_from_token(p_token);
  v_target  text := btrim(coalesce(p_username, ''));
  v_chars   constant text := 'abcdefghjkmnpqrstuvwxyz23456789';
  v_pass    text;
  v_bytes   bytea;
  i         int;
  tries     int := 0;
BEGIN
  IF v_sa IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'unauthorized', true,
      'error', 'Sesi superadmin tidak sah atau sudah habis. Silakan login lagi.');
  END IF;
  IF v_target = '' OR coalesce(p_tenant_id, '') = '' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Data admin tidak lengkap.');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM tenant_admin_list(p_tenant_id) l WHERE l.username = v_target) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Akun ini bukan admin aktif di komunitas tersebut.');
  END IF;
  IF (SELECT count(*) FROM superadmin_audit
       WHERE superadmin = v_sa AND aksi = 'reset_password_admin'
         AND created_at > now() - interval '1 hour') >= 20 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Terlalu banyak reset dalam 1 jam. Coba lagi nanti.');
  END IF;

  LOOP
    tries := tries + 1;
    v_bytes := gen_random_bytes(8);
    v_pass := '';
    FOR i IN 0..7 LOOP
      v_pass := v_pass || substr(v_chars, (get_byte(v_bytes, i) % length(v_chars)) + 1, 1);
    END LOOP;
    EXIT WHEN password_weakness(v_pass, v_target) IS NULL OR tries >= 10;
  END LOOP;

  INSERT INTO credentials(username, account_id, password_hash, password_changed_at)
  VALUES (v_target, (SELECT id FROM accounts WHERE username = v_target LIMIT 1), hash_password(v_pass, 10), NULL)
  ON CONFLICT (username) DO UPDATE
    SET password_hash       = EXCLUDED.password_hash,
        account_id          = coalesce(credentials.account_id, EXCLUDED.account_id),
        password_changed_at = NULL,
        updated_at          = now();
  DELETE FROM login_attempts WHERE key = 'u:' || v_target;

  INSERT INTO superadmin_audit(superadmin, aksi, tenant_id, target)
  VALUES (v_sa, 'reset_password_admin', p_tenant_id, v_target);

  RETURN jsonb_build_object('ok', true, 'username', v_target, 'password_sementara', v_pass);
END $$;

REVOKE ALL ON FUNCTION danawarga_private.tenant_admin_list(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.dw_superadmin_tenant_admins(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.dw_superadmin_reset_admin_password(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dw_superadmin_tenant_admins(text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dw_superadmin_reset_admin_password(text, text, text) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;

-- Cek hasil (satu baris):
SELECT
  (SELECT count(*) FROM pg_proc WHERE proname IN ('dw_superadmin_tenant_admins', 'dw_superadmin_reset_admin_password')) AS fungsi_baru_harus_2,
  (SELECT count(*) FROM information_schema.tables WHERE table_schema = 'danawarga_private' AND table_name = 'superadmin_audit') AS tabel_audit_harus_1,
  (SELECT count(*) FROM danawarga_private.superadmin_audit) AS reset_tercatat,
  (SELECT sum(saldo) FROM public.funds) AS total_saldo_semua_dana;
