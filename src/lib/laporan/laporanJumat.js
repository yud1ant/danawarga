// Laporan Jumat: Jumat pekan lalu sampai Kamis. Hanya MEMBACA data. Aturannya sama dengan Kas bulanan
// (saldo awal & pencairan pinjaman bukan mutasi), hanya periodenya memakai tanggal, bukan bulan.
import { isFundTransferTransaction } from '../fundTransfer.js';
import { fmt } from '../../utils.js';
import { arisanFundIds, isKasFund, isLoanDisbursementTxn, isOpeningBalanceTxn, makeTxnLabels, selectReportFunds, txnDate } from './kasBulanan.js';

const amountOf = t => Number(t?.jumlah || 0);
const HARI = 86400000;
const keWaktu = tgl => Date.UTC(...tgl.split('-').map((n, i) => Number(n) - (i === 1 ? 1 : 0)));
export const geserHari = (tgl, n) => new Date(keWaktu(tgl) + (n * HARI)).toISOString().slice(0, 10);
const hariKe = tgl => new Date(keWaktu(tgl)).getUTCDay(); // 5 = Jumat

// Kamis & Jumat → Jumat pekan ini (bendahara menyiapkan sehari sebelumnya); hari lain → Jumat terakhir.
export const jumatBawaan = hariIni => {
  const h = hariKe(hariIni);
  return h === 4 ? geserHari(hariIni, 1) : geserHari(hariIni, -((h + 2) % 7));
};
// Jumat yang sedang berjalan (paling jauh yang boleh dibuka).
export const jumatBerikut = hariIni => geserHari(hariIni, (5 - hariKe(hariIni) + 7) % 7);
export const periodeJumat = jumat => ({ dari: geserHari(jumat, -7), sampai: geserHari(jumat, -1) });

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
export const tglPanjang = tgl => {
  const [y, m, d] = tgl.split('-').map(Number);
  return `${d} ${BULAN[m - 1]} ${y}`;
};
export const labelPeriode = (dari, sampai) => {
  const [y1, m1, d1] = dari.split('-').map(Number);
  const [y2, m2] = sampai.split('-').map(Number);
  if (y1 === y2 && m1 === m2) return `${d1}-${tglPanjang(sampai)}`;
  if (y1 === y2) return `${d1} ${BULAN[m1 - 1]} - ${tglPanjang(sampai)}`;
  return `${tglPanjang(dari)} - ${tglPanjang(sampai)}`;
};

export const computeLaporanJumat = ({ txns = [], financeFunds = [], funds = [], jenisIuran = [], arisans = [], jumat }) => {
  const { dari, sampai } = periodeJumat(jumat);
  const labels = makeTxnLabels({ jenisIuran, financeFunds, funds });
  const arisanIds = arisanFundIds(jenisIuran, arisans);
  const kasFunds = selectReportFunds(financeFunds, jenisIuran, txns).filter(f => isKasFund(f, arisanIds));
  const kasIds = new Set(kasFunds.map(f => f.id));
  const mutasi = (txns || []).filter(t => kasIds.has(t.dana) && txnDate(t) && !isOpeningBalanceTxn(t) && !isLoanDisbursementTxn(t));
  const bersih = list => list.reduce((s, t) => s + (t.jenis === 'MASUK' ? amountOf(t) : t.jenis === 'KELUAR' ? -amountOf(t) : 0), 0);
  const jumlah = (list, jenis) => list.filter(t => t.jenis === jenis).reduce((s, t) => s + amountOf(t), 0);

  const dana = kasFunds.map(fund => {
    const milik = mutasi.filter(t => t.dana === fund.id);
    const periode = milik.filter(t => txnDate(t) >= dari && txnDate(t) <= sampai);
    const akhir = Number(fund.saldo || 0) - bersih(milik.filter(t => txnDate(t) > sampai));
    return { id: fund.id, nama: fund.nama || fund.id, awal: akhir - bersih(periode), masuk: jumlah(periode, 'MASUK'), keluar: jumlah(periode, 'KELUAR'), akhir, transaksi: periode.length };
  }).filter(d => d.awal !== 0 || d.akhir !== 0 || d.transaksi > 0);

  // Pindah antar dana masjid bukan infaq dan bukan belanja: tidak dihitung di total.
  const pindahInternal = t => isFundTransferTransaction(t) && kasIds.has(t.metadata?.fund_transfer?.counterpart_fund_id);
  const arus = mutasi.filter(t => txnDate(t) >= dari && txnDate(t) <= sampai && !pindahInternal(t));
  const kelompok = jenis => {
    const peta = new Map();
    arus.filter(t => t.jenis === jenis).forEach(t => {
      const nama = jenis === 'KELUAR' ? (t.metadata?.expense_category?.name || labels.category(t)) : labels.category(t);
      const g = peta.get(nama) || { nama, total: 0, transaksi: 0 };
      g.total += amountOf(t);
      g.transaksi += 1;
      peta.set(nama, g);
    });
    return [...peta.values()].sort((a, b) => b.total - a.total);
  };
  const total = key => dana.reduce((s, d) => s + d[key], 0);
  return {
    jumat, dari, sampai,
    periodLabel: labelPeriode(dari, sampai),
    dana,
    awal: total('awal'), akhir: total('akhir'),
    masuk: jumlah(arus, 'MASUK'), keluar: jumlah(arus, 'KELUAR'),
    masukPer: kelompok('MASUK'), keluarPer: kelompok('KELUAR'),
    adaPindah: mutasi.some(t => txnDate(t) >= dari && txnDate(t) <= sampai && pindahInternal(t)),
  };
};

// Teks siap kirim ke WA / dibacakan. Tanpa nama donatur.
export const teksLaporanJumat = (lap, namaMasjid = 'Masjid', url = '') => {
  const baris = list => list.map(g => `- ${g.nama}: ${fmt(g.total)}`);
  return [
    `*Laporan Kas ${namaMasjid}*`,
    `Jumat, ${tglPanjang(lap.jumat)}`,
    `Periode ${lap.periodLabel}`,
    '',
    `Saldo awal: ${fmt(lap.awal)}`,
    `Pemasukan: ${fmt(lap.masuk)}`,
    ...baris(lap.masukPer),
    `Pengeluaran: ${fmt(lap.keluar)}`,
    ...baris(lap.keluarPer),
    `*Saldo akhir: ${fmt(lap.akhir)}*`,
    ...(lap.dana.length > 1 ? ['', 'Saldo per dana:', ...lap.dana.map(d => `- ${d.nama}: ${fmt(d.akhir)}`)] : []),
    ...(url ? ['', 'Lihat laporan (tanpa login):', url] : []),
    '',
    'Terima kasih kepada jamaah dan para donatur.',
  ].join('\n').replace(/\u00a0/g, ' ');
};
