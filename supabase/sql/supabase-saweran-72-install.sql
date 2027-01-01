-- =====================================================================
-- SQL 72: Saweran (penggalangan dana untuk anggota yang sakit atau kena musibah)
--
-- Semua anggota boleh mengusulkan; tampil ke semua setelah admin/bendahara menyetujui.
-- Uangnya titipan: kas tersendiri "Titipan Saweran" (SAWERAN), dibuat saat uang pertama dicatat.
-- Kas itu ditandai is_arisan = true, artinya "bukan kas umum": tidak ikut laporan kas, pengeluaran, dan pinjaman.
--
-- Nama penyumbang dan nominalnya hanya ada di tabel tertutup danawarga_private.saweran_ikut.
-- Transaksi di kas TIDAK memuat nama penyumbang, karena tabel transaksi bisa dibaca dari HP.
-- Terkumpul dan diserahkan selalu dihitung dari transaksi yang sungguh tercatat.
--
--   dw_saweran_daftar  -> anggota: daftar, total, nama yang tidak disembunyikan, sumbangannya sendiri.
--                         Admin/bendahara: semua sumbangan beserta buktinya.
--   dw_saweran_simpan  -> anggota mengusulkan; admin/bendahara membuat langsung atau mengubah.
--   dw_saweran_atur    -> setujui, tolak, tutup, buka, selesai, hapus.
--   dw_saweran_ikut    -> anggota mengirim bukti; admin/bendahara mencatat yang diterima langsung.
--   dw_saweran_periksa -> admin/bendahara menerima atau menolak; pemilik membatalkan yang belum diperiksa.
--   dw_saweran_serah   -> admin/bendahara mencatat penyerahan, atau memindahkan sisa ke kas lain.
--
-- Tidak mengubah tabel, saldo, atau transaksi yang sudah ada. Butuh SQL 04, 23 dan 52.
-- Aman dijalankan ulang. Pembatalan: supabase-saweran-72-rollback.sql
-- =====================================================================
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $cek$
BEGIN
  IF to_regprocedure('danawarga_rls.dw_has_role(text, text[])') IS NULL
     OR to_regprocedure('danawarga_rls.dw_my_warga_ids(text)') IS NULL
     OR to_regclass('danawarga_private.komunitas_nonaktif') IS NULL
     OR NOT EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'post_financial_transaction')
     OR NOT EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'post_fund_transfer') THEN
    RAISE EXCEPTION 'SQL 04, 23 atau 52 belum dijalankan. Tidak ada yang diubah.';
  END IF;
END $cek$;

CREATE TABLE IF NOT EXISTS danawarga_private.saweran (
  id           uuid PRIMARY KEY,
  tenant_id    text NOT NULL,
  untuk        text NOT NULL CHECK (length(untuk) BETWEEN 1 AND 80),
  keperluan    text NOT NULL CHECK (keperluan IN ('sakit', 'musibah', 'duka', 'lainnya')),
  cerita       text NOT NULL DEFAULT '' CHECK (length(cerita) <= 500),
  target       numeric CHECK (target IS NULL OR (target BETWEEN 1 AND 100000000000 AND target = trunc(target))),
  batas        date,
  status       text NOT NULL CHECK (status IN ('usulan', 'jalan', 'ditolak', 'selesai')),
  pembuat_id   text,
  pembuat_nama text NOT NULL,
  dibuat_oleh  text NOT NULL,
  dibuat_at    timestamptz NOT NULL DEFAULT now(),
  diputus_oleh text,
  diputus_at   timestamptz,
  alasan       text NOT NULL DEFAULT '' CHECK (length(alasan) <= 200),
  ditutup_at   timestamptz
);
CREATE INDEX IF NOT EXISTS saweran_tenant_idx ON danawarga_private.saweran (tenant_id, dibuat_at DESC);

CREATE TABLE IF NOT EXISTS danawarga_private.saweran_ikut (
  id          uuid PRIMARY KEY,
  saweran_id  uuid NOT NULL REFERENCES danawarga_private.saweran (id) ON DELETE CASCADE,
  tenant_id   text NOT NULL,
  warga_id    text,
  nama        text NOT NULL CHECK (length(nama) BETWEEN 1 AND 100),
  sembunyi    boolean NOT NULL DEFAULT false,
  nominal     numeric NOT NULL CHECK (nominal BETWEEN 1 AND 100000000000 AND nominal = trunc(nominal)),
  metode      text NOT NULL CHECK (metode IN ('cash', 'transfer', 'qris')),
  bukti       text NOT NULL DEFAULT '' CHECK (length(bukti) <= 1000),
  dibuat_oleh text NOT NULL,
  dibuat_at   timestamptz NOT NULL DEFAULT now(),
  ditolak_at  timestamptz,
  alasan      text NOT NULL DEFAULT '' CHECK (length(alasan) <= 200)
);
CREATE INDEX IF NOT EXISTS saweran_ikut_saweran_idx ON danawarga_private.saweran_ikut (saweran_id);

