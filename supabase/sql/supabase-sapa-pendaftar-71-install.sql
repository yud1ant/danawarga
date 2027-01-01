-- SQL 71: nomor WhatsApp pendaftar (boleh kosong) dan catatan "Bingung di langkah ini?" (1 Jan 2027).
--
--   dw_kontak_pendaftar(tenant, wa)             -> admin menyimpan nomornya sendiri; wa kosong = hapus
--   dw_bingung_mulai(tenant, langkah, alasan)   -> admin membuka penjelasan / memilih bagian yang membingungkan
--   dw_superadmin_sapa(token, tenant, aksi, ..) -> daftar nomor, tandai sudah disapa, hapus nomor, dan rekap
--
-- Disimpan di tabel tertutup, hanya terbaca lewat sesi superadmin.
-- TIDAK menyentuh saldo, transaksi, warga, atau pendaftaran. Butuh SQL 23, 35, dan 52.
-- Aman dijalankan ulang. Pembatalan: supabase-sapa-pendaftar-71-rollback.sql

BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$
BEGIN
  IF to_regprocedure('danawarga_rls.dw_has_role(text,text[])') IS NULL
     OR to_regprocedure('danawarga_private.superadmin_from_token(text)') IS NULL
     OR to_regclass('danawarga_private.superadmin_audit') IS NULL
     OR to_regclass('danawarga_private.komunitas_dilindungi') IS NULL THEN
    RAISE EXCEPTION 'SQL 23, 35, atau 52 belum terpasang. Tidak ada yang diubah.';
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS danawarga_private.kontak_pendaftar (
  tenant_id  text PRIMARY KEY REFERENCES public.komunitas(id) ON DELETE CASCADE,
  account_id text NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  wa         text NOT NULL CHECK (wa ~ '^628[0-9]{7,12}$'),
  dibuat_at  timestamptz NOT NULL DEFAULT now(),
  disapa_at  timestamptz,
  jawaban    text NOT NULL DEFAULT '' CHECK (jawaban IN ('', 'belum_dibalas', 'coba', 'bingung', 'fitur', 'rapat'))
);
CREATE TABLE IF NOT EXISTS danawarga_private.bingung_mulai (
  tenant_id  text NOT NULL REFERENCES public.komunitas(id) ON DELETE CASCADE,
  langkah    text NOT NULL CHECK (langkah IN ('asal', 'iuran', 'kas', 'ajak', 'catat')),
  alasan     text NOT NULL DEFAULT '' CHECK (alasan IN ('', 'istilah', 'isi', 'coba')),
  dibuat_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, langkah)
);
ALTER TABLE danawarga_private.kontak_pendaftar ENABLE ROW LEVEL SECURITY;
ALTER TABLE danawarga_private.bingung_mulai ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON danawarga_private.kontak_pendaftar, danawarga_private.bingung_mulai FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.dw_kontak_pendaftar(p_tenant text, p_wa text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, public, danawarga_private AS $$
DECLARE v_acc text := danawarga_rls.dw_account_id(); v_wa text := coalesce(p_wa, '');
BEGIN
  IF v_acc IS NULL OR NOT coalesce(danawarga_rls.dw_has_role(p_tenant, ARRAY['admin']), false) THEN
    RETURN '{"ok":false,"alasan":"ditolak"}';
  END IF;
  IF v_wa = '' THEN
    DELETE FROM kontak_pendaftar WHERE tenant_id = p_tenant;
    RETURN '{"ok":true}';
  END IF;
  IF v_wa !~ '^628[0-9]{7,12}$' THEN RETURN '{"ok":false,"alasan":"nomor"}'; END IF;
  INSERT INTO kontak_pendaftar (tenant_id, account_id, wa) VALUES (p_tenant, v_acc, v_wa)
  ON CONFLICT (tenant_id) DO UPDATE SET account_id = excluded.account_id, wa = excluded.wa;
  RETURN '{"ok":true}';
END $$;

-- Satu baris per komunitas per langkah. Membuka lagi tidak menghapus jawaban yang sudah ada.
CREATE OR REPLACE FUNCTION public.dw_bingung_mulai(p_tenant text, p_langkah text, p_alasan text DEFAULT '')
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, public, danawarga_private AS $$
BEGIN
  IF NOT coalesce(danawarga_rls.dw_has_role(p_tenant, ARRAY['admin']), false) THEN RETURN '{"ok":false,"alasan":"ditolak"}'; END IF;
  IF coalesce(p_langkah, '') NOT IN ('asal', 'iuran', 'kas', 'ajak', 'catat')
     OR coalesce(p_alasan, '') NOT IN ('', 'istilah', 'isi', 'coba') THEN RETURN '{"ok":false,"alasan":"isi"}'; END IF;
  INSERT INTO bingung_mulai AS b (tenant_id, langkah, alasan) VALUES (p_tenant, p_langkah, coalesce(p_alasan, ''))
  ON CONFLICT (tenant_id, langkah) DO UPDATE SET alasan = excluded.alasan WHERE excluded.alasan <> '';
  RETURN '{"ok":true}';
END $$;

-- p_aksi kosong = hanya melihat. 'sapa' = tandai sudah disapa + jawabannya; 'batal' = belum disapa; 'hapus' = hapus nomor.
CREATE OR REPLACE FUNCTION public.dw_superadmin_sapa(p_token text, p_tenant text DEFAULT NULL, p_aksi text DEFAULT NULL, p_jawaban text DEFAULT '')
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, public, danawarga_private AS $$
DECLARE v_sa text := superadmin_from_token(p_token);
BEGIN
  IF v_sa IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'unauthorized', true, 'error', 'Sesi superadmin tidak sah atau sudah habis. Silakan login lagi.');
  END IF;
  IF p_aksi IS NOT NULL THEN
    IF p_aksi = 'sapa' AND coalesce(p_jawaban, '') IN ('belum_dibalas', 'coba', 'bingung', 'fitur', 'rapat') THEN
      UPDATE kontak_pendaftar SET disapa_at = coalesce(disapa_at, now()), jawaban = p_jawaban WHERE tenant_id = p_tenant;
    ELSIF p_aksi = 'batal' THEN
      UPDATE kontak_pendaftar SET disapa_at = NULL, jawaban = '' WHERE tenant_id = p_tenant;
    ELSIF p_aksi = 'hapus' THEN
      DELETE FROM kontak_pendaftar WHERE tenant_id = p_tenant;
    ELSE
      RETURN jsonb_build_object('ok', false, 'error', 'Pilihan tidak dikenal. Tidak ada yang diubah.');
    END IF;
    IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'error', 'Nomornya sudah tidak ada. Muat ulang halaman ini.'); END IF;
    INSERT INTO superadmin_audit (superadmin, aksi, tenant_id, target)
    VALUES (v_sa, p_aksi || '_pendaftar', p_tenant, nullif(CASE WHEN p_aksi = 'sapa' THEN p_jawaban END, ''));
  END IF;
  RETURN jsonb_build_object('ok', true,
    'kontak', coalesce((SELECT jsonb_object_agg(k.tenant_id, jsonb_build_object('wa', k.wa, 'disapa_at', k.disapa_at, 'jawaban', k.jawaban)) FROM kontak_pendaftar k), '{}'::jsonb),
    'bingung', coalesce((SELECT jsonb_agg(to_jsonb(r)) FROM (
      SELECT b.langkah, count(*) AS dibuka, count(*) FILTER (WHERE b.alasan = 'istilah') AS istilah,
             count(*) FILTER (WHERE b.alasan = 'isi') AS isi, count(*) FILTER (WHERE b.alasan = 'coba') AS coba
        FROM bingung_mulai b WHERE NOT EXISTS (SELECT 1 FROM komunitas_dilindungi d WHERE d.tenant_id = b.tenant_id)
       GROUP BY b.langkah) r), '[]'::jsonb));
END $$;

REVOKE ALL ON FUNCTION public.dw_kontak_pendaftar(text, text), public.dw_bingung_mulai(text, text, text),
  public.dw_superadmin_sapa(text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dw_kontak_pendaftar(text, text), public.dw_bingung_mulai(text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.dw_superadmin_sapa(text, text, text, text) TO anon, authenticated;

COMMIT;
NOTIFY pgrst, 'reload schema';

-- Hasil yang benar: 3 | 2 | false
SELECT
  (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public'
      AND p.proname IN ('dw_kontak_pendaftar', 'dw_bingung_mulai', 'dw_superadmin_sapa')) AS fungsi_harus_3,
  (SELECT count(*) FROM pg_class WHERE relrowsecurity AND oid IN ('danawarga_private.kontak_pendaftar'::regclass, 'danawarga_private.bingung_mulai'::regclass)) AS tabel_harus_2,
  has_table_privilege('anon', 'danawarga_private.kontak_pendaftar', 'SELECT') AS terbuka_harus_false;
