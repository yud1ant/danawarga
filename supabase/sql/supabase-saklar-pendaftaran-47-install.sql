-- =====================================================================
-- SQL 47: saklar buka/tutup pendaftaran komunitas baru dari superadmin
--
--   dw_pendaftaran_info()                  -> dibuka atau tidak + pesan (dibaca halaman daftar)
--   dw_superadmin_pendaftaran(token, ...)  -> lihat / ubah saklar, wajib sesi superadmin,
--                                             setiap perubahan tercatat di superadmin_audit
--   dw_register_community                  -> ditambah satu pemeriksaan: menolak saat ditutup
--
-- Posisi awal: DIBUKA. Yang ditutup hanya pembuatan komunitas baru; warga yang bergabung
-- lewat undangan dan komunitas yang sudah ada tidak terpengaruh.
-- Tidak menyentuh saldo, transaksi, atau data warga. Aman dijalankan ulang (posisi saklar tetap).
-- Butuh SQL 24 dan 35. Bila dw_register_community dipasang ulang dari file lain, jalankan ini lagi.
-- Pembatalan: supabase-saklar-pendaftaran-47-rollback.sql
-- =====================================================================
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $cek$
BEGIN
  IF to_regclass('danawarga_private.superadmin_audit') IS NULL THEN
    RAISE EXCEPTION 'SQL 35 belum dijalankan. Tidak ada yang diubah.';
  END IF;
  IF (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
       WHERE n.nspname = 'public' AND p.proname = 'dw_register_community') <> 1 THEN
    RAISE EXCEPTION 'Fungsi dw_register_community tidak ditemukan atau lebih dari satu. Tidak ada yang diubah.';
  END IF;
END $cek$;

CREATE TABLE IF NOT EXISTS danawarga_private.saklar_pendaftaran (
  id        boolean PRIMARY KEY DEFAULT true CHECK (id),
  dibuka    boolean NOT NULL DEFAULT true,
  pesan     text NOT NULL DEFAULT '',
  diubah_at timestamptz
);
INSERT INTO danawarga_private.saklar_pendaftaran (id) VALUES (true) ON CONFLICT (id) DO NOTHING;
REVOKE ALL ON danawarga_private.saklar_pendaftaran FROM PUBLIC, anon, authenticated;

-- NULL = dibuka. Selain itu: pesan penolakan untuk calon pendaftar.
CREATE OR REPLACE FUNCTION danawarga_private.pendaftaran_ditolak()
RETURNS text LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT CASE WHEN s.pesan <> '' THEN s.pesan ELSE 'Pendaftaran komunitas baru sedang ditutup sementara.' END
    FROM danawarga_private.saklar_pendaftaran s WHERE NOT s.dibuka
$$;
REVOKE ALL ON FUNCTION danawarga_private.pendaftaran_ditolak() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.dw_pendaftaran_info()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT jsonb_build_object('ok', true,
    'dibuka', danawarga_private.pendaftaran_ditolak() IS NULL,
    'pesan', coalesce(danawarga_private.pendaftaran_ditolak(), ''))
$$;

-- p_dibuka kosong = hanya melihat posisi saklar.
CREATE OR REPLACE FUNCTION public.dw_superadmin_pendaftaran(
  p_token text, p_dibuka boolean DEFAULT NULL, p_pesan text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = pg_catalog, public, danawarga_private AS $$
DECLARE
  v_sa    text := superadmin_from_token(p_token);
  v_pesan text := btrim(coalesce(p_pesan, ''));
  s       danawarga_private.saklar_pendaftaran;
BEGIN
  IF v_sa IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'unauthorized', true,
      'error', 'Sesi superadmin tidak sah atau sudah habis. Silakan login lagi.');
  END IF;
  IF p_dibuka IS NOT NULL THEN
    IF length(v_pesan) > 200 THEN
      RETURN jsonb_build_object('ok', false, 'error', 'Pesan maksimal 200 huruf.');
    END IF;
    UPDATE saklar_pendaftaran
       SET dibuka = p_dibuka, pesan = v_pesan, diubah_at = now()
     WHERE id AND (dibuka, pesan) IS DISTINCT FROM (p_dibuka, v_pesan);
    IF FOUND THEN
      INSERT INTO superadmin_audit(superadmin, aksi, target)
      VALUES (v_sa, CASE WHEN p_dibuka THEN 'buka_pendaftaran' ELSE 'tutup_pendaftaran' END, nullif(v_pesan, ''));
    END IF;
  END IF;
  SELECT * INTO s FROM saklar_pendaftaran WHERE id;
  RETURN jsonb_build_object('ok', true, 'dibuka', s.dibuka, 'pesan', s.pesan, 'diubah_at', s.diubah_at);
END $$;

REVOKE ALL ON FUNCTION public.dw_pendaftaran_info() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.dw_superadmin_pendaftaran(text, boolean, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dw_pendaftaran_info() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dw_superadmin_pendaftaran(text, boolean, text) TO anon, authenticated;

-- Sisipkan pemeriksaan di awal fungsi pendaftaran yang SEDANG terpasang; isi lainnya tidak berubah.
DO $pasang$
DECLARE
  v_def     text := pg_get_functiondef((SELECT p.oid FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                                         WHERE n.nspname = 'public' AND p.proname = 'dw_register_community'));
  v_jangkar constant text := '  IF v_kom = '''' THEN RETURN reg_fail(''Nama komunitas wajib diisi''); END IF;';
  v_sisip   constant text := '  IF pendaftaran_ditolak() IS NOT NULL THEN RETURN reg_fail(pendaftaran_ditolak(), ''ditutup''); END IF; -- SQL 47' || E'\n';
BEGIN
  IF position('pendaftaran_ditolak()' IN v_def) > 0 THEN RETURN; END IF;
  IF length(v_def) - length(replace(v_def, v_jangkar, '')) <> length(v_jangkar) THEN
    RAISE EXCEPTION 'Isi dw_register_community berbeda dari yang dikenal. Semua dibatalkan.';
  END IF;
  EXECUTE replace(v_def, v_jangkar, v_sisip || v_jangkar);
END $pasang$;

NOTIFY pgrst, 'reload schema';
COMMIT;

-- Cek hasil (satu baris):
SELECT
  (SELECT dibuka FROM danawarga_private.saklar_pendaftaran) AS pendaftaran_dibuka_harus_true,
  (SELECT count(*) FROM pg_proc WHERE proname IN ('dw_pendaftaran_info', 'dw_superadmin_pendaftaran')) AS fungsi_baru_harus_2,
  (SELECT count(*) FROM pg_proc WHERE proname = 'dw_register_community' AND prosrc LIKE '%pendaftaran_ditolak()%') AS penjaga_terpasang_harus_1,
  (SELECT count(*) FROM public.komunitas) AS jumlah_komunitas,
  (SELECT sum(saldo) FROM public.funds) AS total_saldo_semua_dana;
