// Jadwal cicilan dan tunggakan pinjaman. Hanya menghitung untuk tampilan; tidak mengubah data.
// Aturan (ANALISIS-TUNGGAKAN-CICILAN-2026-12-06.md):
// - jatuh tempo bulanan mulai 1 bulan setelah tanggal cair (atau tanggal pinjaman bila kosong);
// - angsur: sebanyak jumlah_cicilan; sekaligus: satu kali, pada target pelunasan yang dipilih (keputusan 25 Des);
// - nominal per cicilan = jumlah / n, sisa pembulatan masuk cicilan terakhir;
// - dianggap lewat bila hari ini lebih dari MASA_TENGGANG_HARI setelah jatuh tempo;
// - cicilan boleh tidak penuh: tiap bulan cukup ada pembayaran berapa pun; sisa harus lunas di cicilan terakhir.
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
// Pinjaman yang dicairkan manual (di luar tombol Cairkan) tidak punya tanggal cair: tanggal pinjaman = tanggal cair.
const STATUS_SUDAH_CAIR = ['AKTIF', 'TERLAMBAT', 'LUNAS'];
export const getTanggalTampilPinjaman = (loan = {}) => {
  if (STATUS_SUDAH_CAIR.includes(loan.status)) return { label: 'Cair', tanggal: getTanggalMulaiCicilan(loan) };
  return { label: 'Diajukan', tanggal: dateOnly(loan.tanggal) };
};

export const getJumlahJatuhTempo = (loan = {}) => (
  loan.jenis_pelunasan === 'angsur' ? Math.max(1, Math.floor(toAmount(loan.jumlah_cicilan)) || 1) : 1
);

// Jatuh tempo cicilan ke-n. Sekaligus mengikuti target pelunasan (tgl_lunas); bila kosong atau sudah lewat
// sebelum dananya cair, dipakai 1 bulan setelah cair supaya warga tidak langsung dianggap telat.
export const getJatuhTempo = (loan = {}, ke = 1) => {
  const mulai = getTanggalMulaiCicilan(loan);
  if (!mulai) return '';
  const target = loan.jenis_pelunasan === 'angsur' ? '' : dateOnly(loan.tgl_lunas);
  return target && target >= mulai ? target : addMonths(mulai, ke);
};

