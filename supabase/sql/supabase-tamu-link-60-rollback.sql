-- Rollback SQL 60: link tamu kembali berlaku 3 hari dan hanya bisa diisi sekali.
-- Laporan yang sudah masuk dan kolom link_id sengaja dibiarkan. Saldo dan transaksi tidak disentuh.
BEGIN;
SET LOCAL lock_timeout = '5s';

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

COMMIT;
NOTIFY pgrst, 'reload schema';
