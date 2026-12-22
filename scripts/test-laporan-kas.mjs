// Tes rumus laporan Kas bulanan (ANALISIS-REDESIGN-LAPORAN-2026-12-21.md). Tanpa jaringan.
// Inti: angka per dompet HARUS sama dengan rumus LaporanPage lama (disalin di bawah apa adanya).
import assert from 'node:assert/strict';
import { computeKasBulanan, monthRange, selectReportFunds } from '../src/lib/laporan/kasBulanan.js';

let passed = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); passed++; };

// ── Rumus lama (salinan dari LaporanPage.jsx sebelum redesign) ──
function oldFundRows({ txns, financeFunds, reportFunds, startMonth, endMonth }) {
  const getTxnMonth = (t) => (t.tanggal || t._date || t.created_at || '').slice(0, 7);
  const isOpeningBalanceTxn = (t) => t.jenis_txn === 'SALDO_AWAL';
  const isLoanDisbursementTxn = (t) => t.jenis_txn === 'PENGELUARAN' && String(t.keterangan || '').toLowerCase().includes('pencairan pinjaman');
  const periodTxns = txns.filter(t => { const m = getTxnMonth(t); return m >= startMonth && m <= endMonth && m !== ''; });
  const fundMutationTxns = periodTxns.filter(t => !isOpeningBalanceTxn(t)).filter(t => !isLoanDisbursementTxn(t));
  const getFundCurrentBalance = (fundId) => Number((financeFunds || []).find(f => f.id === fundId)?.saldo || 0);
  const getFundNetMutation = (fundId, predicate) => (txns || [])
    .filter(t => t.dana === fundId && !isOpeningBalanceTxn(t) && !isLoanDisbursementTxn(t) && predicate(getTxnMonth(t), t))
    .reduce((total, t) => {
      const amount = Number(t.jumlah || 0);
      if (t.jenis === 'MASUK') return total + amount;
      if (t.jenis === 'KELUAR') return total - amount;
      return total;
    }, 0);
  const getFundBalanceAt = (fundId, endM) => getFundCurrentBalance(fundId) - getFundNetMutation(fundId, m => m && m > endM);
  const getFundOpeningBalanceAt = (fundId, startM) => {
    const endingBalance = getFundBalanceAt(fundId, endMonth);
    const netInPeriod = getFundNetMutation(fundId, m => m && m >= startM && m <= endMonth);
    return endingBalance - netInPeriod;
  };
  return reportFunds.map(fund => {
    const fundTxns = fundMutationTxns.filter(t => t.dana === fund.id);
    return {
      id: fund.id,
      saldoAwal: getFundOpeningBalanceAt(fund.id, startMonth),
      kasMasuk: fundTxns.filter(t => t.jenis === 'MASUK').reduce((s, t) => s + Number(t.jumlah || 0), 0),
      kasKeluar: fundTxns.filter(t => t.jenis === 'KELUAR').reduce((s, t) => s + Number(t.jumlah || 0), 0),
      saldoAkhir: getFundBalanceAt(fund.id, endMonth),
    };
  });
}

