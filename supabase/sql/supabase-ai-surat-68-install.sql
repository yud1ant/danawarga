-- =====================================================================
-- SQL 68: jatah AI Pembaca Surat menjadi 10 foto per komunitas (bukan per hari)
--
-- Yang mengurangi jatah hanya foto yang BERHASIL dibaca. Bacaan yang gagal tidak mengurangi, tetapi tetap ada pagar
-- harian supaya tidak dicoba terus-menerus: 20 percobaan per komunitas dan 300 untuk semua komunitas.
-- Bacaan sebelum SQL ini dijalankan tidak ikut dihitung, jadi semua komunitas mulai dari 10.
--
-- Memberi satu komunitas jatah baru (ganti ID_KOMUNITAS):
--   UPDATE danawarga_private.ai_surat_catat SET hitung = false WHERE tenant_id = 'ID_KOMUNITAS';
--
-- TIDAK menyentuh saldo, kas, iuran, transaksi, atau data warga.
-- Butuh SQL 66. Aman dijalankan ulang (hitungan tetap). Bila SQL 66 dijalankan ulang, jalankan SQL ini lagi.
-- Pembatalan: supabase-ai-surat-68-rollback.sql
-- =====================================================================
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $cek$
BEGIN
  IF to_regclass('danawarga_private.ai_surat_catat') IS NULL THEN RAISE EXCEPTION 'SQL 66 belum dijalankan. Tidak ada yang diubah.'; END IF;
END $cek$;

-- Baris lama mendapat false (tidak dihitung), baris baru true. Saat dijalankan ulang tidak ada yang berubah.
ALTER TABLE danawarga_private.ai_surat_catat ADD COLUMN IF NOT EXISTS hitung boolean NOT NULL DEFAULT false;
ALTER TABLE danawarga_private.ai_surat_catat ALTER COLUMN hitung SET DEFAULT true;
CREATE INDEX IF NOT EXISTS ai_surat_catat_tenant_idx ON danawarga_private.ai_surat_catat (tenant_id) WHERE hitung;

-- Sisa jatah komunitas. Bacaan yang sedang berjalan ikut dihitung supaya tidak bisa melewati batas dengan mengirim bersamaan.
CREATE OR REPLACE FUNCTION danawarga_private.ai_surat_jatah(p_tenant text)
RETURNS integer LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT greatest(0, 10 - count(*))::integer FROM danawarga_private.ai_surat_catat c
   WHERE c.tenant_id = p_tenant AND c.hitung AND (c.status = 'berhasil' OR (c.status IN ('mulai', 'diambil') AND c.dibuat_at > now() - interval '5 minutes'))
$$;

CREATE OR REPLACE FUNCTION danawarga_private.ai_surat_sisa(p_tenant text)
RETURNS integer LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT greatest(0, least(danawarga_private.ai_surat_jatah(p_tenant), 20 - count(*) FILTER (WHERE c.tenant_id = p_tenant), 300 - count(*)))::integer
    FROM danawarga_private.ai_surat_catat c WHERE c.tenant_id IS NOT NULL AND c.dibuat_at > now() - interval '1 day'
$$;

CREATE OR REPLACE FUNCTION public.dw_ai_surat_info(p_tenant text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE v_alasan text := danawarga_private.data_warga_tolak(p_tenant, true);
BEGIN
  IF v_alasan IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', v_alasan); END IF;
  RETURN jsonb_build_object('ok', true, 'siap', danawarga_private.ai_surat_siap(), 'sisa', danawarga_private.ai_surat_sisa(p_tenant),
    'jatah', danawarga_private.ai_surat_jatah(p_tenant), 'jatah_awal', 10);
END $$;

CREATE OR REPLACE FUNCTION public.dw_ai_surat_mulai(p_tenant text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE v_alasan text := danawarga_private.data_warga_tolak(p_tenant, true); v_id uuid;
BEGIN
  IF v_alasan IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', v_alasan); END IF;
  IF NOT danawarga_private.ai_surat_siap() THEN RETURN '{"ok":false,"alasan":"ai_mati"}'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('dw_ai_surat')); -- jatah dihitung satu per satu
  IF danawarga_private.ai_surat_jatah(p_tenant) = 0 THEN RETURN '{"ok":false,"alasan":"ai_habis"}'; END IF;
  IF danawarga_private.ai_surat_sisa(p_tenant) = 0 THEN RETURN '{"ok":false,"alasan":"ai_jatah"}'; END IF;
  INSERT INTO danawarga_private.ai_surat_catat(tenant_id, account_id) VALUES (p_tenant, danawarga_rls.dw_account_id()) RETURNING id INTO v_id;
  RETURN jsonb_build_object('ok', true, 'tiket', v_id);
END $$;

-- Catatan lama tetap dibersihkan, kecuali yang menjadi hitungan jatah.
CREATE OR REPLACE FUNCTION public.dw_ai_surat_selesai(p_tiket uuid, p_urutan text, p_berhasil boolean, p_ms integer)
RETURNS void LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
  UPDATE danawarga_private.ai_surat_catat SET status = CASE WHEN p_berhasil THEN 'berhasil' ELSE 'gagal' END, urutan = p_urutan, ms = p_ms WHERE id = p_tiket AND status = 'diambil';
  DELETE FROM danawarga_private.ai_surat_catat WHERE dibuat_at < now() - interval '90 days' AND NOT (hitung AND tenant_id IS NOT NULL AND status = 'berhasil');
$$;

REVOKE ALL ON FUNCTION danawarga_private.ai_surat_jatah(text), danawarga_private.ai_surat_sisa(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.dw_ai_surat_info(text), public.dw_ai_surat_mulai(text), public.dw_ai_surat_selesai(uuid, text, boolean, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dw_ai_surat_info(text), public.dw_ai_surat_mulai(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.dw_ai_surat_selesai(uuid, text, boolean, integer) TO service_role;

NOTIFY pgrst, 'reload schema';
COMMIT;

-- Hasil yang benar: 10 | 1 | false
SELECT
  danawarga_private.ai_surat_jatah('komunitas-yang-tidak-ada') AS jatah_harus_10,
  (SELECT count(*) FROM information_schema.columns WHERE table_schema = 'danawarga_private' AND table_name = 'ai_surat_catat' AND column_name = 'hitung') AS kolom_harus_1,
  has_function_privilege('anon', 'public.dw_ai_surat_mulai(text)', 'EXECUTE') OR has_function_privilege('authenticated', 'public.dw_ai_surat_selesai(uuid, text, boolean, integer)', 'EXECUTE') AS terbuka_harus_false;
