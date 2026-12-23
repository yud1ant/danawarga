-- Pembatalan SQL 42. Saldo dan transaksi tidak diubah; pengaman RT (SQL 10) tetap aktif.
-- Dompet kosong yang dibuat SQL 42 dibiarkan (saldo 0, dibutuhkan agar transaksi bisa dicatat).
-- Jalankan saat sepi, lalu minta pengurus menutup dan membuka lagi aplikasinya: HP yang masih
-- terbuka mengira pengaman aktif sehingga tidak mengirim saldo.
BEGIN;
SET LOCAL lock_timeout = '5s';
LOCK TABLE public.komunitas, public.transaksi, public.funds IN SHARE ROW EXCLUSIVE MODE;
DROP TRIGGER IF EXISTS dw_guard_new_community ON public.komunitas;
DROP FUNCTION IF EXISTS danawarga_private.guard_new_community();
DELETE FROM danawarga_private.balance_guard_tenants WHERE tenant_id <> 'mp5qe6rt1c1k';
DELETE FROM danawarga_private.fund_balances WHERE tenant_id <> 'mp5qe6rt1c1k';
COMMIT;

SELECT (SELECT count(*) FROM danawarga_private.balance_guard_tenants) AS terlindungi_harus_1,
       (SELECT sum(saldo) FROM public.funds) AS saldo_semua;
