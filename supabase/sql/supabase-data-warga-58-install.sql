-- =====================================================================
-- SQL 58: Data Warga (data per keluarga, terenkripsi)
--
-- Isian warga (NIK, KK, anggota keluarga, dan kolom buatan admin) disimpan TERENKRIPSI di tabel tertutup.
-- Kuncinya ada di Supabase Vault, dibuat sekali saat pemasangan dan tidak pernah ditampilkan.
-- PENTING: jangan menghapus rahasia "dw_data_warga_v1" di Vault. Tanpa kunci itu isinya tidak bisa dibuka lagi.
--
--   dw_data_warga_semua  -> admin: setelan, kolom, dan semua keluarga.
--   dw_data_warga_atur   -> admin: menyalakan fitur dan mengatur kolom.
--   dw_data_warga_saya   -> warga: data keluarganya sendiri saja. Admin boleh meminta milik satu warga.
--   dw_data_warga_simpan -> warga menyimpan keluarganya; admin menyimpan untuk siapa pun, juga yang tidak punya akun.
--   dw_data_warga_hapus  -> admin menghapus satu keluarga; warga yang ditautkan keluarga lain bisa melepas diri.
--
-- Fitur MATI sampai admin menyalakannya. Saat pertama dinyalakan, kolom "Data tambahan" lama beserta isinya
-- dipindah ke tempat terkunci ini, dan yang lama baru dihapus setelah salinannya dicek sama.
--
-- Komunitas yang pernah menyalakannya juga dijaga tabel peran dan akunnya (memberships, warga, accounts), dengan
-- aturan SQL 46, supaya tidak ada yang bisa mengangkat dirinya sendiri menjadi admin. Tabel uang TIDAK disentuh.
-- TIDAK mengubah saldo, dompet, atau transaksi apa pun.
--
-- Butuh SQL 23, 46, dan 52. Aman dijalankan ulang. Pembatalan: supabase-data-warga-58-rollback.sql
-- =====================================================================
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $cek$
BEGIN
  IF to_regprocedure('danawarga_rls.dw_my_warga_ids(text)') IS NULL
     OR to_regprocedure('danawarga_private.kunci_uang_nilai(text, text, jsonb, jsonb)') IS NULL
     OR to_regclass('danawarga_private.komunitas_nonaktif') IS NULL THEN
    RAISE EXCEPTION 'SQL 23, 46, atau 52 belum dijalankan. Tidak ada yang diubah.';
  END IF;
  IF to_regclass('vault.decrypted_secrets') IS NULL OR to_regprocedure('extensions.pgp_sym_encrypt(text, text, text)') IS NULL THEN
    RAISE EXCEPTION 'Vault atau pgcrypto belum aktif. Tidak ada yang diubah.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vault.decrypted_secrets WHERE name = 'dw_data_warga_v1') THEN
    PERFORM vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'dw_data_warga_v1', 'Kunci enkripsi Data Warga. JANGAN DIHAPUS.');
  END IF;
END $cek$;

-- Penanda untuk tampilan menu saja. Yang menentukan tetap tabel tertutup di bawah.
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS data_warga_aktif boolean;

CREATE TABLE IF NOT EXISTS danawarga_private.data_warga_setelan (
  tenant_id   text PRIMARY KEY REFERENCES public.komunitas (id) ON DELETE CASCADE,
  aktif       boolean NOT NULL DEFAULT false,
  kolom       jsonb NOT NULL DEFAULT '[]'::jsonb,   -- [{id,label,jenis,untuk,pilihan,aktif,bawaan}]
  dipindah    text[] NOT NULL DEFAULT '{}',         -- kolom lama yang sudah dipindah; tidak boleh tertulis lagi di tempat lama
  setuju_oleh text NOT NULL,                        -- admin yang menyatakan menjaga kerahasiaan
  setuju_at   timestamptz NOT NULL DEFAULT now(),
  diubah_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS danawarga_private.data_warga_keluarga (
  id          uuid PRIMARY KEY,
  tenant_id   text NOT NULL REFERENCES public.komunitas (id) ON DELETE CASCADE,
  warga_id    text,                                 -- pemilik; kosong = keluarga yang tidak ada di daftar warga
  isi         bytea NOT NULL,                       -- {k: {kolom: nilai}, orang: [{id,nama,hubungan,status,warga_id,n}]}
  dilihat     text[] NOT NULL DEFAULT '{}',         -- kolom yang sudah tampil saat terakhir disimpan
  versi       integer NOT NULL DEFAULT 1,
  diubah_oleh text NOT NULL DEFAULT '',
  diubah_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS data_warga_keluarga_tenant_idx ON danawarga_private.data_warga_keluarga (tenant_id);

-- Akun warga yang termasuk satu keluarga. Satu warga hanya di satu keluarga.
CREATE TABLE IF NOT EXISTS danawarga_private.data_warga_anggota (
  tenant_id   text NOT NULL,
  warga_id    text NOT NULL,
  keluarga_id uuid NOT NULL REFERENCES danawarga_private.data_warga_keluarga (id) ON DELETE CASCADE,
  PRIMARY KEY (tenant_id, warga_id)
);
CREATE INDEX IF NOT EXISTS data_warga_anggota_keluarga_idx ON danawarga_private.data_warga_anggota (keluarga_id);

ALTER TABLE danawarga_private.data_warga_setelan ENABLE ROW LEVEL SECURITY;
ALTER TABLE danawarga_private.data_warga_keluarga ENABLE ROW LEVEL SECURITY;
ALTER TABLE danawarga_private.data_warga_anggota ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON danawarga_private.data_warga_setelan, danawarga_private.data_warga_keluarga, danawarga_private.data_warga_anggota FROM PUBLIC, anon, authenticated;

-- ── Enkripsi ────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION danawarga_private.data_warga_kunci()
RETURNS text LANGUAGE plpgsql STABLE SET search_path = pg_catalog AS $$
DECLARE v text;
BEGIN
  SELECT s.decrypted_secret INTO v FROM vault.decrypted_secrets s WHERE s.name = 'dw_data_warga_v1';
  IF v IS NULL THEN RAISE EXCEPTION 'Kunci Data Warga tidak ditemukan.'; END IF;
  RETURN v;
END $$;

CREATE OR REPLACE FUNCTION danawarga_private.data_warga_tutup(p_isi jsonb, p_kunci text)
RETURNS bytea LANGUAGE sql VOLATILE SET search_path = pg_catalog AS $$
  SELECT extensions.pgp_sym_encrypt(p_isi::text, p_kunci, 'cipher-algo=aes256, s2k-mode=1, compress-algo=0')
$$;

CREATE OR REPLACE FUNCTION danawarga_private.data_warga_buka(p_isi bytea, p_kunci text)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT extensions.pgp_sym_decrypt(p_isi, p_kunci)::jsonb
$$;

-- ── Fungsi bantu ────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION danawarga_private.data_warga_nama_saya(p_tenant text)
RETURNS text LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT coalesce((SELECT left(w.nama, 100) FROM public.memberships m JOIN public.warga w ON w.tenant_id = m.tenant_id AND w.id = m.warga_id
                    WHERE m.tenant_id = p_tenant AND m.account_id = danawarga_rls.dw_account_id() LIMIT 1), 'Admin')
$$;

CREATE OR REPLACE FUNCTION danawarga_private.data_warga_kolom_aktif(p_kolom jsonb)
RETURNS text[] LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$
  SELECT coalesce(array_agg(c ->> 'id'), '{}'::text[]) FROM jsonb_array_elements(p_kolom) c WHERE (c ->> 'aktif')::boolean
$$;

-- Isi yang boleh dikirim ke HP: hanya kolom yang sedang aktif.
CREATE OR REPLACE FUNCTION danawarga_private.data_warga_saring(p_isi jsonb, p_aktif text[])
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$
  SELECT jsonb_build_object(
    'k', (SELECT coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) FROM jsonb_each(p_isi -> 'k') e WHERE e.key = ANY (p_aktif)),
    'orang', (SELECT coalesce(jsonb_agg(o.v || jsonb_build_object('n',
        (SELECT coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) FROM jsonb_each(o.v -> 'n') e WHERE e.key = ANY (p_aktif))) ORDER BY o.n), '[]'::jsonb)
      FROM jsonb_array_elements(p_isi -> 'orang') WITH ORDINALITY o(v, n)))
