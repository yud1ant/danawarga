-- =====================================================================
-- SQL 62: Uang kas ada di mana (tunai di bendahara / di bank)
--
-- Hanya CATATAN TEMPAT uang. Tidak ada fungsi di sini yang menulis saldo, dompet, transaksi, atau pinjaman.
-- Titik mulainya angka yang dihitung sendiri oleh pengurus (tunai di tangan + saldo rekening), lalu berjalan
-- mengikuti transaksi yang tercatat SESUDAH hitungan itu.
-- Saat fitur nyala dan angka awal sudah diisi, pengeluaran yang melebihi tunai/bank yang tercatat DITOLAK.
--
--   settings.kas_tunai_aktif -> kosong/false = fitur mati, true = nyala.
--   dw_kas_lihat         -> admin/bendahara: posisi tunai dan bank, riwayat, transaksi yang belum jelas.
--   dw_kas_hitung        -> menyimpan hasil hitungan (isi awal atau mencocokkan).
--   dw_kas_pindah        -> tarik dari bank atau setor ke bank. dw_kas_pindah_batal -> membatalkannya.
--   dw_kas_tandai        -> membetulkan tempat satu transaksi (tunai/bank).
--
-- Butuh SQL 23 dan 52. Aman dijalankan ulang. Pembatalan: supabase-kas-tunai-62-rollback.sql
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

ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS kas_tunai_aktif boolean;

-- txn_ids: transaksi yang sudah ada saat uang dihitung. Yang tidak ada di daftar ini dianggap sesudahnya,
-- jadi jam HP yang salah atau tanggal transaksi yang mundur tidak membuat uang terhitung dua kali.
CREATE TABLE IF NOT EXISTS danawarga_private.kas_hitung (
  id            uuid PRIMARY KEY,
  urut          bigint GENERATED ALWAYS AS IDENTITY,
  tenant_id     text NOT NULL,
  tunai         numeric NOT NULL CHECK (tunai BETWEEN 0 AND 1000000000000 AND tunai = trunc(tunai)),
  bank          numeric NOT NULL CHECK (bank BETWEEN 0 AND 1000000000000 AND bank = trunc(bank)),
  tunai_catatan numeric,
  bank_catatan  numeric,
  txn_ids       text[] NOT NULL,
  oleh          text NOT NULL,
  dibuat_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS kas_hitung_tenant_idx ON danawarga_private.kas_hitung (tenant_id, urut DESC);

CREATE TABLE IF NOT EXISTS danawarga_private.kas_pindah (
  id        uuid PRIMARY KEY,
  tenant_id text NOT NULL,
  hitung_id uuid NOT NULL REFERENCES danawarga_private.kas_hitung (id) ON DELETE CASCADE,
  arah      text NOT NULL CHECK (arah IN ('tarik', 'setor')),
  jumlah    numeric NOT NULL CHECK (jumlah BETWEEN 1 AND 1000000000000 AND jumlah = trunc(jumlah)),
  tanggal   date NOT NULL,
  catatan   text NOT NULL DEFAULT '' CHECK (length(catatan) <= 200),
  oleh      text NOT NULL,
  dibuat_at timestamptz NOT NULL DEFAULT now(),
  batal_at  timestamptz
);
CREATE INDEX IF NOT EXISTS kas_pindah_hitung_idx ON danawarga_private.kas_pindah (hitung_id);

CREATE TABLE IF NOT EXISTS danawarga_private.kas_tanda (
  tenant_id text NOT NULL,
  txn_id    text NOT NULL,
  tempat    text NOT NULL CHECK (tempat IN ('tunai', 'bank')),
  oleh      text NOT NULL,
  dibuat_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, txn_id)
);

ALTER TABLE danawarga_private.kas_hitung ENABLE ROW LEVEL SECURITY;
ALTER TABLE danawarga_private.kas_pindah ENABLE ROW LEVEL SECURITY;
ALTER TABLE danawarga_private.kas_tanda ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON danawarga_private.kas_hitung, danawarga_private.kas_pindah, danawarga_private.kas_tanda FROM PUBLIC, anon, authenticated;

