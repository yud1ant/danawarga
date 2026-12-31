-- SQL 70: link cek keaslian untuk pencairan dana arisan (1 Jan 2027).
--
--   Melengkapi SQL 49. Sumber baru 'ARISAN' = satu transaksi pencairan ke pemenang, ref = nomor transaksinya.
--   Link setoran yang sudah ada tetap berlaku dan isinya sama.
--   Halaman publik hanya menampilkan: komunitas, nama tersamar, tanggal, metode, nama arisan, jumlah.
--
-- Hanya MEMBACA transaksi. Saldo, transaksi, dan data arisan tidak diubah. Butuh SQL 49.
-- Aman dijalankan ulang. Pembatalan: supabase-bukti-arisan-70-rollback.sql

BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$
BEGIN
  IF to_regclass('danawarga_private.bukti_link') IS NULL
     OR to_regprocedure('danawarga_private.bukti_baris(text,text,text)') IS NULL
     OR to_regprocedure('danawarga_private.nama_samar(text)') IS NULL THEN
    RAISE EXCEPTION 'SQL 49 belum terpasang. Tidak ada yang diubah.';
  END IF;
END $$;

ALTER TABLE danawarga_private.bukti_link DROP CONSTRAINT IF EXISTS bukti_link_sumber_check;
ALTER TABLE danawarga_private.bukti_link ADD CONSTRAINT bukti_link_sumber_check CHECK (sumber IN ('AMP', 'TR', 'ARISAN'));

CREATE OR REPLACE FUNCTION danawarga_private.bukti_baris(p_tenant text, p_sumber text, p_ref text)
RETURNS SETOF public.transaksi LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT t.* FROM public.transaksi t
   WHERE t.tenant_id = p_tenant
     AND CASE WHEN p_sumber = 'ARISAN'
           THEN t.jenis = 'KELUAR' AND t.jenis_txn = 'PENGELUARAN' AND t.warga_id IS NOT NULL
                AND t.metadata #>> '{arisan,payout_to}' = t.warga_id
           ELSE t.jenis = 'MASUK' AND t.jenis_txn IN ('IURAN', 'SIMPANAN', 'ANGSURAN', 'LAIN_LAIN') END
     AND CASE p_sumber
           WHEN 'ARISAN' THEN t.id = p_ref
           WHEN 'AMP' THEN t.metadata ->> 'source_admin_batch' = p_ref
           WHEN 'TR'  THEN t.metadata ->> 'source_report_id' = p_ref
                        OR position('[TR:' || p_ref || ']' IN coalesce(t.keterangan, '')) > 0
           ELSE false END
$$;

