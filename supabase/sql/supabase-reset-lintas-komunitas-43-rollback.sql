-- Rollback SQL 43: kembali ke aturan SQL 14 dan 35. Tidak mengubah saldo/transaksi/password.
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE OR REPLACE FUNCTION public.dw_admin_set_password(
  p_admin_username text, p_admin_password text, p_tenant_id text,
  p_target_username text, p_new_password text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, danawarga_private AS $$
DECLARE
  v        record;
  v_admin  text;
  v_target text := btrim(coalesce(p_target_username, ''));
BEGIN
  IF length(btrim(coalesce(p_new_password, ''))) < 6 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Password baru minimal 6 karakter.');
  END IF;
  IF v_target = '' OR coalesce(p_tenant_id, '') = '' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Data warga tidak lengkap.');
  END IF;
  IF password_weakness(p_new_password, v_target) IS NOT NULL THEN
    RETURN jsonb_build_object('ok', false, 'error',
      'Password baru terlalu mudah ditebak (misalnya 123456, angka berurutan, atau sama dengan username). Pilih password lain.');
  END IF;

  SELECT * INTO v FROM verify_user(p_admin_username, p_admin_password);
  IF NOT v.ok THEN
    RETURN jsonb_build_object('ok', false, 'error',
      CASE WHEN v.message LIKE 'Terlalu banyak%' THEN v.message ELSE 'Password admin salah.' END);
  END IF;
  v_admin := (v.cred).username;

  IF NOT (
    EXISTS (SELECT 1 FROM memberships m JOIN accounts a ON a.id = m.account_id
             WHERE a.username = v_admin AND m.tenant_id = p_tenant_id
               AND 'admin' = ANY(m.roles) AND m.aktif IS NOT FALSE
               AND coalesce(m.status, 'approved') NOT IN ('pending', 'pending_join', 'rejected', 'ditolak'))
    OR EXISTS (SELECT 1 FROM warga w
             WHERE w.hp = v_admin AND w.tenant_id = p_tenant_id
               AND 'admin' = ANY(w.roles) AND w.aktif IS NOT FALSE
               AND coalesce(w.status, 'approved') NOT IN ('pending', 'pending_join', 'rejected', 'ditolak'))
  ) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Hanya admin komunitas ini yang bisa mengatur ulang password.');
  END IF;

  IF NOT (
    EXISTS (SELECT 1 FROM warga w WHERE w.tenant_id = p_tenant_id AND w.hp = v_target)
    OR EXISTS (SELECT 1 FROM memberships m JOIN accounts a ON a.id = m.account_id
                WHERE m.tenant_id = p_tenant_id AND a.username = v_target)
  ) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Warga tidak ditemukan di komunitas ini.');
  END IF;

  INSERT INTO credentials(username, account_id, password_hash, password_changed_at)
  VALUES (v_target, (SELECT id FROM accounts WHERE username = v_target), hash_password(p_new_password, 10), NULL)
  ON CONFLICT (username) DO UPDATE
    SET password_hash       = EXCLUDED.password_hash,
        account_id          = coalesce(credentials.account_id, EXCLUDED.account_id),
        password_changed_at = NULL,
        updated_at          = now();
  DELETE FROM login_attempts WHERE key = 'u:' || v_target;
  RETURN jsonb_build_object('ok', true);
END $$;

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

DROP FUNCTION IF EXISTS danawarga_private.pengurus_akun(text);
COMMIT;

SELECT
  (SELECT count(*) FROM pg_proc WHERE proname = 'dw_admin_set_password' AND prosrc LIKE '%perlu_superadmin%') AS pengaman_harus_0,
  (SELECT count(*) FROM pg_proc WHERE proname = 'pengurus_akun') AS fungsi_harus_0;