-- 'ditolak' (bukan admin/bendahara), 'mati' (fitur belum dinyalakan), atau NULL bila boleh.
CREATE OR REPLACE FUNCTION danawarga_private.kas_larangan(p_tenant text)
RETURNS text LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT CASE
    WHEN danawarga_rls.dw_has_role(p_tenant, ARRAY['admin', 'bendahara']) IS NOT TRUE THEN 'ditolak'
    WHEN NOT EXISTS (SELECT 1 FROM public.settings s WHERE s.tenant_id = p_tenant AND s.kas_tunai_aktif IS TRUE)
      OR EXISTS (SELECT 1 FROM danawarga_private.komunitas_nonaktif n WHERE n.tenant_id = p_tenant) THEN 'mati' END
$$;

CREATE OR REPLACE FUNCTION danawarga_private.kas_pelaku()
RETURNS text LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb #>> '{app_metadata,account_id}', '-')
$$;

-- Transaksi sesudah satu hitungan beserta tempat uangnya. tempat NULL = belum jelas.
-- 'buku' = tidak menggerakkan uang (transfer antar dompet, saldo awal, penyesuaian, selisih yang sudah ikut terhitung).
CREATE OR REPLACE FUNCTION danawarga_private.kas_gerak(p_tenant text, p_hitung uuid)
RETURNS TABLE (id text, tanggal date, dibuat timestamptz, keterangan text, dana text, nilai numeric, asal text, tempat text, ditandai boolean)
LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  WITH lama AS (SELECT DISTINCT unnest(h.txn_ids) AS id FROM danawarga_private.kas_hitung h WHERE h.id = p_hitung),
  t AS (
    SELECT t.*, lower(coalesce(t.metode, '')) AS cara,
           lower(coalesce(t.metadata ->> 'payment_method', '')) AS cara_meta,
           lower(coalesce(t.metadata #>> '{dawisCollection,paymentMethod}', '')) AS cara_setor,
           coalesce(t.metadata ->> 'posted_via', '') AS lewat
      FROM public.transaksi t LEFT JOIN lama ON lama.id = t.id
     WHERE t.tenant_id = p_tenant AND lama.id IS NULL
  ), a AS (
    SELECT t.*, CASE
        WHEN t.jenis_txn IN ('TRANSFER_ANTAR_DANA', 'SALDO_AWAL', 'PENYESUAIAN_REKONSILIASI') OR t.metadata ->> 'kas_tempat' = 'sudah' THEN 'buku'
        WHEN t.metadata ? 'dawisCollection' THEN 'koordinator'
        WHEN t.metadata ->> 'source_report_id' IS NOT NULL OR t.lewat LIKE 'finalize%report' OR t.keterangan LIKE '%[TR:%' THEN 'lapor'
        WHEN t.lewat = 'disburse_loan' THEN 'pinjaman'
        WHEN t.jenis_txn = 'PENARIKAN' THEN 'penarikan'
        ELSE 'manual' END AS asal
      FROM t
  ), c AS (
    SELECT a.*, CASE a.asal
        WHEN 'koordinator' THEN a.cara_setor
        WHEN 'lapor' THEN 'transfer'
        WHEN 'pinjaman' THEN (SELECT lower(l.metode) FROM public.loans l WHERE l.tenant_id = p_tenant AND l.id = a.loan_id)
        WHEN 'penarikan' THEN coalesce((SELECT lower(w.metode) FROM public.withdrawals w WHERE w.tenant_id = p_tenant AND w.id = a.metadata ->> 'withdrawal_id'),
                                       a.cara)
        WHEN 'manual' THEN CASE WHEN a.cara IN ('cash', 'transfer', 'qris') THEN a.cara ELSE a.cara_meta END END AS bayar
      FROM a
  )
  SELECT c.id, c.tanggal, c.created_at, coalesce(c.keterangan, ''), coalesce(c.dana, ''),
         CASE c.jenis WHEN 'MASUK' THEN c.jumlah WHEN 'KELUAR' THEN -c.jumlah ELSE 0 END, c.asal,
         CASE WHEN c.asal = 'buku' THEN 'buku' ELSE coalesce(k.tempat,
              CASE WHEN c.bayar = 'cash' THEN 'tunai' WHEN c.bayar IN ('transfer', 'qris') THEN 'bank' END) END,
         k.txn_id IS NOT NULL
    FROM c LEFT JOIN danawarga_private.kas_tanda k ON k.tenant_id = p_tenant AND k.txn_id = c.id
$$;

CREATE OR REPLACE FUNCTION danawarga_private.kas_posisi(p_tenant text, OUT hitung_id uuid, OUT tunai numeric, OUT bank numeric)
LANGUAGE plpgsql STABLE SET search_path = pg_catalog AS $$
DECLARE
  v_t numeric; v_b numeric; v_p numeric;
BEGIN
  SELECT h.id, h.tunai, h.bank INTO hitung_id, tunai, bank FROM danawarga_private.kas_hitung h
   WHERE h.tenant_id = p_tenant ORDER BY h.urut DESC LIMIT 1;
  IF hitung_id IS NULL THEN RETURN; END IF;
  SELECT coalesce(sum(g.nilai) FILTER (WHERE g.tempat = 'tunai'), 0), coalesce(sum(g.nilai) FILTER (WHERE g.tempat = 'bank'), 0)
    INTO v_t, v_b FROM danawarga_private.kas_gerak(p_tenant, hitung_id) g;
  SELECT coalesce(sum(CASE p.arah WHEN 'tarik' THEN p.jumlah ELSE -p.jumlah END), 0) INTO v_p
    FROM danawarga_private.kas_pindah p WHERE p.hitung_id = kas_posisi.hitung_id AND p.batal_at IS NULL;
  tunai := tunai + v_t + v_p;
  bank := bank + v_b - v_p;
END $$;

-- Uang keluar tidak boleh melebihi tunai atau bank yang tercatat. Dipasang di tabel transaksi supaya berlaku
-- untuk semua jalur (pengeluaran, pinjaman cair, penarikan, arisan). Komunitas yang fiturnya mati dilewati.
-- Kode dan hint sama dengan SQL 46/52, jadi aplikasi menampilkan pesannya lalu memuat ulang data.
CREATE OR REPLACE FUNCTION danawarga_private.kas_jaga()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  v_tenant text; v record; g record; v_potong numeric; v_ada numeric;
BEGIN
  FOR v_tenant IN SELECT DISTINCT b.tenant_id FROM baru b JOIN public.settings s ON s.tenant_id = b.tenant_id
                   WHERE b.jenis = 'KELUAR' AND s.kas_tunai_aktif IS TRUE LOOP
    PERFORM pg_advisory_xact_lock(hashtextextended('kas_tunai:' || v_tenant, 0));
    SELECT * INTO v FROM danawarga_private.kas_posisi(v_tenant);
    CONTINUE WHEN v.hitung_id IS NULL;
    -- Jasa admin yang dipotong saat cair dicatat sesaat sesudahnya; uang yang diserahkan memang lebih kecil.
    SELECT coalesce(sum(l.admin_fee), 0) INTO v_potong FROM public.loans l
     WHERE l.tenant_id = v_tenant AND l.admin_fee_dipotong IS TRUE AND l.admin_fee_lunas IS NOT TRUE
       AND l.id IN (SELECT b.loan_id FROM baru b WHERE b.tenant_id = v_tenant AND b.jenis = 'KELUAR' AND b.metadata ->> 'posted_via' = 'disburse_loan');
    FOR g IN SELECT x.tempat, -sum(x.nilai) AS keluar FROM danawarga_private.kas_gerak(v_tenant, v.hitung_id) x
               JOIN baru b ON b.id = x.id AND b.tenant_id = v_tenant
              WHERE b.jenis = 'KELUAR' AND x.tempat IN ('tunai', 'bank') GROUP BY x.tempat LOOP
      v_ada := CASE g.tempat WHEN 'tunai' THEN v.tunai ELSE v.bank END;
      IF v_ada + v_potong < 0 THEN
        RAISE EXCEPTION '% tercatat hanya Rp %, tidak cukup untuk Rp %. %',
          CASE g.tempat WHEN 'tunai' THEN 'Uang tunai' ELSE 'Uang di bank' END,
          replace(to_char(v_ada + g.keluar, 'FM999,999,999,999,990'), ',', '.'),
          replace(to_char(g.keluar, 'FM999,999,999,999,990'), ',', '.'),
          'Catat dulu Pindah uang di Dashboard, atau pilih cara bayar yang lain.'
          USING ERRCODE = '42501', HINT = 'kunci_uang', DETAIL = 'transaksi INSERT tolak:kas_kurang';
      END IF;
    END LOOP;
  END LOOP;
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS zzz_kas_jaga ON public.transaksi;
CREATE TRIGGER zzz_kas_jaga AFTER INSERT ON public.transaksi REFERENCING NEW TABLE AS baru
  FOR EACH STATEMENT EXECUTE FUNCTION danawarga_private.kas_jaga();

REVOKE ALL ON FUNCTION danawarga_private.kas_jaga(), danawarga_private.kas_larangan(text), danawarga_private.kas_pelaku(), danawarga_private.kas_gerak(text, uuid),
  danawarga_private.kas_posisi(text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.dw_kas_lihat(p_tenant text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  v_larangan text := danawarga_private.kas_larangan(p_tenant);
  v record;
  v_h danawarga_private.kas_hitung;
BEGIN
  IF v_larangan IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', v_larangan); END IF;
  SELECT * INTO v FROM danawarga_private.kas_posisi(p_tenant);
  IF v.hitung_id IS NULL THEN RETURN jsonb_build_object('ok', true, 'siap', false); END IF;
  SELECT * INTO v_h FROM danawarga_private.kas_hitung WHERE id = v.hitung_id;
  RETURN jsonb_build_object('ok', true, 'siap', true, 'tunai', v.tunai, 'bank', v.bank,
    'hitung', jsonb_build_object('at', v_h.dibuat_at, 'tunai', v_h.tunai, 'bank', v_h.bank, 'tunai_catatan', v_h.tunai_catatan, 'bank_catatan', v_h.bank_catatan),
    'belum', coalesce((SELECT jsonb_agg(jsonb_build_object('id', g.id, 'tanggal', g.tanggal, 'ket', g.keterangan, 'dana', g.dana, 'nilai', g.nilai, 'asal', g.asal)
                         ORDER BY g.dibuat DESC NULLS LAST, g.id)
                        FROM danawarga_private.kas_gerak(p_tenant, v.hitung_id) g WHERE g.tempat IS NULL), '[]'::jsonb),
    'riwayat', coalesce((SELECT jsonb_agg(to_jsonb(r) - 'dibuat' ORDER BY r.dibuat DESC NULLS LAST, r.id) FROM (
        SELECT * FROM (
          SELECT g.id, g.tanggal, g.dibuat, g.keterangan AS ket, g.dana, g.nilai, g.asal, g.tempat, g.ditandai
            FROM danawarga_private.kas_gerak(p_tenant, v.hitung_id) g WHERE g.tempat IN ('tunai', 'bank')
          UNION ALL
          SELECT p.id::text, p.tanggal, p.dibuat_at, p.catatan, '', p.jumlah, p.arah, 'pindah', false
            FROM danawarga_private.kas_pindah p WHERE p.hitung_id = v.hitung_id AND p.batal_at IS NULL) x
         ORDER BY x.dibuat DESC NULLS LAST, x.id LIMIT 300) r), '[]'::jsonb));
END $$;

-- p_tunai_lihat/p_bank_lihat: angka catatan yang tampil di layar saat menghitung. Bila sudah berubah
-- (ada transaksi baru masuk), hitungan ditolak supaya transaksi itu tidak hilang dari perhitungan.
CREATE OR REPLACE FUNCTION public.dw_kas_hitung(p_tenant text, p_id uuid, p_tunai numeric, p_bank numeric,
                                                p_tunai_lihat numeric DEFAULT NULL, p_bank_lihat numeric DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  v_larangan text := danawarga_private.kas_larangan(p_tenant);
  v record;
BEGIN
  IF v_larangan IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', v_larangan); END IF;
  IF p_id IS NULL OR p_tunai IS NULL OR p_bank IS NULL OR p_tunai <> trunc(p_tunai) OR p_bank <> trunc(p_bank)
     OR p_tunai NOT BETWEEN 0 AND 1000000000000 OR p_bank NOT BETWEEN 0 AND 1000000000000 THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'tidak_sah');
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('kas_tunai:' || p_tenant, 0));
  IF EXISTS (SELECT 1 FROM danawarga_private.kas_hitung h WHERE h.id = p_id) THEN
    RETURN jsonb_build_object('ok', EXISTS (SELECT 1 FROM danawarga_private.kas_hitung h WHERE h.id = p_id AND h.tenant_id = p_tenant), 'alasan', 'tidak_sah');
  END IF;
  SELECT * INTO v FROM danawarga_private.kas_posisi(p_tenant);
  IF v.hitung_id IS NOT NULL AND (v.tunai IS DISTINCT FROM p_tunai_lihat OR v.bank IS DISTINCT FROM p_bank_lihat) THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'berubah');
  END IF;
  INSERT INTO danawarga_private.kas_hitung (id, tenant_id, tunai, bank, tunai_catatan, bank_catatan, txn_ids, oleh)
  VALUES (p_id, p_tenant, p_tunai, p_bank, v.tunai, v.bank,
          coalesce((SELECT array_agg(t.id) FROM public.transaksi t WHERE t.tenant_id = p_tenant), '{}'), danawarga_private.kas_pelaku());
  RETURN jsonb_build_object('ok', true);
END $$;

CREATE OR REPLACE FUNCTION public.dw_kas_pindah(p_tenant text, p_id uuid, p_arah text, p_jumlah numeric, p_tanggal date, p_catatan text DEFAULT '')
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  v_larangan text := danawarga_private.kas_larangan(p_tenant);
  v record;
BEGIN
  IF v_larangan IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', v_larangan); END IF;
  IF p_id IS NULL OR p_arah IS NULL OR p_arah NOT IN ('tarik', 'setor') OR p_jumlah IS NULL OR p_jumlah <> trunc(p_jumlah)
     OR p_jumlah NOT BETWEEN 1 AND 1000000000000 OR p_tanggal IS NULL OR p_tanggal > (now() AT TIME ZONE 'Asia/Jayapura')::date
     OR length(btrim(coalesce(p_catatan, ''))) > 200 THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'tidak_sah');
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('kas_tunai:' || p_tenant, 0));
  IF EXISTS (SELECT 1 FROM danawarga_private.kas_pindah p WHERE p.id = p_id) THEN
    RETURN jsonb_build_object('ok', EXISTS (SELECT 1 FROM danawarga_private.kas_pindah p WHERE p.id = p_id AND p.tenant_id = p_tenant), 'alasan', 'tidak_sah');
  END IF;
  SELECT * INTO v FROM danawarga_private.kas_posisi(p_tenant);
  IF v.hitung_id IS NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', 'belum_awal'); END IF;
  IF p_jumlah > (CASE p_arah WHEN 'tarik' THEN v.bank ELSE v.tunai END) THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'kurang', 'ada', CASE p_arah WHEN 'tarik' THEN v.bank ELSE v.tunai END);
  END IF;
  INSERT INTO danawarga_private.kas_pindah (id, tenant_id, hitung_id, arah, jumlah, tanggal, catatan, oleh)
  VALUES (p_id, p_tenant, v.hitung_id, p_arah, p_jumlah, p_tanggal, btrim(coalesce(p_catatan, '')), danawarga_private.kas_pelaku());
  RETURN jsonb_build_object('ok', true);
