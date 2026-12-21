-- SQL 28: kunci komunitas di tabel warga jadi TOLAK (sama seperti SQL 27).
--
-- SQL 21 memasang aa_lock_warga_tenant yang diam-diam mempertahankan tenant_id lama.
-- Akibatnya kiriman dari komunitas lain dengan id yang sama tetap MENIMPA isi warga
-- (nama, HP, status, peran) walau komunitasnya tidak pindah.
-- Sekarang kiriman seperti itu ditolak, isi warga tetap utuh.
--
-- Aman: tidak ada alur sah yang memindahkan warga antar komunitas (bergabung ke
-- komunitas lain selalu membuat baris warga baru, lihat SQL 24). Mengisi tenant_id yang
-- masih kosong (NULL) tetap boleh. Tidak mengubah data. Aman dipasang ulang.
-- Trigger aa_lock_warga_tenant (SQL 21) dipakai apa adanya, hanya fungsinya diganti.

BEGIN;

CREATE OR REPLACE FUNCTION danawarga_private.lock_warga_tenant()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF OLD.tenant_id IS NOT NULL AND NEW.tenant_id IS DISTINCT FROM OLD.tenant_id THEN
    RAISE EXCEPTION 'Data warga milik komunitas lain tidak boleh diubah atau dipindahkan (id %).', OLD.id
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION danawarga_private.lock_warga_tenant() FROM public, anon, authenticated;

-- Pastikan trigger-nya ada (kalau SQL 21 belum/sudah di-rollback).
DROP TRIGGER IF EXISTS aa_lock_warga_tenant ON public.warga;
CREATE TRIGGER aa_lock_warga_tenant
  BEFORE UPDATE OF tenant_id ON public.warga
  FOR EACH ROW EXECUTE FUNCTION danawarga_private.lock_warga_tenant();

COMMIT;
