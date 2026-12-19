-- SQL 24: Fase B Tahap 2C, pendaftaran lewat loket server (19 Des 2026)
--
-- Empat fungsi (SECURITY DEFINER) untuk halaman undangan dan daftar komunitas:
--   dw_join_info            info link undangan: nama komunitas, logo, nama pengundang, isian
--                           tambahan. TANPA nomor HP, alamat, atau daftar warga.
--   dw_join                 daftar warga baru lewat link undangan, sekaligus dalam satu transaksi.
--   dw_join_existing        gabung komunitas lain dengan akun yang sudah ada (kartu identitas
--                           atau password).
--   dw_register_community   daftar komunitas baru, sekaligus dalam satu transaksi. Dompet baru
--                           selalu saldo 0.
--
-- Tidak mengubah atau menghapus data yang sudah ada, dan tidak menyentuh saldo. Halaman versi
-- lama tetap jalan (tabel belum ditutup). Rollback: supabase-keamanan-tahap2c-24-rollback.sql.
-- Aman dijalankan ulang.

BEGIN;
SET LOCAL lock_timeout = '5s';

-- ── Pembantu ──────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION danawarga_private.reg_uid()
RETURNS text LANGUAGE sql VOLATILE SET search_path = pg_catalog AS $$
  SELECT substr(replace(gen_random_uuid()::text, '-', ''), 1, 14)
$$;

-- Pengundang sah: warga aktif di tenant itu.
CREATE OR REPLACE FUNCTION danawarga_private.reg_referrer(p_tenant text, p_ref text)
RETURNS public.warga LANGUAGE sql STABLE SET search_path = pg_catalog, public AS $$
  SELECT w.* FROM public.warga w
   WHERE w.id = btrim(coalesce(p_ref, '')) AND w.tenant_id = btrim(coalesce(p_tenant, ''))
     AND coalesce(w.aktif, true) AND coalesce(w.status, 'approved') NOT IN ('pending_join', 'pending', 'rejected', 'ditolak')
   LIMIT 1
$$;

CREATE OR REPLACE FUNCTION danawarga_private.reg_fail(p_error text, p_code text DEFAULT NULL)
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$
  SELECT jsonb_strip_nulls(jsonb_build_object('ok', false, 'error', p_error, 'code', p_code))
$$;

-- Akun dari kartu identitas; bila tidak ada kartu, dari username + password.
-- Mengembalikan account_id, atau NULL dengan pesan di p_msg.
CREATE OR REPLACE FUNCTION danawarga_private.reg_prove_account(p_username text, p_password text, OUT account_id text, OUT msg text)
RETURNS record LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog, public, danawarga_private AS $$
DECLARE v record;
BEGIN
  account_id := danawarga_rls.dw_account_id();
  IF account_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM public.accounts a WHERE a.id = account_id) THEN
      account_id := NULL; msg := 'Akun tidak ditemukan. Silakan keluar lalu masuk lagi.';
    END IF;
    RETURN;
  END IF;
  IF coalesce(p_password, '') = '' THEN
    msg := 'Masukkan password akun Anda untuk melanjutkan.'; RETURN;
  END IF;
  SELECT * INTO v FROM verify_user(p_username, p_password);
  IF NOT v.ok THEN
    msg := CASE WHEN v.message LIKE 'Terlalu banyak%' THEN v.message ELSE 'Password salah.' END; RETURN;
  END IF;
  account_id := coalesce(nullif((v.cred).account_id, ''),
                         (SELECT a.id FROM public.accounts a WHERE a.username = (v.cred).username LIMIT 1));
  IF account_id IS NULL THEN msg := 'Akun tidak ditemukan.'; END IF;
END $$;

