-- =====================================================================
-- SQL 65: Surat Warga (kop, template, permohonan, dan nomor otomatis)
--
-- Isian permohonan (NIK, KK, keperluan, dan lain-lain) disimpan TERENKRIPSI dengan kunci yang sama dengan Data Warga.
-- PENTING: jangan menghapus rahasia "dw_data_warga_v1" di Vault. Tanpa kunci itu isinya tidak bisa dibuka lagi.
--
--   dw_surat_semua  -> admin: kop, template, nomor berikutnya, dan daftar permohonan.
--   dw_surat_atur   -> admin: menyimpan kop dan template, menyalakan atau mematikan fitur.
--   dw_surat_saya   -> warga: jenis surat yang aktif dan permohonannya sendiri saja.
--   dw_surat_ajukan -> warga mengajukan untuk dirinya; admin untuk siapa pun.
--   dw_surat_buka   -> satu surat lengkap: admin atau pemiliknya.
--   dw_surat_ubah   -> perbaiki isian, batalkan, setujui (memberi nomor), tolak, bisa diambil.
--
-- Komunitas yang memakai fitur ini ikut dijaga tabel peran dan akunnya oleh penjaga SQL 58, supaya tidak ada yang
-- bisa mengangkat dirinya menjadi admin lalu membaca NIK warga.
-- TIDAK menyentuh saldo, kas, iuran, atau transaksi apa pun.
--
-- Butuh SQL 58. Aman dijalankan ulang. Bila SQL 58 dijalankan ulang, jalankan lagi SQL ini sesudahnya.
-- Pembatalan: supabase-surat-65-rollback.sql
-- =====================================================================
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $cek$
BEGIN
  IF to_regprocedure('danawarga_private.data_warga_tolak(text, boolean)') IS NULL OR to_regprocedure('danawarga_private.data_warga_jaga()') IS NULL THEN
    RAISE EXCEPTION 'SQL 58 belum dijalankan. Tidak ada yang diubah.';
  END IF;
  PERFORM danawarga_private.data_warga_kunci();
END $cek$;

-- Penanda untuk tampilan menu saja. Yang menentukan tetap tabel tertutup di bawah.
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS surat_aktif boolean;

