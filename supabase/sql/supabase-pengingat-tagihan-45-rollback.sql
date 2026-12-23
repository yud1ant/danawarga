-- Membatalkan SQL 45. Ekstensi pg_cron/pg_net dibiarkan terpasang.
-- Kolom settings.pengingat_tagihan juga dibiarkan: aplikasi baru mungkin sudah mengirimnya.
BEGIN;
SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'danawarga-pengingat-tagihan';
DROP FUNCTION IF EXISTS danawarga_private.pengingat_panggil(boolean);
DROP FUNCTION IF EXISTS public.dw_pengingat_klaim(text, jsonb);
DROP TABLE IF EXISTS danawarga_private.pengingat_log, danawarga_private.pengingat_kunci;
UPDATE public.settings SET pengingat_tagihan = NULL WHERE pengingat_tagihan IS NOT NULL;
NOTIFY pgrst, 'reload schema';
COMMIT;
SELECT count(*) AS jadwal_harus_0 FROM cron.job WHERE jobname = 'danawarga-pengingat-tagihan';
