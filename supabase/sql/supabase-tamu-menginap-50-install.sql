-- =====================================================================
-- SQL 50: lapor tamu menginap (menu Tamu & formulir danawarga.id/tamu/<kode>)
--
--   dw_tamu_daftar(tenant)                 -> daftar tamu yang boleh dilihat akun ini.
--   dw_tamu_simpan(tenant, warga, isi, id) -> lapor baru / ubah laporan.
--   dw_tamu_link(tenant, warga)            -> link sekali isi untuk tamu, berlaku 3 hari.
--   dw_tamu_aksi(tenant, id, aksi)         -> diketahui | tolak | pulang | hapus.
--   dw_tamu_form(kode), dw_tamu_isi(kode, isi) -> formulir publik, tanpa login.
--   settings.tamu_aktif                    -> kosong/false = fitur mati, true = nyala.
--   settings.tamu_himbauan                 -> himbauan di formulir; kosong = himbauan bawaan.
--
-- Yang bisa melihat: tuan rumahnya sendiri, admin, dan koordinator wilayahnya.
-- Tabelnya di schema tertutup: tidak bisa dibaca langsung dari HP, hanya lewat fungsi di atas.
-- Data dihapus otomatis 90 hari setelah tamu pulang; link yang tidak diisi 7 hari setelah hangus.
--
-- TIDAK menyentuh saldo, transaksi, iuran, pinjaman, atau data warga.
-- Butuh SQL 23. Aman dijalankan ulang (data tamu tetap).
-- Pembatalan: supabase-tamu-menginap-50-rollback.sql
-- =====================================================================
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $cek$
BEGIN
  IF to_regprocedure('danawarga_rls.dw_has_role(text, text[])') IS NULL
     OR to_regprocedure('danawarga_rls.dw_my_warga_ids(text)') IS NULL THEN
    RAISE EXCEPTION 'SQL 23 belum dijalankan. Tidak ada yang diubah.';
  END IF;
END $cek$;

ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS tamu_aktif boolean;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS tamu_himbauan text;

CREATE TABLE IF NOT EXISTS danawarga_private.tamu (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     text NOT NULL,
  warga_id      text NOT NULL,
  status        text NOT NULL CHECK (status IN ('link', 'menunggu', 'diketahui', 'ditolak')),
  sumber        text NOT NULL CHECK (sumber IN ('warga', 'pengurus', 'link')),
  kode          text UNIQUE CHECK (kode ~ '^[0-9a-f]{20}$'),
  link_sampai   timestamptz,
  nama          text,
  tamu_lain     jsonb NOT NULL DEFAULT '[]'::jsonb,
  anak          integer NOT NULL DEFAULT 0,
  asal          text,
  hubungan      text,
  datang        date,
  pulang        date,
  sudah_pulang  boolean NOT NULL DEFAULT false,
  hp            text,
  plat          text,
  catatan       text,
  dibuat_oleh   text,
  dibuat_at     timestamptz NOT NULL DEFAULT now(),
  diisi_at      timestamptz,
  diperiksa_oleh text,
  diperiksa_at  timestamptz,
  CHECK (status = 'link' OR (nama IS NOT NULL AND datang IS NOT NULL AND pulang >= datang))
);
CREATE INDEX IF NOT EXISTS tamu_tenant_idx ON danawarga_private.tamu (tenant_id, pulang);
REVOKE ALL ON danawarga_private.tamu FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION danawarga_private.tamu_hari_ini()
RETURNS date LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT (now() AT TIME ZONE 'Asia/Jakarta')::date
$$;

CREATE OR REPLACE FUNCTION danawarga_private.tamu_aktif(p_tenant text)
RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT EXISTS (SELECT 1 FROM public.settings s WHERE s.tenant_id = p_tenant AND s.tamu_aktif IS TRUE)
$$;

