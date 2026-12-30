// Pindah dari buku lama (kartu "Mulai di sini"). Hanya hitungan untuk tampilan dan isian awal:
// tidak membuat transaksi dan tidak mengubah saldo. Diuji: scripts/test-pindah-buku.mjs.
import { localDateStr } from '../utils.js';

const tanggalSah = value => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return false;
  const [y, m, d] = value.split('-').map(Number);
  return localDateStr(new Date(y, m - 1, d)) === value;
};

// Hari terakhir yang masih dicatat di buku lama: sehari sebelum mulai di aplikasi.
export const batasBuku = mulai => {
  if (!tanggalSah(mulai)) return '';
  const [y, m, d] = mulai.split('-').map(Number);
  return localDateStr(new Date(y, m - 1, d - 1));
};

export const pilihanMulai = (kini = new Date()) => {
  const hariIni = localDateStr(kini);
  const awalBulan = n => localDateStr(new Date(kini.getFullYear(), kini.getMonth() + n, 1));
  return [...new Set([hariIni, awalBulan(0), awalBulan(1)])];
};

// Paling jauh setahun ke depan, supaya salah ketik tahun ketahuan.
export const mulaiSah = (mulai, kini = new Date()) => tanggalSah(mulai) && mulai >= '2000-01-01'
  && mulai <= localDateStr(new Date(kini.getFullYear() + 1, kini.getMonth(), kini.getDate()));

// Status tiap kas: 'isi' (saldo awal tercatat), 'nol', 'tunggu' (belum tahu), atau '' (belum dijawab).
// Kas simpan pinjam diisi per nama warga, jadi tidak ikut dihitung.
// "Dana Lain-Lain" dibuat otomatis oleh aplikasi: boleh kosong selama ada kas lain.
export const kasBolehKosong = (id, daftar = []) => id === 'LL' && daftar.some(f => !['LL', 'SP'].includes(f.id));

export const ringkasKas = (daftar = [], saldoAwal = new Map(), status = {}) => {
  const wajib = f => f.id !== 'SP' && (!kasBolehKosong(f.id, daftar) || saldoAwal.has(f.id) || status?.[f.id] === 'tunggu');
  const kas = daftar.filter(wajib).map(f => ({
    id: f.id, nama: f.nama || f.id, status: saldoAwal.has(f.id) ? 'isi' : status?.[f.id] || '',
  }));
  const belum = kas.filter(k => k.status !== 'isi' && k.status !== 'nol');
  return {
    kas,
    belum,
    lengkap: kas.length > 0 && belum.length === 0,
    ditunda: belum.length > 0 && belum.every(k => k.status === 'tunggu'),
    total: kas.reduce((n, k) => n + (saldoAwal.get(k.id) || 0), 0),
  };
};

// Bandingkan uang yang dihitung (tunai + rekening) dengan jumlah saldo awal.
export const cocokkanUang = ({ tunai = '', bank = '' } = {}, { total = 0, lengkap = false } = {}) => {
  if (tunai === '' && bank === '') return null;
  const uang = (Number(tunai) || 0) + (Number(bank) || 0);
  const selisih = uang - total;
  return { uang, selisih, hasil: selisih === 0 && lengkap ? 'cocok' : lengkap ? 'beda' : selisih < 0 ? 'lebih' : 'sisa' };
};
