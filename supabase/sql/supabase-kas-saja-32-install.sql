-- SQL 32: saklar iuran bulanan (mode kas saja, mis. kas infaq masjid) (21 Des 2026)
-- Menambah satu kolom settings.iuran_aktif. Kosong (NULL) = iuran aktif, jadi komunitas yang
-- sudah ada tidak berubah. Tidak mengubah data, saldo, atau transaksi. Aman dijalankan ulang.
-- Pendaftaran (dw_register_community) otomatis ikut menyimpan kolom ini karena membaca
-- kolom settings yang ada.
BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS iuran_aktif boolean;
COMMENT ON COLUMN public.settings.iuran_aktif IS 'false = komunitas tanpa iuran bulanan (kas saja). NULL/true = iuran aktif.';
NOTIFY pgrst, 'reload schema';
COMMIT;

-- Pengecekan (hasil harus: kolom_ada = true, iuran_dimatikan = 0, total saldo sama dengan sebelumnya)
SELECT
  EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'settings' AND column_name = 'iuran_aktif') AS kolom_ada,
  (SELECT count(*) FROM public.settings WHERE iuran_aktif = false) AS iuran_dimatikan,
  (SELECT sum(saldo) FROM public.funds) AS total_saldo_semua_dana;