END $$;

CREATE OR REPLACE FUNCTION public.dw_kas_pindah_batal(p_tenant text, p_id uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  v_larangan text := danawarga_private.kas_larangan(p_tenant);
  v record;
BEGIN
  IF v_larangan IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', v_larangan); END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('kas_tunai:' || p_tenant, 0));
  SELECT * INTO v FROM danawarga_private.kas_posisi(p_tenant);
  -- Uang yang ditarik/disetor lalu sudah dipakai tidak bisa dibatalkan: tempat asalnya jadi minus.
  IF EXISTS (SELECT 1 FROM danawarga_private.kas_pindah p WHERE p.id = p_id AND p.tenant_id = p_tenant AND p.hitung_id = v.hitung_id
              AND p.batal_at IS NULL AND p.jumlah > (CASE p.arah WHEN 'tarik' THEN v.tunai ELSE v.bank END)) THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'kurang');
  END IF;
  -- Yang sudah ikut dihitung (ada hitungan baru sesudahnya) tidak bisa dibatalkan lagi.
  UPDATE danawarga_private.kas_pindah p SET batal_at = coalesce(p.batal_at, now())
   WHERE p.id = p_id AND p.tenant_id = p_tenant AND p.hitung_id = v.hitung_id;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'alasan', 'hilang'); END IF;
  RETURN jsonb_build_object('ok', true);