$$;

-- Satu nilai dirapikan sesuai jenis kolomnya. NULL = kosong. Nilai lama yang tidak diubah selalu diterima.
CREATE OR REPLACE FUNCTION danawarga_private.data_warga_nilai(p_kolom jsonb, p_nilai text, p_lama text, OUT nilai text, OUT galat text)
LANGUAGE plpgsql STABLE SET search_path = pg_catalog AS $$
DECLARE v text := btrim(coalesce(p_nilai, '')); v_label text := p_kolom ->> 'label'; v_tgl date;
BEGIN
  IF v = '' THEN RETURN; END IF;
  IF v = p_lama THEN nilai := v; RETURN; END IF;
  IF p_kolom ->> 'id' IN ('nik', 'kk') THEN
    v := regexp_replace(v, '[^0-9]', '', 'g');
    IF length(v) <> 16 THEN galat := v_label || ' harus 16 angka.'; RETURN; END IF;
  ELSIF p_kolom ->> 'jenis' = 'angka' THEN
    v := replace(v, ',', '.');
    IF v !~ '^[0-9]{1,12}(\.[0-9]{1,2})?$' THEN galat := v_label || ' harus berupa angka.'; RETURN; END IF;
  ELSIF p_kolom ->> 'jenis' = 'tanggal' THEN
    BEGIN
      IF v !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN RAISE EXCEPTION 'x'; END IF;
      v_tgl := v::date;
    EXCEPTION WHEN OTHERS THEN galat := v_label || ' belum benar.'; RETURN; END;
    IF v_tgl < date '1900-01-01' OR v_tgl > date '2100-12-31'
       OR (p_kolom ->> 'id' = 'lahir' AND v_tgl > (now() AT TIME ZONE 'Asia/Jakarta')::date) THEN
      galat := v_label || ' belum benar.'; RETURN;
    END IF;
  ELSIF p_kolom ->> 'jenis' = 'yatidak' THEN
    IF v NOT IN ('Ya', 'Tidak') THEN galat := v_label || ' harus Ya atau Tidak.'; RETURN; END IF;
  ELSIF p_kolom ->> 'jenis' = 'pilihan' THEN
    IF NOT (p_kolom -> 'pilihan') ? v THEN galat := 'Pilihan ' || v_label || ' sudah berubah. Pilih lagi.'; RETURN; END IF;
  ELSIF length(v) > 300 THEN
    galat := v_label || ' terlalu panjang.'; RETURN;
  END IF;
  nilai := v;
END $$;

-- Merapikan seluruh isian. Kolom yang sedang dimatikan tetap memakai isi lama, jadi tidak hilang.
CREATE OR REPLACE FUNCTION danawarga_private.data_warga_rapikan(p_isi jsonb, p_kolom jsonb, p_lama jsonb)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path = pg_catalog AS $$
DECLARE
  c jsonb; o jsonb; v_lama_o jsonb; r record; v_k jsonb := '{}'; v_n jsonb; v_orang jsonb := '[]'; v_nama text; v_wid text;
  v_ids text[] := '{}'; v_wids text[] := '{}'; v_kepala integer := 0;
