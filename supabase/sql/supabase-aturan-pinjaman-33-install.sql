-- SQL 33: aturan pengajuan pinjaman (21 Des 2026)
-- Menambah 5 kolom setelan. Kosong (NULL) = tidak dibatasi / penjamin tetap wajib, jadi komunitas
-- yang sudah ada tidak berubah. Tidak mengubah data, saldo, pinjaman, atau transaksi. Aman diulang.
BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS pinjaman_minimal numeric;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS pinjaman_kelipatan numeric;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS pinjaman_plafon numeric;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS pinjaman_plafon_kali_tabungan numeric;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS pinjaman_wajib_penjamin boolean;
NOTIFY pgrst, 'reload schema';
COMMIT;

-- Pengecekan: kolom_baru harus 5; total saldo sama dengan sebelumnya.
SELECT
  (SELECT count(*) FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'settings'
     AND column_name IN ('pinjaman_minimal', 'pinjaman_kelipatan', 'pinjaman_plafon', 'pinjaman_plafon_kali_tabungan', 'pinjaman_wajib_penjamin')) AS kolom_baru,
  (SELECT sum(saldo) FROM public.funds) AS total_saldo_semua_dana;
