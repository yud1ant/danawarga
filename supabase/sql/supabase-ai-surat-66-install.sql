-- =====================================================================
-- SQL 66: AI Pembaca Surat (setelan penyedia AI dan izin membaca foto)
--
-- Dipakai sekali saat admin membuat template dari foto surat KOSONG. Fotonya tidak disimpan di mana pun.
-- Kunci API disimpan di Vault (dw_ai_surat_utama, dw_ai_surat_cadangan) dan hanya bisa dibaca fungsi server surat-ai.
--
--   dw_superadmin_ai_surat      -> lihat / simpan penyedia. Kunci tidak pernah dikirim balik.
--   dw_superadmin_ai_surat_tes  -> tiket untuk mencoba satu penyedia dari halaman superadmin.
--   dw_ai_surat_info            -> admin: apakah unggah foto bisa dipakai dan sisa jatah hari ini.
--   dw_ai_surat_mulai           -> admin: tiket membaca satu foto (dibatasi per hari).
--   dw_ai_surat_ambil / _selesai-> hanya fungsi server: menukar tiket dengan kunci (sekali pakai), lalu mencatat hasil.
--
-- Nama fungsinya sengaja dw_ai_surat_, bukan dw_surat_: SQL 65 memberi hak kepada semua fungsi dw_surat_ saat dijalankan ulang.
-- TIDAK menyentuh saldo, kas, iuran, transaksi, atau data warga.
-- Butuh SQL 35 dan 65. Aman dijalankan ulang (setelan dan kunci tetap).
-- Pembatalan: supabase-ai-surat-66-rollback.sql
-- =====================================================================
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $cek$
BEGIN
  IF to_regclass('danawarga_private.surat_setelan') IS NULL THEN RAISE EXCEPTION 'SQL 65 belum dijalankan. Tidak ada yang diubah.'; END IF;
  IF to_regclass('danawarga_private.superadmin_audit') IS NULL THEN RAISE EXCEPTION 'SQL 35 belum dijalankan. Tidak ada yang diubah.'; END IF;
END $cek$;

