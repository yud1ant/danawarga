-- Rollback SQL 50: fitur tamu berhenti dan SEMUA data tamu dihapus. Saldo dan transaksi tidak disentuh.
-- Kolom settings.tamu_aktif dan tamu_himbauan sengaja dibiarkan (tidak dipakai apa pun).
BEGIN;
DO $$ BEGIN PERFORM cron.unschedule('danawarga-hapus-tamu-lama'); EXCEPTION WHEN OTHERS THEN NULL; END $$;
DROP FUNCTION IF EXISTS public.dw_tamu_isi(text, jsonb);
DROP FUNCTION IF EXISTS public.dw_tamu_form(text);
DROP FUNCTION IF EXISTS public.dw_tamu_aksi(text, uuid, text);
DROP FUNCTION IF EXISTS public.dw_tamu_link(text, text);
DROP FUNCTION IF EXISTS public.dw_tamu_simpan(text, text, jsonb, uuid);
DROP FUNCTION IF EXISTS public.dw_tamu_daftar(text);
DROP FUNCTION IF EXISTS danawarga_private.tamu_bersihkan();
DROP FUNCTION IF EXISTS danawarga_private.tamu_periksa(jsonb, date);
DROP FUNCTION IF EXISTS danawarga_private.tamu_hak(text, text);
DROP FUNCTION IF EXISTS danawarga_private.tamu_wilayah(text, text);
DROP FUNCTION IF EXISTS danawarga_private.tamu_aktif(text);
DROP FUNCTION IF EXISTS danawarga_private.tamu_hari_ini();
DROP TABLE IF EXISTS danawarga_private.tamu;
COMMIT;
NOTIFY pgrst, 'reload schema';