ALTER TABLE danawarga_private.saweran ENABLE ROW LEVEL SECURITY;
ALTER TABLE danawarga_private.saweran_ikut ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON danawarga_private.saweran, danawarga_private.saweran_ikut FROM PUBLIC, anon, authenticated;

-- Uang yang sungguh tercatat di kas SAWERAN. ikut kosong = uang keluar (diserahkan atau dipindahkan).
CREATE OR REPLACE FUNCTION danawarga_private.saweran_uang(p_tenant text)
RETURNS TABLE (saweran_id text, ikut_id text, masuk numeric, keluar numeric)
LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT t.metadata ->> 'saweran_id', t.metadata ->> 'saweran_ikut_id',
         sum(CASE WHEN t.jenis = 'MASUK' THEN t.jumlah ELSE 0 END), sum(CASE WHEN t.jenis = 'KELUAR' THEN t.jumlah ELSE 0 END)
    FROM public.transaksi t
   WHERE t.tenant_id = p_tenant AND t.dana = 'SAWERAN' AND t.metadata ? 'saweran_id'
   GROUP BY 1, 2
$$;

CREATE OR REPLACE FUNCTION danawarga_private.saweran_sisa(p_tenant text, p_saweran uuid)
RETURNS numeric LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT coalesce(sum(u.masuk - u.keluar), 0) FROM danawarga_private.saweran_uang(p_tenant) u WHERE u.saweran_id = p_saweran::text
$$;

-- NULL = boleh. Pengurus = admin atau bendahara.
CREATE OR REPLACE FUNCTION danawarga_private.saweran_larangan(p_tenant text, p_pengurus boolean)
RETURNS text LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT CASE
    WHEN danawarga_rls.dw_is_member(p_tenant) IS NOT TRUE THEN 'ditolak'
    WHEN p_pengurus AND danawarga_rls.dw_has_role(p_tenant, ARRAY['admin', 'bendahara']) IS NOT TRUE THEN 'ditolak'
    WHEN EXISTS (SELECT 1 FROM danawarga_private.komunitas_nonaktif n WHERE n.tenant_id = p_tenant) THEN 'nonaktif' END
$$;

-- Nama orang yang sedang login di komunitas ini.
CREATE OR REPLACE FUNCTION danawarga_private.saweran_saya(p_tenant text, OUT warga_id text, OUT nama text)
LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT w.id, left(coalesce(nullif(btrim(w.nama), ''), 'Anggota'), 100)
    FROM public.memberships m JOIN public.warga w ON w.tenant_id = m.tenant_id AND w.id = m.warga_id
   WHERE m.tenant_id = p_tenant AND m.account_id = danawarga_rls.dw_account_id() AND m.aktif IS NOT FALSE LIMIT 1
$$;

-- Satu-satunya tempat uang masuk dicatat. Kuncinya id sumbangan, jadi tidak mungkin tercatat dua kali.
CREATE OR REPLACE FUNCTION danawarga_private.saweran_catat(p_ikut uuid)
RETURNS void LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog AS $$
DECLARE
  i danawarga_private.saweran_ikut;
  s danawarga_private.saweran;
  v_saya record;
