-- Install after the targeted duplicate correction, before deploying the app.
-- No historical loan, transaction, or fund balance is rewritten.
BEGIN;
SET LOCAL lock_timeout = '5s';
LOCK TABLE public.transaksi, public.loans IN SHARE ROW EXCLUSIVE MODE;
ALTER TABLE public.loans ADD COLUMN IF NOT EXISTS tanggal_dicairkan date;
ALTER TABLE public.loans ADD COLUMN IF NOT EXISTS bukti_pencairan text;
ALTER TABLE public.loans ADD COLUMN IF NOT EXISTS bukti_cair_url text;
ALTER TABLE public.transaksi ADD COLUMN IF NOT EXISTS metadata jsonb;
ALTER TABLE public.transaksi ADD COLUMN IF NOT EXISTS created_by text;

DO $$ BEGIN
  IF EXISTS (
    SELECT 1 FROM public.transaksi
    WHERE loan_id IS NOT NULL AND jenis_txn = 'PENGELUARAN'
      AND lower(coalesce(keterangan, '')) LIKE '%pencairan pinjaman%'
    GROUP BY tenant_id, loan_id, dana HAVING count(*) > 1
  ) THEN RAISE EXCEPTION 'Masih ada pencairan dobel. Audit dahulu; instalasi dibatalkan tanpa mengubah data'; END IF;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS transaksi_one_loan_disbursement_per_fund
ON public.transaksi(tenant_id, loan_id, dana)
WHERE loan_id IS NOT NULL AND jenis_txn = 'PENGELUARAN'
  AND lower(coalesce(keterangan, '')) LIKE '%pencairan pinjaman%';

-- Legacy clients must link future disbursements to a real loan as well.
CREATE OR REPLACE FUNCTION public.guard_loan_disbursement_identity()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE v_limit numeric; v_posted numeric;
BEGIN
  IF NEW.jenis_txn = 'PENGELUARAN' AND lower(coalesce(NEW.keterangan, '')) LIKE '%pencairan pinjaman%' THEN
    IF NEW.loan_id IS NULL OR NEW.dana IS NULL OR NEW.jenis IS DISTINCT FROM 'KELUAR'
    THEN RAISE EXCEPTION 'Pencairan wajib terkait pinjaman dan dompet yang valid. Muat ulang aplikasi'; END IF;
    SELECT jumlah INTO v_limit FROM public.loans WHERE tenant_id = NEW.tenant_id AND id = NEW.loan_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Pinjaman sumber pencairan tidak ditemukan'; END IF;
    SELECT coalesce(sum(jumlah), 0) INTO v_posted FROM public.transaksi
      WHERE tenant_id = NEW.tenant_id AND loan_id = NEW.loan_id AND id <> NEW.id
        AND jenis_txn = 'PENGELUARAN' AND lower(coalesce(keterangan, '')) LIKE '%pencairan pinjaman%';
    IF NEW.jumlah IS NULL OR NEW.jumlah <= 0 OR NEW.jumlah::text IN ('NaN','Infinity','-Infinity')
      OR v_posted + NEW.jumlah > v_limit
    THEN RAISE EXCEPTION 'Total pencairan melebihi nominal pinjaman. Tidak ada pencairan tambahan yang disimpan'; END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_loan_disbursement_identity ON public.transaksi;
CREATE TRIGGER guard_loan_disbursement_identity BEFORE INSERT OR UPDATE ON public.transaksi
FOR EACH ROW EXECUTE FUNCTION public.guard_loan_disbursement_identity();

-- Full-list upserts from an old browser must not reopen a disbursed loan.
CREATE OR REPLACE FUNCTION public.guard_disbursed_loan_status()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  IF OLD.status IN ('AKTIF', 'TERLAMBAT', 'LUNAS')
    AND NEW.status IN ('PENDING', 'MENUNGGU_BENDAHARA', 'DISETUJUI', 'DITOLAK')
    AND EXISTS (SELECT 1 FROM public.transaksi WHERE tenant_id = OLD.tenant_id AND loan_id = OLD.id
      AND jenis_txn = 'PENGELUARAN' AND lower(coalesce(keterangan, '')) LIKE '%pencairan pinjaman%')
  THEN
    NEW.status := OLD.status;
    NEW.tanggal_dicairkan := OLD.tanggal_dicairkan;
    NEW.bukti_pencairan := OLD.bukti_pencairan;
    NEW.bukti_cair_url := OLD.bukti_cair_url;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_disbursed_loan_status ON public.loans;
CREATE TRIGGER guard_disbursed_loan_status BEFORE UPDATE ON public.loans
FOR EACH ROW EXECUTE FUNCTION public.guard_disbursed_loan_status();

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
COMMIT;

SELECT
  to_regprocedure('public.disburse_loan(text,text,date,text,jsonb)') IS NOT NULL AS rpc_tersedia,
  EXISTS (SELECT 1 FROM pg_index i WHERE i.indexrelid = to_regclass('public.transaksi_one_loan_disbursement_per_fund')
    AND i.indisvalid AND i.indisunique) AS indeks_aktif,
  EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid = 'public.transaksi'::regclass
    AND tgname = 'guard_loan_disbursement_identity' AND tgenabled = 'O') AS identitas_dan_batas_aktif,
  EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid = 'public.loans'::regclass
    AND tgname = 'guard_disbursed_loan_status' AND tgenabled = 'O') AS pengaman_status_aktif;
