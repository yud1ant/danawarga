-- =====================================================================
-- DANAWARGA - Fase A keamanan password (A1: install)
-- Jalankan SEKALI di Supabase SQL Editor, SEBELUM aplikasi versi baru di-deploy.
--
-- Yang dilakukan:
--   1. Salin password lama ke tabel backup privat (tidak bisa diakses lewat API).
--   2. Buat tabel kredensial privat berisi HASH bcrypt (bukan teks biasa).
--   3. Isi hash dari accounts.password (+ warga lama yang belum punya akun).
--   4. Trigger: setiap ada password teks biasa yang masuk ke accounts/warga,
--      kredensial dibuat HANYA jika username itu belum punya. Password yang
--      sudah ada tidak pernah ditimpa (mencegah HP dengan cache lama
--      mengembalikan password lama, dan mencegah ambil-alih akun lewat upsert).
--   5. Fungsi server: dw_login, dw_change_password, dw_admin_set_password,
--      dw_superadmin_login (dengan batas 5x salah -> kunci 10 menit).
--   6. Password superadmin di-hash; hash tidak bisa dibaca publik lagi.
--
-- Yang TIDAK dilakukan di sini (lihat file 12-finalize):
--   - Kolom accounts.password / warga.password BELUM dikosongkan, supaya HP
--     yang masih memakai versi lama tetap bisa login selama masa transisi.
--
-- Tidak menyentuh tabel keuangan / saldo sama sekali.
-- Aman dijalankan ulang (idempotent): backup & hash yang sudah ada tidak ditimpa.
-- =====================================================================

BEGIN;

CREATE SCHEMA IF NOT EXISTS danawarga_private;
REVOKE ALL ON SCHEMA danawarga_private FROM PUBLIC, anon, authenticated;

CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- ---------------------------------------------------------------------
-- 1. Backup password lama (sekali saja; dijalankan ulang tidak menimpa)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS danawarga_private.backup_accounts_password_a1 AS
  SELECT id, username, password, now() AS backed_up_at FROM public.accounts;

CREATE TABLE IF NOT EXISTS danawarga_private.backup_warga_password_a1 AS
  SELECT id, tenant_id, hp, account_id, password, now() AS backed_up_at FROM public.warga;

CREATE TABLE IF NOT EXISTS danawarga_private.backup_super_admin_auth_a1 AS
  SELECT id, username, password_hash, now() AS backed_up_at FROM public.super_admin_auth;

