-- Pembatalan SQL 67. Setelah ini WAJIB menjalankan ulang supabase-surat-65-install.sql supaya fungsi surat kembali ke bentuk SQL 65.
-- Surat, nomor, dan jadwal yang sudah tersimpan tidak dihapus. Sekretaris yang ditunjuk langsung kehilangan izinnya.
BEGIN;
SET LOCAL lock_timeout = '5s';
UPDATE danawarga_private.surat_setelan SET petugas = '{}' WHERE petugas <> '{}';
DROP FUNCTION IF EXISTS public.dw_surat_petugas(text, text[]);
DROP FUNCTION IF EXISTS public.dw_surat_buku(text, integer);
DROP FUNCTION IF EXISTS public.dw_surat_lencana(text);
COMMIT;
NOTIFY pgrst, 'reload schema';
SELECT count(*) AS fungsi_harus_6 FROM pg_proc WHERE proname LIKE 'dw\_surat\_%';
