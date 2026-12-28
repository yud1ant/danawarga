-- =====================================================================
-- SQL 60: link tamu berlaku 24 jam dan boleh diisi lebih dari sekali
--
--   dw_tamu_link       -> link baru berlaku 24 jam (dulu 3 hari).
--   dw_tamu_isi        -> setiap kiriman menjadi laporan baru; link tetap terbuka sampai batas waktunya.
--                         Kiriman yang persis sama tidak dicatat dua kali. Pengaman: 30 laporan per link.
--   dw_tamu_ktp_minta  -> batas foto per link 40 per hari (dulu 6), karena satu link bisa dipakai beberapa tamu.
--   tamu.link_id       -> penanda laporan berasal dari link yang mana.
--
-- Laporan yang sudah ada tetap. Link lama yang belum diisi tetap berlaku sampai batas waktunya semula.
-- TIDAK menyentuh saldo, transaksi, iuran, pinjaman, atau data warga.
-- Butuh SQL 50 & 51. Aman dijalankan ulang. Bila SQL 50 atau 51 dijalankan ulang, jalankan SQL 60 lagi sesudahnya.
-- Pembatalan: supabase-tamu-link-60-rollback.sql
-- =====================================================================
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $cek$
BEGIN
  IF to_regclass('danawarga_private.tamu') IS NULL OR to_regprocedure('public.dw_tamu_ktp_minta(text, text, text)') IS NULL THEN
    RAISE EXCEPTION 'SQL 50 dan 51 belum dijalankan. Tidak ada yang diubah.';
  END IF;
END $cek$;

ALTER TABLE danawarga_private.tamu ADD COLUMN IF NOT EXISTS link_id uuid;
CREATE INDEX IF NOT EXISTS tamu_link_idx ON danawarga_private.tamu (link_id) WHERE link_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.dw_tamu_link(p_tenant_id text, p_warga_id text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE v_kode text; v_uuid text; v_sampai timestamptz := now() + interval '24 hours';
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

CREATE OR REPLACE FUNCTION public.dw_tamu_ktp_minta(p_tenant_id text DEFAULT NULL, p_warga_id text DEFAULT NULL, p_kode text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE v_baris danawarga_private.tamu; v_tenant text := p_tenant_id; v_untuk text; v_batas integer; v_id uuid := gen_random_uuid(); v_path text;
BEGIN
  IF p_kode IS NOT NULL THEN
    IF p_kode ~ '^[0-9a-f]{20}$' THEN
      SELECT * INTO v_baris FROM danawarga_private.tamu t WHERE t.kode = p_kode AND t.status = 'link' AND t.link_sampai > now();
    END IF;
    IF v_baris.id IS NULL THEN RETURN jsonb_build_object('ok', false, 'galat', 'Link tidak berlaku.'); END IF;
    v_tenant := v_baris.tenant_id; v_untuk := 'link:' || v_baris.id; v_batas := 40;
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

CREATE OR REPLACE FUNCTION public.dw_tamu_isi(p_kode text, p_isi jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE v_baris danawarga_private.tamu; v_hasil jsonb; v_isi jsonb; v_ktp uuid; v_id uuid;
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
  -- Kiriman ulang yang persis sama (misalnya sinyal putus) tidak dicatat dua kali.
  IF EXISTS (SELECT 1 FROM danawarga_private.tamu t WHERE t.link_id = v_baris.id AND t.status <> 'ditolak'
       AND lower(t.nama) = lower(v_isi ->> 'nama') AND t.tamu_lain = v_isi -> 'tamu_lain' AND t.anak = (v_isi ->> 'anak')::integer
       AND t.asal = v_isi ->> 'asal' AND t.hubungan = v_isi ->> 'hubungan' AND t.datang = (v_isi ->> 'datang')::date
       AND t.pulang = (v_isi ->> 'pulang')::date AND t.hp = v_isi ->> 'hp' AND t.plat = v_isi ->> 'plat' AND t.catatan = v_isi ->> 'catatan') THEN
    RETURN jsonb_build_object('ok', true);
  END IF;
  IF (SELECT count(*) FROM danawarga_private.tamu t WHERE t.link_id = v_baris.id) >= 30 THEN
    RETURN jsonb_build_object('ok', false, 'galat', 'Link ini sudah terlalu sering diisi. Minta link baru ke tuan rumah atau pengurus.');
  END IF;
  IF danawarga_private.tamu_wajib_ktp(v_baris.tenant_id) THEN
    v_ktp := danawarga_private.tamu_ktp_cari(v_baris.tenant_id, p_isi ->> 'ktp', 'link:' || v_baris.id);
    IF v_ktp IS NULL THEN
      RETURN jsonb_build_object('ok', false, 'ktp_ulang', true, 'galat', CASE WHEN nullif(p_isi ->> 'ktp', '') IS NULL
        THEN 'Foto KTP tamu utama wajib dilampirkan.' ELSE 'Foto KTP belum sampai di server. Coba kirim sekali lagi.' END);
    END IF;
  END IF;
  -- Laporan dicatat di baris baru; link-nya tetap terbuka sampai batas waktunya.
  INSERT INTO danawarga_private.tamu (tenant_id, warga_id, status, sumber, link_id, nama, tamu_lain, anak, asal, hubungan, datang, pulang,
    hp, plat, catatan, dibuat_oleh, diisi_at)
  VALUES (v_baris.tenant_id, v_baris.warga_id, 'menunggu', 'link', v_baris.id,
    v_isi ->> 'nama', v_isi -> 'tamu_lain', (v_isi ->> 'anak')::integer, v_isi ->> 'asal', v_isi ->> 'hubungan',
    (v_isi ->> 'datang')::date, (v_isi ->> 'pulang')::date, v_isi ->> 'hp', v_isi ->> 'plat', v_isi ->> 'catatan',
    v_baris.dibuat_oleh, now())
  RETURNING id INTO v_id;
  IF v_ktp IS NOT NULL THEN PERFORM danawarga_private.tamu_ktp_pasang(v_ktp, v_id); END IF;
  RETURN jsonb_build_object('ok', true);
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';

-- Hasil yang benar: 1 | true | true | false | true
SELECT
  (SELECT count(*) FROM information_schema.columns
    WHERE table_schema = 'danawarga_private' AND table_name = 'tamu' AND column_name = 'link_id') AS kolom_harus_1,
  pg_get_functiondef('public.dw_tamu_link(text, text)'::regprocedure) LIKE '%24 hours%' AS link_24_jam_harus_true,
  pg_get_functiondef('public.dw_tamu_isi(text, jsonb)'::regprocedure) LIKE '%link_id%' AS isi_berulang_harus_true,
  has_function_privilege('anon', 'public.dw_tamu_link(text, text)', 'EXECUTE') AS buat_link_tanpa_login_harus_false,
  has_function_privilege('anon', 'public.dw_tamu_isi(text, jsonb)', 'EXECUTE') AS isi_tanpa_login_harus_true;