-- ── 1. Info link undangan ─────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.dw_join_info(p_tenant text, p_ref text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, danawarga_private AS $$
DECLARE
  k public.komunitas;
  r public.warga;
  v_nama text;
  v_fields jsonb;
BEGIN
  SELECT * INTO k FROM public.komunitas WHERE id = btrim(coalesce(p_tenant, ''));
  r := reg_referrer(p_tenant, p_ref);
  IF k.id IS NULL OR r.id IS NULL THEN
    RETURN reg_fail('Link undangan tidak valid atau pengundang tidak ditemukan.');
  END IF;

  SELECT nullif(s.nama_komunitas, ''),
         coalesce((SELECT jsonb_agg(f) FROM jsonb_array_elements(
                     CASE WHEN jsonb_typeof(s.custom_fields) = 'array' THEN s.custom_fields ELSE '[]'::jsonb END) f
                    WHERE lower(coalesce(f ->> 'id', '') || ' ' || coalesce(f ->> 'label', '')) NOT LIKE '%nik%'),
                  '[]'::jsonb)
    INTO v_nama, v_fields
    FROM public.settings s WHERE s.tenant_id = k.id;

  RETURN jsonb_build_object(
    'ok', true,
    'tenant_id', k.id,
    'nama_komunitas', coalesce(v_nama, k.nama),
    'logo_url', coalesce(k.logo_url, ''),
    'pengundang', jsonb_build_object('id', r.id, 'nama', r.nama),
    'custom_fields', coalesce(v_fields, '[]'::jsonb));
END $$;

-- ── 2. Daftar warga baru lewat link undangan ──────────────────────────────

CREATE OR REPLACE FUNCTION public.dw_join(
  p_tenant text, p_ref text, p_nama text, p_username text, p_no_hp text, p_password text,
  p_custom_values jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = pg_catalog, public, danawarga_private AS $$
DECLARE
  v_tenant text := btrim(coalesce(p_tenant, ''));
  v_nama   text := btrim(coalesce(p_nama, ''));
  v_user   text := btrim(coalesce(p_username, ''));
  v_hp     text := btrim(coalesce(p_no_hp, ''));
  v_cv     jsonb := CASE WHEN jsonb_typeof(p_custom_values) = 'object' THEN p_custom_values ELSE '{}'::jsonb END;
  r        public.warga;
  v_acc    text := 'acc_' || reg_uid();
  v_wid    text := reg_uid();
BEGIN
  IF v_nama = '' OR v_user = '' OR v_hp = '' OR coalesce(p_password, '') = '' THEN
    RETURN reg_fail('Mohon lengkapi semua data.');
  END IF;
  IF length(v_nama) > 100 OR length(v_user) > 50 OR length(v_hp) > 30 OR length(v_cv::text) > 10000 THEN
    RETURN reg_fail('Isian terlalu panjang.');
  END IF;
  r := reg_referrer(v_tenant, p_ref);
  IF r.id IS NULL THEN
    RETURN reg_fail('Link undangan tidak valid atau pengundang tidak ditemukan.');
  END IF;
  IF password_weakness(p_password, v_user) IS NOT NULL THEN
    RETURN reg_fail('Password terlalu mudah ditebak.', 'weak_password');
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('dw_reg_tenant:' || v_tenant));
  PERFORM pg_advisory_xact_lock(hashtext('dw_reg_user:' || lower(v_user)));

  IF (SELECT count(*) FROM public.warga
       WHERE tenant_id = v_tenant AND status = 'pending_join' AND created_at > now() - interval '1 hour') >= 30 THEN
    RETURN reg_fail('Terlalu banyak pendaftaran baru di komunitas ini. Coba lagi sekitar 1 jam lagi.');
  END IF;
  IF EXISTS (SELECT 1 FROM public.warga WHERE tenant_id = v_tenant AND hp = v_user) THEN
    RETURN reg_fail('Username sudah terdaftar. Silakan gunakan username lain.');
  END IF;
  IF EXISTS (SELECT 1 FROM public.warga WHERE tenant_id = v_tenant AND (hp = v_hp OR hp2 = v_hp)) THEN
    RETURN reg_fail('No HP sudah terdaftar. Jika ini akun Anda, silakan hubungi admin/pengurus.');
  END IF;
  IF EXISTS (SELECT 1 FROM public.accounts WHERE btrim(username) = v_user)
     OR (find_credential(v_user)).username IS NOT NULL THEN
    RETURN reg_fail('Username ini sudah terdaftar. Silakan login terlebih dahulu.');
  END IF;

  INSERT INTO public.accounts (id, username, nama, no_hp) VALUES (v_acc, v_user, v_nama, v_hp);
  INSERT INTO credentials (username, account_id, password_hash, password_changed_at)
  VALUES (v_user, v_acc, hash_password(p_password, 10), now());
  INSERT INTO public.warga (id, tenant_id, account_id, nama, hp, hp2, alamat, roles, penabung_external,
                            source, status, aktif, custom_values)
  VALUES (v_wid, v_tenant, v_acc, v_nama, v_user, v_hp, '', '{warga}', false,
          'Diundang oleh ' || r.nama, 'pending_join', false, v_cv);
  INSERT INTO public.memberships (id, account_id, tenant_id, warga_id, roles, status, aktif, invited_by_warga_id, joined_at)
  VALUES ('mem_' || reg_uid(), v_acc, v_tenant, v_wid, '{warga}', 'pending_join', false, r.id, now());
  INSERT INTO public.admin_notifs (id, judul, waktu, tenant_id)
  VALUES (reg_uid(), format('Permintaan Anggota Baru: %s (Diundang oleh: %s)', v_nama, r.nama), now(), v_tenant);

  RETURN jsonb_build_object('ok', true);
EXCEPTION WHEN unique_violation THEN
  RETURN reg_fail('Username ini sudah terdaftar. Silakan login terlebih dahulu.');
END $$;

-- ── 3. Gabung komunitas lain dengan akun yang sudah ada ───────────────────

CREATE OR REPLACE FUNCTION public.dw_join_existing(p_tenant text, p_ref text, p_username text, p_password text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = pg_catalog, public, danawarga_private AS $$
DECLARE
  v_tenant text := btrim(coalesce(p_tenant, ''));
  v_proof  record;
  a        public.accounts;
  r        public.warga;
  v_wid    text;
  v_mem    public.memberships;
BEGIN
  r := reg_referrer(v_tenant, p_ref);
  IF r.id IS NULL THEN
    RETURN reg_fail('Link undangan tidak valid atau pengundang tidak ditemukan.');
  END IF;
  SELECT * INTO v_proof FROM reg_prove_account(p_username, p_password);
  IF v_proof.account_id IS NULL THEN
    RETURN reg_fail(v_proof.msg, 'need_password');
  END IF;
  SELECT * INTO a FROM public.accounts WHERE id = v_proof.account_id;

  PERFORM pg_advisory_xact_lock(hashtext('dw_reg_tenant:' || v_tenant));

  IF EXISTS (SELECT 1 FROM public.warga w WHERE w.tenant_id = v_tenant
              AND (w.account_id = a.id OR w.hp = a.username) AND w.status = 'pending_join')
     OR EXISTS (SELECT 1 FROM public.memberships m WHERE m.tenant_id = v_tenant AND m.account_id = a.id
              AND m.status = 'pending_join') THEN
    RETURN reg_fail('Permintaan bergabung Anda masih menunggu persetujuan admin.');
  END IF;
  IF EXISTS (SELECT 1 FROM public.warga w WHERE w.tenant_id = v_tenant
              AND (w.account_id = a.id OR w.hp = a.username) AND coalesce(w.aktif, true))
     OR EXISTS (SELECT 1 FROM public.memberships m WHERE m.tenant_id = v_tenant AND m.account_id = a.id
              AND m.status = 'approved' AND coalesce(m.aktif, true)) THEN
    RETURN reg_fail('Akun ini sudah tergabung di komunitas tujuan.');
  END IF;
  IF (SELECT count(*) FROM public.warga
       WHERE tenant_id = v_tenant AND status = 'pending_join' AND created_at > now() - interval '1 hour') >= 30 THEN
    RETURN reg_fail('Terlalu banyak pendaftaran baru di komunitas ini. Coba lagi sekitar 1 jam lagi.');
  END IF;

  -- Baris warga lama orang ini yang sudah tidak aktif dipakai lagi (No HP/username unik per komunitas).
  SELECT w.id INTO v_wid FROM public.warga w
   WHERE w.tenant_id = v_tenant AND (w.hp = a.username OR w.account_id = a.id)
   ORDER BY (w.hp = a.username) DESC LIMIT 1;
  IF v_wid IS NOT NULL THEN
    UPDATE public.warga
       SET account_id = a.id, roles = '{warga}', status = 'pending_join', aktif = false,
           source = 'Diundang oleh ' || r.nama
     WHERE id = v_wid;
  ELSE
    v_wid := reg_uid();
    INSERT INTO public.warga (id, tenant_id, account_id, nama, hp, hp2, alamat, roles, penabung_external,
                              source, status, aktif, custom_values)
    VALUES (v_wid, v_tenant, a.id, coalesce(nullif(btrim(a.nama), ''), a.username), a.username,
            coalesce(a.no_hp, ''), '', '{warga}', false, 'Diundang oleh ' || r.nama, 'pending_join', false, '{}'::jsonb);
  END IF;

  SELECT * INTO v_mem FROM public.memberships WHERE account_id = a.id AND tenant_id = v_tenant;
  IF v_mem.id IS NOT NULL THEN
    UPDATE public.memberships
       SET warga_id = v_wid, roles = '{warga}', status = 'pending_join', aktif = false,
           invited_by_warga_id = r.id, joined_at = now()
     WHERE id = v_mem.id
    RETURNING * INTO v_mem;
  ELSE
    INSERT INTO public.memberships (id, account_id, tenant_id, warga_id, roles, status, aktif, invited_by_warga_id, joined_at)
    VALUES ('mem_' || reg_uid(), a.id, v_tenant, v_wid, '{warga}', 'pending_join', false, r.id, now())
    RETURNING * INTO v_mem;
  END IF;

  INSERT INTO public.admin_notifs (id, judul, waktu, tenant_id)
  VALUES (reg_uid(), format('Permintaan Anggota Baru: %s (Diundang oleh: %s)',
                            coalesce(nullif(btrim(a.nama), ''), a.username), r.nama), now(), v_tenant);

  RETURN jsonb_build_object('ok', true, 'membership', to_jsonb(v_mem));
END $$;

-- ── 4. Daftar komunitas baru ──────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.dw_register_community(
  p_nama_komunitas text, p_settings jsonb, p_nama_admin text, p_username text, p_no_hp text,
  p_password text, p_pakai_akun_login boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = pg_catalog, public, danawarga_private AS $$
DECLARE
  v_kom    text := btrim(coalesce(p_nama_komunitas, ''));
  v_user   text := btrim(coalesce(p_username, ''));
  v_nama   text := btrim(coalesce(p_nama_admin, ''));
  v_hp     text := btrim(coalesce(p_no_hp, ''));
  v_set    jsonb;
  v_cols   text;
  v_rcols  text;
  v_proof  record;
  v        record;
  a        public.accounts;
  v_acc    text;
  v_t      text := reg_uid();
  v_wid    text := reg_uid();
  v_mid    text := 'mem_' || reg_uid();
BEGIN
  IF v_kom = '' THEN RETURN reg_fail('Nama komunitas wajib diisi'); END IF;
  IF length(v_kom) > 100 OR length(v_nama) > 100 OR length(v_user) > 50 OR length(v_hp) > 30
     OR length(coalesce(p_settings, '{}'::jsonb)::text) > 50000 THEN
    RETURN reg_fail('Isian terlalu panjang.');
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('dw_reg_community'));
  IF (SELECT count(*) FROM public.komunitas WHERE created_at > now() - interval '1 hour') >= 20 THEN
    RETURN reg_fail('Pendaftaran komunitas baru sedang ramai. Coba lagi sekitar 1 jam lagi.');
  END IF;

  IF p_pakai_akun_login THEN
    SELECT * INTO v_proof FROM reg_prove_account(v_user, p_password);
    IF v_proof.account_id IS NULL THEN RETURN reg_fail(v_proof.msg, 'need_password'); END IF;
    v_acc := v_proof.account_id;
  ELSE
    IF v_nama = '' THEN RETURN reg_fail('Nama admin wajib diisi'); END IF;
    IF v_user = '' THEN RETURN reg_fail('Username wajib diisi'); END IF;
    IF lower(v_user) = 'demo' THEN
      RETURN reg_fail('Akun demo hanya untuk percobaan fitur DANAWARGA, jadi tidak bisa membuat komunitas baru.', 'demo');
    END IF;
    PERFORM pg_advisory_xact_lock(hashtext('dw_reg_user:' || lower(v_user)));
    IF EXISTS (SELECT 1 FROM public.accounts WHERE btrim(username) = v_user)
       OR (find_credential(v_user)).username IS NOT NULL THEN
      -- Akun lama tanpa komunitas boleh dipakai lagi bila password-nya cocok (sama seperti dulu).
      SELECT * INTO v FROM verify_user(v_user, p_password);
      IF NOT v.ok THEN
        RETURN reg_fail(CASE WHEN v.message LIKE 'Terlalu banyak%' THEN v.message ELSE 'Username sudah terdaftar' END);
      END IF;
      v_acc := coalesce(nullif((v.cred).account_id, ''),
                        (SELECT id FROM public.accounts WHERE username = (v.cred).username LIMIT 1));
      IF v_acc IS NULL OR EXISTS (SELECT 1 FROM public.memberships WHERE account_id = v_acc) THEN
        RETURN reg_fail('Username sudah terdaftar');
      END IF;
    ELSE
      IF length(coalesce(p_password, '')) < 6 THEN RETURN reg_fail('Password minimal 6 karakter'); END IF;
      IF password_weakness(p_password, v_user) IS NOT NULL THEN
        RETURN reg_fail('Password terlalu mudah ditebak.', 'weak_password');
      END IF;
      v_acc := 'acc_' || reg_uid();
      INSERT INTO public.accounts (id, username, nama, no_hp) VALUES (v_acc, v_user, v_nama, coalesce(nullif(v_hp, ''), v_user));
      INSERT INTO credentials (username, account_id, password_hash, password_changed_at)
      VALUES (v_user, v_acc, hash_password(p_password, 10), now());
    END IF;
  END IF;

  SELECT * INTO a FROM public.accounts WHERE id = v_acc;
  IF a.id IS NULL THEN RETURN reg_fail('Akun tidak ditemukan.'); END IF;
  IF lower(btrim(a.username)) = 'demo' THEN
    RETURN reg_fail('Akun demo hanya untuk percobaan fitur DANAWARGA, jadi tidak bisa membuat komunitas baru.', 'demo');
  END IF;
  v_nama := coalesce(nullif(v_nama, ''), nullif(btrim(a.nama), ''), a.username);

  INSERT INTO public.komunitas (id, nama, created_by_account_id) VALUES (v_t, v_kom, a.id);

  -- Setelan dari aplikasi (komunitasnya sendiri). Hanya kolom yang dikenal; nilai kosong memakai bawaan.
  v_set := jsonb_strip_nulls(CASE WHEN jsonb_typeof(p_settings) = 'object' THEN p_settings ELSE '{}'::jsonb END)
           - 'id' - 'tenant_id' - 'created_at' - 'updated_at' - 'nama_komunitas';
  SELECT string_agg(quote_ident(att.attname), ', ' ORDER BY att.attnum),
         string_agg('r.' || quote_ident(att.attname), ', ' ORDER BY att.attnum)
    INTO v_cols, v_rcols
    FROM pg_attribute att
   WHERE att.attrelid = 'public.settings'::regclass AND att.attnum > 0 AND NOT att.attisdropped
     AND v_set ? att.attname::text;
  EXECUTE format('INSERT INTO public.settings (tenant_id, nama_komunitas%s) SELECT $1, $2%s FROM jsonb_populate_record(NULL::public.settings, $3) r',
                 coalesce(', ' || v_cols, ''), coalesce(', ' || v_rcols, ''))
    USING v_t, v_kom, v_set;

  -- Dompet standar, saldo selalu 0.
  INSERT INTO public.funds (id, tenant_id, nama, saldo) VALUES
    ('DANA_IURAN1', v_t, 'Dana Iuran ' || v_kom, 0),
    ('SP',          v_t, 'Dana Simpan Pinjam', 0),
    ('LL',          v_t, 'Dana Lain-Lain', 0);

  INSERT INTO public.warga (id, tenant_id, account_id, nama, hp, roles, aktif, status)
  VALUES (v_wid, v_t, a.id, v_nama, a.username, '{admin}', true, 'approved');
  INSERT INTO public.memberships (id, account_id, tenant_id, warga_id, roles, status, aktif, joined_at)
  VALUES (v_mid, a.id, v_t, v_wid, '{admin}', 'approved', true, now());
  INSERT INTO public.admin_notifs (id, judul, waktu, tenant_id)
  VALUES (reg_uid(), 'Tenant Baru: ' || v_kom, now(), v_t);

  RETURN jsonb_build_object('ok', true, 'tenant_id', v_t, 'account_id', a.id, 'username', a.username,
                            'warga_id', v_wid, 'membership_id', v_mid, 'nama_admin', v_nama);
EXCEPTION WHEN unique_violation THEN
  RETURN reg_fail('Username sudah terdaftar');
END $$;

-- ── Hak akses ─────────────────────────────────────────────────────────────

REVOKE ALL ON FUNCTION danawarga_private.reg_uid() FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION danawarga_private.reg_referrer(text, text) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION danawarga_private.reg_fail(text, text) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION danawarga_private.reg_prove_account(text, text) FROM public, anon, authenticated;

REVOKE ALL ON FUNCTION public.dw_join_info(text, text) FROM public;
REVOKE ALL ON FUNCTION public.dw_join(text, text, text, text, text, text, jsonb) FROM public;
REVOKE ALL ON FUNCTION public.dw_join_existing(text, text, text, text) FROM public;
REVOKE ALL ON FUNCTION public.dw_register_community(text, jsonb, text, text, text, text, boolean) FROM public;
GRANT EXECUTE ON FUNCTION public.dw_join_info(text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dw_join(text, text, text, text, text, text, jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dw_join_existing(text, text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dw_register_community(text, jsonb, text, text, text, text, boolean) TO anon, authenticated;

COMMIT;
