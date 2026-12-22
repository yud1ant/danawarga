-- Rollback SQL 38: hapus kolom saklar pinjaman (semua komunitas kembali pinjaman aktif).
BEGIN;
ALTER TABLE public.settings DROP COLUMN IF EXISTS pinjaman_aktif;
NOTIFY pgrst, 'reload schema';
COMMIT;

SELECT
  (SELECT count(*) FROM information_schema.columns WHERE table_name = 'settings' AND column_name = 'pinjaman_aktif') AS kolom_tersisa_harus_0,
  (SELECT sum(saldo) FROM public.funds) AS total_saldo_semua_dana;
