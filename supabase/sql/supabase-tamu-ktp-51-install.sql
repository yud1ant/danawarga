-- =====================================================================
-- SQL 51: foto KTP tamu menginap (pilihan "Wajib foto KTP" di bawah saklar Tamu menginap)
--
--   settings.tamu_wajib_ktp             -> kosong/false = tanpa foto (seperti sekarang), true = wajib.
--   bucket "ktp-tamu"                   -> penyimpanan TERTUTUP. Tidak ada satu pun izin baca/tulis dari HP;
--                                          foto hanya lewat fungsi server tamu-ktp.
--   dw_tamu_ktp_minta(...)              -> izin mengunggah satu foto (tamu lewat link, atau akun yang berhak).
--   dw_tamu_ktp_lihat(tenant, id)       -> hanya admin & koordinator wilayahnya; setiap pembukaan dicatat.
--   dw_tamu_ktp_bersih(kunci, selesai)  -> daftar foto yang harus dihapus, hanya untuk fungsi server.
--
-- Foto dihapus 7 hari setelah tamu pulang, atau paling lama 1 jam setelah laporannya ditolak, dihapus,
-- atau fotonya diganti. Foto yang tidak jadi dikirim dihapus setelah 24 jam.
--
-- TIDAK menyentuh saldo, transaksi, iuran, pinjaman, atau data warga.
-- Butuh SQL 50. Aman dijalankan ulang. Bila SQL 50 dijalankan ulang, jalankan SQL 51 lagi sesudahnya.
-- Pembatalan: supabase-tamu-ktp-51-rollback.sql
-- =====================================================================
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $cek$
BEGIN
  IF to_regclass('danawarga_private.tamu') IS NULL THEN
    RAISE EXCEPTION 'SQL 50 belum dijalankan. Tidak ada yang diubah.';
  END IF;
END $cek$;

ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS tamu_wajib_ktp boolean;

-- Tertutup, maksimal 1 MB per foto, hanya JPEG.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('ktp-tamu', 'ktp-tamu', false, 1048576, ARRAY['image/jpeg'])
ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

