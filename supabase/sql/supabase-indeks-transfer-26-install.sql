-- SQL 26: indeks tenant_id untuk transfer_reports (ANALISIS-SKALA-BANYAK-KOMUNITAS-2026-12-19.md)
-- Tujuan : aplikasi mengambil laporan transfer per komunitas (tenant_id) setiap kali dibuka.
--          Tanpa indeks ini server menyisir seluruh tabel; makin banyak komunitas makin lambat.
-- Aman   : hanya menambah indeks. Tidak mengubah data, saldo, maupun izin.
--          Tabel kecil (±535 baris), jadi pembuatan indeks selesai dalam hitungan milidetik.
-- Ulang  : boleh dijalankan berkali-kali (IF NOT EXISTS).

create index if not exists idx_transfer_reports_tenant
  on public.transfer_reports (tenant_id);

-- Cek: harus muncul 1 baris idx_transfer_reports_tenant
select indexname, indexdef
from pg_indexes
where schemaname = 'public'
  and tablename = 'transfer_reports'
  and indexname = 'idx_transfer_reports_tenant';