BEGIN
  SELECT * INTO i FROM danawarga_private.saweran_ikut WHERE id = p_ikut;
  SELECT * INTO s FROM danawarga_private.saweran WHERE id = i.saweran_id;
  SELECT * INTO v_saya FROM danawarga_private.saweran_saya(i.tenant_id);
  INSERT INTO public.funds (id, tenant_id, nama, saldo, is_arisan, bisa_dipinjam)
  SELECT 'SAWERAN', i.tenant_id, 'Titipan Saweran', 0, true, false
   WHERE NOT EXISTS (SELECT 1 FROM public.funds f WHERE f.tenant_id = i.tenant_id AND f.id = 'SAWERAN')
  ON CONFLICT DO NOTHING;
  PERFORM public.post_financial_transaction(
    p_tenant_id => i.tenant_id, p_idempotency_key => 'SAWERAN-IKUT-' || i.id, p_transaction_date => (now() AT TIME ZONE 'Asia/Jakarta')::date,
    p_transaction_type => 'LAIN_LAIN', p_direction => 'MASUK', p_fund_id => 'SAWERAN', p_amount => i.nominal,
    p_description => 'Saweran untuk ' || s.untuk, p_warga_id => NULL,
    p_actor => jsonb_build_object('id', coalesce(v_saya.warga_id, ''), 'nama', coalesce(v_saya.nama, '')),
    p_metadata => jsonb_build_object('source', 'saweran', 'payment_method', i.metode, 'saweran_id', s.id, 'saweran_ikut_id', i.id,
      'income_category', jsonb_build_object('id', 'SAWERAN', 'name', 'Saweran')));
END $$;

