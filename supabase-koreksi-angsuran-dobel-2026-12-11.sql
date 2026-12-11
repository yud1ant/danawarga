-- Koreksi angsuran dobel 11 Des 2026 (komunitas mp5qe6rt1c1k)
-- Laporan transfer kedua mxixud8vv3az memakai bukti yang sama dengan mxis00qcg0rk.
-- Warga transfer SEKALI, jadi pencatatan kedua dihapus:
--   * transaksi ANGSURAN Rp500.000 (efek saldo 0 di pengaman SQL 10)
--   * transaksi biaya admin Rp20.000 di JASA_ADMIN (saldo JASA_ADMIN turun Rp20.000)
--   * baris payments Rp500.000 untuk pinjaman msok6piba4qi
--   * laporan transfer kedua ditandai DITOLAK (duplikat)
-- Pinjaman tetap LUNAS, sisa 0, dengan 4 pembayaran = Rp2.000.000.
-- Semua di dalam satu transaksi. Kalau ada satu syarat yang tidak cocok, TIDAK ADA yang berubah.

BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$
DECLARE
  v_tenant constant text := 'mp5qe6rt1c1k';
  v_report constant text := 'mxixud8vv3az';
  v_loan   constant text := 'msok6piba4qi';
  v_tx_angsuran constant text := 'TX-506bf5e8b2834f8bb732f0b166922d88';
  v_tx_admin    constant text := 'TX-b659f1eb21114d6490e1ca526506308c';
  v_payment     constant text := 'PAY-73d27dc7cf476d106984af4113b63cb6';
  v_sp_before numeric; v_ja_before numeric; v_sp_after numeric; v_ja_after numeric;
  v_n int; v_paid numeric; v_loan_row record;
BEGIN
  -- Kunci dompet dulu (urutan sama dengan RPC), lalu pinjaman.
  PERFORM 1 FROM public.funds WHERE tenant_id = v_tenant AND id IN ('JASA_ADMIN', 'SP') ORDER BY id FOR UPDATE;
  SELECT * INTO v_loan_row FROM public.loans WHERE tenant_id = v_tenant AND id = v_loan FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Pinjaman tidak ditemukan. Tidak ada yang diubah.'; END IF;

  -- Syarat 1: laporan kedua masih berstatus DIPROSES.
  PERFORM 1 FROM public.transfer_reports WHERE id = v_report AND tenant_id = v_tenant AND status = 'DIPROSES';
  IF NOT FOUND THEN RAISE EXCEPTION 'Laporan % tidak berstatus DIPROSES (mungkin sudah dikoreksi). Tidak ada yang diubah.', v_report; END IF;

  -- Syarat 2: tepat dua transaksi dari laporan itu, sesuai yang diperiksa.
  SELECT count(*) INTO v_n FROM public.transaksi
  WHERE tenant_id = v_tenant AND metadata->>'source_report_id' = v_report;
  IF v_n <> 2 THEN RAISE EXCEPTION 'Transaksi laporan ada %, harusnya 2. Tidak ada yang diubah.', v_n; END IF;
  PERFORM 1 FROM public.transaksi WHERE tenant_id = v_tenant AND id = v_tx_angsuran
    AND jenis_txn = 'ANGSURAN' AND jenis = 'MASUK' AND dana = 'SP' AND jumlah = 500000 AND metadata->>'source_report_id' = v_report;
  IF NOT FOUND THEN RAISE EXCEPTION 'Transaksi angsuran duplikat tidak cocok. Tidak ada yang diubah.'; END IF;
  PERFORM 1 FROM public.transaksi WHERE tenant_id = v_tenant AND id = v_tx_admin
    AND jenis_txn = 'LAIN_LAIN' AND jenis = 'MASUK' AND dana = 'JASA_ADMIN' AND jumlah = 20000 AND metadata->>'source_report_id' = v_report;
  IF NOT FOUND THEN RAISE EXCEPTION 'Transaksi biaya admin duplikat tidak cocok. Tidak ada yang diubah.'; END IF;

  -- Syarat 3: baris pembayaran duplikat cocok, dan pinjaman memang lebih bayar Rp500.000.
  PERFORM 1 FROM public.payments WHERE tenant_id = v_tenant AND id = v_payment AND loan_id = v_loan
    AND jumlah = 500000 AND keterangan LIKE '%[TR:' || v_report || ']%';
  IF NOT FOUND THEN RAISE EXCEPTION 'Pembayaran duplikat tidak cocok. Tidak ada yang diubah.'; END IF;
  SELECT coalesce(sum(jumlah), 0) INTO v_paid FROM public.payments WHERE tenant_id = v_tenant AND loan_id = v_loan;
  IF v_paid <> v_loan_row.jumlah + 500000 THEN
    RAISE EXCEPTION 'Total bayar pinjaman % tidak sama dengan pokok + 500.000. Tidak ada yang diubah.', v_paid;
  END IF;

  SELECT saldo INTO v_sp_before FROM public.funds WHERE tenant_id = v_tenant AND id = 'SP';
  SELECT saldo INTO v_ja_before FROM public.funds WHERE tenant_id = v_tenant AND id = 'JASA_ADMIN';

  -- Koreksi. Trigger SQL 10 otomatis mengurangi saldo JASA_ADMIN Rp20.000; ANGSURAN berefek 0.
  DELETE FROM public.transaksi WHERE tenant_id = v_tenant AND id IN (v_tx_angsuran, v_tx_admin);
  DELETE FROM public.payments WHERE tenant_id = v_tenant AND id = v_payment;
  UPDATE public.transfer_reports
  SET status = 'DITOLAK',
      alasan = 'Duplikat: bukti transfer sama dengan laporan mxis00qcg0rk',
      catatan_admin = concat_ws(' | ', nullif(catatan_admin, ''), 'Dikoreksi 11 Des 2026: pencatatan kedua dihapus (transfer hanya sekali)')
  WHERE tenant_id = v_tenant AND id = v_report;

  -- Verifikasi setelah koreksi.
  SELECT saldo INTO v_sp_after FROM public.funds WHERE tenant_id = v_tenant AND id = 'SP';
  SELECT saldo INTO v_ja_after FROM public.funds WHERE tenant_id = v_tenant AND id = 'JASA_ADMIN';
  IF v_sp_after <> v_sp_before THEN RAISE EXCEPTION 'Saldo SP berubah (% -> %), dibatalkan.', v_sp_before, v_sp_after; END IF;
  IF v_ja_after <> v_ja_before - 20000 THEN RAISE EXCEPTION 'Saldo JASA_ADMIN tidak turun tepat 20.000 (% -> %), dibatalkan.', v_ja_before, v_ja_after; END IF;
  SELECT coalesce(sum(jumlah), 0) INTO v_paid FROM public.payments WHERE tenant_id = v_tenant AND loan_id = v_loan;
  IF v_paid <> v_loan_row.jumlah THEN RAISE EXCEPTION 'Total bayar pinjaman setelah koreksi % bukan pokok, dibatalkan.', v_paid; END IF;
  IF v_loan_row.status <> 'LUNAS' OR coalesce(v_loan_row.sisa, 0) <> 0 THEN
    RAISE EXCEPTION 'Pinjaman tidak dalam status LUNAS sisa 0, dibatalkan.';
  END IF;

  RAISE NOTICE 'Koreksi berhasil. SP tetap %, JASA_ADMIN % -> %, total bayar pinjaman %.', v_sp_after, v_ja_before, v_ja_after, v_paid;
END;
$$;

COMMIT;
