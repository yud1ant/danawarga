// Jadwal cicilan dan tunggakan pinjaman. Hanya menghitung untuk tampilan; tidak mengubah data.
// Aturan (ANALISIS-TUNGGAKAN-CICILAN-2026-12-06.md):
// - jatuh tempo bulanan mulai 1 bulan setelah tanggal cair (atau tanggal pinjaman bila kosong);
// - angsur: sebanyak jumlah_cicilan; sekaligus: satu kali;
// - nominal per cicilan = jumlah / n, sisa pembulatan masuk cicilan terakhir;
// - dianggap lewat bila hari ini lebih dari MASA_TENGGANG_HARI setelah jatuh tempo;
// - pembayaran diisikan ke cicilan tertua dulu.
import { getPaymentAmount } from './kartuPinjaman.js';

export const MASA_TENGGANG_HARI = 3;
export const STATUS_PINJAMAN_BERJALAN = ['AKTIF', 'TERLAMBAT'];

const toAmount = (value) => {
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : 0;
};

const pad = (value) => String(value).padStart(2, '0');
const dateOnly = (value) => {
  const text = String(value || '').slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : '';
};

// Tambah bulan pada tanggal 'YYYY-MM-DD'; tanggal yang tidak ada (misal 31) jadi akhir bulan.
export const addMonths = (dateStr, months) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  return `${target.getUTCFullYear()}-${pad(target.getUTCMonth() + 1)}-${pad(Math.min(d, lastDay))}`;
};

export const addDays = (dateStr, days) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
};

export const daysBetween = (from, to) => {
  const [y1, m1, d1] = from.split('-').map(Number);
  const [y2, m2, d2] = to.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
};

export const getTanggalMulaiCicilan = (loan = {}) => dateOnly(loan.tanggal_dicairkan) || dateOnly(loan.tanggal);

// Tanggal yang ditampilkan untuk pinjaman: tanggal cair bila sudah cair, selain itu tanggal pengajuan.
const STATUS_SUDAH_CAIR = ['AKTIF', 'TERLAMBAT', 'LUNAS'];
export const getTanggalTampilPinjaman = (loan = {}) => {
  const cair = dateOnly(loan.tanggal_dicairkan);
  if (STATUS_SUDAH_CAIR.includes(loan.status) && cair) return { label: 'Cair', tanggal: cair };
  return { label: STATUS_SUDAH_CAIR.includes(loan.status) ? 'Pinjam' : 'Diajukan', tanggal: dateOnly(loan.tanggal) };
};

export const getJumlahJatuhTempo = (loan = {}) => (
  loan.jenis_pelunasan === 'angsur' ? Math.max(1, Math.floor(toAmount(loan.jumlah_cicilan)) || 1) : 1
);

