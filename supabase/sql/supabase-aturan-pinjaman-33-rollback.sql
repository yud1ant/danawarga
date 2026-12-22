-- SQL 33 rollback: hapus 5 kolom aturan pinjaman. Tidak menyentuh saldo/transaksi.
BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE public.settings DROP COLUMN IF EXISTS pinjaman_minimal;
ALTER TABLE public.settings DROP COLUMN IF EXISTS pinjaman_kelipatan;
ALTER TABLE public.settings DROP COLUMN IF EXISTS pinjaman_plafon;
ALTER TABLE public.settings DROP COLUMN IF EXISTS pinjaman_plafon_kali_tabungan;
ALTER TABLE public.settings DROP COLUMN IF EXISTS pinjaman_wajib_penjamin;
NOTIFY pgrst, 'reload schema';
COMMIT;
