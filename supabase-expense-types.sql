-- DANAWARGA: daftar jenis pengeluaran per komunitas.
-- Aman dijalankan berulang. Tidak mengubah saldo maupun transaksi.

begin;

alter table public.settings
  add column if not exists jenis_pengeluaran jsonb not null default '[]'::jsonb;

commit;
