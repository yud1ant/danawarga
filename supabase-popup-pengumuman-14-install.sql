-- =====================================================================
-- DANAWARGA - Pengingat ganti password + pengumuman global (file 14: install)
-- Syarat: file 12 (keamanan password) dan file 13 (sesi superadmin) sudah jalan.
--
-- Yang dilakukan:
--   1. Kolom password_changed_at di kredensial privat (kosong = belum pernah
--      ganti sejak pembaruan keamanan).
--   2. Password baru (ganti sendiri / reset admin) DITOLAK jika terlalu mudah
--      ditebak: 123456 dan sejenisnya, sama dengan username, satu karakter
--      diulang, kurang dari 6 karakter.
--   3. dw_login (hanya saat password benar) memberi tahu apakah pengguna perlu
--      diingatkan ganti password, beserta alasannya. Tidak membocorkan apa pun
--      kepada yang password-nya salah.
--   4. Saklar pengingat (AKTIF/MATI) yang diatur superadmin.
--   5. Pengumuman global superadmin: disimpan di satu tabel privat, dibaca
--      aplikasi lewat dw_platform_info(). Bisa ditarik kembali kapan saja.
--
-- Tidak menyentuh tabel keuangan / saldo. Aman dijalankan ulang.
-- =====================================================================

BEGIN;

DO $$
BEGIN
  IF to_regclass('danawarga_private.credentials') IS NULL
     OR to_regclass('danawarga_private.superadmin_sessions') IS NULL THEN
    RAISE EXCEPTION 'Jalankan file 12 dan 13 dulu. Tidak ada yang diubah.';
  END IF;
END $$;

-- ---------------------------------------------------------------------
-- 1. Data privat baru
-- ---------------------------------------------------------------------
ALTER TABLE danawarga_private.credentials ADD COLUMN IF NOT EXISTS password_changed_at timestamptz;

ALTER TABLE danawarga_private.password_settings
  ADD COLUMN IF NOT EXISTS reminder_enabled boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS danawarga_private.platform_announcements (
  id         text PRIMARY KEY,
  judul      text NOT NULL,
  pesan      text NOT NULL,
  tipe       text NOT NULL DEFAULT 'info',
  target     text NOT NULL DEFAULT 'all',
  aktif      boolean NOT NULL DEFAULT true,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  withdrawn_at timestamptz
);
REVOKE ALL ON ALL TABLES IN SCHEMA danawarga_private FROM PUBLIC, anon, authenticated;

-- Akun yang password-nya sudah berbeda dari backup A1 = sudah pernah ganti.
UPDATE danawarga_private.credentials c
   SET password_changed_at = c.updated_at
  FROM danawarga_private.backup_accounts_password_a1 b
  JOIN public.accounts a ON a.id = b.id
 WHERE c.username = a.username
   AND c.password_changed_at IS NULL
   AND coalesce(b.password, '') <> ''
   AND NOT danawarga_private.check_password(b.password, c.password_hash);

-- ---------------------------------------------------------------------
-- 2. Penilaian password (privat)
--    NULL = cukup kuat; 'default' = 123456; 'lemah' = mudah ditebak.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION danawarga_private.password_weakness(p_password text, p_username text)
RETURNS text LANGUAGE plpgsql IMMUTABLE
SET search_path = pg_catalog AS $$
DECLARE v text := coalesce(p_password, '');
BEGIN
  IF v = '123456' THEN RETURN 'default'; END IF;
  IF length(btrim(v)) < 6
     OR lower(btrim(v)) = lower(btrim(coalesce(p_username, '')))
     OR v ~ '^(.)\1*$'
     OR lower(v) IN ('1234567', '12345678', '123456789', '1234567890', '123123', '654321',
                     '111111', '000000', '121212', '112233', 'abcdef', 'abc123', 'qwerty',
                     'password', 'password1', 'admin123', 'admin', 'danawarga', 'bismillah', 'iloveyou')
  THEN
    RETURN 'lemah';
  END IF;
  RETURN NULL;
