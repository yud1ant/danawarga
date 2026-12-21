-- SQL 29 rollback: buang saklar wajib kartu. Aplikasi menganggap kolom yang tidak ada = mati.
BEGIN;
ALTER TABLE public.app_min_version DROP COLUMN IF EXISTS wajib_kartu;
COMMIT;
