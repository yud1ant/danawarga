-- =====================================================================
-- SQL 38: Saklar pinjaman (komunitas simpanan saja)
-- ---------------------------------------------------------------------
-- settings.pinjaman_aktif: kosong/true = pinjaman aktif (seperti sekarang),
-- false = hanya simpanan (menu & pengajuan pinjaman disembunyikan).
-- Hanya menambah satu kolom. Tidak menyentuh saldo, transaksi, pinjaman.
-- Aman dijalankan ulang.
-- =====================================================================
BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS pinjaman_aktif boolean;
NOTIFY pgrst, 'reload schema';
COMMIT;

SELECT
  (SELECT count(*) FROM information_schema.columns WHERE table_name = 'settings' AND column_name = 'pinjaman_aktif') AS kolom_harus_1,
  (SELECT count(*) FROM public.settings WHERE pinjaman_aktif IS FALSE) AS komunitas_simpanan_saja,
  (SELECT sum(saldo) FROM public.funds) AS total_saldo_semua_dana;
