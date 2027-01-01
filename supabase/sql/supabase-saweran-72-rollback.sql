-- Membatalkan SQL 72 (Saweran). Ditolak bila sudah ada sumbangan, supaya daftar penyumbang dan uang titipannya tidak hilang jejaknya.
BEGIN;
DO $$
BEGIN
  IF to_regclass('danawarga_private.saweran_ikut') IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM danawarga_private.saweran_ikut) THEN
      RAISE EXCEPTION 'Sudah ada sumbangan tercatat. Tidak ada yang dihapus.';
    END IF;
  END IF;
END $$;
DROP FUNCTION IF EXISTS public.dw_saweran_daftar(text), public.dw_saweran_simpan(text, uuid, jsonb), public.dw_saweran_atur(text, text, uuid, text),
  public.dw_saweran_ikut(text, uuid, uuid, numeric, text, text, boolean, boolean, text, text), public.dw_saweran_periksa(text, text, uuid, numeric, text),
  public.dw_saweran_serah(text, uuid, uuid, jsonb);
DROP FUNCTION IF EXISTS danawarga_private.saweran_catat(uuid), danawarga_private.saweran_saya(text), danawarga_private.saweran_larangan(text, boolean),
  danawarga_private.saweran_sisa(text, uuid), danawarga_private.saweran_uang(text);
DROP TABLE IF EXISTS danawarga_private.saweran_ikut, danawarga_private.saweran;
COMMIT;
NOTIFY pgrst, 'reload schema';