BEGIN
  IF jsonb_typeof(p_isi) IS DISTINCT FROM 'object' OR jsonb_typeof(p_isi -> 'orang') IS DISTINCT FROM 'array'
     OR jsonb_typeof(coalesce(p_isi -> 'k', '{}')) <> 'object' THEN RETURN '{"galat":"Isian belum benar."}'; END IF;
  IF jsonb_array_length(p_isi -> 'orang') NOT BETWEEN 1 AND 30 THEN RETURN '{"galat":"Isi 1 sampai 30 anggota keluarga."}'; END IF;
  FOR c IN SELECT * FROM jsonb_array_elements(p_kolom) x WHERE x ->> 'untuk' = 'keluarga' LOOP
    IF (c ->> 'aktif')::boolean THEN
      SELECT * INTO r FROM danawarga_private.data_warga_nilai(c, p_isi -> 'k' ->> (c ->> 'id'), p_lama -> 'k' ->> (c ->> 'id'));
      IF r.galat IS NOT NULL THEN RETURN jsonb_build_object('galat', r.galat); END IF;
    ELSE
      SELECT p_lama -> 'k' ->> (c ->> 'id') AS nilai INTO r;
    END IF;
    IF r.nilai IS NOT NULL THEN v_k := v_k || jsonb_build_object(c ->> 'id', r.nilai); END IF;
  END LOOP;
  FOR o IN SELECT * FROM jsonb_array_elements(p_isi -> 'orang') LOOP
    IF jsonb_typeof(o) <> 'object' OR jsonb_typeof(coalesce(o -> 'n', '{}')) <> 'object' THEN RETURN '{"galat":"Isian belum benar."}'; END IF;
    v_nama := btrim(coalesce(o ->> 'nama', ''));
    IF length(v_nama) NOT BETWEEN 1 AND 100 THEN RETURN '{"galat":"Isi nama tiap anggota keluarga."}'; END IF;
    IF coalesce(o ->> 'id', '') !~ '^[0-9a-f-]{36}$' OR o ->> 'id' = ANY (v_ids)
       OR coalesce(o ->> 'hubungan', '') NOT IN ('kepala', 'istri', 'suami', 'anak', 'menantu', 'cucu', 'orang_tua', 'mertua', 'famili', 'lainnya')
       OR coalesce(o ->> 'status', '') NOT IN ('tetap', 'sementara', 'pindah', 'meninggal') THEN
      RETURN jsonb_build_object('galat', 'Hubungan keluarga atau status ' || v_nama || ' belum benar.');
    END IF;
    v_ids := v_ids || (o ->> 'id');
    IF o ->> 'hubungan' = 'kepala' THEN v_kepala := v_kepala + 1; END IF;
    v_wid := nullif(o ->> 'warga_id', '');
    IF v_wid = ANY (v_wids) THEN RETURN '{"galat":"Satu warga dipilih dua kali."}'; END IF;
    IF v_wid IS NOT NULL THEN v_wids := v_wids || v_wid; END IF;
    SELECT x INTO v_lama_o FROM jsonb_array_elements(coalesce(p_lama -> 'orang', '[]')) x WHERE x ->> 'id' = o ->> 'id';
    v_n := '{}';
    FOR c IN SELECT * FROM jsonb_array_elements(p_kolom) x WHERE x ->> 'untuk' = 'orang' LOOP
      IF (c ->> 'aktif')::boolean THEN
        SELECT * INTO r FROM danawarga_private.data_warga_nilai(c, o -> 'n' ->> (c ->> 'id'), v_lama_o -> 'n' ->> (c ->> 'id'));
        IF r.galat IS NOT NULL THEN RETURN jsonb_build_object('galat', v_nama || ': ' || r.galat); END IF;
      ELSE
        SELECT v_lama_o -> 'n' ->> (c ->> 'id') AS nilai INTO r;
      END IF;
      IF r.nilai IS NOT NULL THEN v_n := v_n || jsonb_build_object(c ->> 'id', r.nilai); END IF;
    END LOOP;
    v_orang := v_orang || jsonb_build_array(jsonb_build_object('id', o ->> 'id', 'nama', v_nama, 'hubungan', o ->> 'hubungan',
      'status', o ->> 'status', 'warga_id', v_wid, 'n', v_n));
  END LOOP;
  IF v_kepala <> 1 THEN RETURN '{"galat":"Harus ada satu kepala keluarga."}'; END IF;
  RETURN jsonb_build_object('isi', jsonb_build_object('k', v_k, 'orang', v_orang), 'warga', to_jsonb(v_wids));
END $$;

-- Memeriksa daftar kolom dari admin. Jenis dan sasaran kolom yang sudah ada tidak bisa berubah, dan kolom yang
-- tidak ikut terkirim (aplikasi versi lama) dipertahankan: kolom hanya hilang bila sengaja dihapus.
CREATE OR REPLACE FUNCTION danawarga_private.data_warga_kolom_rapikan(p_baru jsonb, p_lama jsonb, p_hapus text[])
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path = pg_catalog AS $$
DECLARE c jsonb; v_lama jsonb; v_hasil jsonb := '[]'; v_ids text[] := '{}'; v_pilihan jsonb; v_jenis text; v_untuk text; v_label text;
BEGIN
  IF jsonb_typeof(p_baru) IS DISTINCT FROM 'array' OR jsonb_array_length(p_baru) > 60 THEN RETURN NULL; END IF;
  FOR c IN SELECT * FROM jsonb_array_elements(p_baru) LOOP
    IF jsonb_typeof(c) <> 'object' OR coalesce(c ->> 'id', '') !~ '^[a-z0-9_]{2,40}$' OR c ->> 'id' = ANY (v_ids) THEN RETURN NULL; END IF;
    CONTINUE WHEN c ->> 'id' = ANY (p_hapus);
    SELECT x INTO v_lama FROM jsonb_array_elements(p_lama) x WHERE x ->> 'id' = c ->> 'id';
    v_jenis := coalesce(v_lama ->> 'jenis', c ->> 'jenis');
    v_untuk := coalesce(v_lama ->> 'untuk', c ->> 'untuk');
    v_label := btrim(coalesce(c ->> 'label', ''));
    IF coalesce(v_jenis, '') NOT IN ('teks', 'angka', 'tanggal', 'pilihan', 'yatidak') OR coalesce(v_untuk, '') NOT IN ('keluarga', 'orang')
       OR length(v_label) NOT BETWEEN 1 AND 60 THEN RETURN NULL; END IF;
    v_pilihan := '[]';
    IF v_jenis = 'pilihan' THEN
      IF jsonb_typeof(c -> 'pilihan') IS DISTINCT FROM 'array' THEN RETURN NULL; END IF;
      SELECT coalesce(jsonb_agg(p.v ORDER BY p.n), '[]') INTO v_pilihan
        FROM (SELECT btrim(e.v) AS v, min(e.n) AS n FROM jsonb_array_elements_text(c -> 'pilihan') WITH ORDINALITY e(v, n)
               WHERE length(btrim(e.v)) BETWEEN 1 AND 60 GROUP BY btrim(e.v)) p;
      IF jsonb_array_length(v_pilihan) NOT BETWEEN 1 AND 40 THEN RETURN NULL; END IF;
    END IF;
    v_ids := v_ids || (c ->> 'id');
    v_hasil := v_hasil || jsonb_build_array(jsonb_build_object('id', c ->> 'id', 'label', v_label, 'jenis', v_jenis, 'untuk', v_untuk,
      'pilihan', v_pilihan, 'aktif', c -> 'aktif' = 'true'::jsonb, 'bawaan', c -> 'bawaan' = 'true'::jsonb));
  END LOOP;
  FOR c IN SELECT * FROM jsonb_array_elements(p_lama) x WHERE NOT x ->> 'id' = ANY (v_ids || p_hapus) LOOP
    v_hasil := v_hasil || jsonb_build_array(c);
  END LOOP;
  RETURN v_hasil;
END $$;

CREATE OR REPLACE FUNCTION danawarga_private.data_warga_tolak(p_tenant text, p_admin boolean)
RETURNS text LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT CASE
    WHEN NOT danawarga_rls.dw_is_member(p_tenant) OR (p_admin AND NOT danawarga_rls.dw_has_role(p_tenant, ARRAY['admin'])) THEN 'ditolak'
    WHEN EXISTS (SELECT 1 FROM danawarga_private.komunitas_nonaktif n WHERE n.tenant_id = p_tenant) THEN 'ditolak' END
