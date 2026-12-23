-- =====================================================================
-- SQL 45: Pengingat iuran & cicilan otomatis (tanpa nominal)
-- ---------------------------------------------------------------------
-- 1. settings.pengingat_tagihan : pilihan tiap komunitas. Kosong = MATI.
-- 2. Penjadwal harian 08.00 WIB (diulang 09.00 bila yang pertama gagal) yang
--    memanggil fungsi server pengingat-tagihan.
-- 3. Catatan privat siapa yang sudah dikirimi, supaya tidak terkirim dua kali.
--    Tidak bisa dibaca dari aplikasi.
-- TIDAK menyentuh saldo, transaksi, pinjaman, atau iuran. Aman dijalankan ulang.
-- =====================================================================
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS pengingat_tagihan jsonb;

CREATE TABLE IF NOT EXISTS danawarga_private.pengingat_kunci (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  kunci text NOT NULL
);
INSERT INTO danawarga_private.pengingat_kunci (id, kunci)
VALUES (1, replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS danawarga_private.pengingat_log (
  tenant_id text NOT NULL,
  user_id text NOT NULL,
  jenis text NOT NULL,
  kunci text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, user_id, jenis, kunci)
);
ALTER TABLE danawarga_private.pengingat_kunci ENABLE ROW LEVEL SECURITY;
ALTER TABLE danawarga_private.pengingat_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON danawarga_private.pengingat_kunci, danawarga_private.pengingat_log FROM PUBLIC, anon, authenticated;

-- Mencatat pengingat; mengembalikan hanya yang BELUM pernah dicatat. NULL = kunci salah.
CREATE OR REPLACE FUNCTION public.dw_pengingat_klaim(p_kunci text, p_baris jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_baru jsonb;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM danawarga_private.pengingat_kunci k WHERE k.kunci = p_kunci) THEN
    RETURN NULL;
  END IF;
  WITH masuk AS (
    INSERT INTO danawarga_private.pengingat_log (tenant_id, user_id, jenis, kunci)
    SELECT DISTINCT b->>'tenant_id', b->>'user_id', b->>'jenis', b->>'kunci'
    FROM jsonb_array_elements(coalesce(p_baris, '[]'::jsonb)) b
    ON CONFLICT DO NOTHING
    RETURNING user_id, jenis
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object('user_id', user_id, 'jenis', jenis)), '[]'::jsonb) INTO v_baru FROM masuk;
  DELETE FROM danawarga_private.pengingat_log WHERE created_at < now() - interval '90 days';
  RETURN v_baru;
END $$;
REVOKE ALL ON FUNCTION public.dw_pengingat_klaim(text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dw_pengingat_klaim(text, jsonb) TO service_role;

-- Memanggil fungsi server. p_uji = true: hanya menghitung, tidak mengirim apa pun.
CREATE OR REPLACE FUNCTION danawarga_private.pengingat_panggil(p_uji boolean DEFAULT false)
RETURNS bigint LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  SELECT net.http_post(
    url := 'https://fdnuvhjywonqrmxrwvff.supabase.co/functions/v1/pengingat-tagihan',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-pengingat-kunci', (SELECT kunci FROM danawarga_private.pengingat_kunci WHERE id = 1)),
    body := jsonb_build_object('uji', p_uji),
    timeout_milliseconds := 60000
  );
$$;
REVOKE ALL ON FUNCTION danawarga_private.pengingat_panggil(boolean) FROM PUBLIC, anon, authenticated;

-- 01.00 & 02.00 UTC = 08.00 & 09.00 WIB. Nama yang sama menimpa jadwal lama.
SELECT cron.schedule('danawarga-pengingat-tagihan', '0 1,2 * * *', 'SELECT danawarga_private.pengingat_panggil(false)');

NOTIFY pgrst, 'reload schema';
COMMIT;

SELECT
  (SELECT count(*) FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'settings' AND column_name = 'pengingat_tagihan') AS kolom_harus_1,
  (SELECT count(*) FROM cron.job WHERE jobname = 'danawarga-pengingat-tagihan' AND active) AS jadwal_harus_1,
  (SELECT count(*) FROM danawarga_private.pengingat_kunci) AS kunci_harus_1,
  (NOT has_function_privilege('anon', 'public.dw_pengingat_klaim(text,jsonb)', 'EXECUTE')) AS tertutup_harus_true,
  (SELECT count(*) FROM public.settings WHERE pengingat_tagihan IS NOT NULL) AS komunitas_menyala_harus_0,
  (SELECT sum(saldo) FROM public.funds) AS total_saldo_semua_dana;
