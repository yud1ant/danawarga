-- =====================================================================
-- SQL 61: Kocokan Arisan Live
--
-- Ruang sementara supaya botol berputar bersamaan di HP peserta. BUKAN catatan arisan:
-- pemenang resmi tetap hanya tersimpan lewat tombol "Sah, simpan" seperti sebelumnya.
-- Tidak ada fungsi di sini yang menulis saldo, transaksi, atau tabel arisan.
--
--   dw_arisan_live_atur  -> admin/bendahara: buka, pantau, putar, sah, ulang, tutup.
--   dw_arisan_live_lihat -> anggota: ruang yang sedang berjalan. Nama pemenang baru dikirim saat botol mulai berputar.
--
-- Butuh SQL 23 dan 52. Aman dijalankan ulang. Pembatalan: supabase-arisan-live-61-rollback.sql
-- =====================================================================
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $cek$
BEGIN
  IF to_regprocedure('danawarga_rls.dw_has_role(text, text[])') IS NULL
     OR to_regclass('danawarga_private.komunitas_nonaktif') IS NULL THEN
    RAISE EXCEPTION 'SQL 23 atau 52 belum dijalankan. Tidak ada yang diubah.';
  END IF;
END $cek$;

CREATE TABLE IF NOT EXISTS danawarga_private.arisan_live (
  tenant_id text NOT NULL,
  arisan_id text NOT NULL,
  sesi      uuid NOT NULL,
  oleh      text NOT NULL,
  status    text NOT NULL CHECK (status IN ('siap', 'putar', 'sah', 'ulang')),
  judul     text NOT NULL DEFAULT '' CHECK (length(judul) <= 60),
  putaran   integer NOT NULL DEFAULT 0,
  peserta   jsonb NOT NULL DEFAULT '[]'::jsonb,
  tiket     text,
  mulai_at  timestamptz,
  aktif_at  timestamptz NOT NULL DEFAULT now(),   -- tanda layar pengurus masih terbuka
  PRIMARY KEY (tenant_id, arisan_id)
);
CREATE TABLE IF NOT EXISTS danawarga_private.arisan_live_penonton (
  tenant_id  text NOT NULL,
  arisan_id  text NOT NULL,
  account_id text NOT NULL,
  lihat_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, arisan_id, account_id)
);
ALTER TABLE danawarga_private.arisan_live ENABLE ROW LEVEL SECURITY;
ALTER TABLE danawarga_private.arisan_live_penonton ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON danawarga_private.arisan_live, danawarga_private.arisan_live_penonton FROM PUBLIC, anon, authenticated;

-- Ruang dianggap berakhir bila layar pengurus sudah lama tertutup.
CREATE OR REPLACE FUNCTION danawarga_private.arisan_live_hidup(l danawarga_private.arisan_live)
RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT l.aktif_at > now() - CASE WHEN l.status = 'sah' THEN interval '10 minutes' ELSE interval '90 seconds' END
$$;

CREATE OR REPLACE FUNCTION danawarga_private.arisan_live_isi(l danawarga_private.arisan_live)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT jsonb_build_object(
    'arisan_id', l.arisan_id, 'sesi', l.sesi, 'status', l.status, 'judul', l.judul, 'putaran', l.putaran, 'peserta', l.peserta,
    'mulai_ms', CASE WHEN l.mulai_at IS NULL THEN NULL ELSE round(extract(epoch FROM (l.mulai_at - clock_timestamp())) * 1000) END,
    'tiket', CASE WHEN l.mulai_at <= clock_timestamp() THEN l.tiket END,
    'penonton', (SELECT count(*) FROM danawarga_private.arisan_live_penonton p
                  WHERE p.tenant_id = l.tenant_id AND p.arisan_id = l.arisan_id AND p.account_id <> l.oleh AND p.lihat_at > now() - interval '25 seconds'))
