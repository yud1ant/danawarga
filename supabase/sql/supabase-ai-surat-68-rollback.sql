-- Membatalkan SQL 68. SETELAH INI jalankan ulang supabase-ai-surat-66-install.sql supaya jatahnya kembali 20 per hari
-- (setelan penyedia dan kunci API tetap).
BEGIN;
DROP FUNCTION IF EXISTS public.dw_ai_surat_info(text), public.dw_ai_surat_mulai(text), public.dw_ai_surat_selesai(uuid, text, boolean, integer);
DROP FUNCTION IF EXISTS danawarga_private.ai_surat_sisa(text), danawarga_private.ai_surat_jatah(text);
DROP INDEX IF EXISTS danawarga_private.ai_surat_catat_tenant_idx;
ALTER TABLE danawarga_private.ai_surat_catat DROP COLUMN IF EXISTS hitung;
NOTIFY pgrst, 'reload schema';
COMMIT;
