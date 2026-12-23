-- SQL 41: izin akses Kata Saya (23 Des 2026).
--
-- Sebelum: tabel kata_saya terkunci (RLS aktif) TANPA satu pun izin, sehingga setiap
-- pesan warga ditolak server walau aplikasi menulis "terkirim". Tabel masih kosong.
-- Sesudah: warga ber-kartu bisa mengirim dan membaca pesannya sendiri; pengurus
-- (admin, bendahara, koordinator, kolektor) bisa membaca dan membalas.
--
-- TIDAK menyentuh saldo, transaksi, iuran, pinjaman, atau tabel lain.
-- Butuh SQL 23 (schema danawarga_rls). Aman dipasang ulang.
-- Pembatalan: supabase-kata-saya-41-rollback.sql

BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$
BEGIN
  IF to_regprocedure('danawarga_rls.dw_my_warga_ids(text)') IS NULL
     OR to_regprocedure('danawarga_rls.dw_has_role(text,text[])') IS NULL THEN
    RAISE EXCEPTION 'SQL 23 (danawarga_rls) belum terpasang';
  END IF;
END $$;

ALTER TABLE public.kata_saya ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS ks_baca ON public.kata_saya;
CREATE POLICY ks_baca ON public.kata_saya FOR SELECT TO authenticated
  USING (warga_id = ANY (danawarga_rls.dw_my_warga_ids(tenant_id))
         OR danawarga_rls.dw_has_role(tenant_id, ARRAY['admin','bendahara','koordinator','kolektor']));

DROP POLICY IF EXISTS ks_kirim ON public.kata_saya;
CREATE POLICY ks_kirim ON public.kata_saya FOR INSERT TO authenticated
  WITH CHECK (warga_id = ANY (danawarga_rls.dw_my_warga_ids(tenant_id))
              AND danawarga_rls.dw_is_member(tenant_id)
              AND length(btrim(message)) BETWEEN 1 AND 2000
              AND coalesce(admin_reply, '') = ''
              AND replied_at IS NULL AND read_by_admin_at IS NULL);

DROP POLICY IF EXISTS ks_ubah ON public.kata_saya;
CREATE POLICY ks_ubah ON public.kata_saya FOR UPDATE TO authenticated
  USING (warga_id = ANY (danawarga_rls.dw_my_warga_ids(tenant_id))
         OR danawarga_rls.dw_has_role(tenant_id, ARRAY['admin','bendahara','koordinator','kolektor']))
  WITH CHECK (warga_id = ANY (danawarga_rls.dw_my_warga_ids(tenant_id))
         OR danawarga_rls.dw_has_role(tenant_id, ARRAY['admin','bendahara','koordinator','kolektor']));

-- Isi pesan & pengirim tidak bisa diubah siapa pun lewat aplikasi; warga hanya bisa
-- menandai balasan sudah dibaca.
CREATE OR REPLACE FUNCTION danawarga_private.kata_saya_jaga()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'pg_catalog' AS $f$
DECLARE
  v_boleh text[] := ARRAY['reply_read_by_user_at', 'updated_at'];
BEGIN
  IF danawarga_rls.dw_account_id() IS NULL THEN RETURN NEW; END IF; -- SQL Editor / server
  IF danawarga_rls.dw_has_role(OLD.tenant_id, ARRAY['admin','bendahara','koordinator','kolektor']) THEN
    v_boleh := v_boleh || ARRAY['admin_reply','replied_by','replied_by_name','replied_at','read_by_admin_at'];
  END IF;
  IF (to_jsonb(NEW) - v_boleh) IS DISTINCT FROM (to_jsonb(OLD) - v_boleh) THEN
    RAISE EXCEPTION 'Bagian pesan ini tidak boleh diubah' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $f$;
REVOKE ALL ON FUNCTION danawarga_private.kata_saya_jaga() FROM PUBLIC;

DROP TRIGGER IF EXISTS ab_kata_saya_jaga ON public.kata_saya;
CREATE TRIGGER ab_kata_saya_jaga BEFORE UPDATE ON public.kata_saya
  FOR EACH ROW EXECUTE FUNCTION danawarga_private.kata_saya_jaga();

-- HP tanpa kartu tidak punya hak sama sekali; tidak ada hapus lewat aplikasi.
REVOKE ALL ON public.kata_saya FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.kata_saya TO authenticated;

COMMIT;

SELECT (SELECT count(*) FROM pg_policies WHERE schemaname = 'public' AND tablename = 'kata_saya') AS izin_harus_3,
       has_table_privilege('anon', 'public.kata_saya', 'SELECT') AS tanpa_kartu_harus_false,
       has_table_privilege('authenticated', 'public.kata_saya', 'INSERT') AS ber_kartu_harus_true,
       (SELECT count(*) FROM pg_trigger WHERE tgname = 'ab_kata_saya_jaga') AS penjaga_harus_1,
       (SELECT count(*) FROM public.kata_saya) AS jumlah_pesan;