CREATE OR REPLACE FUNCTION public.dw_bukti_buat(
  p_tenant_id text, p_sumber text, p_ref text, p_warga_id text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  v_link     danawarga_private.bukti_link;
  v_mine     text[];
  v_pemilik  text[];
  v_pembayar text;
  v_uuid     text;
BEGIN
  IF coalesce(p_tenant_id, '') = '' OR coalesce(p_ref, '') = '' OR length(p_ref) > 120
     OR p_sumber IS NULL OR p_sumber NOT IN ('AMP', 'TR', 'ARISAN') THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'tidak_sah');
  END IF;
  IF NOT danawarga_rls.dw_is_member(p_tenant_id) THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'ditolak');
  END IF;
  IF NOT danawarga_private.bukti_link_aktif(p_tenant_id) THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'mati');
  END IF;

  SELECT array_agg(DISTINCT coalesce(b.warga_id, '')) INTO v_pemilik
    FROM danawarga_private.bukti_baris(p_tenant_id, p_sumber, p_ref) b;
  IF v_pemilik IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'belum_tercatat');
  END IF;

  SELECT * INTO v_link FROM danawarga_private.bukti_link l
   WHERE l.tenant_id = p_tenant_id AND l.sumber = p_sumber AND l.ref = p_ref;

  -- Siapa yang membayar: pelapor transfer, atau warga yang dipilih admin di komunitas ini.
  IF p_sumber = 'TR' THEN
    SELECT r.warga_id INTO v_pembayar FROM public.transfer_reports r
     WHERE r.tenant_id = p_tenant_id AND r.id = p_ref;
  ELSIF p_sumber = 'ARISAN' THEN
    v_pembayar := v_pemilik[1]; -- penerima dana, selalu dari transaksinya
  ELSE
    v_pembayar := v_link.warga_id;
  END IF;

  IF NOT danawarga_rls.dw_has_role(p_tenant_id, ARRAY['admin', 'bendahara']) THEN
    v_mine := danawarga_rls.dw_my_warga_ids(p_tenant_id);
    IF NOT coalesce(CASE WHEN v_pembayar IS NOT NULL THEN v_pembayar = ANY (v_mine)
                         ELSE v_pemilik <@ v_mine END, false) THEN
      RETURN jsonb_build_object('ok', false, 'alasan', 'ditolak');
    END IF;
  ELSIF v_pembayar IS NULL THEN
    SELECT w.id INTO v_pembayar FROM public.warga w WHERE w.tenant_id = p_tenant_id AND w.id = p_warga_id;
  END IF;

  IF v_link.kode IS NULL THEN
    v_uuid := replace(gen_random_uuid()::text, '-', '');
    INSERT INTO danawarga_private.bukti_link (kode, tenant_id, sumber, ref, warga_id)
    VALUES (left(v_uuid, 10) || right(v_uuid, 10), p_tenant_id, p_sumber, p_ref, v_pembayar)
    ON CONFLICT (tenant_id, sumber, ref) DO NOTHING;
    SELECT * INTO v_link FROM danawarga_private.bukti_link l
     WHERE l.tenant_id = p_tenant_id AND l.sumber = p_sumber AND l.ref = p_ref;
  END IF;
  -- Penyetor dikembalikan supaya teks WA dan halaman bukti menyebut orang yang sama.
  RETURN jsonb_build_object('ok', true, 'kode', v_link.kode, 'warga_id', coalesce(v_link.warga_id,
    (SELECT b.warga_id FROM danawarga_private.bukti_baris(p_tenant_id, p_sumber, p_ref) b
      WHERE b.warga_id IS NOT NULL ORDER BY coalesce(b.idempotency_key, b.id) LIMIT 1)));
END $$;