// Status tiap cicilan:
// lunas | lunas_telat | sebagian | belum | tenggang | mendatang
export const getJadwalCicilan = (loan = {}, payments = [], today = '') => {
  const mulai = getTanggalMulaiCicilan(loan);
  const hariIni = dateOnly(today);
  const jumlah = Math.max(0, toAmount(loan.jumlah));
  if (!mulai || !hariIni || jumlah <= 0) return [];

  const n = getJumlahJatuhTempo(loan);
  const dasar = Math.floor(jumlah / n);
  const items = Array.from({ length: n }, (_, index) => {
    const ke = index + 1;
    const jatuhTempo = addMonths(mulai, ke);
    return {
      ke,
      jatuhTempo,
      batas: addDays(jatuhTempo, MASA_TENGGANG_HARI),
      nominal: ke === n ? jumlah - dasar * (n - 1) : dasar,
      dibayar: 0,
      tanggalLunas: '',
      status: 'mendatang',
    };
  });

  // Total yang sudah dibayar = jumlah - sisa. Bagian yang tidak tercatat di payments
  // (dibayar sebelum aplikasi) dianggap dibayar pada tanggal mulai.
  const totalDibayar = Math.max(0, jumlah - Math.max(0, toAmount(loan.sisa)));
  const loanPayments = (payments || [])
    .filter(p => p?.loan_id === loan.id)
    .map(p => ({ tanggal: dateOnly(p.tanggal) || mulai, jumlah: getPaymentAmount(p), created_at: String(p.created_at || '') }))
    .sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.created_at.localeCompare(b.created_at));
  const tercatat = loanPayments.reduce((sum, p) => sum + p.jumlah, 0);
  const aliran = [];
  if (totalDibayar > tercatat) aliran.push({ tanggal: mulai, jumlah: totalDibayar - tercatat });
  aliran.push(...loanPayments);

  let sisaAlokasi = totalDibayar;
  let index = 0;
  aliran.forEach(pay => {
    let uang = Math.min(pay.jumlah, sisaAlokasi);
    sisaAlokasi -= uang;
    while (uang > 0 && index < items.length) {
      const item = items[index];
      const masuk = Math.min(uang, item.nominal - item.dibayar);
      item.dibayar += masuk;
      uang -= masuk;
      if (item.dibayar >= item.nominal) {
        item.tanggalLunas = pay.tanggal;
        index += 1;
      }
    }
  });

  items.forEach(item => {
    const lewat = hariIni > item.batas;
    if (item.dibayar >= item.nominal) {
      item.status = item.tanggalLunas > item.batas ? 'lunas_telat' : 'lunas';
    } else if (lewat) {
      item.status = item.dibayar > 0 ? 'sebagian' : 'belum';
    } else if (hariIni > item.jatuhTempo || hariIni === item.jatuhTempo) {
      item.status = 'tenggang';
    } else {
      item.status = 'mendatang';
    }
  });
  return items;
};

const KOSONG = { nunggak: false, kali: 0, nominal: 0, hariTerlambat: 0, jatuhTempoTertua: '', lewatAkhir: false };

export const getTunggakan = (loan = {}, payments = [], today = '') => {
  if (!STATUS_PINJAMAN_BERJALAN.includes(loan?.status) || toAmount(loan?.sisa) <= 0) return { ...KOSONG };
  const jadwal = getJadwalCicilan(loan, payments, today);
  const lewat = jadwal.filter(item => item.status === 'belum' || item.status === 'sebagian');
  if (lewat.length === 0) return { ...KOSONG };
  const tertua = lewat[0];
  const terakhir = jadwal[jadwal.length - 1];
  return {
    nunggak: true,
    kali: lewat.length,
    nominal: lewat.reduce((sum, item) => sum + (item.nominal - item.dibayar), 0),
    hariTerlambat: Math.max(0, daysBetween(tertua.jatuhTempo, dateOnly(today))),
    jatuhTempoTertua: tertua.jatuhTempo,
    lewatAkhir: Boolean(terakhir) && dateOnly(today) > terakhir.batas,
  };
};

// Ringkasan tunggakan seluruh komunitas (untuk admin/bendahara).
export const getRingkasanTunggakan = (loans = [], payments = [], today = '') => {
  const perWarga = new Map();
  let totalNominal = 0;
  let countPinjaman = 0;
  let countLewatAkhir = 0;
  (loans || []).forEach(loan => {
    const t = getTunggakan(loan, payments, today);
    if (!t.nunggak) return;
    countPinjaman += 1;
    totalNominal += t.nominal;
    if (t.lewatAkhir) countLewatAkhir += 1;
    const row = perWarga.get(loan.warga_id) || { warga_id: loan.warga_id, nama: loan.nama_peminjam || '', nominal: 0, kali: 0, hariTerlambat: 0 };
    row.nominal += t.nominal;
    row.kali += t.kali;
    row.hariTerlambat = Math.max(row.hariTerlambat, t.hariTerlambat);
    perWarga.set(loan.warga_id, row);
  });
  const warga = [...perWarga.values()].sort((a, b) => (b.nominal - a.nominal) || (b.hariTerlambat - a.hariTerlambat));
  return { totalNominal, countPinjaman, countPenunggak: warga.length, countLewatAkhir, warga };
};

export const formatTunggakan = (t, fmtRupiah) => (
  t?.nunggak ? `Nunggak ${t.kali}× · ${fmtRupiah(t.nominal)} · ${t.hariTerlambat} hari` : ''
);
