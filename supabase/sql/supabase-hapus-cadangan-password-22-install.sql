-- SQL 22: Hapus tabel cadangan password dari Fase A (19 Des 2026)
-- Analisa: ANALISIS-FASE-B-KEAMANAN-RLS-2026-12-18.md (temuan tabel cadangan)
--
-- SQL 12 (Fase A, Nov 2026) membuat salinan password lama sebelum di-hash:
--   danawarga_private.backup_warga_password_a1     (password warga, TEKS BIASA)
--   danawarga_private.backup_accounts_password_a1  (password akun, TEKS BIASA)
--   danawarga_private.backup_super_admin_auth_a1   (hash password superadmin)
-- Fase A sudah final: login memakai danawarga_private.credentials (bcrypt), kolom password
-- di warga/accounts sudah kosong. Tidak ada fungsi, view, atau trigger yang membaca tabel ini
-- (dicek 19 Des). Menghapusnya tidak mengubah login siapa pun.
--
-- PERMANEN: tidak ada rollback. Bos sudah membuat backup database sebelum Tahap 0.
-- Akibat sampingan: file rollback SQL 12 tidak bisa dipakai lagi, dan SQL 14 tidak boleh
-- dijalankan ulang (bagian penanda "sudah ganti password" membaca backup_accounts_password_a1).
-- Tidak menyentuh transaksi, dompet, atau saldo.

BEGIN;
SET LOCAL lock_timeout = '5s';

DROP TABLE IF EXISTS danawarga_private.backup_warga_password_a1;
DROP TABLE IF EXISTS danawarga_private.backup_accounts_password_a1;
DROP TABLE IF EXISTS danawarga_private.backup_super_admin_auth_a1;

COMMIT;

-- Cek sesudahnya (harapan: ketiganya NULL):
-- SELECT to_regclass('danawarga_private.backup_warga_password_a1'),
--        to_regclass('danawarga_private.backup_accounts_password_a1'),
--        to_regclass('danawarga_private.backup_super_admin_auth_a1');