END $$;

CREATE OR REPLACE FUNCTION public.dw_kas_tandai(p_tenant text, p_txn text, p_tempat text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  v_larangan text := danawarga_private.kas_larangan(p_tenant);
  v record;
  v_nilai numeric; v_asal text;
BEGIN
  IF v_larangan IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', v_larangan); END IF;
  IF p_tempat IS NULL OR p_tempat NOT IN ('tunai', 'bank') THEN RETURN jsonb_build_object('ok', false, 'alasan', 'tidak_sah'); END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('kas_tunai:' || p_tenant, 0));
  SELECT * INTO v FROM danawarga_private.kas_posisi(p_tenant);
  IF v.hitung_id IS NULL OR NOT EXISTS (SELECT 1 FROM danawarga_private.kas_gerak(p_tenant, v.hitung_id) g
                                         WHERE g.id = p_txn AND g.tempat IS DISTINCT FROM 'buku') THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'hilang');
  END IF;
  -- Memindahkan tempat transaksi tidak boleh membuat tunai atau bank menjadi minus.
  SELECT g.nilai, g.tempat INTO v_nilai, v_asal FROM danawarga_private.kas_gerak(p_tenant, v.hitung_id) g WHERE g.id = p_txn;
  IF v_asal IS DISTINCT FROM p_tempat AND (
       (v_nilai < 0 AND (CASE p_tempat WHEN 'tunai' THEN v.tunai ELSE v.bank END) + v_nilai < 0)
    OR (v_nilai > 0 AND (CASE v_asal WHEN 'tunai' THEN v.tunai WHEN 'bank' THEN v.bank END) - v_nilai < 0)) THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'kurang');
  END IF;
  INSERT INTO danawarga_private.kas_tanda (tenant_id, txn_id, tempat, oleh) VALUES (p_tenant, p_txn, p_tempat, danawarga_private.kas_pelaku())
  ON CONFLICT (tenant_id, txn_id) DO UPDATE SET tempat = excluded.tempat, oleh = excluded.oleh, dibuat_at = now();
  RETURN jsonb_build_object('ok', true);
