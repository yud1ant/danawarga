-- SQL 28 rollback: kembali ke kunci warga gaya SQL 21 (diam-diam pakai tenant lama).
-- Tidak mengubah data.
BEGIN;

CREATE OR REPLACE FUNCTION danawarga_private.lock_warga_tenant()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  NEW.tenant_id := OLD.tenant_id;
  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION danawarga_private.lock_warga_tenant() FROM public, anon, authenticated;

COMMIT;
