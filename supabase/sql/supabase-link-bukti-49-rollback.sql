-- Rollback SQL 49: semua link bukti berhenti berlaku. Transaksi dan saldo tidak disentuh.
-- Kolom settings.bukti_link_aktif sengaja dibiarkan (tidak dipakai apa pun).
BEGIN;
DROP FUNCTION IF EXISTS public.dw_bukti_lihat(text);
DROP FUNCTION IF EXISTS public.dw_bukti_buat(text, text, text, text);
DROP FUNCTION IF EXISTS danawarga_private.bukti_baris(text, text, text);
DROP FUNCTION IF EXISTS danawarga_private.bukti_link_aktif(text);
DROP FUNCTION IF EXISTS danawarga_private.nama_samar(text);
DROP TABLE IF EXISTS danawarga_private.bukti_link;
COMMIT;
NOTIFY pgrst, 'reload schema';