END $$;

-- ---------------------------------------------------------------------
-- 3. Login: tambah status pengingat (hanya jika password benar)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.dw_login(p_username text, p_password text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, danawarga_private AS $$
DECLARE
  v        record;
  v_reason text;
  v_on     boolean;
BEGIN
  SELECT * INTO v FROM verify_user(p_username, p_password);
  IF NOT v.ok THEN
    RETURN jsonb_build_object('ok', false, 'error', v.message);
  END IF;

  SELECT reminder_enabled INTO v_on FROM password_settings WHERE id;
  v_reason := password_weakness(p_password, (v.cred).username);
  IF v_reason IS NULL AND (SELECT password_changed_at FROM credentials WHERE username = (v.cred).username) IS NULL THEN
    v_reason := 'belum_diganti';
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'username', (v.cred).username,
    'account_id', (v.cred).account_id,
    'pengingat_aktif', coalesce(v_on, false),
    'perlu_ganti_password', coalesce(v_on, false) AND v_reason IS NOT NULL,
    'alasan', v_reason);
END $$;

-- ---------------------------------------------------------------------
-- 4. Ganti password sendiri: tolak password lemah, catat waktu ganti
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.dw_change_password(p_username text, p_old_password text, p_new_password text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, danawarga_private AS $$
DECLARE v record;
BEGIN
  IF length(btrim(coalesce(p_new_password, ''))) < 6 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Password baru minimal 6 karakter.');
  END IF;
  SELECT * INTO v FROM verify_user(p_username, p_old_password);
  IF NOT v.ok THEN
    RETURN jsonb_build_object('ok', false, 'error',
      CASE WHEN v.message LIKE 'Terlalu banyak%' THEN v.message ELSE 'Password lama salah.' END);
  END IF;
  IF password_weakness(p_new_password, (v.cred).username) IS NOT NULL THEN
    RETURN jsonb_build_object('ok', false, 'error',
      'Password baru terlalu mudah ditebak (misalnya 123456, angka berurutan, atau sama dengan username). Pilih password lain.');
  END IF;
  IF check_password(p_new_password, (v.cred).password_hash) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Password baru harus berbeda dari password lama.');
  END IF;
  UPDATE credentials
     SET password_hash = hash_password(p_new_password, 10), password_changed_at = now(), updated_at = now()
   WHERE username = (v.cred).username;
  RETURN jsonb_build_object('ok', true);
END $$;

-- ---------------------------------------------------------------------
-- 5. Reset oleh admin: tolak password lemah; warga diingatkan ganti sendiri
-- ---------------------------------------------------------------------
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

-- ---------------------------------------------------------------------
-- 6. Info platform untuk aplikasi (publik; isinya memang untuk semua pengguna)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.dw_platform_info()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, danawarga_private AS $$
  SELECT jsonb_build_object(
    'ok', true,
    'pengingat_password', coalesce((SELECT reminder_enabled FROM password_settings WHERE id), false),
    'pengumuman', coalesce((
      SELECT jsonb_agg(jsonb_build_object('id', id, 'judul', judul, 'pesan', pesan, 'tipe', tipe,
                                          'target', target, 'created_at', created_at)
                       ORDER BY created_at DESC)
        FROM (SELECT * FROM platform_announcements WHERE aktif ORDER BY created_at DESC LIMIT 5) a
    ), '[]'::jsonb));
$$;

-- ---------------------------------------------------------------------
-- 7. Fungsi superadmin (wajib token sesi dari file 13)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.dw_superadmin_set_password_reminder(p_token text, p_enabled boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, danawarga_private AS $$
BEGIN
  IF superadmin_from_token(p_token) IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'unauthorized', true, 'error', 'Sesi superadmin tidak sah atau sudah habis. Silakan login lagi.');
  END IF;
  UPDATE password_settings SET reminder_enabled = coalesce(p_enabled, false) WHERE id;
  RETURN jsonb_build_object('ok', true, 'pengingat_password', coalesce(p_enabled, false));
END $$;

CREATE OR REPLACE FUNCTION public.dw_superadmin_announcements(p_token text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, danawarga_private AS $$
BEGIN
  IF superadmin_from_token(p_token) IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'unauthorized', true, 'error', 'Sesi superadmin tidak sah atau sudah habis. Silakan login lagi.');
  END IF;
  RETURN jsonb_build_object(
    'ok', true,
    'pengingat_password', coalesce((SELECT reminder_enabled FROM password_settings WHERE id), false),
    'pengumuman', coalesce((
      SELECT jsonb_agg(to_jsonb(a) ORDER BY a.created_at DESC)
        FROM (SELECT id, judul, pesan, tipe, target, aktif, created_by, created_at, withdrawn_at
                FROM platform_announcements ORDER BY created_at DESC LIMIT 50) a
    ), '[]'::jsonb));
END $$;

CREATE OR REPLACE FUNCTION public.dw_superadmin_announce(
  p_token text, p_judul text, p_pesan text, p_tipe text, p_target text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, extensions, public, danawarga_private AS $$
DECLARE
  v_admin text := superadmin_from_token(p_token);
  v_id    text;
BEGIN
  IF v_admin IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'unauthorized', true, 'error', 'Sesi superadmin tidak sah atau sudah habis. Silakan login lagi.');
  END IF;
  IF length(btrim(coalesce(p_judul, ''))) = 0 OR length(btrim(coalesce(p_pesan, ''))) = 0 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Judul dan pesan wajib diisi.');
  END IF;
  IF length(p_judul) > 120 OR length(p_pesan) > 1000 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Judul maksimal 120 karakter dan pesan maksimal 1000 karakter.');
  END IF;
  IF coalesce(p_tipe, '') NOT IN ('info', 'warning', 'success') OR coalesce(p_target, '') NOT IN ('all', 'admin_only') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Tipe atau target pengumuman tidak dikenal.');
  END IF;
  v_id := 'global_' || encode(gen_random_bytes(8), 'hex');
  INSERT INTO platform_announcements(id, judul, pesan, tipe, target, created_by)
  VALUES (v_id, btrim(p_judul), btrim(p_pesan), p_tipe, p_target, v_admin);
  RETURN jsonb_build_object('ok', true, 'id', v_id);
END $$;

CREATE OR REPLACE FUNCTION public.dw_superadmin_withdraw_announcement(p_token text, p_id text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, danawarga_private AS $$
BEGIN
  IF superadmin_from_token(p_token) IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'unauthorized', true, 'error', 'Sesi superadmin tidak sah atau sudah habis. Silakan login lagi.');
  END IF;
  UPDATE platform_announcements SET aktif = false, withdrawn_at = now() WHERE id = p_id AND aktif;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Pengumuman tidak ditemukan atau sudah ditarik.');
  END IF;
  RETURN jsonb_build_object('ok', true);
END $$;

-- ---------------------------------------------------------------------
-- 8. Hak akses
-- ---------------------------------------------------------------------
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA danawarga_private FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.dw_platform_info() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.dw_superadmin_set_password_reminder(text, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.dw_superadmin_announcements(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.dw_superadmin_announce(text, text, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.dw_superadmin_withdraw_announcement(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dw_platform_info() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dw_superadmin_set_password_reminder(text, boolean) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dw_superadmin_announcements(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dw_superadmin_announce(text, text, text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dw_superadmin_withdraw_announcement(text, text) TO anon, authenticated;
-- dw_login / dw_change_password / dw_admin_set_password: hak akses dari file 12 tetap berlaku
-- (CREATE OR REPLACE tidak mengubah GRANT yang sudah ada).

COMMIT;
