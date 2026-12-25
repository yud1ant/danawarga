// Aturan pengajuan pinjaman (Setting → Aturan pinjaman). Hanya pengecekan saat MENGAJUKAN pinjaman
// baru: tidak mengubah pinjaman berjalan, saldo, atau transaksi. Nilai kosong/0 = tidak dibatasi.
import { addDays } from './tunggakanPinjaman.js';

const num = v => Math.max(0, Math.floor(Number(v) || 0));

export const isPenjaminWajib = settings => settings?.pinjaman_wajib_penjamin !== false;

// Batas atas pinjaman: plafon rupiah dan/atau N kali saldo tabungan (yang lebih kecil).
export function plafonPinjaman(settings, saldoTabungan = 0) {
  const plafon = num(settings?.pinjaman_plafon);
  const kali = Math.max(0, Number(settings?.pinjaman_plafon_kali_tabungan) || 0);
  const batas = [];
  if (plafon > 0) batas.push({ nilai: plafon, sumber: 'plafon' });
  if (kali > 0) batas.push({ nilai: Math.floor(kali * Math.max(0, Number(saldoTabungan) || 0)), sumber: 'tabungan', kali });
  if (!batas.length) return null;
  return batas.reduce((a, b) => (b.nilai < a.nilai ? b : a));
}

// Pesan penolakan (string) atau null bila jumlah boleh diajukan.
export function cekJumlahPinjaman(jumlah, settings, { saldoTabungan = 0, fmt = v => `Rp ${v}` } = {}) {
  const n = num(jumlah);
  if (n <= 0) return null;
  const minimal = num(settings?.pinjaman_minimal);
  if (minimal > 0 && n < minimal) return `Pinjaman minimal ${fmt(minimal)}.`;
  const kelipatan = num(settings?.pinjaman_kelipatan);
  if (kelipatan > 0 && n % kelipatan !== 0) return `Jumlah pinjaman harus kelipatan ${fmt(kelipatan)}.`;
  const plafon = plafonPinjaman(settings, saldoTabungan);
  if (plafon && n > plafon.nilai) {
    return plafon.sumber === 'tabungan'
      ? `Pinjaman maksimal ${plafon.kali}× saldo tabungan, yaitu ${fmt(plafon.nilai)}.`
      : `Pinjaman maksimal ${fmt(plafon.nilai)}.`;
  }
  return null;
}

// Pinjaman "Sekaligus" khusus jangka pendek; yang lebih lama memakai Cicilan.
export const MAKS_HARI_SEKALIGUS = 30;

export const batasSekaligus = (tanggal) => addDays(tanggal, MAKS_HARI_SEKALIGUS);

// '' = boleh. Selain itu: pesan untuk pengisi form.
export const cekTargetSekaligus = ({ jenis_pelunasan, tanggal, tgl_lunas } = {}) => (
  jenis_pelunasan === 'sekaligus' && tanggal && tgl_lunas && tgl_lunas > batasSekaligus(tanggal)
    ? `Pinjaman sekaligus maksimal ${MAKS_HARI_SEKALIGUS} hari. Kalau perlu lebih lama, pilih Cicilan.`
    : ''
);

// Ubah skema pinjaman yang sudah berjalan menjadi sekali lunas: dihitung dari hari perubahan.
export const cekTargetUbahSkema = ({ jenis_pelunasan, tgl_lunas } = {}, hariIni) => {
  if (jenis_pelunasan === 'angsur') return '';
  if (!tgl_lunas) return 'Masukkan target pelunasan.';
  if (tgl_lunas < hariIni) return 'Target pelunasan sudah lewat. Pilih mulai hari ini.';
  return tgl_lunas > batasSekaligus(hariIni)
    ? `Sekali lunas maksimal ${MAKS_HARI_SEKALIGUS} hari dari hari ini. Kalau perlu lebih lama, pilih Diangsur.`
    : '';
};
