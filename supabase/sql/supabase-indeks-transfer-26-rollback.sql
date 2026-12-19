-- Rollback SQL 26: hapus indeks tenant_id transfer_reports. Tidak menyentuh data.
drop index if exists public.idx_transfer_reports_tenant;
