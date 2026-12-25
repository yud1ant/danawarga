-- =====================================================================
-- SQL 52: menonaktifkan komunitas dari superadmin (misalnya komunitas uji coba)
--
--   dw_superadmin_nonaktif(token, ...)  -> lihat daftar / nonaktifkan / aktifkan lagi (banyak sekaligus),
--                                          wajib sesi superadmin, tercatat di superadmin_audit
--   dw_komunitas_ditutup(ids)           -> dibaca aplikasi: mana yang ditutup + alasannya
--   trigger ab_komunitas_ditutup        -> server menolak pencatatan di komunitas yang ditutup,
--                                          termasuk dari HP yang aplikasinya belum diperbarui
--
-- Saat dipasang TIDAK ADA komunitas yang ditutup. Tidak ada data yang dihapus; saldo, transaksi,
-- dan akun warga tidak berubah, dan komunitas bisa diaktifkan lagi kapan saja.
-- Komunitas yang kunci tabel uangnya menyala (SQL 46) saat file ini dijalankan masuk daftar
-- "dilindungi": tidak bisa dinonaktifkan.
-- Aman dijalankan ulang. Butuh SQL 35 dan 46.
-- Pembatalan: supabase-nonaktifkan-komunitas-52-rollback.sql
-- =====================================================================
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $cek$
BEGIN
  IF to_regclass('danawarga_private.superadmin_audit') IS NULL THEN
    RAISE EXCEPTION 'SQL 35 belum dijalankan. Tidak ada yang diubah.';
  END IF;
  IF to_regclass('danawarga_private.kunci_uang_saklar_tenant') IS NULL THEN
    RAISE EXCEPTION 'SQL 46 belum dijalankan. Tidak ada yang diubah.';
  END IF;
END $cek$;

