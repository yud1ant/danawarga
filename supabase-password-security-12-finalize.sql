-- =====================================================================
-- DANAWARGA - Fase A keamanan password (A3: penutup)
-- Jalankan HANYA SETELAH:
--   1. supabase-password-security-12-install.sql sudah dijalankan, DAN
--   2. aplikasi versi baru sudah di-deploy, DAN
--   3. login versi baru sudah dicoba dan berhasil (warga, admin, superadmin).
--
-- Yang dilakukan:
--   - Mengosongkan accounts.password dan warga.password (teks biasa).
--   - Menyalakan saklar: password teks biasa yang masuk sesudah ini selalu
--     dikosongkan oleh trigger (HP dengan versi lama tidak bisa menulis ulang).
--   - Menghapus default '123456' di kedua kolom.
--
-- Kolom TIDAK di-drop (kode lama yang select('*') tetap jalan).
-- updated_at warga/akun TIDAK diubah (trigger updated_at dimatikan sebentar),
-- jadi tidak memicu sinkron ulang di HP.
-- Tidak menyentuh tabel keuangan / saldo.
-- Kalau perlu dibatalkan: supabase-password-security-12-rollback.sql
-- =====================================================================

BEGIN;

DO $$
DECLARE v_missing integer;
BEGIN
  IF to_regclass('danawarga_private.credentials') IS NULL THEN
    RAISE EXCEPTION 'File install (12-install) belum dijalankan. Tidak ada yang diubah.';
  END IF;
  SELECT count(*) INTO v_missing FROM public.accounts a
   WHERE coalesce(a.password, '') <> ''
     AND NOT EXISTS (SELECT 1 FROM danawarga_private.credentials c WHERE c.username = a.username);
  IF v_missing > 0 THEN
    RAISE EXCEPTION 'Ada % akun tanpa hash. Tidak ada yang diubah.', v_missing;
  END IF;
END $$;

UPDATE danawarga_private.password_settings SET strip_plaintext = true WHERE id;

ALTER TABLE public.accounts DISABLE TRIGGER update_accounts_updated_at;
ALTER TABLE public.warga    DISABLE TRIGGER update_warga_updated_at;

UPDATE public.accounts SET password = NULL WHERE password IS NOT NULL;
UPDATE public.warga    SET password = NULL WHERE password IS NOT NULL;

ALTER TABLE public.accounts ENABLE TRIGGER update_accounts_updated_at;
ALTER TABLE public.warga    ENABLE TRIGGER update_warga_updated_at;

ALTER TABLE public.accounts ALTER COLUMN password DROP DEFAULT;
ALTER TABLE public.warga    ALTER COLUMN password DROP DEFAULT;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.accounts WHERE password IS NOT NULL)
     OR EXISTS (SELECT 1 FROM public.warga WHERE password IS NOT NULL) THEN
    RAISE EXCEPTION 'Masih ada password teks biasa. Dibatalkan.';
  END IF;
END $$;

COMMIT;