CREATE TABLE IF NOT EXISTS danawarga_private.tamu_ktp (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  text NOT NULL,
  untuk      text NOT NULL, -- 'link:<id laporan>' atau 'akun:<id akun>': hanya pengunggahnya yang bisa memakai
  path       text NOT NULL UNIQUE,
  tamu_id    uuid REFERENCES danawarga_private.tamu(id) ON DELETE SET NULL,
  dipakai    boolean NOT NULL DEFAULT false,
  dibuat_at  timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS tamu_ktp_tamu_idx ON danawarga_private.tamu_ktp (tamu_id) WHERE tamu_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS tamu_ktp_untuk_idx ON danawarga_private.tamu_ktp (tenant_id, untuk);

CREATE TABLE IF NOT EXISTS danawarga_private.tamu_ktp_log (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tenant_id  text NOT NULL,
  tamu_id    uuid NOT NULL,
  account_id text NOT NULL,
  oleh       text,
  dibuka_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tamu_ktp_log_idx ON danawarga_private.tamu_ktp_log (tamu_id, dibuka_at DESC);

CREATE TABLE IF NOT EXISTS danawarga_private.tamu_ktp_kunci (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  kunci text NOT NULL
);
INSERT INTO danawarga_private.tamu_ktp_kunci (id, kunci)
VALUES (1, replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')) ON CONFLICT (id) DO NOTHING;
REVOKE ALL ON danawarga_private.tamu_ktp, danawarga_private.tamu_ktp_log, danawarga_private.tamu_ktp_kunci FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION danawarga_private.tamu_wajib_ktp(p_tenant text)
RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT EXISTS (SELECT 1 FROM public.settings s WHERE s.tenant_id = p_tenant AND s.tamu_aktif IS TRUE AND s.tamu_wajib_ktp IS TRUE)
$$;

-- Foto yang baru diunggah oleh pengirim yang sama dan berkasnya benar-benar ada. NULL = tidak sah.
CREATE OR REPLACE FUNCTION danawarga_private.tamu_ktp_cari(p_tenant text, p_tiket text, p_untuk text)
RETURNS uuid LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog AS $$
DECLARE v_id uuid;
BEGIN
  IF p_untuk IS NULL OR coalesce(p_tiket, '') !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' THEN RETURN NULL; END IF;
  SELECT k.id INTO v_id FROM danawarga_private.tamu_ktp k
   WHERE k.id = p_tiket::uuid AND k.tenant_id = p_tenant AND k.untuk = p_untuk AND k.tamu_id IS NULL AND NOT k.dipakai
     AND k.dibuat_at > now() - interval '23 hours'
     AND EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id = 'ktp-tamu' AND o.name = k.path)
   FOR UPDATE;
  RETURN v_id;
END $$;

CREATE OR REPLACE FUNCTION danawarga_private.tamu_ktp_pasang(p_ktp uuid, p_tamu uuid)
RETURNS void LANGUAGE sql VOLATILE SET search_path = pg_catalog AS $$
  UPDATE danawarga_private.tamu_ktp SET tamu_id = NULL WHERE tamu_id = p_tamu; -- foto lama ikut dihapus
  UPDATE danawarga_private.tamu_ktp SET tamu_id = p_tamu, dipakai = true WHERE id = p_ktp;
$$;

CREATE OR REPLACE FUNCTION danawarga_private.tamu_ktp_usang()
RETURNS SETOF uuid LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT k.id FROM danawarga_private.tamu_ktp k LEFT JOIN danawarga_private.tamu t ON t.id = k.tamu_id
   WHERE (k.tamu_id IS NULL AND (k.dipakai OR k.dibuat_at < now() - interval '24 hours'))
      OR t.status = 'ditolak' OR t.pulang < danawarga_private.tamu_hari_ini() - 7
$$;

CREATE OR REPLACE FUNCTION public.dw_tamu_ktp_minta(p_tenant_id text DEFAULT NULL, p_warga_id text DEFAULT NULL, p_kode text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE v_baris danawarga_private.tamu; v_tenant text := p_tenant_id; v_untuk text; v_batas integer; v_id uuid := gen_random_uuid(); v_path text;
BEGIN
  IF p_kode IS NOT NULL THEN
    IF p_kode ~ '^[0-9a-f]{20}$' THEN
      SELECT * INTO v_baris FROM danawarga_private.tamu t WHERE t.kode = p_kode AND t.status = 'link' AND t.link_sampai > now();
    END IF;
    IF v_baris.id IS NULL THEN RETURN jsonb_build_object('ok', false, 'galat', 'Link tidak berlaku.'); END IF;
    v_tenant := v_baris.tenant_id; v_untuk := 'link:' || v_baris.id; v_batas := 6;
  ELSE
    IF danawarga_private.tamu_hak(v_tenant, p_warga_id) IS NULL THEN
      RETURN jsonb_build_object('ok', false, 'galat', 'Anda tidak bisa melapor untuk tuan rumah ini.');
    END IF;
    v_untuk := 'akun:' || danawarga_rls.dw_account_id(); v_batas := 30;
  END IF;
  IF NOT danawarga_private.tamu_wajib_ktp(v_tenant) THEN RETURN jsonb_build_object('ok', false, 'galat', 'Foto KTP tidak diminta di komunitas ini.'); END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('tamu-ktp|' || v_tenant, 0));
  IF (SELECT count(*) FROM danawarga_private.tamu_ktp k WHERE k.tenant_id = v_tenant AND k.untuk = v_untuk AND k.dibuat_at > now() - interval '1 day') >= v_batas THEN
    RETURN jsonb_build_object('ok', false, 'galat', 'Terlalu banyak foto dikirim. Coba lagi besok atau hubungi pengurus.');
  END IF;
  -- Penyimpanan dipakai bersama semua komunitas: satu komunitas paling banyak 300 foto sekaligus.
  IF (SELECT count(*) FROM danawarga_private.tamu_ktp k WHERE k.tenant_id = v_tenant) >= 300 THEN
    RETURN jsonb_build_object('ok', false, 'galat', 'Penyimpanan foto komunitas ini penuh. Hubungi pengurus.');
  END IF;
  v_path := v_id || '.jpg';
  INSERT INTO danawarga_private.tamu_ktp (id, tenant_id, untuk, path) VALUES (v_id, v_tenant, v_untuk, v_path);
  RETURN jsonb_build_object('ok', true, 'tiket', v_id, 'path', v_path);
END $$;

CREATE OR REPLACE FUNCTION public.dw_tamu_ktp_lihat(p_tenant_id text, p_id uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE v_warga text; v_path text; v_oleh text;
BEGIN
  SELECT t.warga_id, k.path INTO v_warga, v_path FROM danawarga_private.tamu t JOIN danawarga_private.tamu_ktp k ON k.tamu_id = t.id
   WHERE t.id = p_id AND t.tenant_id = p_tenant_id;
  IF v_path IS NULL OR NOT danawarga_private.tamu_aktif(p_tenant_id)
     OR coalesce(danawarga_private.tamu_hak(p_tenant_id, v_warga), '') NOT IN ('admin', 'koordinator') THEN
    RETURN jsonb_build_object('ok', false, 'galat', 'Foto KTP tidak ada atau Anda tidak berhak melihatnya.');
  END IF;
  SELECT w.nama INTO v_oleh FROM public.memberships m JOIN public.warga w ON w.tenant_id = m.tenant_id AND w.id = m.warga_id
   WHERE m.tenant_id = p_tenant_id AND m.account_id = danawarga_rls.dw_account_id() LIMIT 1;
  INSERT INTO danawarga_private.tamu_ktp_log (tenant_id, tamu_id, account_id, oleh)
  VALUES (p_tenant_id, p_id, danawarga_rls.dw_account_id(), coalesce(v_oleh, 'Pengurus'));
  RETURN jsonb_build_object('ok', true, 'path', v_path);
END $$;

-- Dipanggil fungsi server: p_selesai = foto yang berkasnya sudah dihapus. NULL = kunci salah.
CREATE OR REPLACE FUNCTION public.dw_tamu_ktp_bersih(p_kunci text, p_selesai uuid[] DEFAULT '{}')
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE v_daftar jsonb;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM danawarga_private.tamu_ktp_kunci k WHERE k.kunci = p_kunci) THEN RETURN NULL; END IF;
  DELETE FROM danawarga_private.tamu_ktp WHERE id = ANY (p_selesai) AND tamu_id IS NULL AND dipakai;
  DELETE FROM danawarga_private.tamu_ktp_log WHERE dibuka_at < now() - interval '90 days';
  WITH lepas AS (
    UPDATE danawarga_private.tamu_ktp SET tamu_id = NULL, dipakai = true
     WHERE id IN (SELECT u FROM danawarga_private.tamu_ktp_usang() u LIMIT 100) RETURNING id, path
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object('id', id, 'path', path)), '[]'::jsonb) INTO v_daftar FROM lepas;
  RETURN v_daftar;
END $$;

CREATE OR REPLACE FUNCTION danawarga_private.tamu_ktp_panggil()
RETURNS bigint LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
  SELECT net.http_post(
    url := 'https://fdnuvhjywonqrmxrwvff.supabase.co/functions/v1/tamu-ktp',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-tamu-kunci', (SELECT kunci FROM danawarga_private.tamu_ktp_kunci WHERE id = 1)),
    body := '{"aksi":"bersih"}'::jsonb,
    timeout_milliseconds := 30000
  ) WHERE EXISTS (SELECT 1 FROM danawarga_private.tamu_ktp_usang());
$$;

-- ── Fungsi SQL 50 yang mengenal foto KTP. Selain bagian foto, isinya sama. ──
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
      'dibuat_at', t.dibuat_at, 'diisi_at', t.diisi_at, 'diperiksa_oleh', t.diperiksa_oleh, 'diperiksa_at', t.diperiksa_at,
      'ktp', EXISTS (SELECT 1 FROM danawarga_private.tamu_ktp k WHERE k.tamu_id = t.id),
      'ktp_dilihat', CASE WHEN h.hak IN ('admin', 'koordinator') THEN (SELECT jsonb_agg(jsonb_build_object('oleh', l.oleh, 'waktu', l.dibuka_at) ORDER BY l.dibuka_at DESC)
         FROM (SELECT * FROM danawarga_private.tamu_ktp_log x WHERE x.tamu_id = t.id ORDER BY x.dibuka_at DESC LIMIT 3) l) END)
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
  v_lama danawarga_private.tamu; v_hak text; v_warga text := p_warga_id; v_hasil jsonb; v_isi jsonb; v_id uuid; v_status text; v_oleh text; v_ktp uuid;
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

  IF danawarga_private.tamu_wajib_ktp(p_tenant_id) THEN
    v_ktp := danawarga_private.tamu_ktp_cari(p_tenant_id, p_isi ->> 'ktp', 'akun:' || danawarga_rls.dw_account_id());
    IF v_ktp IS NULL AND nullif(p_isi ->> 'ktp', '') IS NOT NULL THEN
      RETURN jsonb_build_object('ok', false, 'ktp_ulang', true, 'galat', 'Foto KTP belum sampai di server. Coba kirim sekali lagi.');
    END IF;
    -- Pengurus boleh mencatat tanpa foto (misalnya KTP sudah dilihat langsung).
    IF v_ktp IS NULL AND v_hak = 'tuan' AND NOT EXISTS (SELECT 1 FROM danawarga_private.tamu_ktp k WHERE k.tamu_id = p_id) THEN
      RETURN jsonb_build_object('ok', false, 'galat', 'Foto KTP tamu utama wajib dilampirkan.');
    END IF;
  END IF;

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
  IF v_ktp IS NOT NULL THEN PERFORM danawarga_private.tamu_ktp_pasang(v_ktp, v_id); END IF;
  RETURN jsonb_build_object('ok', true, 'id', v_id, 'status', v_status);
