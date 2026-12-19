-- SQL 25: saklar Tabungan Keluarga per komunitas.
-- NULL = komunitas lama, perilaku tetap seperti sebelumnya (menu Keluargaku tampil).
-- false = mati (bawaan komunitas baru), true = aktif (hanya berlaku bila Simpan Pinjam aktif).
-- Tidak mengubah data apa pun yang sudah ada, tidak menyentuh saldo.
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS tabungan_keluarga_aktif boolean;

-- Cek: semua komunitas lama harus NULL.
SELECT count(*) AS total, count(tabungan_keluarga_aktif) AS terisi FROM public.settings;
