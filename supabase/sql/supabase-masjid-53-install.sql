-- =====================================================================
-- SQL 53: khusus komunitas jenis Masjid
--
--   settings.masjid                         -> satu kolom kosong: jabatan ketua, anggaran, target dana,
--                                              dan saklar link laporan. Bukan data saldo.
--   dw_laporan_jumat_link(tenant, jumat)    -> kode link laporan satu Jumat. Membuat: admin/bendahara.
--                                              Anggota lain hanya mendapat link yang sudah dibagikan.
--   dw_laporan_jumat_lihat(kode)            -> isi laporan untuk halaman publik (tanpa login).
--
-- Angka dihitung dari transaksi & saldo saat link dibuka, dengan rumus yang sama dengan laporan di aplikasi.
-- Yang keluar hanya: nama masjid, tanggal, total per jenis, dan saldo per dana.
-- Nama donatur, keterangan, dan petugas tidak pernah dikirim.
-- Komunitas selain Masjid tidak bisa membuat maupun membuka link ini.
--
-- Saldo, transaksi, dompet, dan pengaturan yang sudah ada tidak diubah.
-- Butuh SQL 23. Aman dijalankan ulang. Pembatalan: supabase-masjid-53-rollback.sql
-- =====================================================================
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $cek$
BEGIN
  IF to_regprocedure('danawarga_rls.dw_has_role(text, text[])') IS NULL
     OR to_regprocedure('danawarga_rls.dw_is_member(text)') IS NULL THEN
    RAISE EXCEPTION 'SQL 23 belum dijalankan. Tidak ada yang diubah.';
  END IF;
END $cek$;

ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS masjid jsonb;

CREATE TABLE IF NOT EXISTS danawarga_private.laporan_jumat_link (
  kode      text PRIMARY KEY CHECK (kode ~ '^[0-9a-f]{20}$'),
  tenant_id text NOT NULL,
  jumat     date NOT NULL CHECK (extract(isodow FROM jumat) = 5),
  dibuat_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, jumat)
);
REVOKE ALL ON danawarga_private.laporan_jumat_link FROM PUBLIC, anon, authenticated;

-- Hanya komunitas Masjid yang saklar link laporannya tidak dimatikan.
CREATE OR REPLACE FUNCTION danawarga_private.laporan_jumat_aktif(p_tenant text)
RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT EXISTS (SELECT 1 FROM public.settings s
    WHERE s.tenant_id = p_tenant AND s.jenis_komunitas = 'Masjid'
      AND coalesce(s.masjid ->> 'link_laporan', '') <> 'false')
$$;
REVOKE ALL ON FUNCTION danawarga_private.laporan_jumat_aktif(text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.dw_laporan_jumat_link(p_tenant_id text, p_jumat date)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  v_kode text;
  v_uuid text;
  v_hari date := (now() AT TIME ZONE 'Asia/Jakarta')::date;
BEGIN
  IF coalesce(p_tenant_id, '') = '' OR p_jumat IS NULL OR extract(isodow FROM p_jumat) <> 5
     OR p_jumat < DATE '2020-01-01' OR p_jumat > v_hari + 7 THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'tidak_sah');
  END IF;
  IF NOT danawarga_rls.dw_is_member(p_tenant_id) THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'ditolak');
  END IF;
  IF NOT danawarga_private.laporan_jumat_aktif(p_tenant_id) THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'mati');
  END IF;

  SELECT l.kode INTO v_kode FROM danawarga_private.laporan_jumat_link l
   WHERE l.tenant_id = p_tenant_id AND l.jumat = p_jumat;
  IF v_kode IS NULL THEN
    IF NOT danawarga_rls.dw_has_role(p_tenant_id, ARRAY['admin', 'bendahara']) THEN
      RETURN jsonb_build_object('ok', false, 'alasan', 'ditolak');
    END IF;
    v_uuid := replace(gen_random_uuid()::text, '-', '');
    INSERT INTO danawarga_private.laporan_jumat_link (kode, tenant_id, jumat)
    VALUES (left(v_uuid, 10) || right(v_uuid, 10), p_tenant_id, p_jumat)
    ON CONFLICT (tenant_id, jumat) DO NOTHING;
    SELECT l.kode INTO v_kode FROM danawarga_private.laporan_jumat_link l
     WHERE l.tenant_id = p_tenant_id AND l.jumat = p_jumat;
  END IF;
  RETURN jsonb_build_object('ok', true, 'kode', v_kode);
END $$;