REVOKE ALL ON FUNCTION danawarga_private.saweran_uang(text), danawarga_private.saweran_sisa(text, uuid), danawarga_private.saweran_larangan(text, boolean),
  danawarga_private.saweran_saya(text), danawarga_private.saweran_catat(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.dw_saweran_daftar(p_tenant text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  v_larangan text := danawarga_private.saweran_larangan(p_tenant, false);
  v_pengurus boolean := danawarga_rls.dw_has_role(p_tenant, ARRAY['admin', 'bendahara']) IS TRUE;
  v_saya text[] := coalesce(danawarga_rls.dw_my_warga_ids(p_tenant), '{}');
  v_akun text := danawarga_rls.dw_account_id();
BEGIN
  IF v_larangan IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', v_larangan); END IF;
  RETURN jsonb_build_object('ok', true, 'saweran', coalesce((
    WITH uang AS MATERIALIZED (SELECT * FROM danawarga_private.saweran_uang(p_tenant)),
    s AS (
      SELECT * FROM danawarga_private.saweran x
       WHERE x.tenant_id = p_tenant AND (v_pengurus OR x.status IN ('jalan', 'selesai') OR x.dibuat_oleh = v_akun)
       ORDER BY x.dibuat_at DESC LIMIT 100
    ), i AS (
      SELECT k.*, coalesce(u.masuk - u.keluar, 0) AS dibayar,
             CASE WHEN coalesce(u.masuk - u.keluar, 0) > 0 THEN 'diterima' WHEN k.ditolak_at IS NOT NULL THEN 'ditolak' ELSE 'menunggu' END AS keadaan,
             (k.dibuat_oleh = v_akun AND k.warga_id IS NOT NULL AND k.warga_id = ANY (v_saya)) OR coalesce(k.warga_id = ANY (v_saya), false) AS milikku
        FROM danawarga_private.saweran_ikut k JOIN s ON s.id = k.saweran_id
        LEFT JOIN uang u ON u.ikut_id = k.id::text
    ), r AS (
      SELECT s.id, count(i.id) FILTER (WHERE i.keadaan = 'diterima') AS penyumbang,
             count(i.id) FILTER (WHERE i.keadaan = 'diterima' AND i.sembunyi) AS tanpa_nama
        FROM s LEFT JOIN i ON i.saweran_id = s.id GROUP BY s.id
    )
    SELECT jsonb_agg(jsonb_build_object(
      'id', s.id, 'untuk', s.untuk, 'keperluan', s.keperluan, 'cerita', s.cerita, 'target', s.target, 'batas', s.batas,
      'status', s.status, 'alasan', s.alasan, 'pembuat', s.pembuat_nama, 'pembuat_id', CASE WHEN v_pengurus THEN s.pembuat_id END,
      'milikku', s.dibuat_oleh = v_akun, 'dibuat_at', s.dibuat_at, 'ditutup', s.ditutup_at IS NOT NULL,
      'tutup', s.status = 'selesai' OR s.ditutup_at IS NOT NULL OR (s.batas IS NOT NULL AND s.batas < (now() AT TIME ZONE 'Asia/Jakarta')::date),
      'terkumpul', coalesce((SELECT sum(u.masuk - CASE WHEN u.ikut_id IS NULL THEN 0 ELSE u.keluar END) FROM uang u WHERE u.saweran_id = s.id::text), 0),
      'sisa', coalesce((SELECT sum(u.masuk - u.keluar) FROM uang u WHERE u.saweran_id = s.id::text), 0),
      'penyumbang', r.penyumbang, 'tanpa_nama', r.tanpa_nama,
      -- Kurang dari 3 penyumbang, nominal seseorang bisa ditebak dari totalnya, jadi namanya belum ditampilkan.
      'nama', CASE WHEN r.penyumbang >= 3 THEN coalesce((SELECT jsonb_agg(i.nama ORDER BY lower(i.nama), i.nama) FROM i
                WHERE i.saweran_id = s.id AND i.keadaan = 'diterima' AND NOT i.sembunyi), '[]'::jsonb) ELSE '[]'::jsonb END,
      'ikut', coalesce((SELECT jsonb_agg(jsonb_build_object('id', i.id, 'nama', i.nama, 'warga_id', i.warga_id, 'sembunyi', i.sembunyi, 'nominal', i.nominal,
                  'dibayar', i.dibayar, 'metode', i.metode, 'bukti', i.bukti, 'keadaan', i.keadaan, 'alasan', i.alasan, 'dibuat_at', i.dibuat_at, 'milikku', i.milikku)
                ORDER BY (i.keadaan = 'menunggu') DESC, i.dibuat_at DESC, i.id) FROM i WHERE i.saweran_id = s.id AND (v_pengurus OR i.milikku)), '[]'::jsonb),
      'serah', coalesce((SELECT jsonb_agg(jsonb_build_object('id', t.id, 'tanggal', t.tanggal, 'nominal', t.jumlah, 'penerima', t.metadata ->> 'penerima', 'ke_kas', t.metadata #>> '{fund_transfer,target_fund_id}',
                  'pindah', t.jenis_txn = 'TRANSFER_ANTAR_DANA', 'bukti', coalesce(t.bukti, '')) ORDER BY t.tanggal, t.created_at, t.id)
                FROM public.transaksi t WHERE t.tenant_id = p_tenant AND t.dana = 'SAWERAN' AND t.jenis = 'KELUAR'
                 AND t.metadata ->> 'saweran_id' = s.id::text AND NOT t.metadata ? 'saweran_ikut_id'), '[]'::jsonb))
      ORDER BY s.dibuat_at DESC, s.id)
    FROM s JOIN r ON r.id = s.id), '[]'::jsonb));
END $$;

-- p_id dibuat di HP: kiriman yang diulang karena sinyal putus tidak membuat dua saweran.
CREATE OR REPLACE FUNCTION public.dw_saweran_simpan(p_tenant text, p_id uuid, p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  v_larangan text := danawarga_private.saweran_larangan(p_tenant, false);
  v_pengurus boolean := danawarga_rls.dw_has_role(p_tenant, ARRAY['admin', 'bendahara']) IS TRUE;
  v_akun   text := danawarga_rls.dw_account_id();
  v_untuk  text := btrim(coalesce(p_data ->> 'untuk', ''));
  v_perlu  text := coalesce(p_data ->> 'keperluan', '');
  v_cerita text := btrim(coalesce(p_data ->> 'cerita', ''));
  v_target numeric;
  v_batas  date;
  v_saya   record;
  s        danawarga_private.saweran;
BEGIN
  IF v_larangan IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', v_larangan); END IF;
  IF p_id IS NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', 'tidak_sah'); END IF;
  v_target := nullif(nullif(p_data ->> 'target', ''), '0')::numeric;
  v_batas := nullif(p_data ->> 'batas', '')::date;

  PERFORM pg_advisory_xact_lock(hashtextextended('saweran:' || p_tenant, 0));
  SELECT * INTO s FROM danawarga_private.saweran x WHERE x.id = p_id FOR UPDATE;
  IF s.id IS NOT NULL THEN
    IF s.tenant_id <> p_tenant OR NOT (v_pengurus OR (s.dibuat_oleh = v_akun AND s.status = 'usulan')) THEN
      RETURN jsonb_build_object('ok', false, 'alasan', 'ditolak');
    END IF;
    IF s.status IN ('selesai', 'ditolak') THEN RETURN jsonb_build_object('ok', false, 'alasan', 'tutup'); END IF;
    UPDATE danawarga_private.saweran SET untuk = v_untuk, keperluan = v_perlu, cerita = v_cerita, target = v_target, batas = v_batas WHERE id = p_id;
    RETURN jsonb_build_object('ok', true, 'status', s.status);
  END IF;

  SELECT * INTO v_saya FROM danawarga_private.saweran_saya(p_tenant);
  IF v_saya.warga_id IS NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', 'ditolak'); END IF;
  IF NOT v_pengurus AND (SELECT count(*) FROM danawarga_private.saweran x WHERE x.tenant_id = p_tenant AND x.dibuat_oleh = v_akun AND x.status = 'usulan') >= 3 THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'penuh');
  END IF;
  INSERT INTO danawarga_private.saweran (id, tenant_id, untuk, keperluan, cerita, target, batas, status, pembuat_id, pembuat_nama, dibuat_oleh, diputus_oleh, diputus_at)
  VALUES (p_id, p_tenant, v_untuk, v_perlu, v_cerita, v_target, v_batas, CASE WHEN v_pengurus THEN 'jalan' ELSE 'usulan' END,
          v_saya.warga_id, v_saya.nama, v_akun, CASE WHEN v_pengurus THEN v_akun END, CASE WHEN v_pengurus THEN now() END);
  RETURN jsonb_build_object('ok', true, 'status', CASE WHEN v_pengurus THEN 'jalan' ELSE 'usulan' END);
EXCEPTION WHEN check_violation OR invalid_text_representation OR invalid_datetime_format OR datetime_field_overflow OR numeric_value_out_of_range THEN
  RETURN jsonb_build_object('ok', false, 'alasan', 'tidak_sah');
END $$;

CREATE OR REPLACE FUNCTION public.dw_saweran_atur(p_tenant text, p_aksi text, p_id uuid, p_teks text DEFAULT '')
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  v_larangan text := danawarga_private.saweran_larangan(p_tenant, false);
  v_pengurus boolean := danawarga_rls.dw_has_role(p_tenant, ARRAY['admin', 'bendahara']) IS TRUE;
  v_akun text := danawarga_rls.dw_account_id();
  s      danawarga_private.saweran;
BEGIN
  IF v_larangan IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', v_larangan); END IF;
  SELECT * INTO s FROM danawarga_private.saweran x WHERE x.id = p_id AND x.tenant_id = p_tenant FOR UPDATE;
  IF s.id IS NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', 'hilang'); END IF;
  IF NOT v_pengurus AND NOT (p_aksi = 'hapus' AND s.dibuat_oleh = v_akun AND s.status IN ('usulan', 'ditolak')) THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'ditolak');
  END IF;

  IF p_aksi = 'setujui' AND s.status IN ('usulan', 'ditolak') THEN
    UPDATE danawarga_private.saweran SET status = 'jalan', alasan = '', diputus_oleh = v_akun, diputus_at = now() WHERE id = p_id;
  ELSIF p_aksi = 'tolak' AND s.status = 'usulan' THEN
    UPDATE danawarga_private.saweran SET status = 'ditolak', alasan = left(btrim(coalesce(p_teks, '')), 200), diputus_oleh = v_akun, diputus_at = now() WHERE id = p_id;
  ELSIF p_aksi = 'tutup' AND s.status = 'jalan' THEN
    UPDATE danawarga_private.saweran SET ditutup_at = coalesce(ditutup_at, now()) WHERE id = p_id;
  ELSIF p_aksi = 'buka' AND s.status IN ('jalan', 'selesai') THEN
    UPDATE danawarga_private.saweran SET status = 'jalan', ditutup_at = NULL,
           batas = CASE WHEN batas < (now() AT TIME ZONE 'Asia/Jakarta')::date THEN NULL ELSE batas END WHERE id = p_id;
  ELSIF p_aksi = 'selesai' AND s.status = 'jalan' THEN
    IF danawarga_private.saweran_sisa(p_tenant, p_id) <> 0 THEN RETURN jsonb_build_object('ok', false, 'alasan', 'masih_ada_uang'); END IF;
    IF EXISTS (SELECT 1 FROM danawarga_private.saweran_ikut i WHERE i.saweran_id = p_id AND i.ditolak_at IS NULL
                AND NOT EXISTS (SELECT 1 FROM danawarga_private.saweran_uang(p_tenant) u WHERE u.ikut_id = i.id::text AND u.masuk - u.keluar > 0)) THEN
      RETURN jsonb_build_object('ok', false, 'alasan', 'masih_diperiksa');
    END IF;
    UPDATE danawarga_private.saweran SET status = 'selesai', ditutup_at = coalesce(ditutup_at, now()) WHERE id = p_id;
  ELSIF p_aksi = 'hapus' THEN
    -- Yang sudah ada sumbangan atau uangnya tidak pernah dihapus, supaya riwayatnya tetap bisa diperiksa.
    IF EXISTS (SELECT 1 FROM danawarga_private.saweran_ikut i WHERE i.saweran_id = p_id)
       OR EXISTS (SELECT 1 FROM danawarga_private.saweran_uang(p_tenant) u WHERE u.saweran_id = p_id::text) THEN
      RETURN jsonb_build_object('ok', false, 'alasan', 'ada_sumbangan');
    END IF;
    DELETE FROM danawarga_private.saweran WHERE id = p_id;
  ELSE
    RETURN jsonb_build_object('ok', false, 'alasan', 'berubah');
  END IF;
  RETURN jsonb_build_object('ok', true);
END $$;

CREATE OR REPLACE FUNCTION public.dw_saweran_ikut(p_tenant text, p_id uuid, p_saweran uuid, p_nominal numeric, p_metode text, p_bukti text DEFAULT '',
  p_sembunyi boolean DEFAULT false, p_orang_lain boolean DEFAULT false, p_nama text DEFAULT '', p_warga text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  v_larangan text := danawarga_private.saweran_larangan(p_tenant, coalesce(p_orang_lain, false));
  v_akun  text := danawarga_rls.dw_account_id();
  v_warga text := nullif(btrim(coalesce(p_warga, '')), '');
  v_nama  text := btrim(coalesce(p_nama, ''));
  v_saya  record;
  s       danawarga_private.saweran;
  v_ada   danawarga_private.saweran_ikut;
BEGIN
  IF v_larangan IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', v_larangan); END IF;
  SELECT * INTO s FROM danawarga_private.saweran x WHERE x.id = p_saweran AND x.tenant_id = p_tenant FOR UPDATE;
  IF s.id IS NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', 'hilang'); END IF;

  SELECT * INTO v_ada FROM danawarga_private.saweran_ikut i WHERE i.id = p_id;
  IF v_ada.id IS NOT NULL THEN
    IF v_ada.saweran_id <> p_saweran OR v_ada.dibuat_oleh <> v_akun THEN RETURN jsonb_build_object('ok', false, 'alasan', 'tidak_sah'); END IF;
    RETURN jsonb_build_object('ok', true);
  END IF;
  -- Pengurus masih boleh mencatat titipan susulan setelah ditutup, selama belum selesai.
  IF s.status <> 'jalan' OR (NOT coalesce(p_orang_lain, false) AND (s.ditutup_at IS NOT NULL OR s.batas < (now() AT TIME ZONE 'Asia/Jakarta')::date)) THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'tutup');
  END IF;

  IF p_orang_lain THEN
    IF v_warga IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.warga w WHERE w.tenant_id = p_tenant AND w.id = v_warga) THEN
      RETURN jsonb_build_object('ok', false, 'alasan', 'tidak_sah');
    END IF;
  ELSE
    SELECT * INTO v_saya FROM danawarga_private.saweran_saya(p_tenant);
    IF v_saya.warga_id IS NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', 'ditolak'); END IF;
    v_warga := v_saya.warga_id; v_nama := v_saya.nama;
    IF coalesce(btrim(p_bukti), '') = '' OR p_metode = 'cash' THEN RETURN jsonb_build_object('ok', false, 'alasan', 'bukti'); END IF;
    IF (SELECT count(*) FROM danawarga_private.saweran_ikut i WHERE i.saweran_id = p_saweran AND i.warga_id = v_warga AND i.ditolak_at IS NULL) >= 30 THEN
      RETURN jsonb_build_object('ok', false, 'alasan', 'penuh');
    END IF;
  END IF;
  INSERT INTO danawarga_private.saweran_ikut (id, saweran_id, tenant_id, warga_id, nama, sembunyi, nominal, metode, bukti, dibuat_oleh)
  VALUES (p_id, p_saweran, p_tenant, v_warga, v_nama, coalesce(p_sembunyi, false), p_nominal, p_metode, btrim(coalesce(p_bukti, '')), v_akun);
  IF p_orang_lain THEN PERFORM danawarga_private.saweran_catat(p_id); END IF;
  RETURN jsonb_build_object('ok', true);
