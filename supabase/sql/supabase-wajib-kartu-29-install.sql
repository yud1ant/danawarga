-- SQL 29: saklar "wajib kartu identitas" (Fase B, sebelum Tahap 3).
-- Lihat ANALISIS-FASE-B-PAKSA-KARTU-2026-12-21.md.
--
-- Menambah satu kolom di public.app_min_version (tabel versi minimal, SQL 19).
-- Bawaan FALSE = tidak ada yang berubah. Saat TRUE, HP yang login tanpa kartu identitas
-- diminta mengetik password sekali (layar penuh) sebelum memakai aplikasi.
--
-- Menyalakan (bersamaan dengan versi minimal = build yang berisi layar ini):
--   UPDATE public.app_min_version SET min_build = '<BUILD_ID>', wajib_kartu = true WHERE id = 1;
-- Mematikan seketika:
--   UPDATE public.app_min_version SET wajib_kartu = false WHERE id = 1;
--
-- Tidak menyentuh data lain. Aman dipasang ulang.

BEGIN;

ALTER TABLE public.app_min_version
  ADD COLUMN IF NOT EXISTS wajib_kartu boolean NOT NULL DEFAULT false;

-- Hak tetap: semua boleh baca, tidak ada yang boleh ubah dari aplikasi.
REVOKE INSERT, UPDATE, DELETE ON public.app_min_version FROM anon, authenticated;
GRANT SELECT ON public.app_min_version TO anon, authenticated;

COMMIT;
