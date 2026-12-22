-- Rollback SQL 37: kembalikan pencairan ke versi SQL 11 (jasa selalu di akhir).
-- Transaksi jasa yang sudah dipotong saat cair TIDAK dihapus dan jasa pinjaman
-- itu tetap lunas. Pinjaman yang BELUM cair dengan pilihan potong di awal akan
-- kembali ditagih jasanya di akhir.
BEGIN;
SET LOCAL lock_timeout = '5s';
DROP TRIGGER IF EXISTS zz_guard_loan_admin_fee_dipotong ON public.loans;
DROP FUNCTION IF EXISTS danawarga_private.guard_loan_admin_fee_dipotong();

CREATE OR REPLACE FUNCTION public.disburse_loan(
  p_tenant_id text, p_loan_id text, p_date date, p_proof text DEFAULT '', p_actor jsonb DEFAULT '{}'::jsonb
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  v_loan public.loans%rowtype;
  v_existing jsonb; v_transactions jsonb := '[]'::jsonb; v_tx public.transaksi%rowtype;
  v_ratios jsonb; v_ratio_total numeric; v_count integer; v_index integer := 0;
  v_allocated numeric := 0; v_amount numeric; r record;
BEGIN
  IF nullif(trim(p_tenant_id), '') IS NULL OR p_tenant_id IN ('default', 'local') OR p_date IS NULL THEN
    RAISE EXCEPTION 'Komunitas atau tanggal tidak valid';
  END IF;
  -- Serializes requests from different browsers/devices for the same loan.
  SELECT * INTO v_loan FROM public.loans WHERE tenant_id = p_tenant_id AND id = p_loan_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Pinjaman tidak ditemukan'; END IF;
  SELECT jsonb_agg(to_jsonb(t) ORDER BY t.dana) INTO v_existing FROM public.transaksi t
    WHERE tenant_id = p_tenant_id AND loan_id = p_loan_id AND jenis_txn = 'PENGELUARAN'
      AND lower(coalesce(keterangan, '')) LIKE '%pencairan pinjaman%';
  IF v_existing IS NOT NULL THEN
    IF (SELECT sum((x->>'jumlah')::numeric) FROM jsonb_array_elements(v_existing) x) <> v_loan.jumlah
      OR v_loan.status NOT IN ('AKTIF', 'TERLAMBAT', 'LUNAS')
    THEN RAISE EXCEPTION 'Catatan pencairan tidak konsisten; hubungi admin untuk audit'; END IF;
    RETURN jsonb_build_object('success', true, 'duplicate', true, 'loan', to_jsonb(v_loan), 'transactions', v_existing);
  END IF;
  IF v_loan.status IS DISTINCT FROM 'DISETUJUI' THEN RAISE EXCEPTION 'Pinjaman belum disetujui atau sudah dicairkan'; END IF;
  IF v_loan.jumlah IS NULL OR v_loan.jumlah <= 0 OR v_loan.jumlah::text IN ('NaN','Infinity','-Infinity')
    OR v_loan.jumlah <> round(v_loan.jumlah) THEN RAISE EXCEPTION 'Nominal pinjaman tidak valid'; END IF;
  IF jsonb_typeof(coalesce(v_loan.proporsi, '{}'::jsonb)) <> 'object' THEN RAISE EXCEPTION 'Proporsi dana tidak valid'; END IF;
  SELECT jsonb_object_agg(key, value), sum(value::numeric), count(*) INTO v_ratios, v_ratio_total, v_count
    FROM jsonb_each_text(coalesce(v_loan.proporsi, '{}'::jsonb)) WHERE value::numeric > 0;
  IF v_count = 0 THEN v_ratios := '{"SP":1}'::jsonb; v_ratio_total := 1; v_count := 1; END IF;
  -- Stable lock order agrees with the financial balance trigger.
  FOR r IN SELECT key FROM jsonb_each(v_ratios) ORDER BY key LOOP
    PERFORM 1 FROM public.funds WHERE tenant_id = p_tenant_id AND id = r.key FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Dompet sumber pinjaman tidak ditemukan'; END IF;
  END LOOP;
  FOR r IN SELECT key, value::numeric AS ratio FROM jsonb_each_text(v_ratios) ORDER BY key LOOP
    v_index := v_index + 1;
    v_amount := CASE WHEN v_index = v_count THEN v_loan.jumlah - v_allocated
      ELSE round(v_loan.jumlah * r.ratio / v_ratio_total) END;
    v_allocated := v_allocated + v_amount;
    IF v_amount < 0 THEN RAISE EXCEPTION 'Pembulatan proporsi dana tidak valid'; END IF;
    IF v_amount = 0 THEN CONTINUE; END IF;
    INSERT INTO public.transaksi(id, tenant_id, tanggal, jenis_txn, jenis, dana, jumlah,
      keterangan, warga_id, jenis_simpanan, bukti, loan_id, created_at, created_by, metadata)
    VALUES ('LD-' || replace(gen_random_uuid()::text, '-', ''), p_tenant_id, p_date, 'PENGELUARAN', 'KELUAR', r.key, v_amount,
      'Pencairan Pinjaman: ' || coalesce(v_loan.tujuan, '') || ' (' || v_loan.nama_peminjam || ')',
      v_loan.warga_id, 'reguler', coalesce(p_proof, ''), p_loan_id, now(), nullif(p_actor->>'id', ''),
      jsonb_build_object('actor', coalesce(p_actor, '{}'::jsonb), 'posted_via', 'disburse_loan'))
    RETURNING * INTO v_tx;
    v_transactions := v_transactions || jsonb_build_array(to_jsonb(v_tx));
  END LOOP;
  UPDATE public.loans SET status = 'AKTIF', tanggal_dicairkan = p_date,
    bukti_pencairan = coalesce(p_proof, ''), bukti_cair_url = coalesce(p_proof, ''), updated_at = now()
    WHERE tenant_id = p_tenant_id AND id = p_loan_id RETURNING * INTO v_loan;
  -- No funds.saldo increment/decrement: loan principal remains a cash/receivable transfer.
  RETURN jsonb_build_object('success', true, 'duplicate', false, 'loan', to_jsonb(v_loan), 'transactions', v_transactions);
END $$;
REVOKE ALL ON FUNCTION public.disburse_loan(text,text,date,text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.disburse_loan(text,text,date,text,jsonb) TO anon, authenticated;

ALTER TABLE public.loans    DROP COLUMN IF EXISTS admin_fee_dipotong;
ALTER TABLE public.settings DROP COLUMN IF EXISTS admin_fee_waktu;
NOTIFY pgrst, 'reload schema';
COMMIT;

SELECT
  (SELECT count(*) FROM pg_proc WHERE proname = 'disburse_loan' AND prosrc LIKE '%admin_fee_dipotong%') AS pencairan_baru_tersisa_harus_0,
  (SELECT sum(saldo) FROM public.funds) AS total_saldo_semua_dana;