EXCEPTION WHEN check_violation OR not_null_violation THEN
  RETURN jsonb_build_object('ok', false, 'alasan', 'tidak_sah');
END $$;

-- p_nominal: diisi bila uang yang benar-benar masuk berbeda dari yang ditulis penyumbang.
CREATE OR REPLACE FUNCTION public.dw_saweran_periksa(p_tenant text, p_aksi text, p_id uuid, p_nominal numeric DEFAULT NULL, p_teks text DEFAULT '')
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  v_larangan text := danawarga_private.saweran_larangan(p_tenant, p_aksi IS DISTINCT FROM 'batal');
  v_dibayar numeric;
  v_status  text;
  i danawarga_private.saweran_ikut;
BEGIN
  IF v_larangan IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', v_larangan); END IF;
  -- Kunci sawerannya dulu (urutan sama dengan fungsi lain), baru sumbangannya.
  SELECT s.status INTO v_status FROM danawarga_private.saweran s
   WHERE s.tenant_id = p_tenant AND s.id = (SELECT x.saweran_id FROM danawarga_private.saweran_ikut x WHERE x.id = p_id) FOR UPDATE;
  SELECT * INTO i FROM danawarga_private.saweran_ikut x WHERE x.id = p_id AND x.tenant_id = p_tenant FOR UPDATE;
  IF i.id IS NULL OR v_status IS NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', 'hilang'); END IF;
  SELECT coalesce(sum(u.masuk - u.keluar), 0) INTO v_dibayar FROM danawarga_private.saweran_uang(p_tenant) u WHERE u.ikut_id = p_id::text;
  IF v_dibayar > 0 THEN RETURN jsonb_build_object('ok', p_aksi = 'terima', 'alasan', 'sudah_tercatat', 'ulang', true); END IF;

  IF p_aksi = 'terima' THEN
    IF v_status <> 'jalan' THEN RETURN jsonb_build_object('ok', false, 'alasan', 'tutup'); END IF;
    UPDATE danawarga_private.saweran_ikut SET nominal = coalesce(p_nominal, nominal), ditolak_at = NULL, alasan = '' WHERE id = p_id;
    PERFORM danawarga_private.saweran_catat(p_id);
  ELSIF p_aksi = 'tolak' THEN
    UPDATE danawarga_private.saweran_ikut SET ditolak_at = now(), alasan = left(btrim(coalesce(p_teks, '')), 200) WHERE id = p_id;
  ELSIF p_aksi = 'batal' AND i.dibuat_oleh = danawarga_rls.dw_account_id() THEN
    DELETE FROM danawarga_private.saweran_ikut WHERE id = p_id;
  ELSE
    RETURN jsonb_build_object('ok', false, 'alasan', 'ditolak');
  END IF;
  RETURN jsonb_build_object('ok', true);