$$;

-- ── Memindahkan "Data tambahan" lama ────────────────────────────
-- Hanya isi yang salinannya sudah terbaca sama yang dihapus dari tempat lama. Yang tidak bisa dipindah dibiarkan.
CREATE OR REPLACE FUNCTION danawarga_private.data_warga_pindahkan(p_tenant text)
RETURNS integer LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog AS $$
DECLARE
  v_kunci text := danawarga_private.data_warga_kunci(); v_def jsonb; f jsonb; w record; v_id text; v_ke text; v_label text; v_jenis text;
  v_peta jsonb := '{}'; v_kolom jsonb; v_fam danawarga_private.data_warga_keluarga; v_isi jsonb; v_cek jsonb; v_i integer; v_nilai text; v_ada text;
  v_selesai text[]; v_jumlah integer := 0; r record;
BEGIN
  SELECT CASE WHEN jsonb_typeof(s.custom_fields) = 'array' THEN s.custom_fields ELSE '[]' END INTO v_def FROM public.settings s WHERE s.tenant_id = p_tenant;
  SELECT s.kolom INTO v_kolom FROM danawarga_private.data_warga_setelan s WHERE s.tenant_id = p_tenant;
  FOR f IN SELECT x FROM jsonb_array_elements(coalesce(v_def, '[]')) x LOOP
    v_id := f ->> 'id'; v_label := left(coalesce(nullif(btrim(f ->> 'label'), ''), 'Tanpa nama'), 60);
    -- Kolom nomor SINOMAN dipakai hitungan iuran keluarga, jadi tetap di tempatnya.
    CONTINUE WHEN coalesce(v_id, '') !~ '^[a-z0-9_]{2,40}$' OR v_label ~* 'sinoman';
    v_ke := v_id;
    -- Kolom lama bernama NIK / No KK digabung ke kolom bawaan bila semua isinya memang 16 angka.
    IF v_label ~* '^\s*(no\.?|nomor)?\s*(nik|kk)\s*$' AND NOT EXISTS (
         SELECT 1 FROM public.warga x WHERE x.tenant_id = p_tenant AND btrim(coalesce(x.custom_values ->> v_id, '')) !~ '^([0-9]{16})?$') THEN
      v_ke := CASE WHEN v_label ~* 'nik' THEN 'nik' ELSE 'kk' END;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_kolom) x WHERE x ->> 'id' = v_ke) THEN
      v_jenis := CASE f ->> 'type' WHEN 'number' THEN 'angka' WHEN 'date' THEN 'tanggal' WHEN 'select' THEN 'pilihan' ELSE 'teks' END;
      SELECT coalesce(jsonb_agg(DISTINCT btrim(p)), '[]') INTO v_cek FROM regexp_split_to_table(coalesce(f ->> 'options', ''), ',') p WHERE length(btrim(p)) BETWEEN 1 AND 60;
      IF v_jenis = 'pilihan' AND jsonb_array_length(v_cek) = 0 THEN v_jenis := 'teks'; END IF;
      v_kolom := v_kolom || jsonb_build_array(jsonb_build_object('id', v_ke, 'label', CASE v_ke WHEN 'nik' THEN 'NIK' WHEN 'kk' THEN 'Nomor KK' ELSE v_label END,
        'jenis', CASE WHEN v_ke IN ('nik', 'kk') THEN 'teks' ELSE v_jenis END, 'untuk', CASE v_ke WHEN 'kk' THEN 'keluarga' ELSE 'orang' END,
        'pilihan', CASE v_jenis WHEN 'pilihan' THEN v_cek ELSE '[]' END, 'aktif', true, 'bawaan', v_ke IN ('nik', 'kk')));
    END IF;
    v_peta := v_peta || jsonb_build_object(v_id, v_ke);
  END LOOP;
  IF v_peta = '{}' THEN RETURN 0; END IF;
  UPDATE danawarga_private.data_warga_setelan SET kolom = v_kolom,
    dipindah = ARRAY(SELECT unnest(dipindah) UNION SELECT jsonb_object_keys(v_peta)) WHERE tenant_id = p_tenant;

  FOR w IN SELECT x.id, x.nama, x.custom_values FROM public.warga x
            WHERE x.tenant_id = p_tenant AND jsonb_typeof(x.custom_values) = 'object'
              AND EXISTS (SELECT 1 FROM jsonb_object_keys(v_peta) k WHERE btrim(coalesce(x.custom_values ->> k, '')) <> '')
            ORDER BY x.id FOR UPDATE LOOP
    v_fam := NULL;
    SELECT kl.* INTO v_fam FROM danawarga_private.data_warga_anggota a JOIN danawarga_private.data_warga_keluarga kl ON kl.id = a.keluarga_id
     WHERE a.tenant_id = p_tenant AND a.warga_id = w.id;
    IF v_fam.id IS NULL THEN
      v_isi := jsonb_build_object('k', '{}'::jsonb, 'orang', jsonb_build_array(jsonb_build_object('id', gen_random_uuid(),
        'nama', left(coalesce(nullif(btrim(w.nama), ''), 'Warga'), 100), 'hubungan', 'kepala', 'status', 'tetap', 'warga_id', w.id, 'n', '{}'::jsonb)));
      INSERT INTO danawarga_private.data_warga_keluarga (id, tenant_id, warga_id, isi, dilihat, diubah_oleh)
      VALUES (gen_random_uuid(), p_tenant, w.id, danawarga_private.data_warga_tutup(v_isi, v_kunci), '{}', 'sistem (dari data lama)') RETURNING * INTO v_fam;
      INSERT INTO danawarga_private.data_warga_anggota VALUES (p_tenant, w.id, v_fam.id);
    ELSE
      v_isi := danawarga_private.data_warga_buka(v_fam.isi, v_kunci);
    END IF;
    SELECT (o.n - 1)::integer INTO v_i FROM jsonb_array_elements(v_isi -> 'orang') WITH ORDINALITY o(v, n) WHERE o.v ->> 'warga_id' = w.id;
    CONTINUE WHEN v_i IS NULL;
    FOR r IN SELECT p.key AS dari, p.value AS ke FROM jsonb_each_text(v_peta) p LOOP
      v_nilai := btrim(coalesce(w.custom_values ->> r.dari, ''));
      CONTINUE WHEN v_nilai = '';
      v_ada := CASE r.ke WHEN 'kk' THEN v_isi -> 'k' ->> 'kk' ELSE v_isi -> 'orang' -> v_i -> 'n' ->> r.ke END;
      CONTINUE WHEN v_ada IS NOT NULL;
      v_isi := CASE r.ke WHEN 'kk' THEN jsonb_set(v_isi, '{k,kk}', to_jsonb(v_nilai))
        ELSE jsonb_set(v_isi, ARRAY['orang', v_i::text, 'n', r.ke], to_jsonb(v_nilai)) END;
    END LOOP;
    UPDATE danawarga_private.data_warga_keluarga SET isi = danawarga_private.data_warga_tutup(v_isi, v_kunci), versi = versi + 1, diubah_at = now()
     WHERE id = v_fam.id RETURNING * INTO v_fam;
    -- Dibaca ulang dari tabel terkunci, baru yang lama dihapus.
    v_cek := danawarga_private.data_warga_buka(v_fam.isi, v_kunci);
    SELECT coalesce(array_agg(p.key), '{}') INTO v_selesai FROM jsonb_each_text(v_peta) p
     WHERE btrim(coalesce(w.custom_values ->> p.key, '')) IN ('', CASE p.value WHEN 'kk' THEN v_cek -> 'k' ->> 'kk' ELSE v_cek -> 'orang' -> v_i -> 'n' ->> p.value END);
    SELECT v_jumlah + count(*) INTO v_jumlah FROM unnest(v_selesai) k WHERE btrim(coalesce(w.custom_values ->> k, '')) <> '';
    UPDATE public.warga SET custom_values = custom_values - v_selesai WHERE tenant_id = p_tenant AND id = w.id;
  END LOOP;

  UPDATE public.settings s SET custom_fields = coalesce((
      SELECT jsonb_agg(x.v ORDER BY x.n) FROM jsonb_array_elements(v_def) WITH ORDINALITY x(v, n)
       WHERE NOT coalesce(v_peta ? (x.v ->> 'id'), false) OR EXISTS (
         SELECT 1 FROM public.warga g WHERE g.tenant_id = p_tenant AND btrim(coalesce(g.custom_values ->> (x.v ->> 'id'), '')) <> '')), '[]')
   WHERE s.tenant_id = p_tenant;
  RETURN v_jumlah;
