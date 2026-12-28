-- SQL 55: infaq transfer dari jamaah masuk ke dana masjid yang dipilih (mis. Pembangunan).
-- Hanya mengganti dua baris (dana tujuan dan keterangannya) di fungsi persetujuan bukti transfer. Saldo dan transaksi yang ada tidak disentuh.
-- Komunitas selain Masjid tetap memakai dompet Donasi, persis seperti sebelumnya. Aman dijalankan ulang.
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $do$
DECLARE
  c_fungsi constant regprocedure := 'public.finalize_multi_payment_report(text,text,date,jsonb)'::regprocedure;
  c_lama constant text := $x$v_fund_id := 'DONASI';$x$;
  c_baru constant text := $x$v_fund_id := 'DONASI';
      -- SQL 55: jamaah masjid memilih dana tujuan infaqnya.
      if nullif(v_item->'meta'->>'fund_id', '') is not null and exists (
        select 1 from public.settings s where s.tenant_id = p_tenant_id and s.jenis_komunitas = 'Masjid'
      ) then
        v_fund_id := v_item->'meta'->>'fund_id';
        if v_fund_id in ('SP', 'JASA_ADMIN', 'BUNGA') or v_fund_id like 'FUND-%' then
          raise exception 'Dana tujuan infaq tidak valid';
        end if;
      end if;$x$;
  c_ket_lama constant text := $x$concat('Donasi: ', v_description)$x$;
  c_ket_baru constant text := $x$concat(case when v_fund_id = 'DONASI' then 'Donasi: ' end, v_description)$x$;
  v_def text := pg_get_functiondef(c_fungsi);
BEGIN
  IF position('SQL 55:' IN v_def) > 0 THEN
    RETURN;
  END IF;
  IF (length(v_def) - length(replace(v_def, c_lama, ''))) <> length(c_lama)
     OR (length(v_def) - length(replace(v_def, c_ket_lama, ''))) <> length(c_ket_lama) THEN
    RAISE EXCEPTION 'Isi fungsi di server berbeda dari yang diharapkan. Tidak ada yang diubah.';
  END IF;
  EXECUTE replace(replace(v_def, c_lama, c_baru), c_ket_lama, c_ket_baru);
END $do$;
COMMIT;

SELECT (position('SQL 55:' IN pg_get_functiondef('public.finalize_multi_payment_report(text,text,date,jsonb)'::regprocedure)) > 0) AS terpasang_harus_true,
       (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
         WHERE n.nspname = 'public' AND p.proname = 'finalize_multi_payment_report') AS jumlah_fungsi_harus_1;
