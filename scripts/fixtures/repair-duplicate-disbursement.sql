-- Jalankan sebelum SQL pengaman 11. Hanya satu transaksi duplikat yang dihapus.
-- Salinan utuh disimpan di schema private; pinjaman dan saldo dompet tidak diubah.
BEGIN;
SET LOCAL lock_timeout = '5s';
LOCK TABLE public.transaksi, public.funds, public.loans IN SHARE ROW EXCLUSIVE MODE;
CREATE SCHEMA IF NOT EXISTS danawarga_private;
REVOKE ALL ON SCHEMA danawarga_private FROM PUBLIC, anon, authenticated;
CREATE TABLE IF NOT EXISTS danawarga_private.loan_disbursement_corrections (
  transaction_id text PRIMARY KEY,
  original_row jsonb NOT NULL,
  reason text NOT NULL,
  corrected_at timestamptz NOT NULL DEFAULT now(),
  corrected_by text NOT NULL DEFAULT current_user
);
ALTER TABLE danawarga_private.loan_disbursement_corrections ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON danawarga_private.loan_disbursement_corrections FROM PUBLIC, anon, authenticated;

DO $$
DECLARE v_loan jsonb; v_funds jsonb; v_deleted integer;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.loans WHERE tenant_id = 'mp5qe6rt1c1k'
      AND id = 'mv0gv5oqnv4g' AND nama_peminjam = 'Warga Contoh' AND jumlah = 500000
  ) THEN RAISE EXCEPTION 'Identitas pinjaman berubah; koreksi dibatalkan'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.transaksi WHERE tenant_id = 'mp5qe6rt1c1k'
      AND id = 'mv0gxysokk38' AND loan_id = 'mv0gv5oqnv4g' AND dana = 'SP'
      AND jumlah = 500000 AND tanggal = DATE '2026-10-09'
      AND jenis_txn = 'PENGELUARAN' AND jenis = 'KELUAR'
      AND keterangan = 'Pencairan Pinjaman: Kebutuhan rumah tangga (Warga Contoh)'
  ) THEN RAISE EXCEPTION 'Pencairan pertama tidak sesuai; koreksi dibatalkan'; END IF;

  IF NOT EXISTS (SELECT 1 FROM public.transaksi WHERE id = 'mv0jinh8ccew')
    AND EXISTS (SELECT 1 FROM danawarga_private.loan_disbursement_corrections WHERE transaction_id = 'mv0jinh8ccew')
  THEN RETURN; END IF;
  IF (SELECT count(*) FROM public.transaksi
      WHERE tenant_id = 'mp5qe6rt1c1k' AND loan_id = 'mv0gv5oqnv4g'
        AND jenis_txn = 'PENGELUARAN' AND lower(coalesce(keterangan, '')) LIKE '%pencairan pinjaman%') <> 2
  THEN RAISE EXCEPTION 'Jumlah pencairan berubah; audit ulang dahulu'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.transaksi WHERE tenant_id = 'mp5qe6rt1c1k'
      AND id = 'mv0jinh8ccew' AND loan_id = 'mv0gv5oqnv4g' AND dana = 'SP'
      AND jumlah = 500000 AND tanggal = DATE '2026-10-09'
      AND jenis_txn = 'PENGELUARAN' AND jenis = 'KELUAR'
      AND keterangan = 'Pencairan Pinjaman: Kebutuhan rumah tangga (Warga Contoh)'
  ) THEN RAISE EXCEPTION 'Transaksi duplikat tidak sesuai; koreksi dibatalkan'; END IF;

  SELECT to_jsonb(l) INTO v_loan FROM public.loans l WHERE id = 'mv0gv5oqnv4g';
  SELECT jsonb_agg(to_jsonb(f) ORDER BY f.id) INTO v_funds
    FROM public.funds f WHERE tenant_id = 'mp5qe6rt1c1k';
  INSERT INTO danawarga_private.loan_disbursement_corrections(transaction_id, original_row, reason)
    SELECT id, to_jsonb(t), 'Duplikat ledger; pengguna mengonfirmasi pencairan nyata hanya sekali Rp500.000'
    FROM public.transaksi t WHERE id = 'mv0jinh8ccew';
  DELETE FROM public.transaksi WHERE id = 'mv0jinh8ccew' AND tenant_id = 'mp5qe6rt1c1k';
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  IF v_deleted <> 1 THEN RAISE EXCEPTION 'Koreksi harus menghapus tepat satu transaksi'; END IF;
  IF v_loan IS DISTINCT FROM (SELECT to_jsonb(l) FROM public.loans l WHERE id = 'mv0gv5oqnv4g')
    OR v_funds IS DISTINCT FROM (SELECT jsonb_agg(to_jsonb(f) ORDER BY f.id) FROM public.funds f WHERE tenant_id = 'mp5qe6rt1c1k')
  THEN RAISE EXCEPTION 'Pinjaman atau dompet berubah; seluruh koreksi dibatalkan'; END IF;
END $$;

SELECT l.id AS loan_id, l.jumlah AS nominal_pinjaman, l.sisa,
  count(t.id) AS jumlah_catatan_pencairan, sum(t.jumlah) AS total_pencairan_tercatat,
  EXISTS (SELECT 1 FROM danawarga_private.loan_disbursement_corrections WHERE transaction_id = 'mv0jinh8ccew') AS salinan_audit_tersimpan
FROM public.loans l LEFT JOIN public.transaksi t ON t.tenant_id = l.tenant_id AND t.loan_id = l.id
  AND t.jenis_txn = 'PENGELUARAN' AND lower(coalesce(t.keterangan, '')) LIKE '%pencairan pinjaman%'
WHERE l.tenant_id = 'mp5qe6rt1c1k' AND l.id = 'mv0gv5oqnv4g'
GROUP BY l.id, l.jumlah, l.sisa;
COMMIT;