EXCEPTION WHEN check_violation THEN
  RETURN jsonb_build_object('ok', false, 'alasan', 'tidak_sah');
END $$;

-- p_data: { nominal, tanggal, metode, penerima, bukti } untuk menyerahkan, atau { ke_kas } untuk memindahkan seluruh sisa.
CREATE OR REPLACE FUNCTION public.dw_saweran_serah(p_tenant text, p_id uuid, p_saweran uuid, p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  v_larangan text := danawarga_private.saweran_larangan(p_tenant, true);
  v_kunci    text := 'SAWERAN-SERAH-' || p_id;
  v_hari     date := (now() AT TIME ZONE 'Asia/Jakarta')::date;
  v_kas      text := nullif(btrim(coalesce(p_data ->> 'ke_kas', '')), '');
  v_penerima text := btrim(coalesce(p_data ->> 'penerima', ''));
  v_metode   text := coalesce(p_data ->> 'metode', '');
  v_nominal  numeric;
  v_tanggal  date;
  v_sisa     numeric;
  v_saya     record;
  v_actor    jsonb;
  s          danawarga_private.saweran;
BEGIN
  IF v_larangan IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', v_larangan); END IF;
  SELECT * INTO s FROM danawarga_private.saweran x WHERE x.id = p_saweran AND x.tenant_id = p_tenant FOR UPDATE;
  IF s.id IS NULL OR p_id IS NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', 'hilang'); END IF;
  IF EXISTS (SELECT 1 FROM public.transaksi t WHERE t.tenant_id = p_tenant AND t.idempotency_key IN (v_kunci, v_kunci || ':OUT')) THEN
    RETURN jsonb_build_object('ok', true, 'ulang', true);
  END IF;
  IF s.status <> 'jalan' THEN RETURN jsonb_build_object('ok', false, 'alasan', 'tutup'); END IF;
  v_sisa := danawarga_private.saweran_sisa(p_tenant, p_saweran);
  SELECT * INTO v_saya FROM danawarga_private.saweran_saya(p_tenant);
  v_actor := jsonb_build_object('id', coalesce(v_saya.warga_id, ''), 'nama', coalesce(v_saya.nama, ''));

  IF v_kas IS NOT NULL THEN
    IF v_sisa <= 0 THEN RETURN jsonb_build_object('ok', false, 'alasan', 'kurang', 'sisa', greatest(v_sisa, 0)); END IF;
    IF v_kas IN ('SAWERAN', 'SP', 'JASA_ADMIN', 'BUNGA') OR v_kas LIKE 'FUND-%'
       OR NOT EXISTS (SELECT 1 FROM public.funds f WHERE f.tenant_id = p_tenant AND f.id = v_kas AND f.is_arisan IS NOT TRUE) THEN
      RETURN jsonb_build_object('ok', false, 'alasan', 'kas');
    END IF;
    PERFORM public.post_fund_transfer(
      p_tenant_id => p_tenant, p_idempotency_key => v_kunci, p_transaction_date => v_hari, p_source_fund_id => 'SAWERAN', p_target_fund_id => v_kas,
      p_amount => v_sisa, p_description => 'Sisa saweran untuk ' || s.untuk, p_actor => v_actor, p_metadata => jsonb_build_object('saweran_id', s.id));
    RETURN jsonb_build_object('ok', true);
  END IF;

  v_nominal := (p_data ->> 'nominal')::numeric;
  v_tanggal := coalesce(nullif(p_data ->> 'tanggal', '')::date, v_hari);
  IF v_nominal IS NULL OR v_nominal < 1 OR v_nominal <> trunc(v_nominal) OR v_tanggal > v_hari OR v_metode NOT IN ('cash', 'transfer', 'qris')
     OR length(v_penerima) NOT BETWEEN 1 AND 80 OR length(coalesce(p_data ->> 'bukti', '')) > 1000 THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'tidak_sah');
  END IF;
  IF v_nominal > v_sisa THEN RETURN jsonb_build_object('ok', false, 'alasan', 'kurang', 'sisa', greatest(v_sisa, 0)); END IF;
  PERFORM public.post_financial_transaction(
    p_tenant_id => p_tenant, p_idempotency_key => v_kunci, p_transaction_date => v_tanggal, p_transaction_type => 'PENGELUARAN', p_direction => 'KELUAR',
    p_fund_id => 'SAWERAN', p_amount => v_nominal, p_description => format('Saweran untuk %s diserahkan, diterima %s', s.untuk, v_penerima),
    p_proof => coalesce(p_data ->> 'bukti', ''), p_actor => v_actor,
    p_metadata => jsonb_build_object('source', 'saweran', 'payment_method', v_metode, 'saweran_id', s.id, 'penerima', v_penerima,
      'expense_category', jsonb_build_object('id', 'LAINNYA', 'name', 'Saweran')));
  RETURN jsonb_build_object('ok', true);
