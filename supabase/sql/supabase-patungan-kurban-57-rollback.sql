-- Pembatalan SQL 57. Menghapus semua data patungan kurban (hewan dan peserta). Saldo dan transaksi,
-- termasuk setoran kurban yang sudah tercatat, tidak disentuh.
BEGIN;
SET LOCAL lock_timeout = '5s';
DROP FUNCTION IF EXISTS public.dw_kurban_daftar(text);
DROP FUNCTION IF EXISTS public.dw_kurban_simpan(text, uuid, jsonb);
DROP FUNCTION IF EXISTS public.dw_kurban_ikut(text, uuid, uuid, text, boolean, text, text, text);
DROP FUNCTION IF EXISTS public.dw_kurban_atur(text, text, uuid, uuid, text);
DROP FUNCTION IF EXISTS public.dw_kurban_lihat(text);
DROP FUNCTION IF EXISTS public.dw_kurban_niat(text, uuid, integer, text);
DROP FUNCTION IF EXISTS danawarga_private.kurban_isi(uuid);
DROP FUNCTION IF EXISTS danawarga_private.kurban_orang(text);
DROP FUNCTION IF EXISTS danawarga_private.kurban_masukkan(text);
DO $hapus$ BEGIN
  IF to_regclass('danawarga_private.kurban_hewan') IS NOT NULL THEN
    DROP FUNCTION IF EXISTS danawarga_private.kurban_per_slot(danawarga_private.kurban_hewan);
  END IF;
END $hapus$;
DROP FUNCTION IF EXISTS danawarga_private.kurban_terisi(uuid);
DROP FUNCTION IF EXISTS danawarga_private.kurban_aktif(text);
DROP TABLE IF EXISTS danawarga_private.kurban_peserta;
DROP TABLE IF EXISTS danawarga_private.kurban_hewan;
DROP TABLE IF EXISTS danawarga_private.kurban;
COMMIT;
NOTIFY pgrst, 'reload schema';