// Status tiap cicilan (§10 analisa: cicilan boleh tidak penuh, yang penting tiap bulan ada pembayaran):
// - selain cicilan terakhir: dibayar | telat_dibayar | belum | tenggang | mendatang
// - cicilan terakhir (pelunasan, sisa harus lunas): lunas | lunas_telat | belum | tenggang | mendatang
export const getJadwalCicilan = (loan = {}, payments = [], today = '') => {
  const mulai = getTanggalMulaiCicilan(loan);
  const hariIni = dateOnly(today);
  const jumlah = Math.max(0, toAmount(loan.jumlah));
  if (!mulai || !hariIni || jumlah <= 0) return [];

  const n = getJumlahJatuhTempo(loan);
  const dasar = Math.floor(jumlah / n);

  // Total yang sudah dibayar = jumlah - sisa. Bagian yang tidak tercatat di payments
  // (dibayar sebelum aplikasi) dianggap dibayar pada tanggal mulai.
  const totalDibayar = Math.max(0, jumlah - Math.max(0, toAmount(loan.sisa)));
  const loanPayments = (payments || [])
    .filter(p => p?.loan_id === loan.id)
    .map(p => ({ tanggal: dateOnly(p.tanggal) || mulai, jumlah: getPaymentAmount(p), created_at: String(p.created_at || '') }))
    .filter(p => p.jumlah > 0)
    .sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.created_at.localeCompare(b.created_at));
  const tercatat = loanPayments.reduce((sum, p) => sum + p.jumlah, 0);
  const aliran = [];
  if (totalDibayar > tercatat) aliran.push({ tanggal: mulai, jumlah: totalDibayar - tercatat });
  // Pembayaran tercatat yang melebihi total dibayar (data tidak konsisten) dipotong dari belakang.
  let sisaAlokasi = totalDibayar - aliran.reduce((sum, p) => sum + p.jumlah, 0);
  loanPayments.forEach(p => {
    const masuk = Math.min(p.jumlah, sisaAlokasi);
    sisaAlokasi -= masuk;
    if (masuk > 0) aliran.push({ tanggal: p.tanggal, jumlah: masuk });
  });

  const dibayarSampai = (tanggal) => aliran.reduce((sum, p) => sum + (p.tanggal <= tanggal ? p.jumlah : 0), 0);
  // Tanggal total pembayaran mencapai `target` ('' bila belum).
  const tanggalMencapai = (target) => {
    let total = 0;
    for (const p of aliran) {
      total += p.jumlah;
      if (total >= target) return p.tanggal;
    }
    return '';
  };

  let batasSebelumnya = '';
  let antrian = 0; // indeks setoran berikutnya yang belum dipakai menutup cicilan
  return Array.from({ length: n }, (_, index) => {
    const ke = index + 1;
    const akhir = ke === n;
    const jatuhTempo = getJatuhTempo(loan, ke);
    const batas = addDays(jatuhTempo, MASA_TENGGANG_HARI);
    const sejak = batasSebelumnya;
    batasSebelumnya = batas;
    const item = {
      ke, akhir, jatuhTempo, batas,
      nominal: akhir ? jumlah - dasar * (n - 1) : dasar,
      tanggalBayar: '', jumlahBayar: 0, tertutup: false, tanggalLunas: '', kurang: 0,
      status: 'mendatang',
    };
    const lewat = hariIni > item.batas;
    const sudahJatuhTempo = hariIni >= jatuhTempo;

    if (akhir) {
      const tanggalLunas = tanggalMencapai(jumlah);
      item.tanggalLunas = tanggalLunas;
      item.jumlahBayar = dibayarSampai(hariIni);
      if (tanggalLunas) item.status = tanggalLunas > batas ? 'lunas_telat' : 'lunas';
      else if (lewat) item.status = 'belum';
      else item.status = sudahJatuhTempo ? 'tenggang' : 'mendatang';
      if (item.status === 'belum') item.kurang = Math.max(0, jumlah - totalDibayar);
      return item;
    }

    // Setoran dipakai berurutan: tiap setoran menutup satu bulan, bulan bolong tertua dulu
    // (keputusan 12 Des, ANALISIS-CICILAN-BOLONG-2026-12-12.md). Setoran sebelum jendela bulan ini
    // yang belum terpakai (dua setoran di satu bulan) hanya berguna lewat total kumulatif.
    while (antrian < aliran.length && sejak && aliran[antrian].tanggal <= sejak) antrian++;
    const berikut = antrian < aliran.length && aliran[antrian].tanggal <= hariIni ? aliran[antrian] : null;
    const pakai = () => {
      // Setoran di jendela yang sama ikut dijumlah (bayar dua kali di satu bulan).
      const akhirJendela = berikut.tanggal <= batas ? batas : berikut.tanggal;
      let total = 0;
      while (antrian < aliran.length && aliran[antrian].tanggal <= akhirJendela && aliran[antrian].tanggal <= hariIni) {
        total += aliran[antrian].jumlah;
        antrian++;
      }
      return total;
    };

    if (dibayarSampai(lewat ? batas : hariIni) >= dasar * ke) {
      // Total sudah cukup sebelum batas (termasuk bayar di muka).
      if (berikut && berikut.tanggal <= batas) {
        item.tanggalBayar = berikut.tanggal;
        item.jumlahBayar = pakai();
      } else {
        item.tertutup = true;
      }
      item.status = 'dibayar';
    } else if (berikut && berikut.tanggal <= batas) {
      item.tanggalBayar = berikut.tanggal;
      item.jumlahBayar = pakai();
      item.status = 'dibayar';
    } else if (!lewat) {
      item.status = sudahJatuhTempo ? 'tenggang' : 'mendatang';
    } else if (dibayarSampai(hariIni) >= dasar * ke) {
      // Setoran telat yang jumlahnya cukup menutup lebih dari satu bulan.
      item.status = 'telat_dibayar';
      item.tanggalLunas = tanggalMencapai(dasar * ke);
      item.jumlahBayar = berikut ? pakai() : 0;
    } else if (berikut) {
      item.status = 'telat_dibayar';
      item.tanggalLunas = berikut.tanggal;
      item.jumlahBayar = pakai();
    } else {
      item.status = 'belum';
      item.kurang = item.nominal;
    }
    return item;
  });
};

const KOSONG = { nunggak: false, kali: 0, nominal: 0, hariTerlambat: 0, jatuhTempoTertua: '', lewatAkhir: false };

export const getTunggakan = (loan = {}, payments = [], today = '') => {
  if (!STATUS_PINJAMAN_BERJALAN.includes(loan?.status) || toAmount(loan?.sisa) <= 0) return { ...KOSONG };
  const jadwal = getJadwalCicilan(loan, payments, today);
  const lewat = jadwal.filter(item => item.status === 'belum');
  if (lewat.length === 0) return { ...KOSONG };
  const tertua = lewat[0];
  const terakhir = jadwal[jadwal.length - 1];
  return {
    nunggak: true,
    kali: lewat.length,
    nominal: Math.min(Math.max(0, toAmount(loan.sisa)), lewat.reduce((sum, item) => sum + item.kurang, 0)),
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
