-- Pembatalan SQL 55: semua donasi transfer kembali ke dompet Donasi. Saldo dan transaksi tidak disentuh.
BEGIN;
SET LOCAL lock_timeout = '5s';
DO $do$
DECLARE
  v_def text := pg_get_functiondef('public.finalize_multi_payment_report(text,text,date,jsonb)'::regprocedure);
  v_awal int := position('      -- SQL 55:' IN v_def);
  c_akhir constant text := $x$raise exception 'Dana tujuan infaq tidak valid';
        end if;
      end if;$x$;
  v_ujung int := position(c_akhir IN v_def);
BEGIN
  IF v_awal = 0 THEN RETURN; END IF;
  IF v_ujung = 0 THEN RAISE EXCEPTION 'Isi fungsi berbeda. Tidak ada yang diubah.'; END IF;
  EXECUTE replace(left(v_def, v_awal - 2) || substr(v_def, v_ujung + length(c_akhir)),
    $x$concat(case when v_fund_id = 'DONASI' then 'Donasi: ' end, v_description)$x$, $x$concat('Donasi: ', v_description)$x$);
END $do$;
COMMIT;