// ── Data contoh ──
const settings = {
  iuran_mulai: '2026-10',
  jenis_iuran: [
    { id: 'J1', nama: 'Iuran Kas RT', fund_id: 'KAS', nominal: 20000, berlaku_kk: true },
    { id: 'J2', nama: 'Iuran Sampah', fund_id: 'SAMPAH', nominal: 10000, berlaku_kk: true },
    { id: 'J3', nama: 'Arisan Ibu', fund_id: 'FUND-AR1', nominal: 50000, arisan_id: 'AR1', berlaku_kk: true },
  ],
};
const financeFunds = [
  { id: 'KAS', nama: 'Dana Iuran Kas RT', saldo: 1000000 },
  { id: 'SAMPAH', nama: 'Dana Iuran Sampah', saldo: 300000 },
  { id: 'SP', nama: 'Dana Simpan Pinjam', saldo: 5000000 },
  { id: 'FUND-AR1', nama: 'Arisan: Ibu', saldo: 100000, is_arisan: true },
  { id: 'LL', nama: 'Dana Lain-Lain', saldo: 50000 },
];
const arisans = [{ id: 'AR1', nama: 'Ibu', fund_id: 'FUND-AR1' }];
const wargaList = [
  { id: 'W1', nama: 'Ahmad', roles: ['warga'] },
  { id: 'W2', nama: 'Budi', roles: ['warga'] },
  { id: 'W3', nama: 'Citra', roles: ['warga'], aktif: false },
  { id: 'W4', nama: 'Dewi', roles: ['warga'], iuran: { _mulai: '2026-12' } },
  { id: 'A1', nama: 'Pak RT', roles: ['admin'] },
];
const tx = (id, tanggal, jenis_txn, jenis, dana, jumlah, extra = {}) => ({ id, tanggal, jenis_txn, jenis, dana, jumlah, ...extra });
const txns = [
  tx('t1', '2026-11-05', 'IURAN', 'MASUK', 'KAS', 20000, { warga_id: 'W1', bulan: '2026-11' }),
  tx('t2', '2026-12-02', 'IURAN', 'MASUK', 'KAS', 20000, { warga_id: 'W1', bulan: '2026-12' }),
  tx('t3', '2026-12-03', 'IURAN', 'MASUK', 'KAS', 40000, { warga_id: 'W2', bulan: '2026-11' }),
  tx('t3b', '2026-12-03', 'IURAN', 'MASUK', 'KAS', 20000, { warga_id: 'W2', bulan: '2026-12' }),
  tx('t4', '2026-12-04', 'IURAN', 'MASUK', 'SAMPAH', 10000, { warga_id: 'W1', bulan: '2026-12' }),
  tx('t5', '2026-12-06', 'PENGELUARAN', 'KELUAR', 'KAS', 350000, { keterangan: 'Beli lampu jalan' }),
  tx('t6', '2026-12-07', 'ANGSURAN', 'MASUK', 'KAS', 100000, { warga_id: 'W2', keterangan: 'Angsuran Budi' }),
  tx('t7', '2026-12-08', 'PENGELUARAN', 'KELUAR', 'KAS', 500000, { keterangan: 'Pencairan pinjaman Budi', warga_id: 'W2' }),
  tx('t8', '2026-12-09', 'SIMPANAN', 'MASUK', 'SP', 200000, { warga_id: 'W1' }),
  tx('t9', '2026-12-10', 'IURAN', 'MASUK', 'FUND-AR1', 50000, { warga_id: 'W1', bulan: '2026-12' }),
  // transfer internal KAS -> SAMPAH (saling menghapus di total)
  tx('t10', '2026-12-11', 'TRANSFER_ANTAR_DANA', 'KELUAR', 'KAS', 30000, { metadata: { fund_transfer: { counterpart_fund_id: 'SAMPAH' } } }),
  tx('t11', '2026-12-11', 'TRANSFER_ANTAR_DANA', 'MASUK', 'SAMPAH', 30000, { metadata: { fund_transfer: { counterpart_fund_id: 'KAS' } } }),
  // transfer KAS -> SP (talangan): keluar dari kas, tampil
  tx('t12', '2026-12-12', 'TRANSFER_ANTAR_DANA', 'KELUAR', 'KAS', 70000, { metadata: { fund_transfer: { counterpart_fund_id: 'SP' } } }),
  tx('t13', '2026-12-12', 'TRANSFER_ANTAR_DANA', 'MASUK', 'SP', 70000, { metadata: { fund_transfer: { counterpart_fund_id: 'KAS' } } }),
  tx('t14', '2026-12-15', 'LAIN_LAIN', 'MASUK', 'LL', 25000, { kategori: 'Sewa tenda' }),
  tx('t15', '2026-12-01', 'SALDO_AWAL', 'MASUK', 'LL', 5000),
  tx('t16', '2027-01-03', 'IURAN', 'MASUK', 'KAS', 20000, { warga_id: 'W1', bulan: '2027-01' }),
];
const ji = settings.jenis_iuran;

