-- SQL 64: kunci tulis setelan komunitas, termasuk QRIS dan nomor rekening (29 Des 2026).
--
-- Sebelum ini tabel settings hanya dicatat (SQL 23), belum ditolak: orang yang memegang kunci publik
-- bisa mengganti QRIS/rekening komunitas mana pun tanpa login. Sesudah ini:
--   admin komunitas itu  : semua setelan
--   bendahara            : jenis_iuran (dipakai arisan), jenis_pengeluaran, pengingat_tagihan, masjid
--   peran lain/tanpa kartu/komunitas lain : ditolak
--   pendaftaran komunitas baru, SQL Editor, cron, fungsi service_role : tetap bisa
--
-- BERLAKU LANGSUNG UNTUK SEMUA KOMUNITAS, tidak ikut saklar SQL 46. Catatan SQL 23 sejak 19 Des:
-- semua perubahan setelan datang dari admin berkartu, tidak ada satu pun tanpa kartu.
-- Perubahan QRIS/rekening juga dicatat di danawarga_private.audit_log (siapa, kapan, lama -> baru).
--
-- TIDAK mengubah saldo, transaksi, atau isi setelan. Butuh SQL 20 dan 23. Aman dijalankan ulang.
-- Pembatalan: supabase-kunci-setelan-64-rollback.sql

BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$
BEGIN
  IF to_regprocedure('danawarga_rls.dw_has_role(text,text[])') IS NULL
     OR to_regprocedure('danawarga_private.fase_b_changed_cols(jsonb,jsonb)') IS NULL THEN
    RAISE EXCEPTION 'SQL 23 belum terpasang.';
  END IF;
  IF to_regprocedure('danawarga_private.audit_capture()') IS NULL THEN
    RAISE EXCEPTION 'SQL 20 belum terpasang.';
  END IF;
END $$;

-- UPDATE diperiksa BEFORE, INSERT diperiksa AFTER: upsert atas baris yang sudah ada dinilai sebagai
-- UPDATE saja, dan baris yang benar-benar masuk pasti diperiksa (sama seperti SQL 46).
CREATE OR REPLACE FUNCTION danawarga_private.kunci_setelan()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  v_claims  jsonb := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
  v_changed text[];
  v_alasan  text;
BEGIN
  -- SQL Editor/cron (bukan lewat API) dan fungsi server ber-kunci rahasia tidak diperiksa.
  IF (v_claims IS NULL AND session_user <> 'authenticator') OR v_claims ->> 'role' = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    v_changed := danawarga_private.fase_b_changed_cols(to_jsonb(OLD), to_jsonb(NEW));
    IF cardinality(v_changed) = 0 THEN RETURN NEW; END IF;
  -- Pendaftaran komunitas baru: fungsinya sendiri yang memeriksa, adminnya belum ada saat ini.
  ELSIF coalesce(current_setting('request.path', true), '') = '/rpc/dw_register_community' THEN
    RETURN NEW;
  END IF;

  IF danawarga_rls.dw_account_id() IS NULL THEN
    v_alasan := 'tolak:tanpa_kartu';
  ELSIF TG_OP = 'UPDATE' AND OLD.tenant_id IS DISTINCT FROM NEW.tenant_id THEN
    v_alasan := 'tolak:pindah_komunitas';
  ELSIF coalesce(danawarga_rls.dw_has_role(NEW.tenant_id, ARRAY['admin']), false) THEN
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' AND coalesce(danawarga_rls.dw_has_role(NEW.tenant_id, ARRAY['bendahara']), false)
        AND v_changed <@ ARRAY['jenis_iuran', 'jenis_pengeluaran', 'pengingat_tagihan', 'masjid'] THEN
    RETURN NEW;
  ELSE
    v_alasan := 'tolak:bukan_admin';
  END IF;

  -- HINT kunci_uang: aplikasi yang sudah live menampilkan pesannya (src/lib/penolakanServer.js).
  RAISE EXCEPTION USING
    ERRCODE = '42501',
    MESSAGE = CASE WHEN v_alasan = 'tolak:tanpa_kartu'
      THEN 'Belum tersimpan: HP ini perlu konfirmasi password dulu. Tutup lalu buka lagi aplikasinya, masukkan password, kemudian ulangi.'
      ELSE 'Belum tersimpan: hanya admin komunitas yang boleh mengubah pengaturan ini.' END,
    HINT = 'kunci_uang',
    DETAIL = TG_TABLE_NAME || ' ' || TG_OP || ' ' || v_alasan;
END $$;
REVOKE ALL ON FUNCTION danawarga_private.kunci_setelan() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS zzz_kunci_setelan ON public.settings;
CREATE TRIGGER zzz_kunci_setelan BEFORE UPDATE ON public.settings
  FOR EACH ROW EXECUTE FUNCTION danawarga_private.kunci_setelan();
DROP TRIGGER IF EXISTS zzz_kunci_setelan_tambah ON public.settings;
CREATE TRIGGER zzz_kunci_setelan_tambah AFTER INSERT ON public.settings
  FOR EACH ROW EXECUTE FUNCTION danawarga_private.kunci_setelan();

DROP TRIGGER IF EXISTS zz_audit_settings ON public.settings;
CREATE TRIGGER zz_audit_settings AFTER UPDATE ON public.settings
  FOR EACH ROW EXECUTE FUNCTION danawarga_private.audit_capture(
    'qris_image', 'rek_aktif', 'rek_bank', 'rek_nomor', 'rek_nama');

COMMIT;

-- Hasil yang benar: 3
SELECT count(*) AS pengaman_harus_3 FROM pg_trigger
 WHERE tgrelid = 'public.settings'::regclass AND tgenabled = 'O'
   AND tgname IN ('zzz_kunci_setelan', 'zzz_kunci_setelan_tambah', 'zz_audit_settings');
