-- Membatalkan SQL 69. Hanya permintaan ikut arisan yang belum diputuskan yang hilang.
-- Peserta yang sudah disetujui dan nama yang sudah disambung tetap. Saldo tidak tersentuh.
BEGIN;
DROP FUNCTION IF EXISTS public.dw_arisan_undangan(text, text, text), public.dw_arisan_ikut(text, text, text, text, text),
  public.dw_arisan_minat(text), public.dw_arisan_putus(text, text, text, boolean), public.dw_warga_sambung(text, text, text);
DROP FUNCTION IF EXISTS danawarga_private.arisan_sudah_dikocok(public.arisan), danawarga_private.arisan_peserta(public.arisan, text);
DROP TABLE IF EXISTS danawarga_private.arisan_minat;
COMMIT;
NOTIFY pgrst, 'reload schema';
