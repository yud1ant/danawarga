-- =====================================================================
-- SQL 36: Polling diperbaiki (suara tidak bisa tertimpa)
-- ---------------------------------------------------------------------
-- Dulu semua suara disimpan sebagai daftar di dalam polling.opsi dan HP
-- mengirim ulang seluruh baris setiap kali memilih -> suara orang lain
-- bisa tertimpa. Sekarang:
--   1. public.polling_votes: satu baris per (polling, warga). Tidak bisa
--      dibaca/ditulis langsung dari HP; hanya lewat fungsi di bawah.
--   2. dw_polling_vote(tenant, poll, opsi, warga): pilih / ganti pilihan.
--      Ditolak bila polling ditutup atau lewat batas waktu. Bila HP punya
--      kartu identitas, warga harus milik akun itu sendiri.
--   3. dw_polling_results(tenant, warga): jumlah suara per opsi + pilihan
--      saya. Tidak menampilkan siapa memilih apa.
--   4. Kolom baru: polling.berakhir_pada (batas waktu, boleh kosong) dan
--      settings.polling_hanya_admin (saklar siapa yang boleh membuat).
--   5. Suara lama di polling.opsi dipindah ke polling_votes, lalu daftar
--      pemilih di polling.opsi dikosongkan. HP versi lama yang masih
--      mengirim daftar pemilih: suaranya ikut dicatat (tidak menimpa).
--
-- Tidak menyentuh saldo, transaksi, warga, maupun tabel keuangan.
-- Aman dijalankan ulang.
-- =====================================================================
BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.polling  ADD COLUMN IF NOT EXISTS berakhir_pada timestamptz;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS polling_hanya_admin boolean;

CREATE TABLE IF NOT EXISTS public.polling_votes (
  poll_id    text NOT NULL,
  tenant_id  text NOT NULL,
  warga_id   text NOT NULL,
  opsi_id    text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (poll_id, warga_id)
);
CREATE INDEX IF NOT EXISTS polling_votes_tenant_idx ON public.polling_votes (tenant_id, poll_id);
ALTER TABLE public.polling_votes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.polling_votes FROM PUBLIC, anon, authenticated;

-- Warga sah untuk memilih: aktif & disetujui di tenant itu; bila ada kartu
-- identitas, harus salah satu baris warga milik akun tersebut.
CREATE OR REPLACE FUNCTION danawarga_private.polling_voter_ok(p_tenant text, p_warga text)
RETURNS boolean LANGUAGE sql STABLE
SET search_path = pg_catalog, public, danawarga_private AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.warga w
     WHERE w.id = p_warga AND w.tenant_id = p_tenant
       AND w.aktif IS NOT FALSE
       AND coalesce(w.status, 'approved') NOT IN ('pending', 'pending_join', 'rejected', 'ditolak'))
  AND (danawarga_rls.dw_account_id() IS NULL
       OR p_warga = ANY(danawarga_rls.dw_my_warga_ids(p_tenant)));
$$;

-- Polling masih bisa dipilih?
CREATE OR REPLACE FUNCTION danawarga_private.polling_open(p public.polling)
RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT coalesce(p.status, 'active') <> 'closed'
     AND (p.berakhir_pada IS NULL OR p.berakhir_pada > now());
$$;

-- Daftar pemilih di opsi dikosongkan; suara dari HP versi lama dicatat
-- ke polling_votes (hanya bila warga itu belum memilih).
CREATE OR REPLACE FUNCTION danawarga_private.polling_capture_legacy_votes()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, danawarga_private AS $$
DECLARE e jsonb; v text; ada boolean := false;
BEGIN
  IF jsonb_typeof(NEW.opsi) <> 'array' THEN RETURN NEW; END IF;
  FOR e IN SELECT * FROM jsonb_array_elements(NEW.opsi) LOOP
    IF jsonb_typeof(e->'votes') = 'array' AND jsonb_array_length(e->'votes') > 0 THEN
      ada := true;
      IF polling_open(NEW) THEN
        FOR v IN SELECT jsonb_array_elements_text(e->'votes') LOOP
          IF polling_voter_ok(NEW.tenant_id, v) THEN
            INSERT INTO polling_votes(poll_id, tenant_id, warga_id, opsi_id)
            VALUES (NEW.id, NEW.tenant_id, v, e->>'id')
            ON CONFLICT (poll_id, warga_id) DO NOTHING;
          END IF;
        END LOOP;
      END IF;
    END IF;
  END LOOP;
  IF ada THEN
    NEW.opsi := (SELECT jsonb_agg(CASE WHEN jsonb_typeof(x) = 'object' THEN x || '{"votes": []}'::jsonb ELSE x END)
                   FROM jsonb_array_elements(NEW.opsi) x);
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS ab_polling_legacy_votes ON public.polling;
CREATE TRIGGER ab_polling_legacy_votes
  BEFORE INSERT OR UPDATE OF opsi ON public.polling
  FOR EACH ROW EXECUTE FUNCTION danawarga_private.polling_capture_legacy_votes();

-- Polling dihapus -> suaranya ikut dihapus.
CREATE OR REPLACE FUNCTION danawarga_private.polling_delete_votes()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public AS $$
BEGIN
  DELETE FROM public.polling_votes WHERE poll_id = OLD.id;
  RETURN OLD;
END $$;