-- Wilayah koordinator: anggota keluarga mengikuti kepalanya (sama dengan getEffectiveDawis di aplikasi).
CREATE OR REPLACE FUNCTION danawarga_private.tamu_wilayah(p_tenant text, p_warga text)
RETURNS text LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT nullif(btrim(coalesce(
    (SELECT nullif(btrim(k.dawis), '') FROM public.family_groups f
       JOIN public.warga k ON k.tenant_id = f.tenant_id AND k.id = f.admin_id
      WHERE f.tenant_id = p_tenant AND f.admin_id <> p_warga AND jsonb_typeof(f.anggota) = 'array'
        AND EXISTS (SELECT 1 FROM jsonb_array_elements(f.anggota) a
                     WHERE a ->> 'id' = p_warga AND coalesce(a ->> 'status', '') <> 'inactive')
      LIMIT 1),
    (SELECT w.dawis FROM public.warga w WHERE w.tenant_id = p_tenant AND w.id = p_warga LIMIT 1), '')), '')
$$;

-- Hak akun ini atas satu tuan rumah: 'admin', 'koordinator', 'tuan', atau NULL.
CREATE OR REPLACE FUNCTION danawarga_private.tamu_hak(p_tenant text, p_warga text)
RETURNS text LANGUAGE plpgsql STABLE SET search_path = pg_catalog AS $$
DECLARE v_wilayah text;
BEGIN
  IF NOT danawarga_rls.dw_is_member(p_tenant) THEN RETURN NULL; END IF;
  IF danawarga_rls.dw_has_role(p_tenant, ARRAY['admin']) THEN RETURN 'admin'; END IF;
  IF danawarga_rls.dw_has_role(p_tenant, ARRAY['koordinator', 'kolektor']) THEN
    v_wilayah := danawarga_private.tamu_wilayah(p_tenant, p_warga);
    IF v_wilayah IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.memberships m
       WHERE m.tenant_id = p_tenant AND m.account_id = danawarga_rls.dw_account_id() AND m.aktif IS NOT FALSE
         AND danawarga_private.tamu_wilayah(p_tenant, m.warga_id) = v_wilayah) THEN
      RETURN 'koordinator';
    END IF;
  END IF;
  IF p_warga = ANY (danawarga_rls.dw_my_warga_ids(p_tenant)) THEN RETURN 'tuan'; END IF;
  RETURN NULL;
END $$;

