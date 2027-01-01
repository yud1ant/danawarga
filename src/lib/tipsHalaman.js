// Kartu tips singkat di halaman pengurus. Hanya tampilan: satu halaman satu tips, dan yang disebut hanya fitur yang menyala.
// Catatan "sudah ditutup" disimpan per akun di HP ini. Diuji: scripts/test-tips-halaman.mjs.
import { isIuranAktif } from './fiturKomunitas.js';

const kunci = (halaman, akun) => `dw_tips_${halaman}_${akun}`;
export const tipsDitutup = (halaman, akun) => { try { return localStorage.getItem(kunci(halaman, akun)) === '1'; } catch { return false; } };
export const tutupTips = (halaman, akun) => { try { localStorage.setItem(kunci(halaman, akun), '1'); } catch { /* muncul lagi nanti */ } };

export const tipsTransaksi = settings => [
  isIuranAktif(settings)
    ? ['📥', 'Warga bayar iuran: Dana Masuk, bisa beberapa bulan sekaligus']
    : ['📥', 'Ada uang masuk, misalnya sumbangan: Dana Masuk'],
  ['📤', 'Beli atau bayar sesuatu: Dana Keluar'],
  ['👆', 'Ketuk satu catatan untuk melihat rinciannya'],
];

export const tipsTunggakan = ({ isAdmin }) => [
  ['📥', 'Sudah bayar tapi belum dicatat: catat pembayarannya'],
  ...(isAdmin ? [
    ['📅', 'Warga baru: ketuk namanya di halaman Warga, lalu Atur iuran'],
    ['📒', 'Pindahan dari buku: Isi tunggakan dari buku lama'],
  ] : []),
  ['🔔', 'Memang belum bayar: Kirim Pengingat Iuran ke aplikasinya'],
];

export const tipsArisan = ({ bisaUndang }) => [
  ...(bisaUndang ? [['💬', 'Undang peserta lewat WhatsApp']] : []),
  ['👥', 'Kelola peserta, misalnya yang ikut 2 slot'],
  ['🎲', 'Coba animasi kocokan, hasilnya tidak disimpan'],
];
