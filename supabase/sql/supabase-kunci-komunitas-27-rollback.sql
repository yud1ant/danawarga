-- SQL 27 rollback: lepas kunci komunitas. Tidak mengubah data.
BEGIN;

DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'transaksi', 'loans', 'payments', 'withdrawals', 'arisan', 'transfer_reports',
    'dawis_collections', 'loan_unlocks', 'family_groups', 'admin_notifs', 'broadcasts',
    'polling', 'kata_warga', 'kata_saya', 'nomor_penting', 'inventaris', 'barang_warga',
    'gallery_albums', 'community_archives', 'settings'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('DROP TRIGGER IF EXISTS aa_lock_row_tenant ON public.%I', t);
    END IF;
  END LOOP;
END $$;

DROP FUNCTION IF EXISTS danawarga_private.lock_row_tenant();

COMMIT;
