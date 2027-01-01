-- Pembatalan SQL 73: kunci ubah kembali menyala hanya di RT bos dan komunitas demo.
-- Perbaikan "Serahkan admin" tetap dipakai (berjalan benar dengan atau tanpa kunci). Saldo tidak disentuh.
BEGIN;
SELECT danawarga_private.kunci_uang_saklar('SEMUA', false);
SELECT danawarga_private.kunci_uang_saklar(id, true) FROM public.komunitas WHERE id IN ('mp5qe6rt1c1k', 'demogriya05');
COMMIT;

-- Hasil yang benar: false | 2
SELECT danawarga_private.kunci_uang_nyala('*') AS kunci_semua_harus_false,
  (SELECT count(*) FROM public.komunitas k WHERE danawarga_private.kunci_uang_nyala(k.id)) AS terkunci_harus_2;