-- ---------------------------------------------------------------------
-- 2. Tabel privat
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS danawarga_private.credentials (
  username      text PRIMARY KEY,
  account_id    text,
  password_hash text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS credentials_account_id_idx ON danawarga_private.credentials(account_id);

CREATE TABLE IF NOT EXISTS danawarga_private.login_attempts (
  key             text PRIMARY KEY,           -- 'u:<username>' atau 'sa:<username>'
  failed_attempts integer NOT NULL DEFAULT 0,
  locked_until    timestamptz,
  updated_at      timestamptz NOT NULL DEFAULT now()
);

-- Saklar: false = masa transisi (kolom teks biasa dibiarkan),
--         true  = password teks biasa selalu dikosongkan (diaktifkan di file finalize).
CREATE TABLE IF NOT EXISTS danawarga_private.password_settings (
  id              boolean PRIMARY KEY DEFAULT true CHECK (id),
  strip_plaintext boolean NOT NULL DEFAULT false
);
INSERT INTO danawarga_private.password_settings(id) VALUES (true) ON CONFLICT DO NOTHING;

REVOKE ALL ON ALL TABLES IN SCHEMA danawarga_private FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------
-- 3. Fungsi bantu (privat)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION danawarga_private.hash_password(p_password text, p_cost integer DEFAULT 10)
RETURNS text LANGUAGE sql VOLATILE
SET search_path = pg_catalog, extensions, public AS $$
  SELECT crypt(p_password, gen_salt('bf', p_cost));
$$;

-- bcrypt dari library JS bisa berawalan $2b$/$2y$; pgcrypto hanya kenal $2a$ (algoritmanya sama).
CREATE OR REPLACE FUNCTION danawarga_private.check_password(p_password text, p_hash text)
RETURNS boolean LANGUAGE plpgsql STABLE
SET search_path = pg_catalog, extensions, public AS $$
DECLARE v_hash text;
BEGIN
  IF p_password IS NULL OR p_hash IS NULL OR p_hash NOT LIKE '$2_$%' THEN
    RETURN false;
  END IF;
  v_hash := regexp_replace(p_hash, '^\$2[by]\$', '$2a$');
  RETURN crypt(p_password, v_hash) = v_hash;
END $$;

-- Cari kredensial: username persis dulu, lalu versi tanpa spasi di ujung.
CREATE OR REPLACE FUNCTION danawarga_private.find_credential(p_username text)
RETURNS danawarga_private.credentials LANGUAGE plpgsql STABLE
SET search_path = pg_catalog, danawarga_private AS $$
DECLARE c danawarga_private.credentials;
BEGIN
  SELECT * INTO c FROM credentials WHERE username = p_username;
  IF FOUND THEN RETURN c; END IF;
  SELECT * INTO c FROM credentials WHERE btrim(username) = btrim(coalesce(p_username, ''))
    ORDER BY username LIMIT 1;
  IF FOUND THEN RETURN c; END IF;
  RETURN NULL;
END $$;

-- Kembalikan NULL jika boleh mencoba, atau pesan jika sedang terkunci.
CREATE OR REPLACE FUNCTION danawarga_private.lock_message(p_key text)
RETURNS text LANGUAGE plpgsql STABLE
SET search_path = pg_catalog, danawarga_private AS $$
DECLARE v_until timestamptz;
BEGIN
  SELECT locked_until INTO v_until FROM login_attempts WHERE key = p_key;
  IF v_until IS NOT NULL AND v_until > now() THEN
    RETURN format('Terlalu banyak percobaan salah. Coba lagi dalam %s menit.',
                  greatest(1, ceil(extract(epoch FROM (v_until - now())) / 60)::int));
  END IF;
  RETURN NULL;
END $$;

CREATE OR REPLACE FUNCTION danawarga_private.record_attempt(p_key text, p_success boolean)
RETURNS void LANGUAGE plpgsql VOLATILE
SET search_path = pg_catalog, danawarga_private AS $$
BEGIN
  IF p_success THEN
    DELETE FROM login_attempts WHERE key = p_key;
    RETURN;
  END IF;
  INSERT INTO login_attempts(key, failed_attempts, updated_at) VALUES (p_key, 1, now())
  ON CONFLICT (key) DO UPDATE SET
    failed_attempts = CASE
      WHEN login_attempts.locked_until IS NOT NULL AND login_attempts.locked_until <= now() THEN 1
      ELSE login_attempts.failed_attempts + 1 END,
    locked_until = CASE
      WHEN login_attempts.locked_until IS NOT NULL AND login_attempts.locked_until <= now() THEN NULL
      ELSE login_attempts.locked_until END,
    updated_at = now();
  UPDATE login_attempts
     SET locked_until = now() + interval '10 minutes', failed_attempts = 0
   WHERE key = p_key AND failed_attempts >= 5;
END $$;

-- Verifikasi username+password dengan batas percobaan. Mengembalikan kredensial jika benar.
CREATE OR REPLACE FUNCTION danawarga_private.verify_user(p_username text, p_password text,
  OUT ok boolean, OUT message text, OUT cred danawarga_private.credentials)
LANGUAGE plpgsql VOLATILE
SET search_path = pg_catalog, danawarga_private AS $$
DECLARE v_key text;
BEGIN
  ok := false;
  cred := find_credential(p_username);
  v_key := 'u:' || coalesce(cred.username, btrim(coalesce(p_username, '')));
  message := lock_message(v_key);
  IF message IS NOT NULL THEN RETURN; END IF;

  IF cred.username IS NOT NULL AND check_password(p_password, cred.password_hash) THEN
    PERFORM record_attempt(v_key, true);
    -- Hash hasil migrasi (cost 8) dinaikkan ke cost 10 saat login berhasil.
    IF cred.password_hash NOT LIKE '$2_$10$%' THEN
      UPDATE credentials SET password_hash = hash_password(p_password, 10), updated_at = now()
       WHERE username = cred.username;
    END IF;
    ok := true;
    RETURN;
  END IF;

  PERFORM record_attempt(v_key, false);
  message := coalesce(lock_message(v_key), 'Username atau password salah.');
END $$;

-- ---------------------------------------------------------------------
-- 4. Migrasi hash (cost 8 supaya cepat; naik ke 10 otomatis saat login)
-- ---------------------------------------------------------------------
INSERT INTO danawarga_private.credentials(username, account_id, password_hash)
SELECT a.username, a.id, danawarga_private.hash_password(a.password, 8)
  FROM public.accounts a
 WHERE coalesce(a.username, '') <> '' AND coalesce(a.password, '') <> ''
ON CONFLICT (username) DO NOTHING;

-- Warga lama yang login lewat warga.hp tapi belum punya baris accounts.
INSERT INTO danawarga_private.credentials(username, account_id, password_hash)
SELECT DISTINCT ON (w.hp) w.hp, NULL, danawarga_private.hash_password(w.password, 8)
  FROM public.warga w
 WHERE coalesce(w.hp, '') <> '' AND coalesce(w.password, '') <> ''
   AND coalesce(w.account_id, '') = ''
   AND NOT EXISTS (SELECT 1 FROM public.accounts a WHERE a.username = w.hp)
 ORDER BY w.hp, (w.status = 'approved') DESC, (w.aktif IS NOT FALSE) DESC, w.created_at
ON CONFLICT (username) DO NOTHING;

-- ---------------------------------------------------------------------
-- 5. Trigger penangkap password teks biasa
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION danawarga_private.capture_plaintext_password()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, danawarga_private AS $$
DECLARE
  v_username text;
  v_account  text;
  v_strip    boolean;
BEGIN
  SELECT strip_plaintext INTO v_strip FROM password_settings WHERE id;
  v_strip := coalesce(v_strip, false);

  IF TG_TABLE_NAME = 'accounts' THEN
    v_username := NEW.username;
    v_account  := NEW.id;
    -- Username akun diganti: kredensial ikut pindah.
    IF TG_OP = 'UPDATE' AND NEW.username IS DISTINCT FROM OLD.username
       AND coalesce(NEW.username, '') <> ''
       AND NOT EXISTS (SELECT 1 FROM credentials WHERE username = NEW.username) THEN
      UPDATE credentials SET username = NEW.username, account_id = NEW.id, updated_at = now()
       WHERE username = OLD.username;
    END IF;
    -- Masa transisi saja: HP versi lama mengganti password lewat kolom accounts.password.
    -- Ikuti perubahan itu supaya login versi baru tetap cocok. Setelah finalize, diabaikan.
    IF TG_OP = 'UPDATE' AND NOT v_strip
       AND coalesce(NEW.password, '') <> '' AND NEW.password IS DISTINCT FROM OLD.password
       AND coalesce(v_username, '') <> '' THEN
      INSERT INTO credentials(username, account_id, password_hash)
      VALUES (v_username, v_account, hash_password(NEW.password, 10))
      ON CONFLICT (username) DO UPDATE
        SET password_hash = EXCLUDED.password_hash, updated_at = now();
    END IF;
  ELSE
    v_username := NEW.hp;
    v_account  := NEW.account_id;
    -- Warga yang terhubung ke akun: password diatur lewat akunnya, bukan dari baris warga.
    IF coalesce(v_account, '') <> ''
       AND (EXISTS (SELECT 1 FROM credentials WHERE account_id = v_account)
            OR EXISTS (SELECT 1 FROM public.accounts WHERE id = v_account)) THEN
      v_username := NULL;
    END IF;
  END IF;

  IF coalesce(NEW.password, '') <> '' AND coalesce(v_username, '') <> '' THEN
    IF NOT EXISTS (SELECT 1 FROM credentials WHERE username = v_username) THEN
      INSERT INTO credentials(username, account_id, password_hash)
      VALUES (v_username, nullif(v_account, ''), hash_password(NEW.password, 10))
      ON CONFLICT (username) DO NOTHING;
    ELSIF coalesce(v_account, '') <> '' THEN
      UPDATE credentials SET account_id = v_account
       WHERE username = v_username AND account_id IS NULL;
    END IF;
  END IF;

  IF v_strip THEN
    NEW.password := NULL;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS aa_capture_plaintext_password ON public.accounts;
CREATE TRIGGER aa_capture_plaintext_password
  BEFORE INSERT OR UPDATE ON public.accounts
  FOR EACH ROW EXECUTE FUNCTION danawarga_private.capture_plaintext_password();

DROP TRIGGER IF EXISTS aa_capture_plaintext_password ON public.warga;
CREATE TRIGGER aa_capture_plaintext_password
  BEFORE INSERT OR UPDATE ON public.warga
  FOR EACH ROW EXECUTE FUNCTION danawarga_private.capture_plaintext_password();

-- ---------------------------------------------------------------------
-- 6. Fungsi yang dipanggil aplikasi (RPC)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.dw_login(p_username text, p_password text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, danawarga_private AS $$
DECLARE v record;
BEGIN
  SELECT * INTO v FROM verify_user(p_username, p_password);
  IF NOT v.ok THEN
    RETURN jsonb_build_object('ok', false, 'error', v.message);
  END IF;
  RETURN jsonb_build_object('ok', true, 'username', (v.cred).username, 'account_id', (v.cred).account_id);
END $$;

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
  UPDATE credentials SET password_hash = hash_password(p_new_password, 10), updated_at = now()
   WHERE username = (v.cred).username;
  RETURN jsonb_build_object('ok', true);
END $$;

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

  SELECT * INTO v FROM verify_user(p_admin_username, p_admin_password);
  IF NOT v.ok THEN
    RETURN jsonb_build_object('ok', false, 'error',
      CASE WHEN v.message LIKE 'Terlalu banyak%' THEN v.message ELSE 'Password admin salah.' END);
  END IF;
  v_admin := (v.cred).username;

  -- Pemanggil harus admin aktif di komunitas ini.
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

  -- Target harus anggota komunitas ini.
  IF NOT (
    EXISTS (SELECT 1 FROM warga w WHERE w.tenant_id = p_tenant_id AND w.hp = v_target)
    OR EXISTS (SELECT 1 FROM memberships m JOIN accounts a ON a.id = m.account_id
                WHERE m.tenant_id = p_tenant_id AND a.username = v_target)
  ) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Warga tidak ditemukan di komunitas ini.');
  END IF;

  INSERT INTO credentials(username, account_id, password_hash)
  VALUES (v_target, (SELECT id FROM accounts WHERE username = v_target), hash_password(p_new_password, 10))
  ON CONFLICT (username) DO UPDATE
    SET password_hash = EXCLUDED.password_hash,
        account_id    = coalesce(credentials.account_id, EXCLUDED.account_id),
        updated_at    = now();
  DELETE FROM login_attempts WHERE key = 'u:' || v_target;
  RETURN jsonb_build_object('ok', true);
END $$;

CREATE OR REPLACE FUNCTION public.dw_superadmin_login(p_username text, p_password text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, danawarga_private AS $$
DECLARE
  v_key text := 'sa:' || btrim(coalesce(p_username, ''));
  v_msg text;
  s     record;
BEGIN
  v_msg := lock_message(v_key);
  IF v_msg IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'error', v_msg); END IF;

  SELECT id, username, password_hash INTO s FROM super_admin_auth
   WHERE username = btrim(coalesce(p_username, '')) AND aktif IS TRUE;
  IF FOUND AND check_password(p_password, s.password_hash) THEN
    PERFORM record_attempt(v_key, true);
    RETURN jsonb_build_object('ok', true, 'id', s.id, 'username', s.username);
  END IF;

  PERFORM record_attempt(v_key, false);
  RETURN jsonb_build_object('ok', false, 'error', coalesce(lock_message(v_key), 'Username atau password salah.'));
END $$;

-- Password superadmin yang masih teks biasa di-hash (password tetap sama).
UPDATE public.super_admin_auth
   SET password_hash = danawarga_private.hash_password(password_hash, 10)
 WHERE password_hash IS NOT NULL AND password_hash NOT LIKE '$2_$%';

-- Hash superadmin tidak boleh dibaca publik lagi.
DROP POLICY IF EXISTS "Allow read for login" ON public.super_admin_auth;
ALTER TABLE public.super_admin_auth ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.super_admin_auth FROM anon, authenticated;

-- ---------------------------------------------------------------------
-- 7. Hak akses
-- ---------------------------------------------------------------------
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA danawarga_private FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.dw_login(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.dw_change_password(text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.dw_admin_set_password(text, text, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.dw_superadmin_login(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dw_login(text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dw_change_password(text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dw_admin_set_password(text, text, text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dw_superadmin_login(text, text) TO anon, authenticated;

-- ---------------------------------------------------------------------
-- 8. Pemeriksaan akhir: batalkan semuanya jika ada akun yang tidak punya hash
-- ---------------------------------------------------------------------
DO $$
DECLARE v_missing integer;
BEGIN
  SELECT count(*) INTO v_missing FROM public.accounts a
   WHERE coalesce(a.password, '') <> ''
     AND NOT EXISTS (SELECT 1 FROM danawarga_private.credentials c WHERE c.username = a.username);
  IF v_missing > 0 THEN
    RAISE EXCEPTION 'Ada % akun tanpa hash. Tidak ada yang diubah.', v_missing;
  END IF;
  IF EXISTS (SELECT 1 FROM public.super_admin_auth WHERE password_hash NOT LIKE '$2_$%') THEN
    RAISE EXCEPTION 'Password superadmin belum ter-hash. Tidak ada yang diubah.';
  END IF;
END $$;

COMMIT;

-- Ringkasan (boleh dijalankan terpisah kapan saja):
-- SELECT
--   (SELECT count(*) FROM danawarga_private.credentials)                    AS jumlah_hash,
--   (SELECT count(*) FROM public.accounts)                                  AS jumlah_akun,
--   (SELECT count(*) FROM danawarga_private.backup_accounts_password_a1)    AS backup_akun,
--   (SELECT strip_plaintext FROM danawarga_private.password_settings)       AS sudah_finalize;
