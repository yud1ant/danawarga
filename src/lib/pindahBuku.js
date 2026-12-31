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

// Bulan yang ditawarkan untuk beralih dari buku lama: 12 bulan ke belakang, bulan ini, dan 6 bulan ke depan.
export const bulanPindahBuku = (kini = new Date()) => Array.from({ length: 19 }, (_, i) => (
  localDateStr(new Date(kini.getFullYear(), kini.getMonth() + i - 12, 1)).slice(0, 7)));

// Bulan yang sedang berjalan: kasnya beralih hari ini (saldo buku sampai kemarin), supaya transaksi sejak tanggal 1 tidak
// perlu dicatat ulang. Iurannya tetap per bulan. Bulan lain mulai tanggal 1.
export const tanggalPindah = (bulan, kini = new Date()) => {
  if (!bulan) return '';
  const hariIni = localDateStr(kini);
  return bulan === hariIni.slice(0, 7) ? hariIni : `${bulan}-01`;
};

// Paling jauh setahun ke depan, supaya salah ketik tahun ketahuan.
export const mulaiSah = (mulai, kini = new Date()) => tanggalSah(mulai) && mulai >= '2000-01-01'
  && mulai <= localDateStr(new Date(kini.getFullYear() + 1, kini.getMonth(), kini.getDate()));

// Status tiap kas: 'isi' (saldo awal tercatat), 'nol', 'tunggu' (belum tahu), atau '' (belum dijawab).
// Kas simpan pinjam diisi per nama warga, jadi tidak ikut dihitung.
// "Dana Lain-Lain" dibuat otomatis oleh aplikasi: boleh kosong selama ada kas lain.
// Komunitas tanpa iuran memakainya sebagai kas utama, jadi di sana tetap harus dijawab.
export const kasBolehKosong = (id, daftar = []) => id === 'LL' && !daftar.some(f => f.id === 'LL' && f.utama)
  && daftar.some(f => !['LL', 'SP'].includes(f.id));

// Komunitas tanpa iuran: kas "Dana Iuran ..." bawaan yang belum pernah terpakai tidak ditawarkan, karena uang masuk
// biasa tercatat di Dana Lain-Lain. Kas yang sudah berisi atau punya transaksi selalu tetap tampil.
export const kasTanpaIuran = (daftar = [], txns = []) => {
  const iuranKosong = f => (f.id === 'DANA_IURAN1' || /^dana iuran/i.test(String(f.nama || '').trim()))
    && Number(f.saldo || 0) === 0 && !txns.some(t => t?.dana === f.id);
  if (!daftar.some(f => f.id === 'LL')) return daftar;
  const sisa = daftar.filter(f => !iuranKosong(f));
  const iuranTerpakai = sisa.some(f => f.id === 'DANA_IURAN1' || /^dana iuran/i.test(String(f.nama || '').trim()));
  if (iuranTerpakai) return sisa;
  return [{ ...sisa.find(f => f.id === 'LL'), utama: true }, ...sisa.filter(f => f.id !== 'LL')];
};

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

// Bagian uang yang belum disebut tempatnya. Kosong bila isiannya melebihi total, supaya kelihatan salah.
export const sisaUang = (total, isi) => (Number(isi) > total ? '' : String(total - Number(isi)));
export const tempatSah = (total, { tunai = '', bank = '' } = {}) => tunai !== '' && bank !== ''
  && Number(tunai) >= 0 && Number(bank) >= 0 && Number(tunai) + Number(bank) === total;
