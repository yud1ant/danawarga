-- Metadata arsip laporan resmi DanaWarga
-- Jalankan setelah supabase-kearsipan-01.sql.
-- Aman dijalankan ulang.

ALTER TABLE IF EXISTS public.community_archives
ADD COLUMN IF NOT EXISTS metadata JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_community_archives_generated_report
ON public.community_archives (
  tenant_id,
  (metadata ->> 'reportKey')
)
WHERE metadata ->> 'generatedFrom' = 'laporan';

COMMENT ON COLUMN public.community_archives.metadata IS
'Metadata dokumen arsip otomatis, misalnya sumber laporan, periode, mode, kunci duplikasi, dan nomor revisi.';