$$;
REVOKE ALL ON FUNCTION danawarga_private.arisan_live_hidup(danawarga_private.arisan_live), danawarga_private.arisan_live_isi(danawarga_private.arisan_live) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.dw_arisan_live_atur(p_tenant text, p_arisan text, p_sesi uuid, p_aksi text, p_data jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  v_akun    text := danawarga_rls.dw_account_id();
  v_peserta jsonb := coalesce(p_data -> 'peserta', '[]'::jsonb);
  v_tiket   text := p_data ->> 'tiket';
  l         danawarga_private.arisan_live;
BEGIN
  IF v_akun IS NULL OR danawarga_rls.dw_has_role(p_tenant, ARRAY['admin', 'bendahara']) IS NOT TRUE
     OR EXISTS (SELECT 1 FROM danawarga_private.komunitas_nonaktif n WHERE n.tenant_id = p_tenant) THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'ditolak');
  END IF;
  IF p_sesi IS NULL OR NOT EXISTS (SELECT 1 FROM public.arisan a WHERE a.id = p_arisan AND a.tenant_id = p_tenant) THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'hilang');
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext('dw_arisan_live:' || p_tenant || ':' || p_arisan));
  SELECT * INTO l FROM danawarga_private.arisan_live x WHERE x.tenant_id = p_tenant AND x.arisan_id = p_arisan;

  IF p_aksi IN ('buka', 'putar') AND (
       jsonb_typeof(v_peserta) <> 'array' OR jsonb_array_length(v_peserta) NOT BETWEEN 1 AND 500 OR length(v_peserta::text) > 100000
       OR EXISTS (SELECT 1 FROM jsonb_array_elements(v_peserta) x WHERE jsonb_typeof(x) <> 'object' OR coalesce(x ->> 'id', '') = '')) THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'tidak_sah');
  END IF;

  IF p_aksi = 'buka' THEN
    IF l.sesi IS NOT NULL AND l.sesi <> p_sesi AND l.oleh <> v_akun AND l.status <> 'sah' AND danawarga_private.arisan_live_hidup(l) THEN
      RETURN jsonb_build_object('ok', false, 'alasan', 'dipakai');
    END IF;
    DELETE FROM danawarga_private.arisan_live_penonton p WHERE p.lihat_at < now() - interval '1 day';
    DELETE FROM danawarga_private.arisan_live x WHERE x.aktif_at < now() - interval '1 day';
    INSERT INTO danawarga_private.arisan_live AS x (tenant_id, arisan_id, sesi, oleh, status, judul, peserta)
    VALUES (p_tenant, p_arisan, p_sesi, v_akun, 'siap', left(coalesce(p_data ->> 'judul', ''), 60), v_peserta)
    ON CONFLICT (tenant_id, arisan_id) DO UPDATE SET sesi = excluded.sesi, oleh = excluded.oleh, status = 'siap', judul = excluded.judul,
      putaran = 0, peserta = excluded.peserta, tiket = NULL, mulai_at = NULL, aktif_at = now()
    RETURNING * INTO l;
    RETURN jsonb_build_object('ok', true, 'live', danawarga_private.arisan_live_isi(l));
  END IF;

  IF l.sesi IS DISTINCT FROM p_sesi THEN RETURN jsonb_build_object('ok', false, 'alasan', 'berakhir'); END IF;

  IF p_aksi = 'pantau' THEN
    UPDATE danawarga_private.arisan_live x SET aktif_at = now() WHERE x.sesi = p_sesi AND x.tenant_id = p_tenant AND x.arisan_id = p_arisan RETURNING * INTO l;
  ELSIF p_aksi = 'putar' THEN
    IF l.status = 'putar' AND l.mulai_at > clock_timestamp() - interval '7 seconds' THEN RETURN jsonb_build_object('ok', false, 'alasan', 'berjalan'); END IF;
    IF v_tiket IS NULL OR NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_peserta) x WHERE x ->> 'id' = v_tiket) THEN
      RETURN jsonb_build_object('ok', false, 'alasan', 'tidak_sah');
    END IF;
    UPDATE danawarga_private.arisan_live x SET status = 'putar', judul = left(coalesce(p_data ->> 'judul', x.judul), 60), putaran = x.putaran + 1,
           peserta = v_peserta, tiket = v_tiket, mulai_at = clock_timestamp() + interval '10 seconds', aktif_at = now()
     WHERE x.sesi = p_sesi AND x.tenant_id = p_tenant AND x.arisan_id = p_arisan RETURNING * INTO l;
  ELSIF p_aksi IN ('sah', 'ulang') THEN
    IF l.status <> 'putar' OR l.mulai_at > clock_timestamp() THEN RETURN jsonb_build_object('ok', false, 'alasan', 'tidak_sah'); END IF;
    UPDATE danawarga_private.arisan_live x SET status = p_aksi, aktif_at = now()
     WHERE x.sesi = p_sesi AND x.tenant_id = p_tenant AND x.arisan_id = p_arisan RETURNING * INTO l;
  ELSIF p_aksi = 'tutup' THEN
    -- Hasil yang sudah sah tetap terlihat beberapa menit walau pengurus menutup layarnya.
    DELETE FROM danawarga_private.arisan_live x WHERE x.sesi = p_sesi AND x.tenant_id = p_tenant AND x.arisan_id = p_arisan AND x.status <> 'sah';
    RETURN jsonb_build_object('ok', true);
  ELSE
    RETURN jsonb_build_object('ok', false, 'alasan', 'tidak_sah');
  END IF;
  RETURN jsonb_build_object('ok', true, 'live', danawarga_private.arisan_live_isi(l));
END $$;

CREATE OR REPLACE FUNCTION public.dw_arisan_live_lihat(p_tenant text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  IF danawarga_rls.dw_is_member(p_tenant) IS NOT TRUE THEN RETURN jsonb_build_object('ok', false, 'alasan', 'ditolak'); END IF;
  INSERT INTO danawarga_private.arisan_live_penonton AS p (tenant_id, arisan_id, account_id)
  SELECT l.tenant_id, l.arisan_id, danawarga_rls.dw_account_id() FROM danawarga_private.arisan_live l
   WHERE l.tenant_id = p_tenant AND l.status <> 'sah' AND danawarga_private.arisan_live_hidup(l)
  ON CONFLICT (tenant_id, arisan_id, account_id) DO UPDATE SET lihat_at = now();
  RETURN jsonb_build_object('ok', true, 'live', coalesce((
    SELECT jsonb_agg(danawarga_private.arisan_live_isi(l) ORDER BY l.arisan_id) FROM danawarga_private.arisan_live l
     WHERE l.tenant_id = p_tenant AND danawarga_private.arisan_live_hidup(l)), '[]'::jsonb));
END $$;

REVOKE ALL ON FUNCTION public.dw_arisan_live_atur(text, text, uuid, text, jsonb), public.dw_arisan_live_lihat(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dw_arisan_live_atur(text, text, uuid, text, jsonb), public.dw_arisan_live_lihat(text) TO anon, authenticated;

COMMIT;
NOTIFY pgrst, 'reload schema';

-- Hasil yang benar: 2 | 2 | false
SELECT
  (SELECT count(*) FROM pg_tables WHERE schemaname = 'danawarga_private' AND tablename IN ('arisan_live', 'arisan_live_penonton')) AS tabel_harus_2,
  (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname LIKE 'dw\_arisan\_live\_%') AS fungsi_harus_2,
  (public.dw_arisan_live_lihat('tidak-ada') ->> 'ok')::boolean AS tanpa_login_harus_false;
