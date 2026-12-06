// Kunci pengajuan pinjaman bagi warga yang sering telat bayar cicilan.
// Hanya menghitung; tidak mengubah data. Aturan (ANALISIS-KUNCI-PINJAMAN-TELAT-2026-12-06.md):
// - dihitung dari semua pinjaman warga yang sudah cair. Pinjaman yang dicairkan manual (tanpa tanggal cair)
//   memakai tanggal pinjaman sebagai tanggal cair; kecuali data migrasi lama tanpa tanggal cair (diabaikan);
// - satu cicilan telat bila bulan itu lewat tenggang tanpa pembayaran apa pun, atau
//   (cicilan terakhir) sisa pinjaman belum lunas saat tenggangnya lewat;
// - hanya cicilan yang jatuh tempo SETELAH tanggal buka kunci terakhir yang dihitung;
// - terkunci bila pengaturan aktif dan jumlah telat >= batas.
import { daysBetween, getJadwalCicilan, getTanggalMulaiCicilan } from './tunggakanPinjaman.js';

export const BATAS_TELAT_BAWAAN = 2;
const STATUS_DIHITUNG = ['AKTIF', 'TERLAMBAT', 'LUNAS'];

const dateOnly = (value) => {
  const text = String(value || '').slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : '';
};

export const getBatasTelat = (settings = {}) => {
  const batas = Math.floor(Number(settings?.kunci_pinjaman_telat_batas));
  return Number.isFinite(batas) && batas >= 1 ? batas : BATAS_TELAT_BAWAAN;
};

export const isKunciPinjamanAktif = (settings = {}) => settings?.kunci_pinjaman_telat === true;

// Catatan buka kunci satu warga, terbaru dulu.
export const getRiwayatBukaKunci = (unlocks = [], wargaId) => (unlocks || [])
  .filter(row => row?.warga_id === wargaId && dateOnly(row.tanggal))
  .sort((a, b) => dateOnly(b.tanggal).localeCompare(dateOnly(a.tanggal))
    || String(b.created_at || '').localeCompare(String(a.created_at || '')));

// Data migrasi lama tanpa tanggal cair: tanggalnya tanggal input, bukan tanggal pinjam sebenarnya.
const isMigrasiLama = (loan) => !dateOnly(loan?.tanggal_dicairkan)
  && /^migrasi/i.test(String(loan?.keterangan || '').trim());
const isPinjamanDihitung = (loan) => Boolean(getTanggalMulaiCicilan(loan)) && !isMigrasiLama(loan);

// Daftar cicilan telat seorang warga sejak tanggal `sejak` (eksklusif).
export const getCicilanTelat = (loans = [], payments = [], wargaId, { sejak = '', today = '' } = {}) => {
  const hariIni = dateOnly(today);
  if (!wargaId || !hariIni) return [];
  const rincian = [];
  (loans || [])
    .filter(loan => loan?.warga_id === wargaId && STATUS_DIHITUNG.includes(loan.status) && isPinjamanDihitung(loan))
    .sort((a, b) => getTanggalMulaiCicilan(a).localeCompare(getTanggalMulaiCicilan(b)))
    .forEach(loan => {
      getJadwalCicilan(loan, payments, hariIni).forEach(item => {
        if (sejak && item.jatuhTempo <= sejak) return;
        if (item.status === 'lunas_telat' || item.status === 'telat_dibayar') {
          rincian.push({
            loan, ke: item.ke, akhir: item.akhir, jatuhTempo: item.jatuhTempo, nominal: item.nominal,
            tanggalLunas: item.tanggalLunas, belum: false,
            hariTerlambat: daysBetween(item.jatuhTempo, item.tanggalLunas),
          });
        } else if (item.status === 'belum') {
          rincian.push({
            loan, ke: item.ke, akhir: item.akhir, jatuhTempo: item.jatuhTempo, nominal: item.nominal,
            tanggalLunas: '', belum: true, kurang: item.kurang,
            hariTerlambat: daysBetween(item.jatuhTempo, hariIni),
          });
        }
      });
    });
  return rincian;
};

export const getStatusKunci = ({ loans = [], payments = [], unlocks = [], settings = {}, wargaId, today = '' } = {}) => {
  const riwayatBuka = getRiwayatBukaKunci(unlocks, wargaId);
  const bukaTerakhir = riwayatBuka[0] || null;
  const rincian = getCicilanTelat(loans, payments, wargaId, { sejak: dateOnly(bukaTerakhir?.tanggal), today });
  const aktif = isKunciPinjamanAktif(settings);
  const batas = getBatasTelat(settings);
  return {
    aktif,
    batas,
    kali: rincian.length,
    terkunci: aktif && rincian.length >= batas,
    rincian,
    bukaTerakhir,
    riwayatBuka,
  };
};

// Warga yang terkunci (untuk label di daftar admin).
export const getWargaTerkunci = ({ loans = [], payments = [], unlocks = [], settings = {}, today = '' } = {}) => {
  const hasil = new Map();
  if (!isKunciPinjamanAktif(settings)) return hasil;
  const ids = new Set((loans || []).map(loan => loan?.warga_id).filter(Boolean));
  ids.forEach(wargaId => {
    const status = getStatusKunci({ loans, payments, unlocks, settings, wargaId, today });
    if (status.terkunci) hasil.set(wargaId, status);
  });
  return hasil;
};