CREATE OR REPLACE FUNCTION public.dw_laporan_jumat_lihat(p_kode text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  v_link   danawarga_private.laporan_jumat_link;
  v_dari   date;
  v_sampai date;
  v_nama   text;
  v_iuran  jsonb;
  v_hasil  jsonb;
BEGIN
  IF p_kode IS NULL OR p_kode !~ '^[0-9a-f]{20}$' THEN RETURN jsonb_build_object('ada', false); END IF;
  SELECT * INTO v_link FROM danawarga_private.laporan_jumat_link l WHERE l.kode = p_kode;
  IF v_link.kode IS NULL OR NOT danawarga_private.laporan_jumat_aktif(v_link.tenant_id) THEN
    RETURN jsonb_build_object('ada', false);
  END IF;
  v_dari := v_link.jumat - 7;
  v_sampai := v_link.jumat - 1;
  SELECT nullif(btrim(s.nama_komunitas), ''), to_jsonb(s.jenis_iuran) INTO v_nama, v_iuran
    FROM public.settings s WHERE s.tenant_id = v_link.tenant_id LIMIT 1;
  IF jsonb_typeof(v_iuran) IS DISTINCT FROM 'array' THEN v_iuran := '[]'::jsonb; END IF;

  WITH iuran AS (
    SELECT j ->> 'fund_id' AS fund_id, j ->> 'nama' AS nama, coalesce(j ->> 'arisan_id', '') <> '' AS arisan, urut
      FROM jsonb_array_elements(v_iuran) WITH ORDINALITY AS x(j, urut)
     WHERE coalesce(j ->> 'fund_id', '') <> ''
  ), dompet AS (
    SELECT f.id, coalesce(nullif(f.nama, ''), f.id) AS nama, coalesce(f.saldo, 0) AS saldo, f.created_at,
           regexp_replace(lower(btrim(coalesce(f.nama, ''))), '\s+', ' ', 'g') AS kunci,
           EXISTS (SELECT 1 FROM iuran i WHERE i.fund_id = f.id) AS dipakai,
           EXISTS (SELECT 1 FROM public.transaksi t WHERE t.tenant_id = v_link.tenant_id AND t.dana = f.id) AS ada_txn,
           coalesce(f.is_arisan, false)
             OR EXISTS (SELECT 1 FROM iuran i WHERE i.fund_id = f.id AND i.arisan)
             OR EXISTS (SELECT 1 FROM public.arisan a WHERE a.tenant_id = v_link.tenant_id
                         AND (a.fund_id = f.id OR 'FUND-' || a.id = f.id)) AS arisan
      FROM public.funds f WHERE f.tenant_id = v_link.tenant_id
  ), kas AS (
    -- Sama dengan aplikasi: tanpa simpan pinjam, arisan, dompet arsip, dan duplikat nama yang kosong.
    SELECT d.* FROM dompet d
     WHERE d.id <> 'SP' AND NOT d.arisan
       AND (d.dipakai OR d.kunci NOT LIKE 'arsip -%')
       AND (d.dipakai OR d.ada_txn OR d.kunci = ''
            OR NOT EXISTS (SELECT 1 FROM dompet p WHERE p.kunci = d.kunci AND p.id <> d.id AND (p.dipakai OR p.ada_txn)))
  ), mutasi AS (
    SELECT t.dana, t.jenis, t.jumlah, t.jenis_txn, t.kategori, t.metadata,
           coalesce(t.tanggal, (t.created_at AT TIME ZONE 'UTC')::date) AS tgl,
           (t.jenis_txn = 'TRANSFER_ANTAR_DANA' OR jsonb_typeof(t.metadata -> 'fund_transfer') = 'object') IS TRUE AS transfer
      FROM public.transaksi t JOIN kas k ON k.id = t.dana
     WHERE t.tenant_id = v_link.tenant_id
       AND t.jenis IN ('MASUK', 'KELUAR')
       AND t.jenis_txn IS DISTINCT FROM 'SALDO_AWAL'
       AND NOT (coalesce(t.jenis_txn, '') = 'PENGELUARAN' AND lower(coalesce(t.keterangan, '')) LIKE '%pencairan pinjaman%')
  ), dana AS (
    SELECT k.id, k.nama, k.created_at,
           k.saldo - coalesce(sum(CASE m.jenis WHEN 'MASUK' THEN m.jumlah ELSE -m.jumlah END) FILTER (WHERE m.tgl > v_sampai), 0) AS akhir,
           coalesce(sum(m.jumlah) FILTER (WHERE m.jenis = 'MASUK' AND m.tgl BETWEEN v_dari AND v_sampai), 0) AS masuk,
           coalesce(sum(m.jumlah) FILTER (WHERE m.jenis = 'KELUAR' AND m.tgl BETWEEN v_dari AND v_sampai), 0) AS keluar,
           count(m.dana) FILTER (WHERE m.tgl BETWEEN v_dari AND v_sampai) AS transaksi
      FROM kas k LEFT JOIN mutasi m ON m.dana = k.id
     GROUP BY k.id, k.nama, k.created_at, k.saldo
  ), dana_tampil AS (
    SELECT *, akhir - masuk + keluar AS awal FROM dana
     WHERE akhir <> 0 OR akhir - masuk + keluar <> 0 OR transaksi > 0
  ), pekan AS (
    SELECT m.*, (m.transfer AND EXISTS (SELECT 1 FROM kas k WHERE k.id = m.metadata #>> '{fund_transfer,counterpart_fund_id}')) AS pindah
      FROM mutasi m WHERE m.tgl BETWEEN v_dari AND v_sampai
  ), berlabel AS (
    SELECT p.jenis, p.jumlah, coalesce(
        CASE WHEN p.jenis = 'KELUAR' THEN nullif(p.metadata #>> '{expense_category,name}', '') END,
        CASE
          WHEN p.jenis_txn = 'IURAN' THEN 'Setoran ' || coalesce(
            (SELECT nullif(i.nama, '') FROM iuran i WHERE i.fund_id = p.dana ORDER BY i.urut LIMIT 1),
            (SELECT k.nama FROM kas k WHERE k.id = p.dana))
          WHEN p.jenis_txn = 'SIMPANAN' THEN 'Simpanan Warga'
          WHEN p.jenis_txn = 'PINJAMAN' THEN 'Pinjaman'
          WHEN p.jenis_txn = 'ANGSURAN' THEN 'Angsuran Pinjaman'
          WHEN p.jenis_txn = 'PENARIKAN' THEN 'Penarikan Simpanan'
          WHEN p.jenis_txn = 'PENYESUAIAN_REKONSILIASI' THEN 'Penyesuaian'
          WHEN p.transfer THEN 'Transfer Dompet'
          WHEN p.jenis_txn = 'LAIN_LAIN' AND p.dana = 'BUNGA' THEN 'Pendapatan Bunga'
          WHEN p.jenis_txn = 'LAIN_LAIN' THEN coalesce(nullif(p.kategori, ''), nullif(p.metadata #>> '{income_category,name}', ''), 'Pemasukan Lain')
          ELSE coalesce(nullif(p.kategori, ''), nullif(p.jenis_txn, ''), 'Kas') END) AS nama
      FROM pekan p WHERE NOT p.pindah
  ), per AS (
    SELECT b.jenis, b.nama, sum(b.jumlah) AS total, count(*) AS transaksi FROM berlabel b GROUP BY 1, 2
  )
  SELECT jsonb_build_object(
    'ada', true,
    'nama', coalesce(v_nama, 'Masjid'),
    'jumat', v_link.jumat, 'dari', v_dari, 'sampai', v_sampai,
    'awal', coalesce((SELECT sum(d.awal) FROM dana_tampil d), 0),
    'masuk', coalesce((SELECT sum(b.jumlah) FROM berlabel b WHERE b.jenis = 'MASUK'), 0),
    'keluar', coalesce((SELECT sum(b.jumlah) FROM berlabel b WHERE b.jenis = 'KELUAR'), 0),
    'akhir', coalesce((SELECT sum(d.akhir) FROM dana_tampil d), 0),
    'dana', coalesce((SELECT jsonb_agg(jsonb_build_object('id', d.id, 'nama', d.nama, 'awal', d.awal, 'masuk', d.masuk, 'keluar', d.keluar, 'akhir', d.akhir)
                       ORDER BY d.created_at, d.id) FROM dana_tampil d), '[]'::jsonb),
    'masukPer', coalesce((SELECT jsonb_agg(jsonb_build_object('nama', p.nama, 'total', p.total, 'transaksi', p.transaksi) ORDER BY p.total DESC, p.nama)
                           FROM per p WHERE p.jenis = 'MASUK'), '[]'::jsonb),
    'keluarPer', coalesce((SELECT jsonb_agg(jsonb_build_object('nama', p.nama, 'total', p.total, 'transaksi', p.transaksi) ORDER BY p.total DESC, p.nama)
                            FROM per p WHERE p.jenis = 'KELUAR'), '[]'::jsonb),
    'adaPindah', EXISTS (SELECT 1 FROM pekan p WHERE p.pindah))
  INTO v_hasil;
  RETURN v_hasil;
END $$;

REVOKE ALL ON FUNCTION public.dw_laporan_jumat_link(text, date), public.dw_laporan_jumat_lihat(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dw_laporan_jumat_link(text, date), public.dw_laporan_jumat_lihat(text) TO anon, authenticated;

COMMIT;
NOTIFY pgrst, 'reload schema';

-- Hasil yang benar: 1 | 2 | 0 | false
SELECT
  (SELECT count(*) FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'settings' AND column_name = 'masjid') AS kolom_harus_1,
  (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname IN ('dw_laporan_jumat_link', 'dw_laporan_jumat_lihat')) AS fungsi_harus_2,
  (SELECT count(*) FROM public.settings WHERE masjid IS NOT NULL) AS terisi_harus_0,
  (public.dw_laporan_jumat_lihat('00000000000000000000') ->> 'ada')::boolean AS kode_palsu_harus_false;
