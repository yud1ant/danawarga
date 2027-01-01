// Saweran (SQL 72): penggalangan dana untuk anggota yang sakit atau kena musibah. Bagian murni, tanpa server.
import { fmt, fmtDate } from '../utils.js';
const SITE_ORIGIN = 'https://danawarga.id';

export const KEPERLUAN = [['sakit', 'Sakit'], ['musibah', 'Musibah'], ['duka', 'Duka'], ['lainnya', 'Lainnya']];
export const namaKeperluan = id => KEPERLUAN.find(k => k[0] === id)?.[1] || 'Lainnya';

export const INFO_NOMINAL = 'Nominal tiap penyumbang hanya bisa dilihat pengurus (admin dan bendahara) dan penyumbangnya sendiri.';
// Dengan dua penyumbang, nominal yang satu bisa dihitung oleh yang lain dari totalnya.
export const MIN_NAMA = 3;

// Uang titipan, bukan kas umum: tidak ditawarkan di form kas lain, karena harus tercatat untuk siapa.
export const SAWERAN_FUND_ID = 'SAWERAN';
export const bukanTitipan = fund => fund?.id !== SAWERAN_FUND_ID;

export const urlSaweran = (tenant, id) => `${SITE_ORIGIN}/saweran?k=${encodeURIComponent(tenant)}&buka=${id}`;

export const cekFormSaweran = f => {
  if (!String(f?.untuk || '').trim()) return 'Isi saweran ini untuk siapa.';
  if (!KEPERLUAN.some(k => k[0] === f.keperluan)) return 'Pilih keperluannya.';
  return '';
};

export const persenSaweran = s => (Number(s?.target) > 0 ? Math.min(100, Math.floor((Number(s.terkumpul) || 0) * 100 / Number(s.target))) : null);

// Keterangan di bawah daftar nama: siapa yang tidak disebut, dan kenapa.
export const ketNama = s => {
  const n = Number(s?.penyumbang) || 0, tanpa = Number(s?.tanpa_nama) || 0;
  if (!n) return 'Belum ada yang ikut. Jadilah yang pertama.';
  if (n < MIN_NAMA) return `Nama penyumbang tampil setelah ada ${MIN_NAMA} orang.`;
  return tanpa ? `${tanpa} orang tidak ingin namanya ditampilkan.` : '';
};

export const teksBagikan = (s, { tenant, komunitas }) => [
  `*Saweran untuk ${s.untuk}* (${namaKeperluan(s.keperluan).toLowerCase()})`,
  s.cerita || null,
  '',
  Number(s.penyumbang) > 0 ? `Terkumpul ${fmt(s.terkumpul)} dari ${s.penyumbang} orang.` : null,
  s.batas ? `Ditunggu sampai ${fmtDate(s.batas)}.` : null,
  'Seikhlasnya, boleh berapa saja.',
  '',
  `Ikut lewat aplikasi DANAWARGA ${komunitas}:`.replace(/\s+:/, ':'),
  urlSaweran(tenant, s.id),
].filter(x => x !== null).join('\n');

// Notifikasi HP. Tanpa nominal dan tanpa alasan penolakan, karena layar kunci bisa dilihat orang lain.
export const KABAR_SAWERAN = {
  usulan: s => ({ title: 'Ada usulan saweran', body: `Untuk ${s.untuk}. Ketuk untuk memeriksa.` }),
  bukti: s => ({ title: 'Ada bukti saweran', body: `Saweran untuk ${s.untuk}. Ketuk untuk memeriksa.` }),
  setujui: s => ({ title: 'Saweran disetujui', body: `Saweran untuk ${s.untuk} sudah tampil ke semua anggota.` }),
  tolak: () => ({ title: 'Usulan saweran belum disetujui', body: 'Ketuk untuk melihat keterangan dari pengurus.' }),
  terima: s => ({ title: 'Sumbangan sudah dicatat', body: `Terima kasih sudah ikut saweran untuk ${s.untuk}.` }),
  tolak_bukti: () => ({ title: 'Bukti saweran perlu diperiksa', body: 'Ketuk untuk melihat keterangan dari pengurus.' }),
};
