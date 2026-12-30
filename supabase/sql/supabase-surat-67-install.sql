-- =====================================================================
-- SQL 67: Surat Warga lanjutan (sekretaris, atas nama ketua, jadwal ambil, minta perbaikan, buku surat, lencana)
--
--   dw_surat_petugas -> admin menunjuk sekretaris: paling banyak 5 warga yang boleh memeriksa dan menyetujui surat.
--   dw_surat_buku    -> buku surat satu tahun: semua surat yang sudah bernomor.
--   dw_surat_lencana -> angka kecil di menu Surat.
--
-- Sekretaris BUKAN peran akun baru. Izinnya hanya berlaku di fungsi surat: ia melihat isian semua permohonan surat,
-- tetapi tidak bisa membuka Data Warga, mengubah kop dan template, menunjuk orang lain, atau menyentuh uang.
-- TIDAK menyentuh saldo, kas, iuran, atau transaksi apa pun.
--
-- Butuh SQL 65. Aman dijalankan ulang. Bila SQL 65 dijalankan ulang, jalankan lagi SQL ini sesudahnya.
-- Tidak bergantung pada SQL 66. Pembatalan: supabase-surat-67-rollback.sql
-- =====================================================================
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $cek$
BEGIN
  IF to_regprocedure('public.dw_surat_ubah(text, uuid, integer, text, jsonb)') IS NULL THEN RAISE EXCEPTION 'SQL 65 belum dijalankan. Tidak ada yang diubah.'; END IF;
END $cek$;

ALTER TABLE danawarga_private.surat_setelan ADD COLUMN IF NOT EXISTS petugas text[] NOT NULL DEFAULT '{}';
ALTER TABLE danawarga_private.surat_permohonan ADD COLUMN IF NOT EXISTS perlu_perbaikan boolean NOT NULL DEFAULT false;

-- Admin, atau warga yang ditunjuk admin sebagai sekretaris surat.
CREATE OR REPLACE FUNCTION danawarga_private.surat_kelola(p_tenant text)
RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT danawarga_rls.dw_has_role(p_tenant, ARRAY['admin']) OR coalesce((
    SELECT danawarga_private.surat_warga_saya(p_tenant) = ANY (s.petugas) FROM danawarga_private.surat_setelan s WHERE s.tenant_id = p_tenant), false)
$$;

-- Jadwal ambil: semuanya boleh kosong. Hasil '{}' berarti tidak ada jadwal.
CREATE OR REPLACE FUNCTION danawarga_private.surat_jadwal(p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path = pg_catalog AS $$
DECLARE v_tgl text := btrim(coalesce(p_data ->> 'tanggal', '')); v_jam text := btrim(coalesce(p_data ->> 'jam', '')); v_tempat text := btrim(coalesce(p_data ->> 'tempat', ''));
BEGIN
  IF length(v_jam) > 40 OR length(v_tempat) > 120 THEN RETURN '{"galat":"Jam atau tempatnya terlalu panjang."}'; END IF;
  IF v_tgl <> '' THEN
    IF v_tgl !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}$' THEN RETURN '{"galat":"Tanggal ambilnya belum benar."}'; END IF;
    BEGIN PERFORM v_tgl::date; EXCEPTION WHEN datetime_field_overflow OR invalid_datetime_format THEN RETURN '{"galat":"Tanggal ambilnya belum benar."}'; END;
  END IF;
  RETURN jsonb_strip_nulls(jsonb_build_object('tanggal', nullif(v_tgl, ''), 'jam', nullif(v_jam, ''), 'tempat', nullif(v_tempat, '')));
END $$;