END $$;

-- ── Admin ───────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.dw_data_warga_semua(p_tenant text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE s danawarga_private.data_warga_setelan; v_aktif text[]; v_kunci text; v_keluarga jsonb := '[]'; v_alasan text; v_lama jsonb;
BEGIN
  v_alasan := danawarga_private.data_warga_tolak(p_tenant, true);
  IF v_alasan IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', v_alasan); END IF;
  SELECT * INTO s FROM danawarga_private.data_warga_setelan x WHERE x.tenant_id = p_tenant;
  IF s.aktif THEN
    v_aktif := danawarga_private.data_warga_kolom_aktif(s.kolom); v_kunci := danawarga_private.data_warga_kunci();
    SELECT coalesce(jsonb_agg(jsonb_build_object('id', kl.id, 'warga_id', kl.warga_id, 'versi', kl.versi, 'diubah_oleh', kl.diubah_oleh, 'diubah_at', kl.diubah_at,
        'anggota', (SELECT coalesce(jsonb_agg(a.warga_id), '[]') FROM danawarga_private.data_warga_anggota a WHERE a.keluarga_id = kl.id),
        'isi', danawarga_private.data_warga_saring(danawarga_private.data_warga_buka(kl.isi, v_kunci), v_aktif)) ORDER BY kl.diubah_at DESC, kl.id), '[]')
      INTO v_keluarga FROM danawarga_private.data_warga_keluarga kl WHERE kl.tenant_id = p_tenant;
  END IF;
  SELECT coalesce(jsonb_agg(x ->> 'label'), '[]') INTO v_lama FROM public.settings g,
    jsonb_array_elements(CASE WHEN jsonb_typeof(g.custom_fields) = 'array' THEN g.custom_fields ELSE '[]' END) x
   WHERE g.tenant_id = p_tenant AND coalesce(x ->> 'label', '') !~* 'sinoman';
  RETURN jsonb_build_object('ok', true, 'aktif', coalesce(s.aktif, false), 'pernah', s.tenant_id IS NOT NULL, 'kolom', coalesce(s.kolom, '[]'),
    'kolom_lama', v_lama, 'keluarga', v_keluarga,
    'admin', (SELECT coalesce(jsonb_agg(coalesce(w.nama, 'Tanpa nama') ORDER BY w.nama), '[]') FROM public.memberships m LEFT JOIN public.warga w ON w.tenant_id = m.tenant_id AND w.id = m.warga_id
               WHERE m.tenant_id = p_tenant AND 'admin' = ANY (m.roles) AND danawarga_private.kunci_uang_aktif(m.status, m.aktif)));
END $$;

CREATE OR REPLACE FUNCTION public.dw_data_warga_atur(p_tenant text, p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE s danawarga_private.data_warga_setelan; v_kolom jsonb; v_hapus text[]; v_nyala boolean; v_pindah integer := 0; v_alasan text; v_kunci text; x record; v_isi jsonb;
BEGIN
  v_alasan := danawarga_private.data_warga_tolak(p_tenant, true);
  IF v_alasan IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', v_alasan); END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('data_warga|' || p_tenant, 0));
  IF jsonb_typeof(p_data) IS DISTINCT FROM 'object' OR jsonb_typeof(p_data -> 'aktif') IS DISTINCT FROM 'boolean' THEN RETURN '{"ok":false,"alasan":"tidak_sah"}'; END IF;
  v_nyala := (p_data ->> 'aktif')::boolean;
  SELECT * INTO s FROM danawarga_private.data_warga_setelan y WHERE y.tenant_id = p_tenant;
  IF s.tenant_id IS NULL AND NOT v_nyala THEN RETURN '{"ok":true,"dipindah":0}'; END IF;
  IF v_nyala AND NOT coalesce(s.aktif, false) AND p_data -> 'setuju' IS DISTINCT FROM 'true'::jsonb THEN RETURN '{"ok":false,"alasan":"belum_setuju"}'; END IF;
  SELECT coalesce(array_agg(h), '{}') INTO v_hapus
    FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(p_data -> 'hapus') = 'array' THEN p_data -> 'hapus' ELSE '[]' END) h;
  v_kolom := danawarga_private.data_warga_kolom_rapikan(p_data -> 'kolom', coalesce(s.kolom, '[]'), v_hapus);
  IF v_kolom IS NULL THEN RETURN '{"ok":false,"alasan":"tidak_sah"}'; END IF;

  INSERT INTO danawarga_private.data_warga_setelan AS t (tenant_id, aktif, kolom, setuju_oleh)
  VALUES (p_tenant, v_nyala, v_kolom, danawarga_rls.dw_account_id())
  ON CONFLICT (tenant_id) DO UPDATE SET aktif = v_nyala, kolom = v_kolom, diubah_at = now(),
    setuju_oleh = CASE WHEN v_nyala AND NOT t.aktif THEN EXCLUDED.setuju_oleh ELSE t.setuju_oleh END,
    setuju_at = CASE WHEN v_nyala AND NOT t.aktif THEN now() ELSE t.setuju_at END;

  IF cardinality(v_hapus) > 0 THEN
    v_kunci := danawarga_private.data_warga_kunci();
    FOR x IN SELECT kl.id, kl.isi FROM danawarga_private.data_warga_keluarga kl WHERE kl.tenant_id = p_tenant FOR UPDATE LOOP
      v_isi := danawarga_private.data_warga_buka(x.isi, v_kunci);
      v_isi := jsonb_build_object('k', (v_isi -> 'k') - v_hapus, 'orang',
        (SELECT jsonb_agg(o.v || jsonb_build_object('n', (o.v -> 'n') - v_hapus) ORDER BY o.n) FROM jsonb_array_elements(v_isi -> 'orang') WITH ORDINALITY o(v, n)));
      UPDATE danawarga_private.data_warga_keluarga SET isi = danawarga_private.data_warga_tutup(v_isi, v_kunci), versi = versi + 1 WHERE id = x.id;
    END LOOP;
  END IF;
  IF v_nyala AND NOT coalesce(s.aktif, false) THEN v_pindah := danawarga_private.data_warga_pindahkan(p_tenant); END IF;
  UPDATE public.settings SET data_warga_aktif = v_nyala WHERE tenant_id = p_tenant AND data_warga_aktif IS DISTINCT FROM v_nyala;
  RETURN jsonb_build_object('ok', true, 'dipindah', v_pindah);
END $$;

-- ── Warga (dan admin untuk satu warga) ──────────────────────────
CREATE OR REPLACE FUNCTION public.dw_data_warga_saya(p_tenant text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE s danawarga_private.data_warga_setelan; v_aktif text[]; v_utama text; kl danawarga_private.data_warga_keluarga; v_alasan text;
BEGIN
  v_alasan := danawarga_private.data_warga_tolak(p_tenant, false);
  IF v_alasan IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', v_alasan); END IF;
  SELECT * INTO s FROM danawarga_private.data_warga_setelan x WHERE x.tenant_id = p_tenant;
  IF NOT coalesce(s.aktif, false) THEN RETURN '{"ok":true,"aktif":false}'; END IF;
  SELECT m.warga_id INTO v_utama FROM public.memberships m WHERE m.tenant_id = p_tenant AND m.account_id = danawarga_rls.dw_account_id() LIMIT 1;
  SELECT y.* INTO kl FROM danawarga_private.data_warga_anggota a JOIN danawarga_private.data_warga_keluarga y ON y.id = a.keluarga_id
   WHERE a.tenant_id = p_tenant AND a.warga_id = v_utama;
  v_aktif := danawarga_private.data_warga_kolom_aktif(s.kolom);
  RETURN jsonb_build_object('ok', true, 'aktif', true, 'warga_id', v_utama,
    'kolom', (SELECT coalesce(jsonb_agg(c.v ORDER BY c.n), '[]') FROM jsonb_array_elements(s.kolom) WITH ORDINALITY c(v, n) WHERE (c.v ->> 'aktif')::boolean),
    'baru', CASE WHEN kl.id IS NULL THEN 0 ELSE (SELECT count(*) FROM unnest(v_aktif) i WHERE NOT i = ANY (kl.dilihat)) END,
    'keluarga', CASE WHEN kl.id IS NOT NULL THEN jsonb_build_object('id', kl.id, 'versi', kl.versi, 'warga_id', kl.warga_id, 'diubah_oleh', kl.diubah_oleh, 'diubah_at', kl.diubah_at,
      'isi', danawarga_private.data_warga_saring(danawarga_private.data_warga_buka(kl.isi, danawarga_private.data_warga_kunci()), v_aktif)) END);
END $$;

CREATE OR REPLACE FUNCTION public.dw_data_warga_simpan(p_tenant text, p_id uuid, p_versi integer, p_warga text, p_isi jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  s danawarga_private.data_warga_setelan; kl danawarga_private.data_warga_keluarga; v_alasan text; v_admin boolean; v_utama text; v_pemilik text;
  v_kunci text; v_lama jsonb; v_hasil jsonb; v_wids text[]; v_bentrok text;
BEGIN
  v_alasan := danawarga_private.data_warga_tolak(p_tenant, false);
  IF v_alasan IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', v_alasan); END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('data_warga|' || p_tenant, 0));
  SELECT * INTO s FROM danawarga_private.data_warga_setelan x WHERE x.tenant_id = p_tenant;
  IF NOT coalesce(s.aktif, false) THEN RETURN '{"ok":false,"alasan":"mati"}'; END IF;
  v_admin := danawarga_rls.dw_has_role(p_tenant, ARRAY['admin']);
  SELECT m.warga_id INTO v_utama FROM public.memberships m WHERE m.tenant_id = p_tenant AND m.account_id = danawarga_rls.dw_account_id() LIMIT 1;
  IF p_id IS NULL OR (NOT v_admin AND v_utama IS NULL) THEN RETURN '{"ok":false,"alasan":"ditolak"}'; END IF;
  v_kunci := danawarga_private.data_warga_kunci();
  SELECT * INTO kl FROM danawarga_private.data_warga_keluarga x WHERE x.id = p_id FOR UPDATE;
  IF kl.id IS NOT NULL THEN
    IF kl.tenant_id <> p_tenant OR NOT (v_admin OR EXISTS (SELECT 1 FROM danawarga_private.data_warga_anggota a WHERE a.keluarga_id = kl.id AND a.warga_id = v_utama)) THEN
      RETURN '{"ok":false,"alasan":"ditolak"}';
    END IF;
    v_lama := danawarga_private.data_warga_buka(kl.isi, v_kunci); v_pemilik := kl.warga_id;
  ELSE
    IF p_versi IS NOT NULL THEN RETURN '{"ok":false,"alasan":"hilang"}'; END IF;
    v_pemilik := CASE WHEN v_admin THEN nullif(p_warga, '') ELSE v_utama END;
    IF (SELECT count(*) FROM danawarga_private.data_warga_keluarga x WHERE x.tenant_id = p_tenant) >= 5000 THEN RETURN '{"ok":false,"alasan":"penuh"}'; END IF;
  END IF;

  v_hasil := danawarga_private.data_warga_rapikan(p_isi, s.kolom, v_lama);
  IF v_hasil ? 'galat' THEN RETURN jsonb_build_object('ok', false, 'alasan', 'isian', 'pesan', v_hasil ->> 'galat'); END IF;
  SELECT coalesce(array_agg(x), '{}') INTO v_wids FROM jsonb_array_elements_text(v_hasil -> 'warga') x;
  -- Pemilik dan warga yang menyimpan tidak boleh hilang dari keluarganya sendiri.
  IF (v_pemilik IS NOT NULL AND NOT v_pemilik = ANY (v_wids)) OR (NOT v_admin AND NOT v_utama = ANY (v_wids)) THEN RETURN '{"ok":false,"alasan":"pemilik"}'; END IF;
  IF kl.id IS NOT NULL AND kl.versi IS DISTINCT FROM p_versi THEN
    -- Kiriman yang sama diulang karena sinyal putus dianggap berhasil; selain itu datanya sudah diubah orang lain.
    IF v_lama = v_hasil -> 'isi' THEN RETURN jsonb_build_object('ok', true, 'id', kl.id, 'versi', kl.versi); END IF;
    RETURN '{"ok":false,"alasan":"berubah"}';
  END IF;
  IF EXISTS (SELECT 1 FROM unnest(v_wids) i WHERE NOT EXISTS (SELECT 1 FROM public.warga w WHERE w.tenant_id = p_tenant AND w.id = i)
               AND NOT EXISTS (SELECT 1 FROM danawarga_private.data_warga_anggota a WHERE a.keluarga_id = kl.id AND a.warga_id = i)) THEN
    RETURN '{"ok":false,"alasan":"warga_hilang"}';
  END IF;
  SELECT coalesce(w.nama, 'Warga itu') INTO v_bentrok FROM danawarga_private.data_warga_anggota a LEFT JOIN public.warga w ON w.tenant_id = a.tenant_id AND w.id = a.warga_id
   WHERE a.tenant_id = p_tenant AND a.warga_id = ANY (v_wids) AND a.keluarga_id <> p_id LIMIT 1;
  IF v_bentrok IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', 'sudah_ada', 'nama', v_bentrok); END IF;

  INSERT INTO danawarga_private.data_warga_keluarga AS t (id, tenant_id, warga_id, isi, dilihat, diubah_oleh)
  VALUES (p_id, p_tenant, v_pemilik, danawarga_private.data_warga_tutup(v_hasil -> 'isi', v_kunci), danawarga_private.data_warga_kolom_aktif(s.kolom),
          danawarga_private.data_warga_nama_saya(p_tenant))
  ON CONFLICT (id) DO UPDATE SET isi = EXCLUDED.isi, dilihat = EXCLUDED.dilihat, diubah_oleh = EXCLUDED.diubah_oleh, diubah_at = now(), versi = t.versi + 1
  RETURNING * INTO kl;
  DELETE FROM danawarga_private.data_warga_anggota a WHERE a.keluarga_id = p_id AND NOT a.warga_id = ANY (v_wids);
  INSERT INTO danawarga_private.data_warga_anggota SELECT p_tenant, i, p_id FROM unnest(v_wids) i ON CONFLICT (tenant_id, warga_id) DO NOTHING;
  RETURN jsonb_build_object('ok', true, 'id', kl.id, 'versi', kl.versi);
END $$;

CREATE OR REPLACE FUNCTION public.dw_data_warga_hapus(p_tenant text, p_id uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE v_alasan text; kl danawarga_private.data_warga_keluarga; v_utama text; v_kunci text; v_isi jsonb;
BEGIN
  v_alasan := danawarga_private.data_warga_tolak(p_tenant, false);
  IF v_alasan IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', v_alasan); END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('data_warga|' || p_tenant, 0));
  SELECT * INTO kl FROM danawarga_private.data_warga_keluarga x WHERE x.id = p_id AND x.tenant_id = p_tenant FOR UPDATE;
  SELECT m.warga_id INTO v_utama FROM public.memberships m WHERE m.tenant_id = p_tenant AND m.account_id = danawarga_rls.dw_account_id() LIMIT 1;
  IF kl.id IS NOT NULL AND v_utama IS DISTINCT FROM kl.warga_id AND EXISTS (SELECT 1 FROM danawarga_private.data_warga_anggota a WHERE a.keluarga_id = kl.id AND a.warga_id = v_utama)
     AND NOT danawarga_rls.dw_has_role(p_tenant, ARRAY['admin']) THEN
    v_kunci := danawarga_private.data_warga_kunci(); v_isi := danawarga_private.data_warga_buka(kl.isi, v_kunci);
    v_isi := jsonb_set(v_isi, '{orang}', (SELECT jsonb_agg(CASE WHEN o.v ->> 'warga_id' = v_utama THEN o.v || '{"warga_id":null}' ELSE o.v END ORDER BY o.n)
                                            FROM jsonb_array_elements(v_isi -> 'orang') WITH ORDINALITY o(v, n)));
    UPDATE danawarga_private.data_warga_keluarga SET isi = danawarga_private.data_warga_tutup(v_isi, v_kunci), versi = versi + 1, diubah_at = now() WHERE id = p_id;
    DELETE FROM danawarga_private.data_warga_anggota WHERE keluarga_id = p_id AND warga_id = v_utama;
    RETURN '{"ok":true,"lepas":true}';
  END IF;
  IF NOT danawarga_rls.dw_has_role(p_tenant, ARRAY['admin']) THEN RETURN '{"ok":false,"alasan":"ditolak"}'; END IF;
  DELETE FROM danawarga_private.data_warga_keluarga WHERE id = kl.id;
  RETURN '{"ok":true}';
END $$;

-- ── Penjaga tabel peran dan akun ────────────────────────────────
-- Berlaku untuk komunitas yang pernah menyalakan Data Warga dan kunci SQL 46-nya masih mati (yang sudah nyala
-- dijaga SQL 46 sendiri). Tetap berjaga walau fiturnya dimatikan, karena datanya masih tersimpan.
CREATE OR REPLACE FUNCTION danawarga_private.data_warga_dijaga(p_tenant text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT EXISTS (SELECT 1 FROM danawarga_private.data_warga_setelan s WHERE s.tenant_id = p_tenant) AND NOT danawarga_private.kunci_uang_nyala(p_tenant)
$$;

CREATE OR REPLACE FUNCTION danawarga_private.data_warga_jaga()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  v_claims jsonb := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
  v_acc text := danawarga_rls.dw_account_id(); v_old jsonb; v_new jsonb; v_hasil text := 'lolos:bebas'; v_ubah text[];
BEGIN
  IF TG_OP <> 'INSERT' THEN v_old := to_jsonb(OLD); END IF;
  -- HP yang masih memegang salinan lama tidak bisa menulis balik isian yang sudah dipindah ke tempat terkunci.
  IF TG_TABLE_NAME = 'warga' AND TG_OP = 'UPDATE' THEN
    IF jsonb_typeof(NEW.custom_values) = 'object' THEN
      SELECT array_agg(k) INTO v_ubah FROM danawarga_private.data_warga_setelan s, unnest(s.dipindah) k
       WHERE s.tenant_id = NEW.tenant_id AND NEW.custom_values ? k AND NOT coalesce(OLD.custom_values ? k, false);
      IF v_ubah IS NOT NULL THEN NEW.custom_values := NEW.custom_values - v_ubah; END IF;
    END IF;
  END IF;
  IF TG_OP <> 'DELETE' THEN v_new := to_jsonb(NEW); END IF;
  -- SQL Editor/cron dan fungsi server ber-kunci rahasia tidak diperiksa; daftar dan gabung diperiksa fungsinya sendiri.
  IF NOT ((v_claims IS NULL AND session_user <> 'authenticator') OR coalesce(v_claims ->> 'role', '') = 'service_role'
     OR coalesce(current_setting('request.path', true), '') IN ('/rpc/dw_register_community', '/rpc/dw_join', '/rpc/dw_join_existing')) THEN
    IF TG_TABLE_NAME = 'accounts' THEN
      IF TG_OP <> 'INSERT' AND EXISTS (SELECT 1 FROM public.memberships m WHERE m.account_id = v_old ->> 'id' AND danawarga_private.data_warga_dijaga(m.tenant_id)) THEN
        v_ubah := CASE WHEN TG_OP = 'UPDATE' THEN danawarga_private.fase_b_changed_cols(v_old, v_new) ELSE ARRAY['*'] END;
        v_hasil := CASE
          WHEN cardinality(v_ubah) = 0 THEN 'noop'
          WHEN v_acc IS NULL THEN 'tolak:tanpa_kartu'
          WHEN v_old ->> 'id' = v_acc AND v_ubah <@ ARRAY['nama', 'no_hp', 'password'] THEN 'lolos:akun_sendiri'
          WHEN v_ubah <@ ARRAY['username', 'nama', 'no_hp', 'password']
            AND EXISTS (SELECT 1 FROM public.memberships m WHERE m.account_id = v_old ->> 'id' AND danawarga_rls.dw_has_role(m.tenant_id, ARRAY['admin'])
                          AND (danawarga_private.data_warga_dijaga(m.tenant_id) OR danawarga_private.kunci_uang_nyala(m.tenant_id)))
            AND (v_old ->> 'id' = v_acc OR NOT EXISTS (SELECT 1 FROM public.memberships m WHERE m.account_id = v_old ->> 'id'
                          AND m.roles && ARRAY['admin', 'bendahara', 'koordinator', 'kolektor'] AND danawarga_private.kunci_uang_aktif(m.status, m.aktif)
                          AND NOT danawarga_rls.dw_has_role(m.tenant_id, ARRAY['admin']))) THEN 'lolos:admin'
          ELSE 'tolak:akun_orang_lain' END;
      END IF;
    ELSIF danawarga_private.data_warga_dijaga(v_old ->> 'tenant_id') OR danawarga_private.data_warga_dijaga(v_new ->> 'tenant_id') THEN
      v_hasil := danawarga_private.kunci_uang_nilai(TG_TABLE_NAME, TG_OP, v_old, v_new);
    END IF;
    IF v_hasil IS NULL OR v_hasil LIKE 'tolak:%' THEN
      RAISE EXCEPTION USING ERRCODE = '42501', HINT = 'kunci_uang', DETAIL = TG_TABLE_NAME || ' ' || TG_OP || ' ' || coalesce(v_hasil, 'kosong'),
        MESSAGE = CASE WHEN v_hasil = 'tolak:tanpa_kartu'
          THEN 'Belum tersimpan: HP ini perlu konfirmasi password dulu. Tutup lalu buka lagi aplikasinya, masukkan password, kemudian ulangi.'
          ELSE 'Belum tersimpan: akun Anda tidak punya izin untuk perubahan ini.' END;
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;

DO $pasang$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['memberships', 'warga', 'accounts'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS zzx_data_warga_jaga ON public.%I', t);
    EXECUTE format('CREATE TRIGGER zzx_data_warga_jaga BEFORE UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION danawarga_private.data_warga_jaga()', t);
    EXECUTE format('DROP TRIGGER IF EXISTS zzx_data_warga_jaga_tambah ON public.%I', t);
    EXECUTE format('CREATE TRIGGER zzx_data_warga_jaga_tambah AFTER INSERT ON public.%I FOR EACH ROW EXECUTE FUNCTION danawarga_private.data_warga_jaga()', t);
  END LOOP;
END $pasang$;

-- ── Izin ────────────────────────────────────────────────────────
DO $izin$
DECLARE f regprocedure;
BEGIN
  FOR f IN SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'danawarga_private' AND p.proname LIKE 'data\_warga\_%' LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f);
  END LOOP;
  FOR f IN SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname LIKE 'dw\_data\_warga\_%' LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', f);
  END LOOP;
END $izin$;

-- Enkripsi dicoba bolak-balik; bila tidak cocok seluruh pemasangan batal.
DO $uji$
DECLARE k text := danawarga_private.data_warga_kunci(); v bytea := danawarga_private.data_warga_tutup('{"tes":"aman"}', k);
BEGIN
  IF danawarga_private.data_warga_buka(v, k) <> '{"tes":"aman"}'::jsonb OR position('aman'::bytea IN v) > 0 THEN RAISE EXCEPTION 'Enkripsi tidak bekerja. Tidak ada yang diubah.'; END IF;
END $uji$;

COMMIT;
NOTIFY pgrst, 'reload schema';

-- Hasil yang benar: 3 | 5 | 6 | true | 0
SELECT
  (SELECT count(*) FROM pg_tables WHERE schemaname = 'danawarga_private' AND tablename LIKE 'data\_warga\_%' AND rowsecurity) AS tabel_harus_3,
  (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname LIKE 'dw\_data\_warga\_%') AS fungsi_harus_5,
  (SELECT count(*) FROM pg_trigger WHERE tgname LIKE 'zzx\_data\_warga\_jaga%') AS penjaga_harus_6,
  EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'dw_data_warga_v1') AS kunci_harus_true,
  (SELECT count(*) FROM danawarga_private.data_warga_setelan WHERE aktif) AS sudah_menyalakan;
