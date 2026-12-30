-- Membatalkan SQL 66 (AI Pembaca Surat). Setelan penyedia dan kunci API-nya ikut dihapus.
-- Template surat yang sudah dibuat tetap ada. Kunci Data Warga (dw_data_warga_v1) TIDAK disentuh.
BEGIN;
DROP FUNCTION IF EXISTS public.dw_superadmin_ai_surat(text, jsonb), public.dw_superadmin_ai_surat_tes(text, text), public.dw_ai_surat_info(text), public.dw_ai_surat_mulai(text),
  public.dw_ai_surat_ambil(uuid), public.dw_ai_surat_selesai(uuid, text, boolean, integer);
DROP FUNCTION IF EXISTS danawarga_private.ai_surat_sisa(text), danawarga_private.ai_surat_siap(), danawarga_private.ai_surat_kunci(text);
DROP TABLE IF EXISTS danawarga_private.ai_surat_catat, danawarga_private.ai_surat;
DELETE FROM vault.secrets WHERE name IN ('dw_ai_surat_utama', 'dw_ai_surat_cadangan');
NOTIFY pgrst, 'reload schema';
COMMIT;