CREATE OR REPLACE FUNCTION danawarga_private.surat_ringkas(p danawarga_private.surat_permohonan, p_isi jsonb)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT jsonb_build_object('id', p.id, 'warga_id', p.warga_id, 'jenis_id', p.jenis_id, 'jenis', p_isi #>> '{template,nama}', 'nama', coalesce(p_isi #>> '{nilai,nama}', p.dibuat_oleh),
    'keperluan', p_isi #>> '{nilai,keperluan}', 'status', p.status, 'nomor', p.nomor, 'tahun', p.tahun, 'versi', p.versi, 'alasan', p_isi ->> 'alasan',
    'dibuat_oleh', p.dibuat_oleh, 'dibuat_at', p.dibuat_at, 'diputus_oleh', p.diputus_oleh, 'diputus_at', p.diputus_at, 'siap_at', p.siap_at,
    'perbaikan', CASE WHEN p.perlu_perbaikan THEN p_isi -> 'perbaikan' END, 'jadwal', p_isi -> 'jadwal')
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
  FOREACH k IN ARRAY ARRAY['wakil_nama', 'wakil_jabatan'] LOOP
    IF p_kop ? k AND (jsonb_typeof(p_kop -> k) <> 'string' OR length(p_kop ->> k) > 100) THEN RETURN false; END IF;
  END LOOP;
  IF p_kop ? 'atas_nama' AND (jsonb_typeof(p_kop -> 'atas_nama') <> 'boolean' OR (p_kop -> 'atas_nama' = 'true' AND btrim(coalesce(p_kop ->> 'wakil_nama', '')) = '')) THEN RETURN false; END IF;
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

