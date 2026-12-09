-- SQL 18: Batas pinjaman yang boleh dicairkan Cash, per komunitas.
-- Analisa: ANALISIS-BATAS-CASH-PINJAMAN-2026-12-09.md
--
-- Hanya MENAMBAH satu kolom pengaturan di public.settings (bawaan Rp500.000).
-- Pinjaman di atas batas ini wajib Transfer saat diajukan warga.
-- Tidak menyentuh saldo, dana, transaksi, pinjaman, maupun cicilan.
-- Aman dijalankan ulang.

begin;

alter table public.settings
  add column if not exists pinjaman_batas_cash bigint not null default 500000;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'settings_pinjaman_batas_cash_check'
      and conrelid = 'public.settings'::regclass
  ) then
    alter table public.settings
      add constraint settings_pinjaman_batas_cash_check
      check (pinjaman_batas_cash > 0);
  end if;
end $$;

commit;

-- Cek (opsional): semua komunitas harus punya nilai 500000 setelah dijalankan.
-- select pinjaman_batas_cash, count(*) from public.settings group by 1;
