-- =====================================================================
-- SQL 37: Jasa admin pinjaman boleh dipotong saat pencairan
-- ---------------------------------------------------------------------
-- 1. settings.admin_fee_waktu: 'akhir' (bawaan, seperti sekarang) atau
--    'awal' (dipotong saat cair).
-- 2. loans.admin_fee_dipotong: pilihan dikunci per pinjaman saat pengajuan.
--    Pinjaman lama (kosong) tetap dibayar di akhir.
-- 3. disburse_loan: bila pinjaman memakai potong di awal, selain pencairan
--    pokok dicatat juga "Pendapatan Jasa Admin" MASUK ke dompet JASA_ADMIN
--    dan jasa langsung ditandai lunas. Contoh: pinjam 1.000.000, jasa 20.000
--    -> pencairan pokok 1.000.000 dari SP + jasa 20.000 masuk Jasa Admin,
--    uang yang benar-benar diterima warga 980.000, cicilan tetap 1.000.000.
--    Isi fungsi selain bagian jasa SAMA PERSIS dengan SQL 11 yang live.
-- 4. Trigger: setelah pinjaman cair, admin_fee_dipotong tidak bisa diubah.
--
-- Tidak mengubah transaksi atau saldo yang sudah ada. Aman dijalankan ulang.
-- =====================================================================
BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS admin_fee_waktu text;
ALTER TABLE public.loans    ADD COLUMN IF NOT EXISTS admin_fee_dipotong boolean;

CREATE OR REPLACE FUNCTION danawarga_private.guard_loan_admin_fee_dipotong()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF OLD.status IN ('AKTIF', 'TERLAMBAT', 'LUNAS') THEN
    NEW.admin_fee_dipotong := OLD.admin_fee_dipotong;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION danawarga_private.guard_loan_admin_fee_dipotong() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS zz_guard_loan_admin_fee_dipotong ON public.loans;
CREATE TRIGGER zz_guard_loan_admin_fee_dipotong BEFORE UPDATE ON public.loans
FOR EACH ROW EXECUTE FUNCTION danawarga_private.guard_loan_admin_fee_dipotong();

CREATE OR REPLACE FUNCTION public.disburse_loan(
  p_tenant_id text, p_loan_id text, p_date date, p_proof text DEFAULT '', p_actor jsonb DEFAULT '{}'::jsonb
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  v_loan public.loans%rowtype;
  v_existing jsonb; v_transactions jsonb := '[]'::jsonb; v_tx public.transaksi%rowtype;
  v_ratios jsonb; v_ratio_total numeric; v_count integer; v_index integer := 0;
  v_allocated numeric := 0; v_amount numeric; r record;
  v_fee numeric := 0;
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
  -- SQL 37: jasa admin dipotong saat cair (dikunci per pinjaman saat pengajuan).
  IF coalesce(v_loan.admin_fee_dipotong, false) AND coalesce(v_loan.admin_fee, 0) > 0
     AND NOT coalesce(v_loan.admin_fee_lunas, false) THEN
    v_fee := v_loan.admin_fee;
    IF v_fee::text IN ('NaN','Infinity','-Infinity') OR v_fee <> round(v_fee) OR v_fee >= v_loan.jumlah THEN
      RAISE EXCEPTION 'Jasa admin tidak valid untuk dipotong saat cair';
    END IF;
  END IF;
  -- Stable lock order agrees with the financial balance trigger.
  FOR r IN SELECT k AS key FROM (
             SELECT key AS k FROM jsonb_each(v_ratios)
             UNION SELECT 'JASA_ADMIN' WHERE v_fee > 0) x ORDER BY k LOOP
    PERFORM 1 FROM public.funds WHERE tenant_id = p_tenant_id AND id = r.key FOR UPDATE;
    IF NOT FOUND THEN
      IF r.key = 'JASA_ADMIN' THEN
        RAISE EXCEPTION 'Dompet Jasa Admin tidak ditemukan. Buka Setting lalu simpan sekali untuk membuatnya';
      END IF;
      RAISE EXCEPTION 'Dompet sumber pinjaman tidak ditemukan';
    END IF;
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
  IF v_fee > 0 THEN
    INSERT INTO public.transaksi(id, tenant_id, tanggal, jenis_txn, jenis, dana, jumlah,
      keterangan, warga_id, jenis_simpanan, bukti, loan_id, created_at, created_by, metadata)
    VALUES ('LF-' || replace(gen_random_uuid()::text, '-', ''), p_tenant_id, p_date, 'LAIN_LAIN', 'MASUK', 'JASA_ADMIN', v_fee,
      'Pendapatan Jasa Admin (dipotong saat cair): ' || coalesce(nullif(v_loan.tujuan, ''), 'Pinjaman') || ' (' || v_loan.nama_peminjam || ')',
      v_loan.warga_id, 'reguler', coalesce(p_proof, ''), p_loan_id, now(), nullif(p_actor->>'id', ''),
      jsonb_build_object('actor', coalesce(p_actor, '{}'::jsonb), 'posted_via', 'disburse_loan', 'admin_fee_dipotong', true))
    RETURNING * INTO v_tx;
    v_transactions := v_transactions || jsonb_build_array(to_jsonb(v_tx));
    -- Sama dengan RPC 17: komunitas tanpa buku besar menambah saldo di sini;
    -- komunitas yang dijaga SQL 10 sudah dicatat trigger dan nilainya dikunci ke buku besar.
    UPDATE public.funds SET saldo = coalesce(saldo, 0) + v_fee, updated_at = now()
     WHERE tenant_id = p_tenant_id AND id = 'JASA_ADMIN';
  END IF;
  UPDATE public.loans SET status = 'AKTIF', tanggal_dicairkan = p_date,
    admin_fee_lunas = CASE WHEN v_fee > 0 THEN true ELSE admin_fee_lunas END,
    bukti_pencairan = coalesce(p_proof, ''), bukti_cair_url = coalesce(p_proof, ''), updated_at = now()
    WHERE tenant_id = p_tenant_id AND id = p_loan_id RETURNING * INTO v_loan;
  -- No funds.saldo change for the principal: loan principal remains a cash/receivable transfer.
  RETURN jsonb_build_object('success', true, 'duplicate', false, 'loan', to_jsonb(v_loan), 'transactions', v_transactions);
END $$;
REVOKE ALL ON FUNCTION public.disburse_loan(text,text,date,text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.disburse_loan(text,text,date,text,jsonb) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;

-- Cek hasil (satu baris):
SELECT
  (SELECT count(*) FROM information_schema.columns
    WHERE (table_name = 'settings' AND column_name = 'admin_fee_waktu')
       OR (table_name = 'loans' AND column_name = 'admin_fee_dipotong')) AS kolom_harus_2,
  (SELECT count(*) FROM pg_trigger WHERE tgname = 'zz_guard_loan_admin_fee_dipotong') AS trigger_harus_1,
  (SELECT count(*) FROM pg_proc WHERE proname = 'disburse_loan' AND prosrc LIKE '%admin_fee_dipotong%') AS pencairan_baru_harus_1,
  (SELECT count(*) FROM public.loans WHERE admin_fee_dipotong IS TRUE) AS pinjaman_potong_awal,
  (SELECT sum(saldo) FROM public.funds) AS total_saldo_semua_dana;
