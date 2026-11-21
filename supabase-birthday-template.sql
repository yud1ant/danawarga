-- Template ucapan ulang tahun otomatis
-- Jalankan di Supabase SQL Editor.

ALTER TABLE settings
ADD COLUMN IF NOT EXISTS birthday_template TEXT DEFAULT 'Selamat ulang tahun untuk {nama}. Semoga sehat, berkah, dan selalu guyub bersama warga.';