CREATE TABLE IF NOT EXISTS danawarga_private.komunitas_nonaktif (
  tenant_id text PRIMARY KEY,
  alasan    text NOT NULL DEFAULT '',
  oleh      text NOT NULL,
  sejak     timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS danawarga_private.komunitas_dilindungi (tenant_id text PRIMARY KEY);
ALTER TABLE danawarga_private.komunitas_nonaktif ENABLE ROW LEVEL SECURITY;
ALTER TABLE danawarga_private.komunitas_dilindungi ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON danawarga_private.komunitas_nonaktif, danawarga_private.komunitas_dilindungi FROM PUBLIC, anon, authenticated;

INSERT INTO danawarga_private.komunitas_dilindungi (tenant_id)
SELECT s.tenant_id FROM danawarga_private.kunci_uang_saklar_tenant s WHERE s.nyala AND s.tenant_id <> '*'
ON CONFLICT DO NOTHING;

-- ── Dibaca aplikasi: hanya komunitas yang ditanyakan, tanpa data lain ──
CREATE OR REPLACE FUNCTION public.dw_komunitas_ditutup(p_ids text[])
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT jsonb_build_object('ok', true, 'ditutup',
    coalesce(jsonb_object_agg(n.tenant_id, n.alasan), '{}'::jsonb))
    FROM danawarga_private.komunitas_nonaktif n
   WHERE n.tenant_id = ANY (p_ids[1:100])
$$;

-- ── Superadmin. p_nonaktif kosong = hanya melihat daftar ──
CREATE OR REPLACE FUNCTION public.dw_superadmin_nonaktif(
  p_token text, p_ids text[] DEFAULT NULL, p_nonaktif boolean DEFAULT NULL, p_alasan text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = pg_catalog, public, danawarga_private AS $$
DECLARE
  v_sa     text := superadmin_from_token(p_token);
  v_alasan text := btrim(coalesce(p_alasan, ''));
  v_ids    text[];
  v_ubah   text[] := '{}';
BEGIN
  IF v_sa IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'unauthorized', true,
      'error', 'Sesi superadmin tidak sah atau sudah habis. Silakan login lagi.');
  END IF;

  IF p_nonaktif IS NOT NULL THEN
    SELECT coalesce(array_agg(DISTINCT x), '{}') INTO v_ids FROM unnest(p_ids) x WHERE x IS NOT NULL;
    IF cardinality(v_ids) = 0 THEN
      RETURN jsonb_build_object('ok', false, 'error', 'Pilih komunitasnya dulu.');
    END IF;
    IF cardinality(v_ids) > 200 THEN
      RETURN jsonb_build_object('ok', false, 'error', 'Maksimal 200 komunitas sekali proses.');
    END IF;
    IF length(v_alasan) > 200 THEN
      RETURN jsonb_build_object('ok', false, 'error', 'Alasan maksimal 200 huruf.');
    END IF;

    IF p_nonaktif THEN
      IF EXISTS (SELECT 1 FROM komunitas_dilindungi d WHERE d.tenant_id = ANY (v_ids)) THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Ada komunitas yang dilindungi di pilihan ini. Tidak ada yang diubah.');
      END IF;
      IF (SELECT count(*) FROM komunitas k WHERE k.id = ANY (v_ids)) <> cardinality(v_ids) THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Ada komunitas yang tidak ditemukan. Tidak ada yang diubah.');
      END IF;
      WITH baru AS (
        INSERT INTO komunitas_nonaktif (tenant_id, alasan, oleh)
        SELECT x, v_alasan, v_sa FROM unnest(v_ids) x
        ON CONFLICT (tenant_id) DO NOTHING RETURNING tenant_id
      ) SELECT coalesce(array_agg(tenant_id), '{}') INTO v_ubah FROM baru;
      -- Notifikasi HP dihentikan; menyala lagi sendiri saat komunitasnya dibuka di aplikasi.
      UPDATE push_subscriptions SET aktif = false WHERE tenant_id = ANY (v_ubah) AND aktif IS NOT FALSE;
    ELSE
      WITH lepas AS (
        DELETE FROM komunitas_nonaktif WHERE tenant_id = ANY (v_ids) RETURNING tenant_id
      ) SELECT coalesce(array_agg(tenant_id), '{}') INTO v_ubah FROM lepas;
    END IF;

    INSERT INTO superadmin_audit (superadmin, aksi, tenant_id, target)
    SELECT v_sa, CASE WHEN p_nonaktif THEN 'nonaktifkan_komunitas' ELSE 'aktifkan_komunitas' END, x, nullif(v_alasan, '')
      FROM unnest(v_ubah) x;
  END IF;

  RETURN jsonb_build_object('ok', true, 'diubah', cardinality(v_ubah),
    'ditutup', (SELECT coalesce(jsonb_object_agg(n.tenant_id, jsonb_build_object('alasan', n.alasan, 'sejak', n.sejak)), '{}'::jsonb)
                  FROM komunitas_nonaktif n),
    'dilindungi', (SELECT coalesce(jsonb_agg(d.tenant_id), '[]'::jsonb) FROM komunitas_dilindungi d));
END $$;

REVOKE ALL ON FUNCTION public.dw_komunitas_ditutup(text[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.dw_superadmin_nonaktif(text, text[], boolean, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dw_komunitas_ditutup(text[]) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dw_superadmin_nonaktif(text, text[], boolean, text) TO anon, authenticated;

-- ── Penjaga pencatatan. Hanya menolak; tidak pernah mengubah isi baris ──
-- SQL Editor, cron, dan fungsi server ber-kunci rahasia tidak diperiksa (sama dengan SQL 46).
-- HINT 'kunci_uang' sengaja sama dengan SQL 46: aplikasi lama sudah bisa menampilkan pesannya.
CREATE OR REPLACE FUNCTION danawarga_private.tolak_komunitas_ditutup()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE v_claims jsonb := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
BEGIN
  IF NOT ((v_claims IS NULL AND session_user <> 'authenticator') OR coalesce(v_claims ->> 'role', '') = 'service_role')
     AND EXISTS (SELECT 1 FROM danawarga_private.komunitas_nonaktif n
                  WHERE (TG_OP <> 'INSERT' AND n.tenant_id = OLD.tenant_id)
                     OR (TG_OP <> 'DELETE' AND n.tenant_id = NEW.tenant_id)) THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'Belum tersimpan: komunitas ini sudah dinonaktifkan. Hubungi DANAWARGA bila ini keliru.',
      HINT = 'kunci_uang',
      DETAIL = TG_TABLE_NAME || ' ' || TG_OP || ' tolak:komunitas_ditutup';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION danawarga_private.tolak_komunitas_ditutup() FROM PUBLIC, anon, authenticated;

DO $pasang$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['transaksi', 'funds', 'loans', 'payments', 'withdrawals', 'transfer_reports',
                           'dawis_collections', 'loan_unlocks', 'arisan', 'settings'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS ab_komunitas_ditutup ON public.%I', t);
    EXECUTE format('CREATE TRIGGER ab_komunitas_ditutup BEFORE INSERT OR UPDATE OR DELETE ON public.%I
                      FOR EACH ROW EXECUTE FUNCTION danawarga_private.tolak_komunitas_ditutup()', t);
  END LOOP;
  -- Data diri dan keanggotaan: hanya anggota BARU yang ditolak. Ubah profil dan ganti password
  -- menyentuh semua komunitas satu akun, jadi tidak boleh ikut gagal di komunitas lain.
  FOREACH t IN ARRAY ARRAY['warga', 'memberships'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS ab_komunitas_ditutup ON public.%I', t);
    EXECUTE format('CREATE TRIGGER ab_komunitas_ditutup AFTER INSERT ON public.%I
                      FOR EACH ROW EXECUTE FUNCTION danawarga_private.tolak_komunitas_ditutup()', t);
  END LOOP;
END $pasang$;

NOTIFY pgrst, 'reload schema';
COMMIT;

-- Cek hasil (satu baris):
SELECT
  (SELECT count(*) FROM danawarga_private.komunitas_nonaktif)   AS sudah_dinonaktifkan_awalnya_0,
  (SELECT count(*) FROM danawarga_private.komunitas_dilindungi) AS dilindungi_harus_2,
  (SELECT count(*) FROM pg_proc WHERE proname IN ('dw_komunitas_ditutup', 'dw_superadmin_nonaktif')) AS fungsi_baru_harus_2,
  (SELECT count(*) FROM pg_trigger WHERE tgname = 'ab_komunitas_ditutup') AS penjaga_harus_12,
  (SELECT count(*) FROM public.transaksi)     AS jumlah_transaksi,
  (SELECT sum(saldo) FROM public.funds)       AS total_saldo_semua_dana;
