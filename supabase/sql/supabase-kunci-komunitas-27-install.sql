-- SQL 27: kunci komunitas (tenant_id) di tabel data komunitas.
--
-- Masalah: tabel ini ber-PRIMARY KEY `id` saja. Upsert `ON CONFLICT (id) DO UPDATE`
-- yang membawa tenant_id lain akan MEMINDAHKAN baris (beserta isinya) ke komunitas lain.
-- SQL 21 baru mengunci `warga` (diam-diam pakai tenant lama).
--
-- Tambal: perubahan tenant_id dari komunitas A ke komunitas B DITOLAK (error), sehingga
-- tidak ada isi yang tertimpa. Mengisi tenant_id yang masih kosong (NULL) tetap boleh.
-- Tidak mengubah data apa pun saat dipasang. Aman dipasang ulang.
-- Tabel yang tidak ada dilewati.

BEGIN;

CREATE SCHEMA IF NOT EXISTS danawarga_private;

CREATE OR REPLACE FUNCTION danawarga_private.lock_row_tenant()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF OLD.tenant_id IS NOT NULL AND NEW.tenant_id IS DISTINCT FROM OLD.tenant_id THEN
    RAISE EXCEPTION 'Data % milik komunitas lain tidak boleh dipindahkan (id %).', TG_TABLE_NAME, OLD.id
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION danawarga_private.lock_row_tenant() FROM public, anon, authenticated;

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
    IF to_regclass('public.' || t) IS NULL THEN
      RAISE NOTICE 'Lewati %: tabel tidak ada.', t;
      CONTINUE;
    END IF;
    EXECUTE format('DROP TRIGGER IF EXISTS aa_lock_row_tenant ON public.%I', t);
    EXECUTE format(
      'CREATE TRIGGER aa_lock_row_tenant BEFORE UPDATE OF tenant_id ON public.%I
         FOR EACH ROW EXECUTE FUNCTION danawarga_private.lock_row_tenant()', t);
  END LOOP;
END $$;

COMMIT;
