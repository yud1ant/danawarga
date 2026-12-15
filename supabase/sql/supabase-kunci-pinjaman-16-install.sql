-- SQL 16: Kunci pengajuan pinjaman bagi warga yang sering telat bayar cicilan.
-- Analisa: ANALISIS-KUNCI-PINJAMAN-TELAT-2026-12-06.md
--
-- Hanya MENAMBAH:
--   1. dua kolom pengaturan di public.settings (bawaan: mati, batas 2 kali);
--   2. tabel public.loan_unlocks (catatan admin membuka kunci).
-- Tidak menyentuh saldo, dana, transaksi, pinjaman, maupun cicilan.
-- Aman dijalankan ulang.

begin;

-- 1. Pengaturan per komunitas.
alter table public.settings
  add column if not exists kunci_pinjaman_telat boolean not null default false;
alter table public.settings
  add column if not exists kunci_pinjaman_telat_batas integer not null default 2;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'settings_kunci_pinjaman_telat_batas_check'
      and conrelid = 'public.settings'::regclass
  ) then
    alter table public.settings
      add constraint settings_kunci_pinjaman_telat_batas_check
      check (kunci_pinjaman_telat_batas between 1 and 99);
  end if;
end $$;

-- 2. Catatan buka kunci. Hanya tambah; tidak ada ubah/hapus dari aplikasi.
create table if not exists public.loan_unlocks (
  id text primary key,
  tenant_id text not null references public.komunitas(id) on delete cascade,
  warga_id text not null,
  tanggal date not null default current_date,
  alasan text not null check (length(btrim(alasan)) >= 3),
  created_by text,
  created_by_nama text,
  created_at timestamptz not null default now()
);

create index if not exists idx_loan_unlocks_warga
  on public.loan_unlocks (tenant_id, warga_id, tanggal);

alter table public.loan_unlocks enable row level security;

drop policy if exists "loan_unlocks_select" on public.loan_unlocks;
create policy "loan_unlocks_select"
  on public.loan_unlocks
  for select
  to anon, authenticated
  using (true);

drop policy if exists "loan_unlocks_insert" on public.loan_unlocks;
create policy "loan_unlocks_insert"
  on public.loan_unlocks
  for insert
  to anon, authenticated
  with check (true);

revoke update, delete, truncate on public.loan_unlocks from anon, authenticated;
grant select, insert on public.loan_unlocks to anon, authenticated;

commit;

-- Cek setelah dijalankan (hanya membaca):
-- select count(*) filter (where kunci_pinjaman_telat) as komunitas_aktif,
--        min(kunci_pinjaman_telat_batas) as batas_min
--   from public.settings;
-- select count(*) as catatan_buka_kunci from public.loan_unlocks;