for (const [startMonth, endMonth] of [['2026-12', '2026-12'], ['2026-11', '2026-12'], ['2026-10', '2027-01']]) {
  const kas = computeKasBulanan({ txns, financeFunds, settings, jenisIuran: ji, arisans, wargaList, startMonth, endMonth });
  const reportFunds = selectReportFunds(financeFunds, ji, txns);
  const old = oldFundRows({ txns, financeFunds, reportFunds, startMonth, endMonth });
  // Angka tiap dompet kas sama persis dengan rumus lama.
  for (const row of kas.fundRows) {
    const o = old.find(x => x.id === row.id);
    eq([row.saldoAwal, row.kasMasuk, row.kasKeluar, row.saldoAkhir], [o.saldoAwal, o.kasMasuk, o.kasKeluar, o.saldoAkhir], `dompet ${row.id} ${startMonth}..${endMonth}`);
  }
  // SP & arisan tidak ikut Kas bulanan.
  eq(kas.fundRows.some(r => r.id === 'SP' || r.id === 'FUND-AR1'), false, 'tanpa SP & arisan');
  // Saldo awal + masuk - keluar = saldo akhir.
  eq(kas.saldoAwal + kas.masuk - kas.keluar, kas.saldoAkhir, `identitas saldo ${startMonth}..${endMonth}`);
  // Total iuran + lain = masuk.
  const sumIn = kas.pemasukanIuran.reduce((s, g) => s + g.total, 0) + kas.pemasukanLain.reduce((s, g) => s + g.total, 0);
  eq(sumIn, kas.masuk, 'rincian pemasukan = total masuk');
  eq(kas.pengeluaran.reduce((s, r) => s + r.amount, 0), kas.keluar, 'rincian pengeluaran = total keluar');
}

const des = computeKasBulanan({ txns, financeFunds, settings, jenisIuran: ji, arisans, wargaList, startMonth: '2026-12', endMonth: '2026-12' });
eq(des.wargaTerdaftar, 3, 'warga terdaftar: aktif & berperan warga');
const kasRt = des.pemasukanIuran.find(g => g.fundId === 'KAS');
eq([kasRt.total, kasRt.pembayar, kasRt.transaksi], [80000, 2, 3], 'iuran kas RT diterima Desember (termasuk tunggakan Nov)');
eq([kasRt.lunas, kasRt.wajib], [2, 3], '2 dari 3 warga lunas Desember (Dewi mulai Des, belum bayar)');
eq(des.pemasukanIuran.some(g => g.fundId === 'FUND-AR1'), false, 'arisan tidak masuk pemasukan iuran');
eq(des.pengeluaran.map(r => r.description), ['Beli lampu jalan', 'Transfer ke Dana Simpan Pinjam'], 'pengeluaran: pencairan pinjaman & transfer internal tidak tampil');
eq(des.penerimaan.find(r => r.id === 't6').description, 'Angsuran Pinjaman', 'nama peminjam disembunyikan');
eq(des.pemasukanLain.map(g => g.name).sort(), ['Angsuran Pinjaman', 'Sewa tenda'], 'pemasukan lain');

const novDes = computeKasBulanan({ txns, financeFunds, settings, jenisIuran: ji, arisans, wargaList, startMonth: '2026-11', endMonth: '2026-12' });
const kasRt2 = novDes.pemasukanIuran.find(g => g.fundId === 'KAS');
eq([kasRt2.lunas, kasRt2.wajib], [2, 3], 'multi bulan: lunas = semua bulan tertagih lunas');

eq(monthRange('2026-11', '2027-02'), ['2026-11', '2026-12', '2027-01', '2027-02']);
eq(monthRange('2027-02', '2026-11'), []);

console.log(`[test-laporan-kas] lolos ${passed} cek, gagal=0`);
