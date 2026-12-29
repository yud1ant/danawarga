-- =====================================================================
-- SQL 63: kabupaten/kota komunitas di panel superadmin
--
-- Hanya menambah satu isian "kota" pada daftar komunitas di dw_superadmin_overview (dari Setting komunitas).
-- Fungsi ini hanya membaca. Saldo, transaksi, pinjaman, dan data warga tidak disentuh.
-- Aman dijalankan ulang. Pembatalan: supabase-kota-superadmin-63-rollback.sql
-- =====================================================================
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $cek$
BEGIN
  IF to_regprocedure('public.dw_superadmin_overview(text)') IS NULL
     OR NOT EXISTS (SELECT 1 FROM information_schema.columns
                     WHERE table_schema = 'public' AND table_name = 'settings' AND column_name = 'kota_komunitas') THEN
    RAISE EXCEPTION 'SQL 13 belum dijalankan atau kolom kota_komunitas tidak ada. Tidak ada yang diubah.';
  END IF;
END $cek$;

CREATE OR REPLACE FUNCTION public.dw_superadmin_overview(p_token text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, danawarga_private AS $$
DECLARE
  v_admin   text;
  v_tenants jsonb;
  v_summary jsonb;
BEGIN
  v_admin := superadmin_from_token(p_token);
  IF v_admin IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'unauthorized', true,
                              'error', 'Sesi superadmin tidak sah atau sudah habis. Silakan login lagi.');
  END IF;

  WITH w AS (
    SELECT tenant_id,
           count(*)                                  AS warga_total,
           count(*) FILTER (WHERE aktif IS NOT FALSE
                              AND coalesce(status, 'approved') NOT IN ('pending', 'pending_join', 'rejected', 'ditolak')) AS warga_aktif
      FROM warga GROUP BY tenant_id
  ), t AS (
    SELECT tenant_id, count(*) AS txn_total, max(created_at) AS txn_terakhir,
           count(*) FILTER (WHERE created_at > now() - interval '30 days') AS txn_30_hari
      FROM transaksi GROUP BY tenant_id
  ), adm AS (
    SELECT DISTINCT ON (tenant_id) tenant_id, nama AS admin_nama, hp AS admin_username, hp2 AS admin_no_hp
      FROM warga
     WHERE 'admin' = ANY(roles) AND aktif IS NOT FALSE
     ORDER BY tenant_id, created_at NULLS LAST
  ), r AS (
    SELECT k.id,
           coalesce(nullif(s.nama_komunitas, ''), nullif(k.nama, ''), k.id) AS nama,
           nullif(s.nama_rt, '')               AS nama_rt,
           nullif(s.jenis_komunitas, '')       AS jenis,
           nullif(btrim(s.kota_komunitas), '') AS kota, -- SQL 63
           coalesce(k.status, 'active')        AS status,
           k.created_at,
           adm.admin_nama, adm.admin_username, adm.admin_no_hp,
           coalesce(w.warga_total, 0)          AS warga_total,
           coalesce(w.warga_aktif, 0)          AS warga_aktif,
           coalesce(t.txn_total, 0)            AS txn_total,
           coalesce(t.txn_30_hari, 0)          AS txn_30_hari,
           t.txn_terakhir
      FROM komunitas k
      LEFT JOIN settings s ON s.tenant_id = k.id
      LEFT JOIN w   ON w.tenant_id = k.id
      LEFT JOIN t   ON t.tenant_id = k.id
      LEFT JOIN adm ON adm.tenant_id = k.id
  )
  SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.created_at DESC NULLS LAST), '[]'::jsonb),
         jsonb_build_object(
           'komunitas',            count(*),
           'komunitas_aktif',      count(*) FILTER (WHERE status = 'active'),
           'komunitas_aktif_30',   count(*) FILTER (WHERE txn_30_hari > 0),
           'komunitas_tanpa_warga',count(*) FILTER (WHERE warga_total = 0),
           'warga_total',          coalesce(sum(warga_total), 0),
           'warga_aktif',          coalesce(sum(warga_aktif), 0),
           'transaksi_total',      coalesce(sum(txn_total), 0),
           'transaksi_30_hari',    coalesce(sum(txn_30_hari), 0))
    INTO v_tenants, v_summary
    FROM r;

  v_summary := v_summary || jsonb_build_object(
    'akun',          (SELECT count(*) FROM accounts),
    'donasi_jumlah', (SELECT count(*) FROM platform_donations),
    'donasi_total',  (SELECT coalesce(sum(nominal), 0) FROM platform_donations));

  RETURN jsonb_build_object('ok', true, 'generated_at', now(), 'summary', v_summary, 'tenants', v_tenants);
END $$;

REVOKE ALL ON FUNCTION public.dw_superadmin_overview(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dw_superadmin_overview(text) TO anon, authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;

SELECT 'SQL 63 selesai' AS hasil, count(*) AS komunitas, count(nullif(btrim(kota_komunitas), '')) AS sudah_isi_kota FROM public.settings;