CREATE TABLE IF NOT EXISTS danawarga_private.surat_setelan (
  tenant_id   text PRIMARY KEY REFERENCES public.komunitas (id) ON DELETE CASCADE,
  aktif       boolean NOT NULL DEFAULT true,
  kop         jsonb NOT NULL,                  -- identitas RT, baris kop, logo, dan aturan nomor
  daftar      jsonb NOT NULL,                  -- template jenis surat
  awal_tahun  integer NOT NULL,                -- tahun saat nomor awal ditetapkan admin
  versi       integer NOT NULL DEFAULT 1,
  diubah_oleh text NOT NULL DEFAULT '',
  diubah_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS danawarga_private.surat_permohonan (
  id           uuid PRIMARY KEY,
  tenant_id    text NOT NULL REFERENCES public.komunitas (id) ON DELETE CASCADE,
  warga_id     text,                           -- pemilik; kosong = dibuat admin untuk orang di luar daftar warga
  jenis_id     text NOT NULL,
  status       text NOT NULL DEFAULT 'menunggu' CHECK (status IN ('menunggu', 'disetujui', 'siap', 'ditolak', 'batal')),
  isi          bytea NOT NULL,                 -- {template, kop, nilai, alasan, tanggal}
  nomor        integer,
  tahun        integer,
  versi        integer NOT NULL DEFAULT 1,
  dibuat_oleh  text NOT NULL DEFAULT '',
  dibuat_at    timestamptz NOT NULL DEFAULT now(),
  diputus_oleh text,
  diputus_at   timestamptz,
  siap_at      timestamptz
);
CREATE INDEX IF NOT EXISTS surat_permohonan_tenant_idx ON danawarga_private.surat_permohonan (tenant_id, dibuat_at DESC);
CREATE INDEX IF NOT EXISTS surat_permohonan_warga_idx ON danawarga_private.surat_permohonan (tenant_id, warga_id);

ALTER TABLE danawarga_private.surat_setelan ENABLE ROW LEVEL SECURITY;
ALTER TABLE danawarga_private.surat_permohonan ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON danawarga_private.surat_setelan, danawarga_private.surat_permohonan FROM PUBLIC, anon, authenticated;

-- Penjaga peran dan akun SQL 58 berlaku juga untuk komunitas yang memakai Surat.
CREATE OR REPLACE FUNCTION danawarga_private.data_warga_dijaga(p_tenant text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT (EXISTS (SELECT 1 FROM danawarga_private.data_warga_setelan s WHERE s.tenant_id = p_tenant)
       OR EXISTS (SELECT 1 FROM danawarga_private.surat_setelan s WHERE s.tenant_id = p_tenant)) AND NOT danawarga_private.kunci_uang_nyala(p_tenant)
$$;

-- ── Fungsi bantu ────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION danawarga_private.surat_hari_ini()
RETURNS date LANGUAGE sql STABLE SET search_path = pg_catalog AS $$ SELECT (now() AT TIME ZONE 'Asia/Jakarta')::date $$;

CREATE OR REPLACE FUNCTION danawarga_private.surat_warga_saya(p_tenant text)
RETURNS text LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT m.warga_id FROM public.memberships m WHERE m.tenant_id = p_tenant AND m.account_id = danawarga_rls.dw_account_id() LIMIT 1
$$;

CREATE OR REPLACE FUNCTION danawarga_private.surat_template(p_daftar jsonb, p_id text)
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$
  SELECT x FROM jsonb_array_elements(p_daftar) x WHERE x ->> 'id' = p_id LIMIT 1
$$;

-- Nomor berikutnya: satu angka di atas yang terbesar, atau nomor awal dari admin bila lebih besar.
CREATE OR REPLACE FUNCTION danawarga_private.surat_nomor_berikut(s danawarga_private.surat_setelan, p_jenis text)
RETURNS integer LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT greatest(
    coalesce((SELECT max(p.nomor) FROM danawarga_private.surat_permohonan p
               WHERE p.tenant_id = s.tenant_id AND (s.kop #>> '{nomor,per}' <> 'jenis' OR p.jenis_id = p_jenis)
                 AND (s.kop #>> '{nomor,ulang}' <> 'tahun' OR p.tahun = extract(year FROM danawarga_private.surat_hari_ini())::integer)), 0) + 1,
    CASE WHEN s.kop #>> '{nomor,ulang}' <> 'tahun' OR s.awal_tahun = extract(year FROM danawarga_private.surat_hari_ini())::integer THEN (s.kop #>> '{nomor,awal}')::integer ELSE 1 END)
$$;

-- Hanya isian yang dipakai template yang disimpan. Yang diisi aplikasi (nomor, tanggal, identitas RT) tidak diterima dari luar.
CREATE OR REPLACE FUNCTION danawarga_private.surat_nilai(p_template jsonb, p_nilai jsonb, p_wajib boolean)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path = pg_catalog AS $$
DECLARE v_id text; v text; v_hasil jsonb := '{}';
BEGIN
  IF jsonb_typeof(p_nilai) IS DISTINCT FROM 'object' THEN RETURN '{"galat":"Isian belum benar."}'; END IF;
  FOR v_id IN
    SELECT m[1] FROM regexp_matches(p_template::text, '\{\{(\w+)\}\}', 'g') m
    UNION SELECT b ->> 'kolom' FROM jsonb_array_elements(p_template -> 'isi') b WHERE b ->> 'jenis' = 'pilihan'
  LOOP
    CONTINUE WHEN v_id IS NULL OR v_id IN ('nomor_urut', 'bulan_romawi', 'bulan_angka', 'tahun', 'tanggal_surat', 'tempat_surat', 'rt', 'rw', 'kelurahan', 'kecamatan', 'kota', 'ketua_rt', 'ketua_rw');
    v := btrim(coalesce(p_nilai ->> v_id, ''));
    IF v = '' THEN
      IF p_wajib THEN RETURN '{"galat":"Masih ada isian yang kosong."}'; END IF;
      CONTINUE;
    END IF;
    IF length(v) > 500 THEN RETURN '{"galat":"Ada isian yang terlalu panjang."}'; END IF;
    IF v_id IN ('nik', 'kk') THEN
      v := regexp_replace(v, '[^0-9]', '', 'g');
      IF length(v) <> 16 THEN RETURN jsonb_build_object('galat', CASE v_id WHEN 'nik' THEN 'NIK' ELSE 'Nomor KK' END || ' harus 16 angka.'); END IF;
    END IF;
    v_hasil := v_hasil || jsonb_build_object(v_id, v);
  END LOOP;
  RETURN jsonb_build_object('nilai', v_hasil);
END $$;

-- Ringkasan satu permohonan untuk daftar.
CREATE OR REPLACE FUNCTION danawarga_private.surat_ringkas(p danawarga_private.surat_permohonan, p_isi jsonb)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT jsonb_build_object('id', p.id, 'warga_id', p.warga_id, 'jenis_id', p.jenis_id, 'jenis', p_isi #>> '{template,nama}', 'nama', coalesce(p_isi #>> '{nilai,nama}', p.dibuat_oleh),
    'keperluan', p_isi #>> '{nilai,keperluan}', 'status', p.status, 'nomor', p.nomor, 'tahun', p.tahun, 'versi', p.versi, 'alasan', p_isi ->> 'alasan',
    'dibuat_oleh', p.dibuat_oleh, 'dibuat_at', p.dibuat_at, 'diputus_oleh', p.diputus_oleh, 'diputus_at', p.diputus_at, 'siap_at', p.siap_at)
$$;

CREATE OR REPLACE FUNCTION danawarga_private.surat_setelan_sah(p_kop jsonb, p_daftar jsonb)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path = pg_catalog AS $$
DECLARE k text; t jsonb; v_ids text[] := '{}';
BEGIN
  IF jsonb_typeof(p_kop) IS DISTINCT FROM 'object' OR jsonb_typeof(p_daftar) IS DISTINCT FROM 'array'
     OR length(p_kop::text) > 400000 OR length(p_daftar::text) > 600000 OR jsonb_array_length(p_daftar) > 40 THEN RETURN false; END IF;
  FOREACH k IN ARRAY ARRAY['rt', 'rw', 'kelurahan', 'kecamatan', 'kota', 'ketua_rt', 'ketua_rw', 'logo'] LOOP
    IF jsonb_typeof(p_kop -> k) IS DISTINCT FROM 'string' OR (k <> 'logo' AND length(p_kop ->> k) > 100) THEN RETURN false; END IF;
    IF k IN ('rt', 'kelurahan', 'kecamatan', 'kota') AND btrim(p_kop ->> k) = '' THEN RETURN false; END IF;
  END LOOP;
  IF p_kop ->> 'logo' <> '' AND p_kop ->> 'logo' !~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$' THEN RETURN false; END IF;
  IF jsonb_typeof(p_kop -> 'baris') IS DISTINCT FROM 'array' OR coalesce(p_kop #>> '{nomor,awal}', '') !~ '^[1-9][0-9]{0,4}$'
     OR coalesce(p_kop #>> '{nomor,per}', '') NOT IN ('semua', 'jenis') OR coalesce(p_kop #>> '{nomor,ulang}', '') NOT IN ('tahun', 'tidak') THEN RETURN false; END IF;
  FOR t IN SELECT * FROM jsonb_array_elements(p_daftar) LOOP
    IF jsonb_typeof(t) <> 'object' OR coalesce(t ->> 'id', '') !~ '^[a-z0-9_-]{2,40}$' OR t ->> 'id' = ANY (v_ids) OR length(btrim(coalesce(t ->> 'nama', ''))) NOT BETWEEN 1 AND 80
       OR jsonb_typeof(t -> 'aktif') IS DISTINCT FROM 'boolean' OR jsonb_typeof(t -> 'judul') IS DISTINCT FROM 'string' OR jsonb_typeof(t -> 'nomor') IS DISTINCT FROM 'string'
       OR jsonb_typeof(t -> 'isi') IS DISTINCT FROM 'array' OR jsonb_typeof(t -> 'ttd') IS DISTINCT FROM 'array' OR jsonb_typeof(t -> 'kolom') IS DISTINCT FROM 'array' THEN RETURN false; END IF;
    v_ids := v_ids || (t ->> 'id');
  END LOOP;
  RETURN true;
END $$;

-- ── Admin ───────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.dw_surat_semua(p_tenant text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE s danawarga_private.surat_setelan; v_alasan text; v_kunci text; v_daftar jsonb;
BEGIN
  v_alasan := danawarga_private.data_warga_tolak(p_tenant, true);
  IF v_alasan IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', v_alasan); END IF;
  SELECT * INTO s FROM danawarga_private.surat_setelan x WHERE x.tenant_id = p_tenant;
  IF s.tenant_id IS NULL THEN RETURN '{"ok":true,"ada":false,"permohonan":[]}'; END IF;
  v_kunci := danawarga_private.data_warga_kunci();
  -- Yang masih berjalan selalu tampil semua; yang sudah selesai 100 terakhir.
  SELECT coalesce(jsonb_agg(danawarga_private.surat_ringkas(p, danawarga_private.data_warga_buka(p.isi, v_kunci)) ORDER BY p.dibuat_at DESC, p.id), '[]') INTO v_daftar
    FROM danawarga_private.surat_permohonan p WHERE p.tenant_id = p_tenant AND (p.status IN ('menunggu', 'disetujui') OR p.id IN (
      SELECT z.id FROM danawarga_private.surat_permohonan z WHERE z.tenant_id = p_tenant AND z.status NOT IN ('menunggu', 'disetujui') ORDER BY z.dibuat_at DESC LIMIT 100));
  RETURN jsonb_build_object('ok', true, 'ada', true, 'aktif', s.aktif, 'kop', s.kop, 'daftar', s.daftar, 'versi', s.versi, 'permohonan', v_daftar,
    'berikut', danawarga_private.surat_nomor_berikut(s, ''));
END $$;

CREATE OR REPLACE FUNCTION public.dw_surat_atur(p_tenant text, p_data jsonb, p_versi integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE s danawarga_private.surat_setelan; v_alasan text; v_tahun integer := extract(year FROM danawarga_private.surat_hari_ini());
BEGIN
  v_alasan := danawarga_private.data_warga_tolak(p_tenant, true);
  IF v_alasan IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', v_alasan); END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('surat|' || p_tenant, 0));
  IF jsonb_typeof(p_data -> 'aktif') IS DISTINCT FROM 'boolean' OR NOT danawarga_private.surat_setelan_sah(p_data -> 'kop', p_data -> 'daftar') THEN RETURN '{"ok":false,"alasan":"tidak_sah"}'; END IF;
  SELECT * INTO s FROM danawarga_private.surat_setelan x WHERE x.tenant_id = p_tenant;
  IF s.versi IS DISTINCT FROM p_versi THEN
    -- Kiriman yang sama diulang karena sinyal putus dianggap berhasil.
    IF s.kop = p_data -> 'kop' AND s.daftar = p_data -> 'daftar' AND s.aktif = (p_data ->> 'aktif')::boolean THEN RETURN jsonb_build_object('ok', true, 'versi', s.versi); END IF;
    RETURN '{"ok":false,"alasan":"berubah"}';
  END IF;
  INSERT INTO danawarga_private.surat_setelan AS t (tenant_id, aktif, kop, daftar, awal_tahun, diubah_oleh)
  VALUES (p_tenant, (p_data ->> 'aktif')::boolean, p_data -> 'kop', p_data -> 'daftar', v_tahun, danawarga_private.data_warga_nama_saya(p_tenant))
  ON CONFLICT (tenant_id) DO UPDATE SET aktif = EXCLUDED.aktif, kop = EXCLUDED.kop, daftar = EXCLUDED.daftar, versi = t.versi + 1, diubah_oleh = EXCLUDED.diubah_oleh, diubah_at = now(),
    awal_tahun = CASE WHEN t.kop #> '{nomor,awal}' IS DISTINCT FROM EXCLUDED.kop #> '{nomor,awal}' THEN v_tahun ELSE t.awal_tahun END
  RETURNING * INTO s;
  UPDATE public.settings SET surat_aktif = s.aktif WHERE tenant_id = p_tenant AND surat_aktif IS DISTINCT FROM s.aktif;
  RETURN jsonb_build_object('ok', true, 'versi', s.versi);
END $$;

-- ── Warga ───────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.dw_surat_saya(p_tenant text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE s danawarga_private.surat_setelan; v_alasan text; v_saya text; v_kunci text; v_daftar jsonb;
BEGIN
  v_alasan := danawarga_private.data_warga_tolak(p_tenant, false);
  IF v_alasan IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', v_alasan); END IF;
  SELECT * INTO s FROM danawarga_private.surat_setelan x WHERE x.tenant_id = p_tenant;
  v_saya := danawarga_private.surat_warga_saya(p_tenant);
  IF s.tenant_id IS NULL OR v_saya IS NULL THEN RETURN '{"ok":true,"aktif":false,"daftar":[],"permohonan":[]}'; END IF;
  v_kunci := danawarga_private.data_warga_kunci();
  SELECT coalesce(jsonb_agg(danawarga_private.surat_ringkas(x.p, x.isi) || jsonb_build_object('nilai', x.isi -> 'nilai') ORDER BY (x.p).dibuat_at DESC, (x.p).id), '[]') INTO v_daftar
    FROM (SELECT p, danawarga_private.data_warga_buka(p.isi, v_kunci) AS isi FROM danawarga_private.surat_permohonan p
           WHERE p.tenant_id = p_tenant AND p.warga_id = v_saya ORDER BY p.dibuat_at DESC LIMIT 50) x;
  RETURN jsonb_build_object('ok', true, 'aktif', s.aktif, 'warga_id', v_saya, 'kop', s.kop, 'permohonan', v_daftar,
    'daftar', CASE WHEN s.aktif THEN (SELECT coalesce(jsonb_agg(t.v ORDER BY t.n), '[]') FROM jsonb_array_elements(s.daftar) WITH ORDINALITY t(v, n) WHERE (t.v ->> 'aktif')::boolean) ELSE '[]' END);
END $$;

CREATE OR REPLACE FUNCTION public.dw_surat_ajukan(p_tenant text, p_id uuid, p_jenis text, p_warga text, p_nilai jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE s danawarga_private.surat_setelan; p danawarga_private.surat_permohonan; v_alasan text; v_admin boolean; v_saya text; v_warga text; t jsonb; v jsonb;
BEGIN
  v_alasan := danawarga_private.data_warga_tolak(p_tenant, false);
  IF v_alasan IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', v_alasan); END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('surat|' || p_tenant, 0));
  v_admin := danawarga_rls.dw_has_role(p_tenant, ARRAY['admin']); v_saya := danawarga_private.surat_warga_saya(p_tenant);
  v_warga := CASE WHEN v_admin THEN nullif(p_warga, '') ELSE v_saya END;
  IF p_id IS NULL OR (NOT v_admin AND v_saya IS NULL) THEN RETURN '{"ok":false,"alasan":"ditolak"}'; END IF;
  SELECT * INTO p FROM danawarga_private.surat_permohonan x WHERE x.id = p_id;
  IF p.id IS NOT NULL THEN
    IF p.tenant_id = p_tenant AND p.warga_id IS NOT DISTINCT FROM v_warga THEN RETURN jsonb_build_object('ok', true, 'id', p.id); END IF;
    RETURN '{"ok":false,"alasan":"ditolak"}';
  END IF;
  SELECT * INTO s FROM danawarga_private.surat_setelan x WHERE x.tenant_id = p_tenant;
  IF s.tenant_id IS NULL OR NOT (s.aktif OR v_admin) THEN RETURN '{"ok":false,"alasan":"mati"}'; END IF;
  t := danawarga_private.surat_template(s.daftar, p_jenis);
  IF t IS NULL OR NOT ((t ->> 'aktif')::boolean OR v_admin) THEN RETURN '{"ok":false,"alasan":"jenis_hilang"}'; END IF;
  IF v_warga IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.warga w WHERE w.tenant_id = p_tenant AND w.id = v_warga) THEN RETURN '{"ok":false,"alasan":"warga_hilang"}'; END IF;
  IF NOT v_admin AND (SELECT count(*) FROM danawarga_private.surat_permohonan x WHERE x.tenant_id = p_tenant AND x.warga_id = v_warga AND x.status = 'menunggu') >= 10 THEN
    RETURN '{"ok":false,"alasan":"terlalu_banyak"}';
  END IF;
  v := danawarga_private.surat_nilai(t, p_nilai, NOT v_admin);
  IF v ? 'galat' THEN RETURN jsonb_build_object('ok', false, 'alasan', 'isian', 'pesan', v ->> 'galat'); END IF;
  INSERT INTO danawarga_private.surat_permohonan (id, tenant_id, warga_id, jenis_id, isi, dibuat_oleh)
  VALUES (p_id, p_tenant, v_warga, p_jenis, danawarga_private.data_warga_tutup(jsonb_build_object('template', t, 'nilai', v -> 'nilai'), danawarga_private.data_warga_kunci()),
          danawarga_private.data_warga_nama_saya(p_tenant));
  RETURN jsonb_build_object('ok', true, 'id', p_id);
END $$;

-- Selama menunggu, surat memakai template terbaru; setelah disetujui, bentuknya tidak berubah lagi.
CREATE OR REPLACE FUNCTION public.dw_surat_buka(p_tenant text, p_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE s danawarga_private.surat_setelan; p danawarga_private.surat_permohonan; v_alasan text; v_admin boolean; v_isi jsonb;
BEGIN
  v_alasan := danawarga_private.data_warga_tolak(p_tenant, false);
  IF v_alasan IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', v_alasan); END IF;
  v_admin := danawarga_rls.dw_has_role(p_tenant, ARRAY['admin']);
  SELECT * INTO p FROM danawarga_private.surat_permohonan x WHERE x.id = p_id AND x.tenant_id = p_tenant;
  IF p.id IS NULL OR NOT (v_admin OR coalesce(p.warga_id = danawarga_private.surat_warga_saya(p_tenant), false)) THEN RETURN '{"ok":false,"alasan":"hilang"}'; END IF;
  SELECT * INTO s FROM danawarga_private.surat_setelan x WHERE x.tenant_id = p_tenant;
  v_isi := danawarga_private.data_warga_buka(p.isi, danawarga_private.data_warga_kunci());
  RETURN jsonb_build_object('ok', true, 'versi_setelan', s.versi, 'berikut', CASE WHEN v_admin AND p.status = 'menunggu' THEN danawarga_private.surat_nomor_berikut(s, p.jenis_id) END,
    'surat', danawarga_private.surat_ringkas(p, v_isi) || jsonb_build_object('nilai', v_isi -> 'nilai', 'tanggal', v_isi -> 'tanggal',
      'template', CASE WHEN p.status = 'menunggu' THEN coalesce(danawarga_private.surat_template(s.daftar, p.jenis_id), v_isi -> 'template') ELSE v_isi -> 'template' END,
      'kop', coalesce(v_isi -> 'kop', '{}') || CASE WHEN v_isi ? 'kop' THEN jsonb_build_object('logo', s.kop -> 'logo') ELSE s.kop END));
END $$;

CREATE OR REPLACE FUNCTION public.dw_surat_ubah(p_tenant text, p_id uuid, p_versi integer, p_aksi text, p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  s danawarga_private.surat_setelan; p danawarga_private.surat_permohonan; v_alasan text; v_admin boolean; v_pemilik boolean; v_isi jsonb; v jsonb; t jsonb; v_ke text;
  v_boleh boolean; v_kunci text; v_nomor integer; v_tahun integer := extract(year FROM danawarga_private.surat_hari_ini());
BEGIN
  v_alasan := danawarga_private.data_warga_tolak(p_tenant, false);
  IF v_alasan IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', v_alasan); END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('surat|' || p_tenant, 0));
  v_admin := danawarga_rls.dw_has_role(p_tenant, ARRAY['admin']);
  SELECT * INTO p FROM danawarga_private.surat_permohonan x WHERE x.id = p_id AND x.tenant_id = p_tenant FOR UPDATE;
  v_pemilik := coalesce(p.warga_id = danawarga_private.surat_warga_saya(p_tenant), false);
  IF p.id IS NULL OR NOT (v_admin OR v_pemilik) THEN RETURN '{"ok":false,"alasan":"hilang"}'; END IF;
  v_ke := CASE p_aksi WHEN 'isian' THEN 'menunggu' WHEN 'batal' THEN 'batal' WHEN 'setujui' THEN 'disetujui' WHEN 'tolak' THEN 'ditolak' WHEN 'siap' THEN 'siap' WHEN 'belum_siap' THEN 'disetujui' END;
  IF v_ke IS NULL OR (NOT v_admin AND p_aksi NOT IN ('isian', 'batal')) OR (p_aksi = 'batal' AND NOT v_pemilik) THEN RETURN '{"ok":false,"alasan":"ditolak"}'; END IF;
  IF p.versi IS DISTINCT FROM p_versi THEN
    -- Tombol yang sama terkirim dua kali dianggap berhasil; selain itu suratnya sudah diubah dari HP lain.
    IF p.versi = p_versi + 1 AND p.status = v_ke AND p_aksi <> 'isian' THEN RETURN jsonb_build_object('ok', true, 'nomor', p.nomor); END IF;
    RETURN '{"ok":false,"alasan":"berubah"}';
  END IF;
  v_boleh := CASE p_aksi WHEN 'siap' THEN p.status = 'disetujui' WHEN 'belum_siap' THEN p.status = 'siap' WHEN 'tolak' THEN p.status IN ('menunggu', 'disetujui') ELSE p.status = 'menunggu' END;
  IF NOT v_boleh THEN
    RETURN '{"ok":false,"alasan":"berubah"}';
  END IF;
  SELECT * INTO s FROM danawarga_private.surat_setelan x WHERE x.tenant_id = p_tenant;
  v_kunci := danawarga_private.data_warga_kunci(); v_isi := danawarga_private.data_warga_buka(p.isi, v_kunci);
  t := coalesce(danawarga_private.surat_template(s.daftar, p.jenis_id), v_isi -> 'template');

  IF p_aksi = 'isian' THEN
    v := danawarga_private.surat_nilai(t, p_data -> 'nilai', NOT v_admin);
    IF v ? 'galat' THEN RETURN jsonb_build_object('ok', false, 'alasan', 'isian', 'pesan', v ->> 'galat'); END IF;
    v_isi := v_isi || jsonb_build_object('template', t, 'nilai', v -> 'nilai');
  ELSIF p_aksi = 'tolak' THEN
    IF length(btrim(coalesce(p_data ->> 'alasan', ''))) NOT BETWEEN 3 AND 300 THEN RETURN '{"ok":false,"alasan":"isian","pesan":"Tulis alasannya supaya pemohon tahu."}'; END IF;
    v_isi := v_isi || jsonb_build_object('alasan', btrim(p_data ->> 'alasan'));
  ELSIF p_aksi = 'setujui' THEN
    -- Yang disetujui harus sama dengan yang dilihat admin.
    IF (p_data ->> 'versi_setelan') IS DISTINCT FROM s.versi::text THEN RETURN '{"ok":false,"alasan":"berubah"}'; END IF;
    IF coalesce(p_data ->> 'nomor', '') !~ '^[1-9][0-9]{0,4}$' THEN RETURN '{"ok":false,"alasan":"isian","pesan":"Nomor suratnya belum benar."}'; END IF;
    v_nomor := (p_data ->> 'nomor')::integer;
    IF EXISTS (SELECT 1 FROM danawarga_private.surat_permohonan x WHERE x.tenant_id = p_tenant AND x.nomor = v_nomor
                 AND (s.kop #>> '{nomor,per}' <> 'jenis' OR x.jenis_id = p.jenis_id) AND (s.kop #>> '{nomor,ulang}' <> 'tahun' OR x.tahun = v_tahun)) THEN
      RETURN '{"ok":false,"alasan":"nomor_dipakai"}';
    END IF;
    v_isi := v_isi || jsonb_build_object('template', t, 'kop', s.kop - 'logo', 'tanggal', danawarga_private.surat_hari_ini());
  END IF;

  UPDATE danawarga_private.surat_permohonan SET status = v_ke, versi = versi + 1, isi = danawarga_private.data_warga_tutup(v_isi, v_kunci),
    nomor = coalesce(v_nomor, nomor), tahun = CASE WHEN v_nomor IS NOT NULL THEN v_tahun ELSE tahun END,
    diputus_oleh = CASE WHEN p_aksi IN ('setujui', 'tolak') THEN danawarga_private.data_warga_nama_saya(p_tenant) ELSE diputus_oleh END,
    diputus_at = CASE WHEN p_aksi IN ('setujui', 'tolak') THEN now() ELSE diputus_at END,
    siap_at = CASE p_aksi WHEN 'siap' THEN now() WHEN 'belum_siap' THEN NULL ELSE siap_at END
   WHERE id = p_id RETURNING * INTO p;
  RETURN jsonb_build_object('ok', true, 'nomor', p.nomor);
END $$;

-- ── Izin ────────────────────────────────────────────────────────
DO $izin$
DECLARE f regprocedure;
BEGIN
  FOR f IN SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
            WHERE n.nspname = 'danawarga_private' AND (p.proname LIKE 'surat\_%' OR p.proname = 'data_warga_dijaga') LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f);
  END LOOP;
  FOR f IN SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname LIKE 'dw\_surat\_%' LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', f);
  END LOOP;
END $izin$;

COMMIT;
NOTIFY pgrst, 'reload schema';

-- Hasil yang benar: 2 | 6 | true | 0 (angka terakhir 0 saat pertama dipasang)
SELECT
  (SELECT count(*) FROM pg_tables WHERE schemaname = 'danawarga_private' AND tablename IN ('surat_setelan', 'surat_permohonan') AND rowsecurity) AS tabel_harus_2,
  (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname IN ('dw_surat_semua', 'dw_surat_atur', 'dw_surat_saya', 'dw_surat_ajukan', 'dw_surat_buka', 'dw_surat_ubah')) AS fungsi_harus_6,
  EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'settings' AND column_name = 'surat_aktif') AS kolom_harus_true,
  (SELECT count(*) FROM danawarga_private.surat_setelan) AS sudah_memakai;