CREATE OR REPLACE FUNCTION public.dw_bukti_lihat(p_kode text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  v_link  danawarga_private.bukti_link;
  v_hasil jsonb;
BEGIN
  IF p_kode IS NULL OR p_kode !~ '^[0-9a-f]{20}$' THEN RETURN jsonb_build_object('ada', false); END IF;
  SELECT * INTO v_link FROM danawarga_private.bukti_link l WHERE l.kode = p_kode;
  IF v_link.kode IS NULL OR NOT danawarga_private.bukti_link_aktif(v_link.tenant_id) THEN
    RETURN jsonb_build_object('ada', false);
  END IF;

  WITH baris AS (
    SELECT b.*,
      CASE
        WHEN v_link.sumber = 'ARISAN' THEN 'Pencairan arisan'
        WHEN b.jenis_txn = 'IURAN' AND f.is_arisan THEN 'Arisan'
        WHEN b.jenis_txn = 'IURAN' THEN 'Iuran'
        WHEN b.jenis_txn = 'SIMPANAN' AND b.jenis_simpanan = 'keluarga' THEN 'Kas keluarga'
        WHEN b.jenis_txn = 'SIMPANAN' THEN 'Simpanan'
        WHEN b.jenis_txn = 'ANGSURAN' THEN 'Angsuran pinjaman'
        WHEN b.keterangan ILIKE 'Pendapatan Bunga%' THEN 'Bunga pinjaman'
        WHEN b.keterangan ILIKE 'Pendapatan Jasa Admin%' THEN 'Biaya admin pinjaman'
        WHEN b.dana = 'DONASI' OR b.metadata #>> '{kontribusi,jenis}' = 'DONASI' THEN 'Donasi'
        ELSE 'Penerimaan lain-lain' END AS label_jenis,
      CASE WHEN b.jenis_txn = 'IURAN' OR v_link.sumber = 'ARISAN' THEN coalesce(f.nama, '') ELSE '' END AS label_dana
      FROM danawarga_private.bukti_baris(v_link.tenant_id, v_link.sumber, v_link.ref) b
      LEFT JOIN public.funds f ON f.tenant_id = b.tenant_id AND f.id = b.dana
  ), item AS (
    SELECT label_jenis, label_dana, sum(jumlah) AS jumlah, min(coalesce(idempotency_key, id)) AS urut,
           coalesce(jsonb_agg(DISTINCT bulan) FILTER (WHERE jenis_txn = 'IURAN' AND bulan ~ '^\d{4}-\d{2}$'), '[]'::jsonb) AS bulan
      FROM baris GROUP BY 1, 2
  )
  SELECT jsonb_build_object(
    'ada', true,
    'arah', CASE WHEN v_link.sumber = 'ARISAN' THEN 'keluar' ELSE 'masuk' END,
    'komunitas', coalesce(
      (SELECT nullif(btrim(s.nama_komunitas), '') FROM public.settings s WHERE s.tenant_id = v_link.tenant_id LIMIT 1),
      (SELECT nullif(btrim(k.nama), '') FROM public.komunitas k WHERE k.id = v_link.tenant_id LIMIT 1), 'Komunitas'),
    'warga', danawarga_private.nama_samar((SELECT w.nama FROM public.warga w
       WHERE w.tenant_id = v_link.tenant_id
         AND w.id = coalesce(v_link.warga_id, (SELECT b.warga_id FROM baris b WHERE b.warga_id IS NOT NULL
                                                ORDER BY coalesce(b.idempotency_key, b.id) LIMIT 1)) LIMIT 1)),
    'tanggal', (SELECT min(tanggal) FROM baris),
    'metode', CASE WHEN v_link.sumber = 'TR' OR (SELECT bool_or(lower(metode) = 'transfer') FROM baris) THEN 'transfer' ELSE 'cash' END,
    'kode', CASE WHEN v_link.sumber = 'AMP' THEN left(v_link.ref, 12) WHEN v_link.sumber = 'ARISAN' THEN 'AR-' || right(v_link.ref, 8) ELSE 'TR-' || right(v_link.ref, 8) END,
    'item', (SELECT jsonb_agg(jsonb_build_object('jenis', label_jenis, 'nama', label_dana, 'bulan', bulan, 'jumlah', jumlah) ORDER BY urut) FROM item),
    'total', (SELECT sum(jumlah) FROM baris))
  INTO v_hasil
  WHERE EXISTS (SELECT 1 FROM baris);
  RETURN coalesce(v_hasil, jsonb_build_object('ada', false));
END $$;

REVOKE ALL ON FUNCTION danawarga_private.bukti_baris(text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.dw_bukti_buat(text, text, text, text), public.dw_bukti_lihat(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dw_bukti_buat(text, text, text, text), public.dw_bukti_lihat(text) TO anon, authenticated;

COMMIT;
NOTIFY pgrst, 'reload schema';

-- Hasil yang benar: true | 2 | false
SELECT
  (SELECT pg_get_constraintdef(oid) LIKE '%ARISAN%' FROM pg_constraint
    WHERE conrelid = 'danawarga_private.bukti_link'::regclass AND conname = 'bukti_link_sumber_check') AS arisan_harus_true,
  (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname IN ('dw_bukti_buat', 'dw_bukti_lihat')) AS fungsi_harus_2,
  (public.dw_bukti_lihat('00000000000000000000') ->> 'ada')::boolean AS kode_palsu_harus_false;
