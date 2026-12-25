-- Rollback SQL 51: foto KTP tamu berhenti. Data tamu tetap. Saldo dan transaksi tidak disentuh.
-- Urutan: 1) di Supabase, Storage, bucket "ktp-tamu": kosongkan lalu hapus bucket-nya (berkas tidak boleh dihapus lewat SQL);
--         2) jalankan berkas ini; 3) jalankan lagi supabase-tamu-menginap-50-install.sql.
-- Kolom settings.tamu_wajib_ktp sengaja dibiarkan.
BEGIN;
UPDATE public.settings SET tamu_wajib_ktp = NULL WHERE tamu_wajib_ktp IS NOT NULL;
DO $$ BEGIN PERFORM cron.unschedule('danawarga-hapus-ktp-tamu'); EXCEPTION WHEN OTHERS THEN NULL; END $$;
DROP FUNCTION IF EXISTS public.dw_tamu_ktp_minta(text, text, text);
DROP FUNCTION IF EXISTS public.dw_tamu_ktp_lihat(text, uuid);
DROP FUNCTION IF EXISTS public.dw_tamu_ktp_bersih(text, uuid[]);
DROP FUNCTION IF EXISTS danawarga_private.tamu_ktp_panggil();
COMMIT;