DROP TRIGGER IF EXISTS zz_polling_delete_votes ON public.polling;
CREATE TRIGGER zz_polling_delete_votes
  AFTER DELETE ON public.polling
  FOR EACH ROW EXECUTE FUNCTION danawarga_private.polling_delete_votes();

-- Pindahkan suara lama (sekali; aman diulang).
INSERT INTO public.polling_votes(poll_id, tenant_id, warga_id, opsi_id)
SELECT p.id, p.tenant_id, v.warga, e->>'id'
  FROM public.polling p
  CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(p.opsi) = 'array' THEN p.opsi ELSE '[]'::jsonb END) e
  CROSS JOIN LATERAL jsonb_array_elements_text(CASE WHEN jsonb_typeof(e->'votes') = 'array' THEN e->'votes' ELSE '[]'::jsonb END) AS v(warga)
 WHERE p.tenant_id IS NOT NULL AND coalesce(v.warga, '') <> ''
ON CONFLICT (poll_id, warga_id) DO NOTHING;

-- Kosongkan daftar pemilih lama (trigger di atas yang mengosongkan).
UPDATE public.polling SET opsi = opsi
 WHERE jsonb_typeof(opsi) = 'array'
   AND EXISTS (SELECT 1 FROM jsonb_array_elements(opsi) e
                WHERE jsonb_typeof(e->'votes') = 'array' AND jsonb_array_length(e->'votes') > 0);

CREATE OR REPLACE FUNCTION public.dw_polling_results(p_tenant_id text, p_warga_id text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, danawarga_private AS $$
DECLARE v_me text;
BEGIN
  IF coalesce(p_tenant_id, '') = '' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Komunitas tidak dikenal.');
  END IF;
  IF coalesce(p_warga_id, '') <> '' AND polling_voter_ok(p_tenant_id, p_warga_id) THEN
    v_me := p_warga_id;
  END IF;
  RETURN jsonb_build_object('ok', true, 'results', coalesce((
    SELECT jsonb_object_agg(p.id, jsonb_build_object(
             'total', (SELECT count(*) FROM polling_votes x WHERE x.poll_id = p.id),
             'opsi', coalesce((SELECT jsonb_object_agg(c.opsi_id, c.n)
                                 FROM (SELECT opsi_id, count(*) AS n FROM polling_votes x
                                        WHERE x.poll_id = p.id GROUP BY opsi_id) c), '{}'::jsonb),
             'pilihan_saya', (SELECT x.opsi_id FROM polling_votes x WHERE x.poll_id = p.id AND x.warga_id = v_me)))
      FROM polling p WHERE p.tenant_id = p_tenant_id
  ), '{}'::jsonb));
END $$;

CREATE OR REPLACE FUNCTION public.dw_polling_vote(
  p_tenant_id text, p_poll_id text, p_opsi_id text, p_warga_id text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, danawarga_private AS $$
DECLARE p public.polling;
BEGIN
  SELECT * INTO p FROM polling WHERE id = p_poll_id AND tenant_id = p_tenant_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Polling tidak ditemukan. Muat ulang halaman.');
  END IF;
  IF NOT polling_open(p) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Polling sudah ditutup.');
  END IF;
  IF jsonb_typeof(p.opsi) <> 'array' OR NOT EXISTS (
       SELECT 1 FROM jsonb_array_elements(p.opsi) e WHERE e->>'id' = p_opsi_id) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Pilihan tidak dikenal. Muat ulang halaman.');
  END IF;
  IF coalesce(p_warga_id, '') = '' OR NOT polling_voter_ok(p_tenant_id, p_warga_id) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Anda tidak terdaftar sebagai warga aktif di komunitas ini.');
  END IF;

  INSERT INTO polling_votes(poll_id, tenant_id, warga_id, opsi_id)
  VALUES (p.id, p.tenant_id, p_warga_id, p_opsi_id)
  ON CONFLICT (poll_id, warga_id) DO UPDATE
    SET opsi_id = EXCLUDED.opsi_id, updated_at = now();

  RETURN jsonb_build_object('ok', true);
END $$;

REVOKE ALL ON FUNCTION danawarga_private.polling_voter_ok(text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION danawarga_private.polling_capture_legacy_votes() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION danawarga_private.polling_delete_votes() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.dw_polling_results(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.dw_polling_vote(text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dw_polling_results(text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dw_polling_vote(text, text, text, text) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;

-- Cek hasil (satu baris):
SELECT
  (SELECT count(*) FROM pg_proc WHERE proname IN ('dw_polling_vote', 'dw_polling_results')) AS fungsi_harus_2,
  (SELECT count(*) FROM pg_trigger WHERE tgname IN ('ab_polling_legacy_votes', 'zz_polling_delete_votes')) AS trigger_harus_2,
  (SELECT count(*) FROM information_schema.columns
    WHERE (table_name = 'polling' AND column_name = 'berakhir_pada')
       OR (table_name = 'settings' AND column_name = 'polling_hanya_admin')) AS kolom_harus_2,
  (SELECT count(*) FROM public.polling_votes) AS suara_dipindah,
  (SELECT count(*) FROM public.polling p, jsonb_array_elements(CASE WHEN jsonb_typeof(p.opsi) = 'array' THEN p.opsi ELSE '[]'::jsonb END) e
    WHERE jsonb_typeof(e->'votes') = 'array' AND jsonb_array_length(e->'votes') > 0) AS daftar_pemilih_tersisa_harus_0,
  (SELECT sum(saldo) FROM public.funds) AS total_saldo_semua_dana;
