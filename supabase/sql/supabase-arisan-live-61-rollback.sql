-- Pembatalan SQL 61. Hanya menghapus ruang live sementara; grup arisan, pemenang, saldo, dan transaksi tidak disentuh.
BEGIN;
SET LOCAL lock_timeout = '5s';
DROP FUNCTION IF EXISTS public.dw_arisan_live_atur(text, text, uuid, text, jsonb);
DROP FUNCTION IF EXISTS public.dw_arisan_live_lihat(text);
DROP FUNCTION IF EXISTS danawarga_private.arisan_live_isi(danawarga_private.arisan_live);
DROP FUNCTION IF EXISTS danawarga_private.arisan_live_hidup(danawarga_private.arisan_live);
DROP TABLE IF EXISTS danawarga_private.arisan_live_penonton;
DROP TABLE IF EXISTS danawarga_private.arisan_live;
COMMIT;
NOTIFY pgrst, 'reload schema';