-- Merapikan dan memeriksa isian. Hasil: {isi: {...}} atau {galat: '...'}.
CREATE OR REPLACE FUNCTION danawarga_private.tamu_periksa(p_isi jsonb, p_datang_lama date DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path = pg_catalog AS $$
DECLARE
  v_hari   date := danawarga_private.tamu_hari_ini();
  v_nama   text; v_asal text; v_hub text; v_hp text; v_plat text; v_catatan text;
  v_lain   jsonb := '[]'::jsonb;
  v_satu   text; v_anak integer; v_datang date; v_pulang date;
  v_baris  jsonb;
BEGIN
  IF p_isi IS NULL OR jsonb_typeof(p_isi) <> 'object' OR length(p_isi::text) > 6000 THEN
    RETURN jsonb_build_object('galat', 'Isian tidak terbaca. Muat ulang halaman, lalu coba lagi.');
  END IF;
  v_nama := btrim(regexp_replace(coalesce(p_isi ->> 'nama', ''), '\s+', ' ', 'g'));
  v_asal := btrim(regexp_replace(coalesce(p_isi ->> 'asal', ''), '\s+', ' ', 'g'));
  v_hub  := coalesce(p_isi ->> 'hubungan', '');
  v_hp   := regexp_replace(coalesce(p_isi ->> 'hp', ''), '[^0-9+]', '', 'g');
  v_plat := upper(btrim(regexp_replace(coalesce(p_isi ->> 'plat', ''), '\s+', ' ', 'g')));
  v_catatan := btrim(coalesce(p_isi ->> 'catatan', ''));
  IF length(v_nama) NOT BETWEEN 2 AND 80 THEN RETURN jsonb_build_object('galat', 'Nama tamu utama wajib diisi.'); END IF;
  IF length(v_asal) NOT BETWEEN 2 AND 80 THEN RETURN jsonb_build_object('galat', 'Asal kota wajib diisi.'); END IF;
  IF v_hub NOT IN ('Orang tua', 'Anak', 'Saudara', 'Teman', 'Rekan kerja', 'Lainnya') THEN
    RETURN jsonb_build_object('galat', 'Pilih hubungan dengan tuan rumah.');
  END IF;
  IF length(v_hp) > 20 OR length(v_plat) > 15 OR length(v_catatan) > 300 THEN
    RETURN jsonb_build_object('galat', 'Nomor HP, plat, atau catatan terlalu panjang.');
  END IF;

  IF p_isi ? 'tamu_lain' AND jsonb_typeof(p_isi -> 'tamu_lain') <> 'array' THEN
    RETURN jsonb_build_object('galat', 'Nama tamu lain tidak terbaca.');
  END IF;
  FOR v_baris IN SELECT value FROM jsonb_array_elements(coalesce(p_isi -> 'tamu_lain', '[]'::jsonb)) LOOP
    v_satu := btrim(regexp_replace(coalesce(v_baris #>> '{}', ''), '\s+', ' ', 'g'));
    IF jsonb_typeof(v_baris) <> 'string' OR length(v_satu) NOT BETWEEN 2 AND 80 THEN
      RETURN jsonb_build_object('galat', 'Nama setiap tamu dewasa wajib diisi.');
    END IF;
    v_lain := v_lain || to_jsonb(v_satu);
  END LOOP;
  IF jsonb_array_length(v_lain) > 20 THEN RETURN jsonb_build_object('galat', 'Maksimal 20 tamu tambahan dalam satu laporan.'); END IF;

  IF coalesce(p_isi ->> 'anak', '0') !~ '^\d{1,2}$' THEN RETURN jsonb_build_object('galat', 'Jumlah anak tidak benar.'); END IF;
  v_anak := coalesce(p_isi ->> 'anak', '0')::integer;
  IF v_anak > 20 THEN RETURN jsonb_build_object('galat', 'Jumlah anak maksimal 20.'); END IF;

  BEGIN
    IF coalesce(p_isi ->> 'datang', '') !~ '^\d{4}-\d{2}-\d{2}$' OR coalesce(p_isi ->> 'pulang', '') !~ '^\d{4}-\d{2}-\d{2}$' THEN
      RETURN jsonb_build_object('galat', 'Tanggal datang dan pulang wajib diisi.');
    END IF;
    v_datang := (p_isi ->> 'datang')::date;
    v_pulang := (p_isi ->> 'pulang')::date;
  EXCEPTION WHEN datetime_field_overflow OR invalid_datetime_format THEN
    RETURN jsonb_build_object('galat', 'Tanggal tidak benar.');
  END;
  IF v_pulang < v_datang THEN RETURN jsonb_build_object('galat', 'Tanggal pulang tidak boleh sebelum tanggal datang.'); END IF;
  IF v_datang IS DISTINCT FROM p_datang_lama AND v_datang NOT BETWEEN v_hari - 30 AND v_hari + 60 THEN
    RETURN jsonb_build_object('galat', 'Tanggal datang paling lama 30 hari lalu dan paling jauh 60 hari ke depan.');
  END IF;
  IF v_pulang > greatest(v_datang, v_hari) + 90 THEN
    RETURN jsonb_build_object('galat', 'Masa menginap maksimal 90 hari. Perpanjang nanti bila perlu.');
  END IF;

  RETURN jsonb_build_object('isi', jsonb_build_object(
    'nama', v_nama, 'tamu_lain', v_lain, 'anak', v_anak, 'asal', v_asal, 'hubungan', v_hub,
    'datang', v_datang, 'pulang', v_pulang, 'hp', v_hp, 'plat', v_plat, 'catatan', v_catatan));
END $$;

CREATE OR REPLACE FUNCTION public.dw_tamu_daftar(p_tenant_id text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE v_hari date := danawarga_private.tamu_hari_ini(); v_daftar jsonb;
BEGIN
  IF NOT danawarga_rls.dw_is_member(p_tenant_id) THEN RETURN jsonb_build_object('ok', false, 'galat', 'Akun ini tidak punya akses.'); END IF;
  IF NOT danawarga_private.tamu_aktif(p_tenant_id) THEN RETURN jsonb_build_object('ok', false, 'galat', 'Fitur tamu sedang dimatikan.'); END IF;
  WITH hak AS (
    SELECT h.warga_id, danawarga_private.tamu_hak(p_tenant_id, h.warga_id) AS hak
      FROM (SELECT DISTINCT t.warga_id FROM danawarga_private.tamu t WHERE t.tenant_id = p_tenant_id) h
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object(
      'id', t.id, 'warga_id', t.warga_id, 'tuan_rumah', coalesce(w.nama, 'Warga sudah dihapus'), 'alamat', coalesce(w.alamat, ''),
      'status', t.status, 'sumber', t.sumber, 'hak', h.hak,
      'kode', CASE WHEN t.status = 'link' THEN t.kode END, 'link_sampai', t.link_sampai,
      'nama', t.nama, 'tamu_lain', t.tamu_lain, 'anak', t.anak, 'asal', t.asal, 'hubungan', t.hubungan,
      'datang', t.datang, 'pulang', t.pulang, 'sudah_pulang', t.sudah_pulang, 'hp', t.hp, 'plat', t.plat, 'catatan', t.catatan,
      'dibuat_at', t.dibuat_at, 'diisi_at', t.diisi_at, 'diperiksa_oleh', t.diperiksa_oleh, 'diperiksa_at', t.diperiksa_at)
      ORDER BY t.datang DESC NULLS FIRST, t.dibuat_at DESC), '[]'::jsonb)
    INTO v_daftar
    FROM danawarga_private.tamu t
    JOIN hak h ON h.warga_id = t.warga_id AND h.hak IS NOT NULL
    LEFT JOIN public.warga w ON w.tenant_id = t.tenant_id AND w.id = t.warga_id
   WHERE t.tenant_id = p_tenant_id
     AND CASE WHEN t.status = 'link' THEN t.link_sampai > now() ELSE t.pulang >= v_hari - 90 END;
  RETURN jsonb_build_object('ok', true, 'hari_ini', v_hari, 'daftar', v_daftar);
END $$;

CREATE OR REPLACE FUNCTION public.dw_tamu_simpan(p_tenant_id text, p_warga_id text, p_isi jsonb, p_id uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  v_lama danawarga_private.tamu; v_hak text; v_warga text := p_warga_id; v_hasil jsonb; v_isi jsonb; v_id uuid; v_status text; v_oleh text;
BEGIN
  IF p_id IS NOT NULL THEN
    SELECT * INTO v_lama FROM danawarga_private.tamu t WHERE t.id = p_id AND t.tenant_id = p_tenant_id AND t.status <> 'link' FOR UPDATE;
    IF v_lama.id IS NULL THEN RETURN jsonb_build_object('ok', false, 'galat', 'Laporan tamu tidak ditemukan.'); END IF;
    v_warga := v_lama.warga_id; -- tuan rumah tidak bisa dipindah lewat ubah laporan
  END IF;
  v_hak := danawarga_private.tamu_hak(p_tenant_id, v_warga);
  IF v_hak IS NULL THEN RETURN jsonb_build_object('ok', false, 'galat', 'Anda tidak bisa melapor untuk tuan rumah ini.'); END IF;
  IF NOT danawarga_private.tamu_aktif(p_tenant_id) THEN RETURN jsonb_build_object('ok', false, 'galat', 'Fitur tamu sedang dimatikan.'); END IF;
  IF p_id IS NULL AND NOT EXISTS (SELECT 1 FROM public.warga w WHERE w.tenant_id = p_tenant_id AND w.id = v_warga AND w.aktif IS NOT FALSE) THEN
    RETURN jsonb_build_object('ok', false, 'galat', 'Tuan rumah tidak ditemukan atau tidak aktif.');
  END IF;
  v_hasil := danawarga_private.tamu_periksa(p_isi, v_lama.datang);
  IF v_hasil ? 'galat' THEN RETURN jsonb_build_object('ok', false, 'galat', v_hasil ->> 'galat'); END IF;
  v_isi := v_hasil -> 'isi';

  -- Diisi pengurus = langsung diketahui; diisi atau diubah tuan rumah = diperiksa pengurus dulu.
  v_status := CASE WHEN v_hak IN ('admin', 'koordinator') THEN 'diketahui' ELSE 'menunggu' END;
  SELECT w.nama INTO v_oleh FROM public.memberships m JOIN public.warga w ON w.tenant_id = m.tenant_id AND w.id = m.warga_id
   WHERE m.tenant_id = p_tenant_id AND m.account_id = danawarga_rls.dw_account_id() LIMIT 1;

  IF p_id IS NULL THEN
    PERFORM pg_advisory_xact_lock(hashtextextended('tamu|' || p_tenant_id || '|' || v_warga, 0));
    IF (SELECT count(*) FROM danawarga_private.tamu t WHERE t.tenant_id = p_tenant_id AND t.warga_id = v_warga
          AND t.status <> 'link' AND NOT t.sudah_pulang AND t.pulang >= danawarga_private.tamu_hari_ini()) >= 20 THEN
      RETURN jsonb_build_object('ok', false, 'galat', 'Sudah ada 20 laporan tamu aktif untuk tuan rumah ini.');
    END IF;
    INSERT INTO danawarga_private.tamu (tenant_id, warga_id, status, sumber, nama, tamu_lain, anak, asal, hubungan, datang, pulang,
      hp, plat, catatan, dibuat_oleh, diisi_at, diperiksa_oleh, diperiksa_at)
    VALUES (p_tenant_id, v_warga, v_status, CASE WHEN v_status = 'diketahui' THEN 'pengurus' ELSE 'warga' END,
      v_isi ->> 'nama', v_isi -> 'tamu_lain', (v_isi ->> 'anak')::integer, v_isi ->> 'asal', v_isi ->> 'hubungan',
      (v_isi ->> 'datang')::date, (v_isi ->> 'pulang')::date, v_isi ->> 'hp', v_isi ->> 'plat', v_isi ->> 'catatan',
      danawarga_rls.dw_account_id(), now(),
      CASE WHEN v_status = 'diketahui' THEN coalesce(v_oleh, 'Pengurus') END, CASE WHEN v_status = 'diketahui' THEN now() END)
    RETURNING id INTO v_id;
  ELSE
    UPDATE danawarga_private.tamu t SET
      nama = v_isi ->> 'nama', tamu_lain = v_isi -> 'tamu_lain', anak = (v_isi ->> 'anak')::integer,
      asal = v_isi ->> 'asal', hubungan = v_isi ->> 'hubungan', datang = (v_isi ->> 'datang')::date, pulang = (v_isi ->> 'pulang')::date,
      hp = v_isi ->> 'hp', plat = v_isi ->> 'plat', catatan = v_isi ->> 'catatan', sudah_pulang = false, status = v_status,
      diperiksa_oleh = CASE WHEN v_status = 'diketahui' THEN coalesce(v_oleh, 'Pengurus') END,
      diperiksa_at = CASE WHEN v_status = 'diketahui' THEN now() END
    WHERE t.id = p_id RETURNING t.id INTO v_id;
  END IF;
  RETURN jsonb_build_object('ok', true, 'id', v_id, 'status', v_status);
END $$;

CREATE OR REPLACE FUNCTION public.dw_tamu_link(p_tenant_id text, p_warga_id text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE v_kode text; v_uuid text; v_sampai timestamptz := now() + interval '3 days';
BEGIN
  IF danawarga_private.tamu_hak(p_tenant_id, p_warga_id) IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'galat', 'Anda tidak bisa membuat link untuk tuan rumah ini.');
  END IF;
  IF NOT danawarga_private.tamu_aktif(p_tenant_id) THEN RETURN jsonb_build_object('ok', false, 'galat', 'Fitur tamu sedang dimatikan.'); END IF;
  IF NOT EXISTS (SELECT 1 FROM public.warga w WHERE w.tenant_id = p_tenant_id AND w.id = p_warga_id AND w.aktif IS NOT FALSE) THEN
    RETURN jsonb_build_object('ok', false, 'galat', 'Tuan rumah tidak ditemukan atau tidak aktif.');
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('tamu|' || p_tenant_id || '|' || p_warga_id, 0));
  IF (SELECT count(*) FROM danawarga_private.tamu t WHERE t.tenant_id = p_tenant_id AND t.warga_id = p_warga_id
        AND t.status = 'link' AND t.link_sampai > now()) >= 5 THEN
    RETURN jsonb_build_object('ok', false, 'galat', 'Sudah ada 5 link aktif untuk tuan rumah ini. Batalkan yang tidak dipakai dulu.');
  END IF;
  v_uuid := replace(gen_random_uuid()::text, '-', '');
  v_kode := left(v_uuid, 10) || right(v_uuid, 10);
  INSERT INTO danawarga_private.tamu (tenant_id, warga_id, status, sumber, kode, link_sampai, dibuat_oleh)
  VALUES (p_tenant_id, p_warga_id, 'link', 'link', v_kode, v_sampai, danawarga_rls.dw_account_id());
  RETURN jsonb_build_object('ok', true, 'kode', v_kode, 'sampai', v_sampai);
END $$;

CREATE OR REPLACE FUNCTION public.dw_tamu_aksi(p_tenant_id text, p_id uuid, p_aksi text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE v_baris danawarga_private.tamu; v_hak text; v_pengurus boolean; v_oleh text; v_hari date := danawarga_private.tamu_hari_ini();
BEGIN
  SELECT * INTO v_baris FROM danawarga_private.tamu t WHERE t.id = p_id AND t.tenant_id = p_tenant_id FOR UPDATE;
  v_hak := CASE WHEN v_baris.id IS NOT NULL THEN danawarga_private.tamu_hak(p_tenant_id, v_baris.warga_id) END;
  IF v_hak IS NULL THEN RETURN jsonb_build_object('ok', false, 'galat', 'Laporan tamu tidak ditemukan.'); END IF;
  v_pengurus := v_hak IN ('admin', 'koordinator');

  IF p_aksi IN ('diketahui', 'tolak') THEN
    IF NOT v_pengurus OR v_baris.status = 'link' THEN RETURN jsonb_build_object('ok', false, 'galat', 'Hanya pengurus yang bisa memeriksa laporan.'); END IF;
    SELECT w.nama INTO v_oleh FROM public.memberships m JOIN public.warga w ON w.tenant_id = m.tenant_id AND w.id = m.warga_id
     WHERE m.tenant_id = p_tenant_id AND m.account_id = danawarga_rls.dw_account_id() LIMIT 1;
    UPDATE danawarga_private.tamu SET status = CASE p_aksi WHEN 'tolak' THEN 'ditolak' ELSE 'diketahui' END,
      diperiksa_oleh = coalesce(v_oleh, 'Pengurus'), diperiksa_at = now() WHERE id = p_id;
  ELSIF p_aksi = 'pulang' THEN
    IF v_baris.status NOT IN ('menunggu', 'diketahui') OR v_baris.datang > v_hari THEN
      RETURN jsonb_build_object('ok', false, 'galat', 'Tamu ini belum datang atau laporannya tidak aktif.');
    END IF;
    UPDATE danawarga_private.tamu SET sudah_pulang = true, pulang = least(pulang, v_hari) WHERE id = p_id;
  ELSIF p_aksi = 'hapus' THEN
    -- Tuan rumah hanya bisa membatalkan link atau laporan yang belum diperiksa.
    IF NOT v_pengurus AND v_baris.status NOT IN ('link', 'menunggu') THEN
      RETURN jsonb_build_object('ok', false, 'galat', 'Laporan yang sudah diperiksa hanya bisa dihapus pengurus.');
    END IF;
    DELETE FROM danawarga_private.tamu WHERE id = p_id;
  ELSE
    RETURN jsonb_build_object('ok', false, 'galat', 'Perintah tidak dikenal.');
  END IF;
  RETURN jsonb_build_object('ok', true);
END $$;

-- Formulir publik: hanya nama komunitas, nama tuan rumah, dan himbauan yang keluar.
CREATE OR REPLACE FUNCTION public.dw_tamu_form(p_kode text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE v_baris danawarga_private.tamu;
BEGIN
  IF p_kode IS NULL OR p_kode !~ '^[0-9a-f]{20}$' THEN RETURN jsonb_build_object('ada', false, 'alasan', 'tidak_ada'); END IF;
  SELECT * INTO v_baris FROM danawarga_private.tamu t WHERE t.kode = p_kode;
  IF v_baris.id IS NULL OR NOT danawarga_private.tamu_aktif(v_baris.tenant_id) THEN RETURN jsonb_build_object('ada', false, 'alasan', 'tidak_ada'); END IF;
  IF v_baris.status <> 'link' THEN RETURN jsonb_build_object('ada', false, 'alasan', 'sudah_diisi'); END IF;
  IF v_baris.link_sampai <= now() THEN RETURN jsonb_build_object('ada', false, 'alasan', 'hangus'); END IF;
  RETURN jsonb_build_object('ada', true, 'sampai', v_baris.link_sampai, 'hari_ini', danawarga_private.tamu_hari_ini(),
    'komunitas', coalesce(
      (SELECT nullif(btrim(s.nama_komunitas), '') FROM public.settings s WHERE s.tenant_id = v_baris.tenant_id LIMIT 1),
      (SELECT nullif(btrim(k.nama), '') FROM public.komunitas k WHERE k.id = v_baris.tenant_id LIMIT 1), 'Komunitas'),
    'tuan_rumah', coalesce((SELECT w.nama FROM public.warga w WHERE w.tenant_id = v_baris.tenant_id AND w.id = v_baris.warga_id LIMIT 1), 'Warga'),
    'himbauan', (SELECT nullif(btrim(s.tamu_himbauan), '') FROM public.settings s WHERE s.tenant_id = v_baris.tenant_id LIMIT 1));
END $$;

CREATE OR REPLACE FUNCTION public.dw_tamu_isi(p_kode text, p_isi jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE v_baris danawarga_private.tamu; v_hasil jsonb; v_isi jsonb;
BEGIN
  IF p_kode IS NULL OR p_kode !~ '^[0-9a-f]{20}$' THEN RETURN jsonb_build_object('ok', false, 'galat', 'Link tidak berlaku.'); END IF;
  SELECT * INTO v_baris FROM danawarga_private.tamu t WHERE t.kode = p_kode FOR UPDATE;
  IF v_baris.id IS NULL OR NOT danawarga_private.tamu_aktif(v_baris.tenant_id) THEN RETURN jsonb_build_object('ok', false, 'galat', 'Link tidak berlaku.'); END IF;
  IF v_baris.status <> 'link' THEN RETURN jsonb_build_object('ok', false, 'sudah', true, 'galat', 'Formulir ini sudah diisi.'); END IF;
  IF v_baris.link_sampai <= now() THEN RETURN jsonb_build_object('ok', false, 'galat', 'Link sudah hangus. Minta link baru ke tuan rumah atau pengurus.'); END IF;
  IF (p_isi ->> 'setuju') IS DISTINCT FROM 'true' THEN RETURN jsonb_build_object('ok', false, 'galat', 'Centang persetujuan dulu.'); END IF;
  v_hasil := danawarga_private.tamu_periksa(p_isi);
  IF v_hasil ? 'galat' THEN RETURN jsonb_build_object('ok', false, 'galat', v_hasil ->> 'galat'); END IF;
  v_isi := v_hasil -> 'isi';
  UPDATE danawarga_private.tamu SET status = 'menunggu', diisi_at = now(),
    nama = v_isi ->> 'nama', tamu_lain = v_isi -> 'tamu_lain', anak = (v_isi ->> 'anak')::integer, asal = v_isi ->> 'asal',
    hubungan = v_isi ->> 'hubungan', datang = (v_isi ->> 'datang')::date, pulang = (v_isi ->> 'pulang')::date,
    hp = v_isi ->> 'hp', plat = v_isi ->> 'plat', catatan = v_isi ->> 'catatan'
  WHERE id = v_baris.id;
  RETURN jsonb_build_object('ok', true);
END $$;

CREATE OR REPLACE FUNCTION danawarga_private.tamu_bersihkan()
RETURNS integer LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE v_jumlah integer;
BEGIN
  DELETE FROM danawarga_private.tamu
   WHERE (status = 'link' AND link_sampai < now() - interval '7 days')
      OR (status <> 'link' AND pulang < danawarga_private.tamu_hari_ini() - 90);
  GET DIAGNOSTICS v_jumlah = ROW_COUNT;
  RETURN v_jumlah;
END $$;

REVOKE ALL ON FUNCTION danawarga_private.tamu_hari_ini(), danawarga_private.tamu_aktif(text), danawarga_private.tamu_wilayah(text, text),
  danawarga_private.tamu_hak(text, text), danawarga_private.tamu_periksa(jsonb, date), danawarga_private.tamu_bersihkan() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.dw_tamu_daftar(text), public.dw_tamu_simpan(text, text, jsonb, uuid), public.dw_tamu_link(text, text),
  public.dw_tamu_aksi(text, uuid, text), public.dw_tamu_form(text), public.dw_tamu_isi(text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dw_tamu_daftar(text), public.dw_tamu_simpan(text, text, jsonb, uuid), public.dw_tamu_link(text, text),
  public.dw_tamu_aksi(text, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.dw_tamu_form(text), public.dw_tamu_isi(text, jsonb) TO anon, authenticated;

-- Pembersihan setiap hari pukul 01.30 WIB.
SELECT cron.schedule('danawarga-hapus-tamu-lama', '30 18 * * *', 'SELECT danawarga_private.tamu_bersihkan()');

COMMIT;
NOTIFY pgrst, 'reload schema';

-- Hasil yang benar: 6 | 2 | 1 | false | false
SELECT
  (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname LIKE 'dw\_tamu\_%') AS fungsi_harus_6,
  (SELECT count(*) FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'settings' AND column_name IN ('tamu_aktif', 'tamu_himbauan')) AS kolom_harus_2,
  (SELECT count(*) FROM cron.job WHERE jobname = 'danawarga-hapus-tamu-lama' AND active) AS jadwal_harus_1,
  has_table_privilege('authenticated', 'danawarga_private.tamu', 'SELECT') AS baca_langsung_harus_false,
  (public.dw_tamu_form('00000000000000000000') ->> 'ada')::boolean AS kode_palsu_harus_false;
