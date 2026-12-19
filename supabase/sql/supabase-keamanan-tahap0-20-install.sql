-- SQL 20: Keamanan Fase B, Tahap 0 bagian 0a + 0e (18 Des 2026)
-- Analisa: ANALISIS-FASE-B-KEAMANAN-RLS-2026-12-18.md (bagian 6, Tahap 0)
--
-- 0a. Kolom lama komunitas.admin_pass / bendahara_pass dikosongkan.
--     Hasil cek 18 Des: ke-65 baris berisi nilai bawaan kolom ('admin' / 'bendahara'),
--     bukan password sungguhan, dan aplikasi versi sekarang tidak memakainya.
--     Nilai bawaan kolom dihapus, dan trigger menjaga agar kolom tetap kosong
--     walaupun HP versi lama mengirim isinya.
--
-- 0e. Catatan audit (danawarga_private.audit_log), HANYA MENCATAT:
--     - memberships: roles, status, aktif, account_id, tenant_id, warga_id
--     - warga:       roles, status, aktif, account_id, tenant_id, is_sub_account, parent_id
--     - funds:       saldo, nama, tenant_id, id
--     Trigger AFTER yang menelan semua error: tidak bisa membatalkan atau mengubah
--     simpanan apa pun. Tidak mengubah transaksi, dompet, atau saldo.
--
-- Aman dijalankan ulang. Pembatalan: supabase-keamanan-tahap0-20-rollback.sql
-- Pengecekan:   supabase-keamanan-tahap0-20-check.sql

BEGIN;
SET LOCAL lock_timeout = '5s';

-- ── 0a. Kosongkan kolom password lama komunitas ─────────────────
ALTER TABLE public.komunitas ALTER COLUMN admin_pass DROP DEFAULT;
ALTER TABLE public.komunitas ALTER COLUMN bendahara_pass DROP DEFAULT;

UPDATE public.komunitas
   SET admin_pass = NULL, bendahara_pass = NULL
 WHERE admin_pass IS NOT NULL OR bendahara_pass IS NOT NULL;

CREATE OR REPLACE FUNCTION danawarga_private.blank_komunitas_legacy_pass()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  NEW.admin_pass := NULL;
  NEW.bendahara_pass := NULL;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION danawarga_private.blank_komunitas_legacy_pass() FROM public, anon, authenticated;

DROP TRIGGER IF EXISTS aa_blank_legacy_pass ON public.komunitas;
CREATE TRIGGER aa_blank_legacy_pass
  BEFORE INSERT OR UPDATE OF admin_pass, bendahara_pass ON public.komunitas
  FOR EACH ROW EXECUTE FUNCTION danawarga_private.blank_komunitas_legacy_pass();

-- ── 0e. Catatan audit ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS danawarga_private.audit_log (
  id           bigserial PRIMARY KEY,
  dicatat_pada timestamptz NOT NULL DEFAULT now(),
  tabel        text NOT NULL,
  operasi      text NOT NULL,           -- INSERT / UPDATE / DELETE
  tenant_id    text,
  row_id       text,
  perubahan    jsonb NOT NULL,          -- {kolom: {lama, baru}} untuk UPDATE; {kolom: nilai} untuk INSERT/DELETE
  peran_db     text,                    -- anon / authenticated / postgres / service_role
  account_id   text,                    -- terisi setelah Fase B (JWT); sekarang selalu kosong
  klien        jsonb                    -- user agent, x-client-info, ip
);
CREATE INDEX IF NOT EXISTS audit_log_waktu_idx  ON danawarga_private.audit_log (dicatat_pada DESC);
CREATE INDEX IF NOT EXISTS audit_log_tenant_idx ON danawarga_private.audit_log (tenant_id, dicatat_pada DESC);
ALTER TABLE danawarga_private.audit_log ENABLE ROW LEVEL SECURITY;  -- tanpa policy: hanya pemilik (trigger) yang bisa menulis
REVOKE ALL ON TABLE danawarga_private.audit_log FROM public, anon, authenticated;
REVOKE ALL ON SEQUENCE danawarga_private.audit_log_id_seq FROM public, anon, authenticated;

