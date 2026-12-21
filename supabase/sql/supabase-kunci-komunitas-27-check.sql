-- SQL 27 cek: daftar tabel yang sudah punya kunci komunitas. Hanya membaca.
-- Hasil yang diharapkan: 20 baris, semua terpasang = true.
SELECT c.relname AS tabel,
       EXISTS (
         SELECT 1 FROM pg_trigger t
         WHERE t.tgrelid = c.oid AND t.tgname = 'aa_lock_row_tenant' AND NOT t.tgisinternal
       ) AS terpasang
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relname IN (
    'transaksi', 'loans', 'payments', 'withdrawals', 'arisan', 'transfer_reports',
    'dawis_collections', 'loan_unlocks', 'family_groups', 'admin_notifs', 'broadcasts',
    'polling', 'kata_warga', 'kata_saya', 'nomor_penting', 'inventaris', 'barang_warga',
    'gallery_albums', 'community_archives', 'settings'
  )
ORDER BY 1;
