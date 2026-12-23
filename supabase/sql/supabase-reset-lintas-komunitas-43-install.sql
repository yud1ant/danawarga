-- =====================================================================
-- SQL 43: password pengurus tidak bisa diatur ulang admin komunitas lain
-- =====================================================================
-- Satu akun dipakai di semua komunitasnya. Dulu admin komunitas A bisa mengganti password
-- anggotanya yang ternyata admin di komunitas B, lalu masuk ke B sebagai admin.
-- Setelah ini:
--   - warga biasa tetap bisa diatur ulang oleh admin komunitasnya, seperti sekarang;
--   - akun yang menjadi pengurus aktif di komunitas lain diarahkan ke superadmin.
-- Tidak mengubah saldo, transaksi, data warga, atau password siapa pun.
-- Batal: jalankan supabase-reset-lintas-komunitas-43-rollback.sql.
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $cek$
DECLARE v_a text; v_b text;
BEGIN
  SELECT md5(replace(prosrc, chr(13), '')) INTO v_a FROM pg_proc WHERE oid = 'public.dw_admin_set_password(text,text,text,text,text)'::regprocedure;
  SELECT md5(replace(prosrc, chr(13), '')) INTO v_b FROM pg_proc WHERE oid = 'danawarga_private.tenant_admin_list(text)'::regprocedure;
  IF v_a NOT IN ('e4897fef805c3d863dbba4adb622118c', '4e075cd386b1f751f1d53bdebea74f08') OR v_b NOT IN ('827598c587e3234d41dea6e63bfe7989', 'daf5f2a692ea95134bf6f39bb9061031') THEN
    RAISE EXCEPTION 'Fungsi di server berbeda dari yang diperiksa. Tidak ada yang diubah.';
  END IF;
END $cek$;

-- Komunitas tempat sebuah username menjadi pengurus aktif.
CREATE OR REPLACE FUNCTION danawarga_private.pengurus_akun(p_username text)
RETURNS TABLE (tenant_id text, admin boolean)
LANGUAGE sql STABLE
SET search_path = pg_catalog, public AS $$
  SELECT x.tenant_id, bool_or('admin' = ANY(x.roles))
    FROM (
      SELECT w.tenant_id::text AS tenant_id, w.roles::text[] AS roles
        FROM warga w
       WHERE btrim(w.hp) = btrim(p_username) AND w.aktif IS NOT FALSE
         AND coalesce(w.status, 'approved') NOT IN ('pending', 'pending_join', 'rejected', 'ditolak')
      UNION ALL
      SELECT m.tenant_id::text, m.roles::text[]
        FROM memberships m JOIN accounts a ON a.id = m.account_id
       WHERE btrim(a.username) = btrim(p_username) AND m.aktif IS NOT FALSE
         AND coalesce(m.status, 'approved') NOT IN ('pending', 'pending_join', 'rejected', 'ditolak')
    ) x
   WHERE x.tenant_id IS NOT NULL
     AND x.roles && ARRAY['admin', 'bendahara', 'koordinator', 'kolektor']
   GROUP BY x.tenant_id;
$$;
REVOKE ALL ON FUNCTION danawarga_private.pengurus_akun(text) FROM PUBLIC, anon, authenticated;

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

  -- Password akun berlaku di semua komunitasnya. Pengurus di komunitas lain tidak bisa
  -- diatur ulang dari sini, kecuali akun sendiri atau admin yang juga admin di sana.
  IF v_target <> v_admin AND EXISTS (
    SELECT 1 FROM pengurus_akun(v_target) p
     WHERE p.tenant_id <> p_tenant_id
       AND NOT EXISTS (SELECT 1 FROM pengurus_akun(v_admin) s
                        WHERE s.tenant_id = p.tenant_id AND s.admin)
  ) THEN
    RETURN jsonb_build_object('ok', false, 'perlu_superadmin', true, 'error',
      'Akun ini juga pengurus di komunitas lain, jadi passwordnya tidak bisa diatur ulang dari sini. Minta superadmin DANAWARGA untuk mengatur ulang.');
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

-- Daftar reset di dashboard superadmin: admin, ditambah pengurus lintas komunitas.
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
      UNION ALL
      -- Pengurus di dua komunitas atau lebih: hanya superadmin yang bisa mengatur ulang.
      SELECT q.username, q.nama, 3
        FROM (SELECT btrim(w3.hp) AS username, w3.nama FROM warga w3
               WHERE w3.tenant_id = p_tenant_id AND coalesce(btrim(w3.hp), '') <> ''
              UNION
              SELECT btrim(a3.username), a3.nama FROM memberships m3 JOIN accounts a3 ON a3.id = m3.account_id
               WHERE m3.tenant_id = p_tenant_id AND coalesce(btrim(a3.username), '') <> '') q
       WHERE EXISTS (SELECT 1 FROM pengurus_akun(q.username) p WHERE p.tenant_id = p_tenant_id)
         AND EXISTS (SELECT 1 FROM pengurus_akun(q.username) p WHERE p.tenant_id <> p_tenant_id)
    ) x
   ORDER BY x.username, x.prio;
$$;

COMMIT;

-- Cek hasil (satu baris):
SELECT
  (SELECT count(*) FROM pg_proc WHERE proname = 'dw_admin_set_password' AND prosrc LIKE '%perlu_superadmin%') AS pengaman_harus_1,
  has_function_privilege('anon', 'public.dw_admin_set_password(text,text,text,text,text)', 'EXECUTE') AS admin_masih_bisa_harus_true,
  has_function_privilege('anon', 'danawarga_private.pengurus_akun(text)', 'EXECUTE') AS fungsi_dalam_publik_harus_false,
  (SELECT count(*) FROM public.transaksi) AS jumlah_transaksi,
  (SELECT sum(saldo) FROM public.funds) AS total_saldo_semua_dana;