-- Argumen trigger = daftar kolom yang diawasi.
CREATE OR REPLACE FUNCTION danawarga_private.audit_capture()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, danawarga_private AS $$
DECLARE
  v_old jsonb;
  v_new jsonb;
  v_row jsonb;
  v_diff jsonb := '{}'::jsonb;
  v_col text;
  v_headers jsonb;
  v_claims jsonb;
BEGIN
  BEGIN
    IF TG_OP <> 'INSERT' THEN v_old := to_jsonb(OLD); END IF;
    IF TG_OP <> 'DELETE' THEN v_new := to_jsonb(NEW); END IF;
    v_row := coalesce(v_new, v_old);

    FOREACH v_col IN ARRAY TG_ARGV LOOP
      IF TG_OP = 'UPDATE' THEN
        IF (v_old -> v_col) IS DISTINCT FROM (v_new -> v_col) THEN
          v_diff := v_diff || jsonb_build_object(v_col,
            jsonb_build_object('lama', v_old -> v_col, 'baru', v_new -> v_col));
        END IF;
      ELSE
        v_diff := v_diff || jsonb_build_object(v_col, v_row -> v_col);
      END IF;
    END LOOP;

    -- UPDATE tanpa perubahan kolom yang diawasi (mis. sinkron ulang daftar warga): tidak dicatat.
    IF TG_OP = 'UPDATE' AND v_diff = '{}'::jsonb THEN
      RETURN NULL;
    END IF;

    v_headers := nullif(current_setting('request.headers', true), '')::jsonb;
    v_claims  := nullif(current_setting('request.jwt.claims', true), '')::jsonb;

    INSERT INTO danawarga_private.audit_log
      (tabel, operasi, tenant_id, row_id, perubahan, peran_db, account_id, klien)
    VALUES (
      TG_TABLE_NAME, TG_OP, v_row ->> 'tenant_id', v_row ->> 'id', v_diff,
      coalesce(v_claims ->> 'role', nullif(current_setting('role', true), 'none'), session_user::text),
      v_claims -> 'app_metadata' ->> 'account_id',
      CASE WHEN v_headers IS NULL THEN NULL ELSE jsonb_strip_nulls(jsonb_build_object(
        'user_agent',    left(v_headers ->> 'user-agent', 300),
        'x_client_info', v_headers ->> 'x-client-info',
        'ip', coalesce(v_headers ->> 'cf-connecting-ip', v_headers ->> 'x-real-ip',
                       nullif(btrim(split_part(coalesce(v_headers ->> 'x-forwarded-for', ''), ',', 1)), ''))
      )) END
    );
  EXCEPTION WHEN OTHERS THEN
    -- Audit tidak boleh pernah menggagalkan simpanan.
    RAISE WARNING 'audit_capture % % dilewati: %', TG_TABLE_NAME, TG_OP, SQLERRM;
  END;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION danawarga_private.audit_capture() FROM public, anon, authenticated;

DROP TRIGGER IF EXISTS zz_audit_memberships ON public.memberships;
CREATE TRIGGER zz_audit_memberships
  AFTER INSERT OR UPDATE OR DELETE ON public.memberships
  FOR EACH ROW EXECUTE FUNCTION danawarga_private.audit_capture(
    'roles', 'status', 'aktif', 'account_id', 'tenant_id', 'warga_id');

DROP TRIGGER IF EXISTS zz_audit_warga ON public.warga;
CREATE TRIGGER zz_audit_warga
  AFTER INSERT OR UPDATE OR DELETE ON public.warga
  FOR EACH ROW EXECUTE FUNCTION danawarga_private.audit_capture(
    'roles', 'status', 'aktif', 'account_id', 'tenant_id', 'is_sub_account', 'parent_id');

DROP TRIGGER IF EXISTS zz_audit_funds ON public.funds;
CREATE TRIGGER zz_audit_funds
  AFTER INSERT OR UPDATE OR DELETE ON public.funds
  FOR EACH ROW EXECUTE FUNCTION danawarga_private.audit_capture(
    'saldo', 'nama', 'tenant_id', 'id');

COMMIT;
