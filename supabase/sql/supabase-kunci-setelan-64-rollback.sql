-- Pembatalan SQL 64: kunci setelan komunitas dilepas. Isi setelan dan catatan audit tidak diubah.
-- PERHATIAN: sesudah ini QRIS dan nomor rekening kembali bisa diganti tanpa login.
BEGIN;
SET LOCAL lock_timeout = '5s';
DROP TRIGGER IF EXISTS zzz_kunci_setelan ON public.settings;
DROP TRIGGER IF EXISTS zzz_kunci_setelan_tambah ON public.settings;
DROP TRIGGER IF EXISTS zz_audit_settings ON public.settings;
DROP FUNCTION IF EXISTS danawarga_private.kunci_setelan();
COMMIT;
