-- SQL 20 (rollback): membatalkan supabase-keamanan-tahap0-20-install.sql.
-- Mengembalikan keadaan persis seperti sebelum install. Sebelum install, ke-65 baris berisi
-- nilai bawaan 'admin' / 'bendahara', jadi nilai itu bisa dipulihkan tanpa backup.
-- Tabel audit_log TIDAK dihapus (catatannya tetap berguna). Untuk ikut menghapusnya,
-- jalankan baris DROP TABLE di bagian paling bawah secara terpisah.

BEGIN;
SET LOCAL lock_timeout = '5s';

-- 0e. Lepas trigger audit
DROP TRIGGER IF EXISTS zz_audit_memberships ON public.memberships;
DROP TRIGGER IF EXISTS zz_audit_warga ON public.warga;
DROP TRIGGER IF EXISTS zz_audit_funds ON public.funds;
DROP FUNCTION IF EXISTS danawarga_private.audit_capture();

-- 0a. Lepas penjaga kolom dan pulihkan nilai bawaan
DROP TRIGGER IF EXISTS aa_blank_legacy_pass ON public.komunitas;
DROP FUNCTION IF EXISTS danawarga_private.blank_komunitas_legacy_pass();

ALTER TABLE public.komunitas ALTER COLUMN admin_pass SET DEFAULT 'admin'::text;
ALTER TABLE public.komunitas ALTER COLUMN bendahara_pass SET DEFAULT 'bendahara'::text;

UPDATE public.komunitas
   SET admin_pass = coalesce(admin_pass, 'admin'),
       bendahara_pass = coalesce(bendahara_pass, 'bendahara')
 WHERE admin_pass IS NULL OR bendahara_pass IS NULL;

COMMIT;

-- Opsional, terpisah (MENGHAPUS catatan audit):
-- DROP TABLE IF EXISTS danawarga_private.audit_log;