END $$;

CREATE OR REPLACE FUNCTION public.dw_tamu_form(p_kode text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE v_baris danawarga_private.tamu;
BEGIN
  IF p_kode IS NULL OR p_kode !~ '^[0-9a-f]{20}$' THEN RETURN jsonb_build_object('ada', false, 'alasan', 'tidak_ada'); END IF;
  SELECT * INTO v_baris FROM danawarga_private.tamu t WHERE t.kode = p_kode;
  IF v_baris.id IS NULL OR NOT danawarga_private.tamu_aktif(v_baris.tenant_id) THEN RETURN jsonb_build_object('ada', false, 'alasan', 'tidak_ada'); END IF;
  IF v_baris.status <> 'link' THEN RETURN jsonb_build_object('ada', false, 'alasan', 'sudah_diisi'); END IF;
  IF v_baris.link_sampai <= now() THEN RETURN jsonb_build_object('ada', false, 'alasan', 'hangus'); END IF;
  RETURN jsonb_build_object('ada', true, 'wajib_ktp', danawarga_private.tamu_wajib_ktp(v_baris.tenant_id), 'sampai', v_baris.link_sampai, 'hari_ini', danawarga_private.tamu_hari_ini(),
    'komunitas', coalesce(
      (SELECT nullif(btrim(s.nama_komunitas), '') FROM public.settings s WHERE s.tenant_id = v_baris.tenant_id LIMIT 1),
      (SELECT nullif(btrim(k.nama), '') FROM public.komunitas k WHERE k.id = v_baris.tenant_id LIMIT 1), 'Komunitas'),
    'tuan_rumah', coalesce((SELECT w.nama FROM public.warga w WHERE w.tenant_id = v_baris.tenant_id AND w.id = v_baris.warga_id LIMIT 1), 'Warga'),
    'himbauan', (SELECT nullif(btrim(s.tamu_himbauan), '') FROM public.settings s WHERE s.tenant_id = v_baris.tenant_id LIMIT 1));
END $$;

CREATE OR REPLACE FUNCTION public.dw_tamu_isi(p_kode text, p_isi jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE v_baris danawarga_private.tamu; v_hasil jsonb; v_isi jsonb; v_ktp uuid;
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
  IF danawarga_private.tamu_wajib_ktp(v_baris.tenant_id) THEN
    v_ktp := danawarga_private.tamu_ktp_cari(v_baris.tenant_id, p_isi ->> 'ktp', 'link:' || v_baris.id);
    IF v_ktp IS NULL THEN
      RETURN jsonb_build_object('ok', false, 'ktp_ulang', true, 'galat', CASE WHEN nullif(p_isi ->> 'ktp', '') IS NULL
        THEN 'Foto KTP tamu utama wajib dilampirkan.' ELSE 'Foto KTP belum sampai di server. Coba kirim sekali lagi.' END);
    END IF;
  END IF;
  UPDATE danawarga_private.tamu SET status = 'menunggu', diisi_at = now(),
    nama = v_isi ->> 'nama', tamu_lain = v_isi -> 'tamu_lain', anak = (v_isi ->> 'anak')::integer, asal = v_isi ->> 'asal',
    hubungan = v_isi ->> 'hubungan', datang = (v_isi ->> 'datang')::date, pulang = (v_isi ->> 'pulang')::date,
    hp = v_isi ->> 'hp', plat = v_isi ->> 'plat', catatan = v_isi ->> 'catatan'
  WHERE id = v_baris.id;
  IF v_ktp IS NOT NULL THEN PERFORM danawarga_private.tamu_ktp_pasang(v_ktp, v_baris.id); END IF;
  RETURN jsonb_build_object('ok', true);
END $$;

REVOKE ALL ON FUNCTION danawarga_private.tamu_wajib_ktp(text), danawarga_private.tamu_ktp_cari(text, text, text),
  danawarga_private.tamu_ktp_pasang(uuid, uuid), danawarga_private.tamu_ktp_usang(), danawarga_private.tamu_ktp_panggil() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.dw_tamu_ktp_minta(text, text, text), public.dw_tamu_ktp_lihat(text, uuid), public.dw_tamu_ktp_bersih(text, uuid[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dw_tamu_ktp_minta(text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dw_tamu_ktp_lihat(text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.dw_tamu_ktp_bersih(text, uuid[]) TO service_role;

-- Setiap jam pada menit ke-20; hanya memanggil server bila memang ada foto yang harus dihapus.
SELECT cron.schedule('danawarga-hapus-ktp-tamu', '20 * * * *', 'SELECT danawarga_private.tamu_ktp_panggil()');

COMMIT;
NOTIFY pgrst, 'reload schema';

-- Hasil yang benar: 9 | 1 | 1 | false | 0 | false | 0
SELECT
  (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname LIKE 'dw\_tamu\_%') AS fungsi_harus_9,
  (SELECT count(*) FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'settings' AND column_name = 'tamu_wajib_ktp') AS kolom_harus_1,
  (SELECT count(*) FROM cron.job WHERE jobname = 'danawarga-hapus-ktp-tamu' AND active) AS jadwal_harus_1,
  (SELECT public FROM storage.buckets WHERE id = 'ktp-tamu') AS bucket_terbuka_harus_false,
  (SELECT count(*) FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects') AS izin_langsung_harus_0,
  has_table_privilege('authenticated', 'danawarga_private.tamu_ktp', 'SELECT') AS baca_langsung_harus_false,
  (SELECT count(*) FROM public.settings WHERE tamu_wajib_ktp IS TRUE) AS komunitas_menyala_harus_0;