EXCEPTION WHEN invalid_text_representation OR invalid_datetime_format OR datetime_field_overflow OR numeric_value_out_of_range THEN
  RETURN jsonb_build_object('ok', false, 'alasan', 'tidak_sah');
END $$;

REVOKE ALL ON FUNCTION public.dw_saweran_daftar(text), public.dw_saweran_simpan(text, uuid, jsonb), public.dw_saweran_atur(text, text, uuid, text),
  public.dw_saweran_ikut(text, uuid, uuid, numeric, text, text, boolean, boolean, text, text), public.dw_saweran_periksa(text, text, uuid, numeric, text),
  public.dw_saweran_serah(text, uuid, uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dw_saweran_daftar(text), public.dw_saweran_simpan(text, uuid, jsonb), public.dw_saweran_atur(text, text, uuid, text),
  public.dw_saweran_ikut(text, uuid, uuid, numeric, text, text, boolean, boolean, text, text), public.dw_saweran_periksa(text, text, uuid, numeric, text),
  public.dw_saweran_serah(text, uuid, uuid, jsonb) TO authenticated;

COMMIT;
NOTIFY pgrst, 'reload schema';

-- Hasil yang benar: 2 | 6 | false
SELECT
  (SELECT count(*) FROM pg_tables WHERE schemaname = 'danawarga_private' AND tablename IN ('saweran', 'saweran_ikut')) AS tabel_harus_2,
  (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname LIKE 'dw\_saweran\_%') AS fungsi_harus_6,
  has_function_privilege('anon', 'public.dw_saweran_daftar(text)', 'EXECUTE') AS tamu_harus_false;