-- ── Fungsi SQL 65 yang diperluas ────────────────────────────────
CREATE OR REPLACE FUNCTION public.dw_surat_semua(p_tenant text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE s danawarga_private.surat_setelan; v_alasan text; v_kunci text; v_daftar jsonb;
BEGIN
  v_alasan := danawarga_private.data_warga_tolak(p_tenant, false);
  IF v_alasan IS NULL AND NOT danawarga_private.surat_kelola(p_tenant) THEN v_alasan := 'ditolak'; END IF;
  IF v_alasan IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', v_alasan); END IF;
  SELECT * INTO s FROM danawarga_private.surat_setelan x WHERE x.tenant_id = p_tenant;
  IF s.tenant_id IS NULL THEN RETURN '{"ok":true,"ada":false,"permohonan":[]}'; END IF;
  v_kunci := danawarga_private.data_warga_kunci();
  -- Yang masih berjalan selalu tampil semua; yang sudah selesai 100 terakhir.
  SELECT coalesce(jsonb_agg(danawarga_private.surat_ringkas(p, danawarga_private.data_warga_buka(p.isi, v_kunci)) ORDER BY p.dibuat_at DESC, p.id), '[]') INTO v_daftar
    FROM danawarga_private.surat_permohonan p WHERE p.tenant_id = p_tenant AND (p.status IN ('menunggu', 'disetujui') OR p.id IN (
      SELECT z.id FROM danawarga_private.surat_permohonan z WHERE z.tenant_id = p_tenant AND z.status NOT IN ('menunggu', 'disetujui') ORDER BY z.dibuat_at DESC LIMIT 100));
  RETURN jsonb_build_object('ok', true, 'ada', true, 'aktif', s.aktif, 'kop', s.kop, 'daftar', s.daftar, 'versi', s.versi, 'permohonan', v_daftar, 'admin', danawarga_rls.dw_has_role(p_tenant, ARRAY['admin']), 'petugas', to_jsonb(s.petugas),
    'berikut', danawarga_private.surat_nomor_berikut(s, ''));
END $$;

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
  RETURN jsonb_build_object('ok', true, 'aktif', s.aktif, 'warga_id', v_saya, 'petugas', v_saya = ANY (s.petugas), 'kop', s.kop, 'permohonan', v_daftar,
    'daftar', CASE WHEN s.aktif THEN (SELECT coalesce(jsonb_agg(t.v ORDER BY t.n), '[]') FROM jsonb_array_elements(s.daftar) WITH ORDINALITY t(v, n) WHERE (t.v ->> 'aktif')::boolean) ELSE '[]' END);
END $$;

CREATE OR REPLACE FUNCTION public.dw_surat_ajukan(p_tenant text, p_id uuid, p_jenis text, p_warga text, p_nilai jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE s danawarga_private.surat_setelan; p danawarga_private.surat_permohonan; v_alasan text; v_admin boolean; v_saya text; v_warga text; t jsonb; v jsonb;
BEGIN
  v_alasan := danawarga_private.data_warga_tolak(p_tenant, false);
  IF v_alasan IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', v_alasan); END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('surat|' || p_tenant, 0));
  v_admin := danawarga_private.surat_kelola(p_tenant); v_saya := danawarga_private.surat_warga_saya(p_tenant);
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

CREATE OR REPLACE FUNCTION public.dw_surat_buka(p_tenant text, p_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE s danawarga_private.surat_setelan; p danawarga_private.surat_permohonan; v_alasan text; v_admin boolean; v_isi jsonb;
BEGIN
  v_alasan := danawarga_private.data_warga_tolak(p_tenant, false);
  IF v_alasan IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', v_alasan); END IF;
  v_admin := danawarga_private.surat_kelola(p_tenant);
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
  v_admin := danawarga_private.surat_kelola(p_tenant);
  SELECT * INTO p FROM danawarga_private.surat_permohonan x WHERE x.id = p_id AND x.tenant_id = p_tenant FOR UPDATE;
  v_pemilik := coalesce(p.warga_id = danawarga_private.surat_warga_saya(p_tenant), false);
  IF p.id IS NULL OR NOT (v_admin OR v_pemilik) THEN RETURN '{"ok":false,"alasan":"hilang"}'; END IF;
  v_ke := CASE p_aksi WHEN 'isian' THEN 'menunggu' WHEN 'batal' THEN 'batal' WHEN 'setujui' THEN 'disetujui' WHEN 'tolak' THEN 'ditolak' WHEN 'siap' THEN 'siap' WHEN 'belum_siap' THEN 'disetujui'
    WHEN 'perbaikan' THEN 'menunggu' WHEN 'jadwal' THEN 'siap' END;
  IF v_ke IS NULL OR (NOT v_admin AND p_aksi NOT IN ('isian', 'batal')) OR (p_aksi = 'batal' AND NOT v_pemilik) THEN RETURN '{"ok":false,"alasan":"ditolak"}'; END IF;
  IF p.versi IS DISTINCT FROM p_versi THEN
    -- Tombol yang sama terkirim dua kali dianggap berhasil; selain itu suratnya sudah diubah dari HP lain.
    IF p.versi = p_versi + 1 AND p.status = v_ke AND p_aksi NOT IN ('isian', 'jadwal') AND (p_aksi <> 'perbaikan' OR p.perlu_perbaikan) THEN RETURN jsonb_build_object('ok', true, 'nomor', p.nomor); END IF;
    RETURN '{"ok":false,"alasan":"berubah"}';
  END IF;
  v_boleh := CASE p_aksi WHEN 'siap' THEN p.status = 'disetujui' WHEN 'belum_siap' THEN p.status = 'siap' WHEN 'jadwal' THEN p.status = 'siap' WHEN 'tolak' THEN p.status IN ('menunggu', 'disetujui') ELSE p.status = 'menunggu' END;
  IF NOT v_boleh THEN
    RETURN '{"ok":false,"alasan":"berubah"}';
  END IF;
  SELECT * INTO s FROM danawarga_private.surat_setelan x WHERE x.tenant_id = p_tenant;
  v_kunci := danawarga_private.data_warga_kunci(); v_isi := danawarga_private.data_warga_buka(p.isi, v_kunci) - 'perbaikan';
  t := coalesce(danawarga_private.surat_template(s.daftar, p.jenis_id), v_isi -> 'template');

  IF p_aksi = 'isian' THEN
    v := danawarga_private.surat_nilai(t, p_data -> 'nilai', NOT v_admin);
    IF v ? 'galat' THEN RETURN jsonb_build_object('ok', false, 'alasan', 'isian', 'pesan', v ->> 'galat'); END IF;
    v_isi := v_isi || jsonb_build_object('template', t, 'nilai', v -> 'nilai');
  ELSIF p_aksi = 'perbaikan' THEN
    -- Warga tanpa akun tidak bisa membetulkan sendiri, jadi suratnya tidak boleh menunggu dia.
    IF NOT EXISTS (SELECT 1 FROM public.memberships m WHERE m.tenant_id = p_tenant AND m.warga_id = p.warga_id AND m.account_id IS NOT NULL AND m.aktif IS NOT FALSE) THEN RETURN '{"ok":false,"alasan":"isian","pesan":"Pemohon ini tidak memakai aplikasi. Perbaiki isiannya di sini."}'; END IF;
    IF jsonb_typeof(p_data -> 'kolom') IS DISTINCT FROM 'array' OR jsonb_array_length(p_data -> 'kolom') NOT BETWEEN 1 AND 40 OR length(p_data ->> 'kolom') > 3000
       OR EXISTS (SELECT 1 FROM jsonb_array_elements(p_data -> 'kolom') x WHERE jsonb_typeof(x) <> 'string' OR x #>> '{}' !~ '^\w{1,60}$') THEN
      RETURN '{"ok":false,"alasan":"isian","pesan":"Pilih dulu isian yang perlu dibetulkan."}'; END IF;
    IF length(coalesce(p_data ->> 'catatan', '')) > 300 THEN RETURN '{"ok":false,"alasan":"isian","pesan":"Catatannya terlalu panjang."}'; END IF;
    v_isi := v_isi || jsonb_build_object('perbaikan', jsonb_build_object('kolom', p_data -> 'kolom', 'catatan', btrim(coalesce(p_data ->> 'catatan', ''))));
  ELSIF p_aksi IN ('siap', 'jadwal') THEN
    v := danawarga_private.surat_jadwal(p_data);
    IF v ? 'galat' THEN RETURN jsonb_build_object('ok', false, 'alasan', 'isian', 'pesan', v ->> 'galat'); END IF;
    v_isi := (v_isi - 'jadwal') || CASE WHEN v = '{}' THEN '{}' ELSE jsonb_build_object('jadwal', v) END;
  ELSIF p_aksi = 'belum_siap' THEN
    v_isi := v_isi - 'jadwal';
  ELSIF p_aksi = 'tolak' THEN
    IF length(btrim(coalesce(p_data ->> 'alasan', ''))) NOT BETWEEN 3 AND 300 THEN RETURN '{"ok":false,"alasan":"isian","pesan":"Tulis alasannya supaya pemohon tahu."}'; END IF;
    v_isi := v_isi || jsonb_build_object('alasan', btrim(p_data ->> 'alasan'));
  ELSIF p_aksi = 'setujui' THEN
    -- Yang disetujui harus sama dengan yang dilihat admin.
    IF (p_data ->> 'versi_setelan') IS DISTINCT FROM s.versi::text THEN RETURN '{"ok":false,"alasan":"berubah"}'; END IF;
    IF coalesce(p_data ->> 'nomor', '') !~ '^[1-9][0-9]{0,4}$' THEN RETURN '{"ok":false,"alasan":"isian","pesan":"Nomor suratnya belum benar."}'; END IF;
    IF p_data -> 'atas_nama' = 'true' AND btrim(coalesce(s.kop ->> 'wakil_nama', '')) = '' THEN RETURN '{"ok":false,"alasan":"isian","pesan":"Nama yang mewakili ketua belum diisi di kop surat."}'; END IF;
    v_nomor := (p_data ->> 'nomor')::integer;
    IF EXISTS (SELECT 1 FROM danawarga_private.surat_permohonan x WHERE x.tenant_id = p_tenant AND x.nomor = v_nomor
                 AND (s.kop #>> '{nomor,per}' <> 'jenis' OR x.jenis_id = p.jenis_id) AND (s.kop #>> '{nomor,ulang}' <> 'tahun' OR x.tahun = v_tahun)) THEN
      RETURN '{"ok":false,"alasan":"nomor_dipakai"}';
    END IF;
    v_isi := v_isi || jsonb_build_object('template', t, 'kop', (s.kop - 'logo') || jsonb_build_object('atas_nama', coalesce(p_data -> 'atas_nama', s.kop -> 'atas_nama', 'false') = 'true'), 'tanggal', danawarga_private.surat_hari_ini());
  END IF;

  UPDATE danawarga_private.surat_permohonan SET status = v_ke, versi = versi + 1, perlu_perbaikan = p_aksi = 'perbaikan', isi = danawarga_private.data_warga_tutup(v_isi, v_kunci),
    nomor = coalesce(v_nomor, nomor), tahun = CASE WHEN v_nomor IS NOT NULL THEN v_tahun ELSE tahun END,
    diputus_oleh = CASE WHEN p_aksi IN ('setujui', 'tolak') THEN danawarga_private.data_warga_nama_saya(p_tenant) ELSE diputus_oleh END,
    diputus_at = CASE WHEN p_aksi IN ('setujui', 'tolak') THEN now() ELSE diputus_at END,
    siap_at = CASE p_aksi WHEN 'siap' THEN now() WHEN 'belum_siap' THEN NULL ELSE siap_at END
   WHERE id = p_id RETURNING * INTO p;
  RETURN jsonb_build_object('ok', true, 'nomor', p.nomor);
END $$;

-- ── Baru ────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.dw_surat_petugas(p_tenant text, p_warga text[])
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE v_alasan text; v_baru text[] := ARRAY(SELECT DISTINCT x FROM unnest(coalesce(p_warga, '{}')) x WHERE x IS NOT NULL ORDER BY x);
BEGIN
  v_alasan := danawarga_private.data_warga_tolak(p_tenant, true);
  IF v_alasan IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', v_alasan); END IF;
  IF cardinality(v_baru) > 5 THEN RETURN '{"ok":false,"alasan":"isian","pesan":"Paling banyak 5 sekretaris."}'; END IF;
  -- Yang ditunjuk harus punya akun sendiri; tanpa akun ia tidak bisa membuka apa pun.
  IF EXISTS (SELECT 1 FROM unnest(v_baru) x WHERE NOT EXISTS (SELECT 1 FROM public.memberships m WHERE m.tenant_id = p_tenant AND m.warga_id = x
       AND m.aktif IS NOT FALSE AND coalesce(m.status, 'approved') NOT IN ('pending', 'pending_join', 'rejected', 'ditolak'))) THEN
    RETURN '{"ok":false,"alasan":"isian","pesan":"Warga itu belum punya akun aktif di komunitas ini."}';
  END IF;
  UPDATE danawarga_private.surat_setelan SET petugas = v_baru, diubah_oleh = danawarga_private.data_warga_nama_saya(p_tenant), diubah_at = now() WHERE tenant_id = p_tenant;
  IF NOT FOUND THEN RETURN '{"ok":false,"alasan":"mati"}'; END IF;
  RETURN jsonb_build_object('ok', true, 'petugas', to_jsonb(v_baru));
END $$;

-- Yang pernah mendapat nomor selalu tercatat, juga yang kemudian dibatalkan, supaya urutan nomornya bisa ditelusuri.
CREATE OR REPLACE FUNCTION public.dw_surat_buku(p_tenant text, p_tahun integer)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE v_alasan text; v_kunci text; v_tahun integer; v_daftar jsonb;
BEGIN
  v_alasan := danawarga_private.data_warga_tolak(p_tenant, false);
  IF v_alasan IS NULL AND NOT danawarga_private.surat_kelola(p_tenant) THEN v_alasan := 'ditolak'; END IF;
  IF v_alasan IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', v_alasan); END IF;
  v_tahun := coalesce(p_tahun, extract(year FROM danawarga_private.surat_hari_ini())::integer); v_kunci := danawarga_private.data_warga_kunci();
  WITH x AS MATERIALIZED (
    SELECT p.id, p.nomor, p.status, p.dibuat_at, p.diputus_oleh, danawarga_private.data_warga_buka(p.isi, v_kunci) AS isi
      FROM danawarga_private.surat_permohonan p WHERE p.tenant_id = p_tenant AND p.nomor IS NOT NULL AND p.tahun = v_tahun)
  SELECT coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'nomor', x.nomor, 'status', x.status, 'tanggal', x.isi ->> 'tanggal', 'jenis', x.isi #>> '{template,nama}',
      'nama', coalesce(x.isi #>> '{nilai,nama}', ''), 'keperluan', coalesce(x.isi #>> '{nilai,keperluan}', ''), 'oleh', x.diputus_oleh,
      'pola', x.isi #>> '{template,nomor}', 'kop', coalesce(x.isi -> 'kop', '{}') - 'baris' - 'nomor') ORDER BY x.isi ->> 'tanggal', x.nomor, x.dibuat_at), '[]') INTO v_daftar FROM x;
  RETURN jsonb_build_object('ok', true, 'tahun', v_tahun, 'daftar', v_daftar, 'pilihan_tahun', (
    SELECT coalesce(jsonb_agg(t.tahun ORDER BY t.tahun DESC), '[]') FROM (
      SELECT DISTINCT p.tahun FROM danawarga_private.surat_permohonan p WHERE p.tenant_id = p_tenant AND p.nomor IS NOT NULL AND p.tahun IS NOT NULL
      UNION SELECT extract(year FROM danawarga_private.surat_hari_ini())::integer) t));
END $$;

-- Tanpa membuka isi surat: hanya hitungan dan waktu kabar terakhir.
CREATE OR REPLACE FUNCTION public.dw_surat_lencana(p_tenant text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE v_saya text; v_kelola boolean;
BEGIN
  IF danawarga_private.data_warga_tolak(p_tenant, false) IS NOT NULL THEN RETURN '{"ok":false,"alasan":"ditolak"}'; END IF;
  v_saya := danawarga_private.surat_warga_saya(p_tenant); v_kelola := danawarga_private.surat_kelola(p_tenant);
  RETURN (SELECT jsonb_build_object('ok', true, 'kelola', v_kelola,
      'periksa', CASE WHEN v_kelola THEN count(*) FILTER (WHERE p.status = 'menunggu' AND NOT p.perlu_perbaikan) ELSE 0 END,
      'perbaikan', count(*) FILTER (WHERE p.warga_id = v_saya AND p.perlu_perbaikan),
      'kabar', coalesce(jsonb_agg(CASE p.status WHEN 'siap' THEN p.siap_at ELSE p.diputus_at END) FILTER (WHERE p.warga_id = v_saya AND p.status IN ('siap', 'ditolak')
        AND CASE p.status WHEN 'siap' THEN p.siap_at ELSE p.diputus_at END > now() - interval '30 days'), '[]'))
    FROM danawarga_private.surat_permohonan p WHERE p.tenant_id = p_tenant);
END $$;

-- ── Izin ────────────────────────────────────────────────────────
DO $izin$
DECLARE f regprocedure;
BEGIN
  FOR f IN SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'danawarga_private' AND p.proname LIKE 'surat\_%' LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f);
  END LOOP;
  FOR f IN SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname LIKE 'dw\_surat\_%' LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', f);
  END LOOP;
END $izin$;

COMMIT;
NOTIFY pgrst, 'reload schema';

-- Hasil yang benar: 9 | 2 | false
SELECT
  (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname LIKE 'dw\_surat\_%') AS fungsi_harus_9,
  (SELECT count(*) FROM information_schema.columns WHERE table_schema = 'danawarga_private' AND (table_name, column_name) IN (('surat_setelan', 'petugas'), ('surat_permohonan', 'perlu_perbaikan'))) AS kolom_harus_2,
  has_function_privilege('anon', 'public.dw_surat_petugas(text, text[])', 'EXECUTE') AS terbuka_harus_false;
