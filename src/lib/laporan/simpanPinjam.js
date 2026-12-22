// Rumus laporan Simpan Pinjam (hanya admin & bendahara). Hanya membaca data.
// Kartu dana SP memakai rumus lama LaporanPage apa adanya (saldo historis + mutasi dana SP).
import { getBukuTabungan } from '../bukuTabungan.js';
import { STATUS_PINJAMAN_BERJALAN } from '../tunggakanPinjaman.js';
import { makeBalanceHelpers, makeTxnLabels, periodLabelOf, periodMutationTxns, txnDate, txnMonth } from './kasBulanan.js';

const amountOf = (x) => Number(x?.jumlah || 0);
const loanMonth = (l) => String(l?.tanggal_dicairkan || l?.tanggal || '').slice(0, 7);

export const computeSimpanPinjam = ({
  txns = [],
  financeFunds = [],
  funds = [],
  jenisIuran = [],
  loans = [],
  payments = [],
  withdrawals = [],
  wargaList = [],
  startMonth,
  endMonth,
}) => {
  const labels = makeTxnLabels({ jenisIuran, financeFunds, funds, wargaList });
  const { balanceAt, openingAt } = makeBalanceHelpers(txns, financeFunds, endMonth);
  const spTxns = periodMutationTxns(txns, startMonth, endMonth).filter(t => t.dana === 'SP');
  const masuk = spTxns.filter(t => t.jenis === 'MASUK').reduce((s, t) => s + amountOf(t), 0);
  const keluarTxns = spTxns.filter(t => t.jenis === 'KELUAR')
    .sort((a, b) => (txnMonth(a) > txnMonth(b) ? 1 : -1));
  const keluar = keluarTxns.reduce((s, t) => s + amountOf(t), 0);

  // Sisa piutang s.d. akhir periode (rumus lama, sinkron dengan Dashboard).
  const piutang = (loans || [])
    .filter(l => {
      const m = (l.tanggal || '').slice(0, 7);
      return m !== '' && m <= endMonth && ['AKTIF', 'TERLAMBAT', 'DISETUJUI'].includes(l.status);
    })
    .reduce((s, l) => s + (l.sisa || 0), 0);

  const inPeriod = (m) => m && m >= startMonth && m <= endMonth;
  const angsuranMasuk = (txns || [])
    .filter(t => t.jenis_txn === 'ANGSURAN' && t.jenis === 'MASUK' && inPeriod(txnMonth(t)))
    .reduce((s, t) => s + amountOf(t), 0);
  // Pendapatan bunga pinjaman (dompet BUNGA) dalam periode; 0 bila fitur bunga tidak dipakai.
  const pendapatanBunga = (txns || [])
    .filter(t => t.dana === 'BUNGA' && t.jenis === 'MASUK' && t.jenis_txn === 'LAIN_LAIN' && inPeriod(txnMonth(t)))
    .reduce((s, t) => s + amountOf(t), 0);
  const pinjamanBaruList = (loans || []).filter(l => ['AKTIF', 'TERLAMBAT', 'LUNAS'].includes(l.status) && inPeriod(loanMonth(l)));
  const pinjamanBaru = pinjamanBaruList.reduce((s, l) => s + amountOf(l), 0);

  const paidCount = (loanId) => (payments || []).filter(p => p?.loan_id === loanId).length;
  const pinjamanBerjalan = (loans || [])
    .filter(l => STATUS_PINJAMAN_BERJALAN.includes(l.status) && Number(l.sisa || 0) > 0)
    .map(l => ({
      id: l.id,
      wargaId: l.warga_id,
      nama: labels.wargaName(l.warga_id) || '-',
      jumlah: amountOf(l),
      sisa: Number(l.sisa || 0),
      tenor: Number(l.jumlah_cicilan || 0),
      dibayar: paidCount(l.id),
      status: l.status,
      tanggal: (l.tanggal_dicairkan || l.tanggal || '').slice(0, 10),
    }))
    .sort((a, b) => b.sisa - a.sisa);

  // Rekap simpanan sampai akhir periode (rumus sama dengan buku tabungan).
  const rekapSimpanan = (wargaList || []).map(w => {
    const buku = getBukuTabungan(txns, withdrawals, w.id, { sampaiBulan: endMonth });
    return { ...w, totalMasuk: buku.totalSetor, totalTarik: buku.totalTarik, saldo: buku.saldo };
  }).filter(w => w.saldo !== 0 || w.totalMasuk > 0).sort((a, b) => b.saldo - a.saldo);

  return {
    periodLabel: periodLabelOf(startMonth, endMonth),
    saldoAwal: openingAt('SP', startMonth),
    saldoAkhir: balanceAt('SP', endMonth),
    masuk,
    keluar,
    pengeluaran: keluarTxns.map(t => ({
      id: t.id,
      date: txnDate(t) || '-',
      description: labels.description(t),
      category: labels.category(t),
      amount: amountOf(t),
    })),
    piutang,
    angsuranMasuk,
    pendapatanBunga,
    pinjamanBaru,
    pinjamanBaruCount: pinjamanBaruList.length,
    pinjamanBerjalan,
    rekapSimpanan,
    totalSimpanan: rekapSimpanan.reduce((s, w) => s + w.saldo, 0),
  };
};