END $$;

REVOKE ALL ON FUNCTION public.dw_kas_lihat(text), public.dw_kas_hitung(text, uuid, numeric, numeric, numeric, numeric),
  public.dw_kas_pindah(text, uuid, text, numeric, date, text), public.dw_kas_pindah_batal(text, uuid), public.dw_kas_tandai(text, text, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dw_kas_lihat(text), public.dw_kas_hitung(text, uuid, numeric, numeric, numeric, numeric),
  public.dw_kas_pindah(text, uuid, text, numeric, date, text), public.dw_kas_pindah_batal(text, uuid), public.dw_kas_tandai(text, text, text)
  TO authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;

SELECT
  (SELECT count(*) FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'settings' AND column_name = 'kas_tunai_aktif') AS kolom_harus_1,
  (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'danawarga_private' AND c.relname IN ('kas_hitung', 'kas_pindah', 'kas_tanda') AND c.relrowsecurity) AS tabel_harus_3,
  (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname LIKE 'dw\_kas\_%') AS fungsi_harus_5,
  (SELECT count(*) FROM pg_trigger WHERE tgrelid = 'public.transaksi'::regclass AND tgname = 'zzz_kas_jaga' AND tgenabled = 'O') AS penjaga_harus_1,
  has_function_privilege('anon', 'public.dw_kas_lihat(text)', 'EXECUTE') AS tamu_harus_false;
