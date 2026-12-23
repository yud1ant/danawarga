-- Pembatalan SQL 46: kunci tulis tabel uang & peran dilepas sepenuhnya.
-- Untuk sekadar mematikan kunci cukup: SELECT danawarga_private.kunci_uang_saklar('SEMUA', false);
-- Tidak mengubah saldo, transaksi, atau data. Isi catatan audit tetap disimpan.
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['transaksi', 'funds', 'loans', 'payments', 'withdrawals', 'transfer_reports',
                           'dawis_collections', 'loan_unlocks', 'accounts', 'memberships', 'warga'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS zzz_kunci_uang ON public.%I', t);
    EXECUTE format('DROP TRIGGER IF EXISTS zzz_kunci_uang_tambah ON public.%I', t);
  END LOOP;
END $$;
DROP TRIGGER IF EXISTS zz_audit_transaksi ON public.transaksi;
DROP TRIGGER IF EXISTS zz_audit_loans ON public.loans;
DROP TRIGGER IF EXISTS zz_audit_payments ON public.payments;
DROP TRIGGER IF EXISTS zz_audit_withdrawals ON public.withdrawals;

-- Atur ulang password kembali seperti SQL 43.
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

DROP FUNCTION IF EXISTS danawarga_private.kunci_uang();
DROP FUNCTION IF EXISTS danawarga_private.kunci_uang_cek_reset(text, text, text);
DROP FUNCTION IF EXISTS danawarga_private.kunci_uang_nilai(text, text, jsonb, jsonb);
DROP FUNCTION IF EXISTS danawarga_private.kunci_uang_isi_setoran(jsonb);
DROP FUNCTION IF EXISTS danawarga_private.kunci_uang_keluarga(text, text[]);
DROP FUNCTION IF EXISTS danawarga_private.kunci_uang_aktif(text, boolean);
DROP FUNCTION IF EXISTS danawarga_private.kunci_uang_saklar(text, boolean);
DROP FUNCTION IF EXISTS danawarga_private.kunci_uang_nyala(text);
DROP TABLE IF EXISTS danawarga_private.kunci_uang_saklar_tenant;

COMMIT;

SELECT 'Trigger kunci tersisa (harus 0)' AS cek,
       (SELECT count(*) FROM pg_trigger WHERE tgname LIKE 'zzz_kunci_uang%')::text AS hasil;
