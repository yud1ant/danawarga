-- =====================================================================
-- DANAWARGA - Fase A keamanan password: PEMBATALAN DARURAT
-- Pakai HANYA jika setelah finalize banyak warga tidak bisa login dan
-- perlu kembali ke cara lama sementara.
--
-- Yang dilakukan:
--   - Mematikan saklar pengosongan password.
--   - Mengisi lagi accounts.password / warga.password dari backup A1,
--     hanya untuk baris yang saat ini kosong.
--   - Mengembalikan default '123456'.
-- Hash di danawarga_private.credentials dibiarkan (tidak rugi apa-apa).
-- Catatan: password yang diganti SETELAH A1 tidak ada di backup; pemiliknya
-- akan kembali ke password lama sampai finalize dijalankan lagi.
-- Tidak menyentuh tabel keuangan / saldo.
-- =====================================================================

BEGIN;

UPDATE danawarga_private.password_settings SET strip_plaintext = false WHERE id;

ALTER TABLE public.accounts DISABLE TRIGGER update_accounts_updated_at;
ALTER TABLE public.warga    DISABLE TRIGGER update_warga_updated_at;

UPDATE public.accounts a SET password = b.password
  FROM danawarga_private.backup_accounts_password_a1 b
 WHERE b.id = a.id AND a.password IS NULL AND b.password IS NOT NULL;

UPDATE public.warga w SET password = b.password
  FROM danawarga_private.backup_warga_password_a1 b
 WHERE b.id = w.id AND w.password IS NULL AND b.password IS NOT NULL;

ALTER TABLE public.accounts ENABLE TRIGGER update_accounts_updated_at;
ALTER TABLE public.warga    ENABLE TRIGGER update_warga_updated_at;

ALTER TABLE public.accounts ALTER COLUMN password SET DEFAULT '123456';
ALTER TABLE public.warga    ALTER COLUMN password SET DEFAULT '123456';

COMMIT;