CREATE TABLE IF NOT EXISTS danawarga_private.ai_surat (
  urutan    text PRIMARY KEY CHECK (urutan IN ('utama', 'cadangan')),
  alamat    text NOT NULL,
  model     text NOT NULL,
  berpikir  text NOT NULL DEFAULT '' CHECK (berpikir IN ('', 'none', 'minimal', 'low', 'medium', 'high')),
  diubah_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS danawarga_private.ai_surat_catat (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  text,                              -- kosong = tes dari superadmin
  account_id text,
  hanya      text,                              -- tes: penyedia mana yang dicoba
  status     text NOT NULL DEFAULT 'mulai' CHECK (status IN ('mulai', 'diambil', 'berhasil', 'gagal')),
  urutan     text,
  ms         integer,
  dibuat_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ai_surat_catat_idx ON danawarga_private.ai_surat_catat (dibuat_at DESC);

ALTER TABLE danawarga_private.ai_surat ENABLE ROW LEVEL SECURITY;
ALTER TABLE danawarga_private.ai_surat_catat ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON danawarga_private.ai_surat, danawarga_private.ai_surat_catat FROM PUBLIC, anon, authenticated;

-- ── Fungsi bantu ────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION danawarga_private.ai_surat_kunci(p_urutan text)
RETURNS text LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT s.decrypted_secret FROM vault.decrypted_secrets s WHERE s.name = 'dw_ai_surat_' || p_urutan
$$;

CREATE OR REPLACE FUNCTION danawarga_private.ai_surat_siap()
RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT EXISTS (SELECT 1 FROM danawarga_private.ai_surat a WHERE danawarga_private.ai_surat_kunci(a.urutan) IS NOT NULL)
$$;

-- Batas per hari: 20 foto per komunitas, 300 untuk semua komunitas.
CREATE OR REPLACE FUNCTION danawarga_private.ai_surat_sisa(p_tenant text)
RETURNS integer LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT greatest(0, least(20 - count(*) FILTER (WHERE c.tenant_id = p_tenant), 300 - count(*)))::integer
    FROM danawarga_private.ai_surat_catat c WHERE c.tenant_id IS NOT NULL AND c.dibuat_at > now() - interval '1 day'
$$;

-- ── Superadmin ──────────────────────────────────────────────────
-- p_data kosong = hanya melihat. Isi: {urutan, hapus:true} atau {urutan, alamat, model, berpikir, kunci}.
-- Kunci kosong = kunci lama dipakai terus, kecuali alamatnya pindah ke server lain.
CREATE OR REPLACE FUNCTION public.dw_superadmin_ai_surat(p_token text, p_data jsonb DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  v_sa text := danawarga_private.superadmin_from_token(p_token);
  v_urutan text := p_data ->> 'urutan'; v_nama text := 'dw_ai_surat_' || (p_data ->> 'urutan');
  v_alamat text := regexp_replace(btrim(coalesce(p_data ->> 'alamat', '')), '/+$', '');
  v_model text := btrim(coalesce(p_data ->> 'model', '')); v_pikir text := coalesce(p_data ->> 'berpikir', '');
  v_kunci text := btrim(coalesce(p_data ->> 'kunci', '')); v_lama danawarga_private.ai_surat; v_id uuid;
BEGIN
  IF v_sa IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'unauthorized', true, 'error', 'Sesi superadmin tidak sah atau sudah habis. Silakan login lagi.');
  END IF;
  IF p_data IS NOT NULL THEN
    IF v_urutan IS NULL OR v_urutan NOT IN ('utama', 'cadangan') THEN RETURN '{"ok":false,"error":"Penyedia tidak dikenal."}'; END IF;
    SELECT * INTO v_lama FROM danawarga_private.ai_surat WHERE urutan = v_urutan FOR UPDATE;
    SELECT s.id INTO v_id FROM vault.secrets s WHERE s.name = v_nama;
    IF p_data -> 'hapus' = 'true' THEN
      DELETE FROM danawarga_private.ai_surat WHERE urutan = v_urutan;
      DELETE FROM vault.secrets WHERE id = v_id;
    ELSE
      v_alamat := regexp_replace(v_alamat, '/chat/completions$', '');
      IF length(v_alamat) > 300 OR v_alamat !~* '^https://[a-z0-9][a-z0-9.-]*\.[a-z]{2,}(:443)?(/[^\s?#@]*)?$' THEN RETURN '{"ok":false,"error":"Alamat API harus diawali https:// dan tanpa tanda tanya."}'; END IF;
      IF length(v_model) NOT BETWEEN 2 AND 150 OR v_model ~ '\s' THEN RETURN '{"ok":false,"error":"Isi nama model tanpa spasi."}'; END IF;
      IF v_pikir NOT IN ('', 'none', 'minimal', 'low', 'medium', 'high') THEN RETURN '{"ok":false,"error":"Tingkat berpikir tidak dikenal."}'; END IF;
      IF v_kunci <> '' AND (length(v_kunci) NOT BETWEEN 8 AND 4000 OR v_kunci ~ '\s') THEN RETURN '{"ok":false,"error":"Kunci API belum benar. Salin ulang tanpa spasi."}'; END IF;
      IF v_kunci = '' AND v_id IS NULL THEN RETURN '{"ok":false,"error":"Isi kunci API."}'; END IF;
      IF v_kunci = '' AND lower(split_part(v_alamat, '/', 3)) IS DISTINCT FROM lower(split_part(v_lama.alamat, '/', 3)) THEN
        RETURN '{"ok":false,"error":"Alamatnya pindah ke server lain. Isi lagi kunci API untuk server itu."}';
      END IF;
      INSERT INTO danawarga_private.ai_surat(urutan, alamat, model, berpikir) VALUES (v_urutan, v_alamat, v_model, v_pikir)
        ON CONFLICT (urutan) DO UPDATE SET alamat = excluded.alamat, model = excluded.model, berpikir = excluded.berpikir, diubah_at = now();
      IF v_kunci <> '' THEN
        IF v_id IS NULL THEN PERFORM vault.create_secret(v_kunci, v_nama, 'Kunci API AI Pembaca Surat (' || v_urutan || ')');
        ELSE PERFORM vault.update_secret(v_id, v_kunci); END IF;
      END IF;
    END IF;
    INSERT INTO danawarga_private.superadmin_audit(superadmin, aksi, target)
      VALUES (v_sa, CASE WHEN p_data -> 'hapus' = 'true' THEN 'hapus_ai_surat' ELSE 'atur_ai_surat' END, left(v_urutan || ' ' || v_alamat || ' ' || v_model, 300));
  END IF;
  RETURN jsonb_build_object('ok', true,
    'penyedia', coalesce((SELECT jsonb_object_agg(a.urutan, jsonb_build_object('alamat', a.alamat, 'model', a.model, 'berpikir', a.berpikir, 'diubah_at', a.diubah_at,
      'ada_kunci', danawarga_private.ai_surat_kunci(a.urutan) IS NOT NULL)) FROM danawarga_private.ai_surat a), '{}'),
    'pakai', (SELECT jsonb_build_object('berhasil', count(*) FILTER (WHERE c.status = 'berhasil'), 'gagal', count(*) FILTER (WHERE c.status <> 'berhasil'))
      FROM danawarga_private.ai_surat_catat c WHERE c.tenant_id IS NOT NULL AND c.dibuat_at > now() - interval '30 days'));
END $$;

CREATE OR REPLACE FUNCTION public.dw_superadmin_ai_surat_tes(p_token text, p_urutan text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE v_id uuid;
BEGIN
  IF danawarga_private.superadmin_from_token(p_token) IS NULL THEN RETURN '{"ok":false,"unauthorized":true,"error":"Sesi superadmin sudah habis. Silakan login lagi."}'; END IF;
  IF NOT EXISTS (SELECT 1 FROM danawarga_private.ai_surat a WHERE a.urutan = p_urutan) THEN RETURN '{"ok":false,"error":"Simpan dulu penyedianya."}'; END IF;
  INSERT INTO danawarga_private.ai_surat_catat(hanya) VALUES (p_urutan) RETURNING id INTO v_id;
  RETURN jsonb_build_object('ok', true, 'tiket', v_id);
END $$;

-- ── Admin komunitas ─────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.dw_ai_surat_info(p_tenant text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE v_alasan text := danawarga_private.data_warga_tolak(p_tenant, true);
BEGIN
  IF v_alasan IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', v_alasan); END IF;
  RETURN jsonb_build_object('ok', true, 'siap', danawarga_private.ai_surat_siap(), 'sisa', danawarga_private.ai_surat_sisa(p_tenant));
END $$;

CREATE OR REPLACE FUNCTION public.dw_ai_surat_mulai(p_tenant text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE v_alasan text := danawarga_private.data_warga_tolak(p_tenant, true); v_id uuid;
BEGIN
  IF v_alasan IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', v_alasan); END IF;
  IF NOT danawarga_private.ai_surat_siap() THEN RETURN '{"ok":false,"alasan":"ai_mati"}'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('dw_ai_surat')); -- jatah dihitung satu per satu
  IF danawarga_private.ai_surat_sisa(p_tenant) = 0 THEN RETURN '{"ok":false,"alasan":"ai_jatah"}'; END IF;
  INSERT INTO danawarga_private.ai_surat_catat(tenant_id, account_id) VALUES (p_tenant, danawarga_rls.dw_account_id()) RETURNING id INTO v_id;
  RETURN jsonb_build_object('ok', true, 'tiket', v_id);
END $$;

-- ── Hanya untuk fungsi server ───────────────────────────────────
CREATE OR REPLACE FUNCTION public.dw_ai_surat_ambil(p_tiket uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE c danawarga_private.ai_surat_catat;
BEGIN
  UPDATE danawarga_private.ai_surat_catat SET status = 'diambil' WHERE id = p_tiket AND status = 'mulai' AND dibuat_at > now() - interval '2 minutes' RETURNING * INTO c;
  IF c.id IS NULL THEN RETURN '[]'; END IF;
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('urutan', a.urutan, 'alamat', a.alamat, 'model', a.model, 'berpikir', a.berpikir, 'kunci', danawarga_private.ai_surat_kunci(a.urutan)) ORDER BY a.urutan = 'cadangan')
    FROM danawarga_private.ai_surat a WHERE (c.hanya IS NULL OR a.urutan = c.hanya) AND danawarga_private.ai_surat_kunci(a.urutan) IS NOT NULL), '[]');
END $$;

CREATE OR REPLACE FUNCTION public.dw_ai_surat_selesai(p_tiket uuid, p_urutan text, p_berhasil boolean, p_ms integer)
RETURNS void LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
  UPDATE danawarga_private.ai_surat_catat SET status = CASE WHEN p_berhasil THEN 'berhasil' ELSE 'gagal' END, urutan = p_urutan, ms = p_ms WHERE id = p_tiket AND status = 'diambil';
  DELETE FROM danawarga_private.ai_surat_catat WHERE dibuat_at < now() - interval '90 days';
$$;

REVOKE ALL ON FUNCTION danawarga_private.ai_surat_kunci(text), danawarga_private.ai_surat_siap(), danawarga_private.ai_surat_sisa(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.dw_superadmin_ai_surat(text, jsonb), public.dw_superadmin_ai_surat_tes(text, text), public.dw_ai_surat_info(text), public.dw_ai_surat_mulai(text),
  public.dw_ai_surat_ambil(uuid), public.dw_ai_surat_selesai(uuid, text, boolean, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dw_superadmin_ai_surat(text, jsonb), public.dw_superadmin_ai_surat_tes(text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dw_ai_surat_info(text), public.dw_ai_surat_mulai(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.dw_ai_surat_ambil(uuid), public.dw_ai_surat_selesai(uuid, text, boolean, integer) TO service_role;

NOTIFY pgrst, 'reload schema';
COMMIT;

-- Cek hasil (satu baris):
SELECT
  (SELECT count(*) FROM pg_tables WHERE schemaname = 'danawarga_private' AND tablename IN ('ai_surat', 'ai_surat_catat')) AS tabel_harus_2,
  (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND (p.proname LIKE 'dw\_ai\_surat\_%' OR p.proname LIKE 'dw\_superadmin\_ai\_surat%')) AS fungsi_harus_6,
  has_function_privilege('authenticated', 'public.dw_ai_surat_ambil(uuid)', 'EXECUTE') OR has_function_privilege('anon', 'public.dw_ai_surat_ambil(uuid)', 'EXECUTE') AS kunci_terbuka_harus_false,
  (SELECT count(*) FROM danawarga_private.ai_surat) AS penyedia_terisi;
