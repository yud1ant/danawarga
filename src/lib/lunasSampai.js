// Pindahan dari buku/Excel: tempel nama (boleh dengan kolom "Lunas sampai") dan menghitung bulan mulai ditagih.
// Hanya hitungan: tidak membuat transaksi dan tidak mengubah saldo. Diuji: scripts/test-lunas-sampai.mjs.
import { IURAN_MULAI_KEY, getWargaIuranMulai, isIuranActiveForWarga, resolveIuranNominal } from '../utils.js';
import { kunciNama, pecahNama } from './namaPeserta.js';

const BULAN = [
  ['januari', 'jan', 'january'], ['februari', 'feb', 'pebruari', 'february'], ['maret', 'mar', 'mrt', 'march'], ['april', 'apr'],
  ['mei', 'may'], ['juni', 'jun', 'june'], ['juli', 'jul', 'july'], ['agustus', 'agu', 'ags', 'agt', 'agst', 'aug', 'august'],
  ['september', 'sep', 'sept'], ['oktober', 'okt', 'oct', 'october'], ['november', 'nov', 'nop', 'nopember'], ['desember', 'des', 'dec', 'december'],
];
const bulanDari = kata => BULAN.findIndex(b => b.includes(kata)) + 1;
const susun = (tahun, bulan) => {
  const t = Number(tahun) < 100 ? 2000 + Number(tahun) : Number(tahun);
  return t >= 2000 && t <= 2099 && bulan >= 1 && bulan <= 12 ? `${t}-${String(bulan).padStart(2, '0')}` : '';
};

// "Desember 2026", "Des-26", "12/2026", "2026-12", "31/12/2026" → '2026-12'. Tanpa tahun atau tidak terbaca → '' (tidak ditebak).
export const bacaBulan = nilai => {
  const s = String(nilai ?? '').toLowerCase().trim().replace(/\s+/g, ' ');
  let m = /^(?:\d{1,2}[ /.-])?([a-z]+)[ /.,'-]*(\d{4}|\d{2})$/.exec(s);
  if (m) return susun(m[2], bulanDari(m[1]));
  m = /^(\d{4})[/.-](\d{1,2})(?:[/.-]\d{1,2})?$/.exec(s);
  if (m) return susun(m[1], Number(m[2]));
  m = /^(?:\d{1,2}[/.-])?(\d{1,2})[/.-](\d{4})$/.exec(s);
  return m ? susun(m[2], Number(m[1])) : '';
};
const sepertiBulan = s => (String(s).toLowerCase().match(/[a-z]+/g) || []).some(k => bulanDari(k) > 0);

// Teks tempelan → { nama, dobel, lunas: Map(kunci nama → bulan), takTerbaca: Set(kunci nama) }.
// Kolom dari Excel dipisah tab. Tanpa tab, sama persis dengan tempel nama arisan.
export const pecahTempel = teks => {
  const lunas = new Map(); const takTerbaca = new Set();
  const isi = String(teks || '').replace(/\r/g, '');
  if (!isi.includes('\t')) return { ...pecahNama(isi), lunas, takTerbaca };
  const baris = [];
  let kolomLunas = -1; // dari baris judul; kalau ada, hanya kolom itu yang dibaca sebagai bulan
  isi.split('\n').forEach(b => {
    const sel = b.split('\t').map(x => x.trim());
    const i = sel.findIndex(x => /\p{L}/u.test(x));
    if (i < 0) return;
    if (sel.some(x => /^nama( warga| lengkap)?$/i.test(x))) { kolomLunas = sel.findIndex(x => /lunas/i.test(x)); return; }
    const nama = sel[i].replace(/[,;]/g, ' ');
    const k = kunciNama(pecahNama(nama).nama[0]);
    if (!k) return;
    baris.push(nama);
    const sisa = (kolomLunas >= 0 ? [sel[kolomLunas]] : sel.slice(i + 1)).filter(Boolean);
    const bulan = sisa.map(bacaBulan).find(Boolean);
    if (bulan) lunas.set(k, bulan);
    else if (kolomLunas >= 0 ? sisa.length : sisa.some(sepertiBulan)) takTerbaca.add(k);
  });
  return { ...pecahNama(baris.join('\n')), lunas, takTerbaca };
};

export const geser = (ym, n) => {
  const [y, m] = ym.split('-').map(Number);
  const i = y * 12 + m - 1 + n;
  return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`;
};
export const mulaiKomunitas = settings => (/^\d{4}-(0[1-9]|1[0-2])$/.test(String(settings?.iuran_mulai || '')) ? settings.iuran_mulai : '2025-01');

// Warga yang memang ditagih iuran biasa. Anggota keluarga yang ikut kepalanya tidak ditampilkan.
export const wargaDitagih = ({ wargaList = [], settings = {}, familyGroups = [] }) => {
  const iuran = (settings?.jenis_iuran || []).filter(j => j && !j.arisan_id && !j.is_arisan);
  return (wargaList || [])
    .filter(w => w && w.aktif !== false && !w.is_sub_account && !['pending', 'pending_join', 'rejected', 'ditolak'].includes(w.status)
      && (w.roles || ['warga']).includes('warga')
      && iuran.some(j => isIuranActiveForWarga(w, j, familyGroups) && Number(resolveIuranNominal(w, j)) > 0))
    .sort((a, b) => String(a.nama).localeCompare(String(b.nama), 'id-ID'));
};

// Isian awal yang sudah pernah diatur: warga yang mulai ditagih lebih lambat dari komunitas.
export const lunasTersimpan = (daftar, settings) => Object.fromEntries(daftar
  .filter(w => getWargaIuranMulai(w) > mulaiKomunitas(settings)).map(w => [w.id, geser(getWargaIuranMulai(w), -1)]));

// lunasOf: id → 'YYYY-MM'. Yang lunasnya lebih lama dari mulai komunitas tetap ditagih dari mulai komunitas (tunggakannya di buku lama).
// bolehGeser: iuran belum pernah dibayar di sini, jadi bulan mulai komunitas boleh ikut maju, supaya warga yang menyusul tidak ditagih bulan yang sudah lunas di buku.
export const rencanaLunas = ({ daftar, settings, umum, lunasOf, bolehGeser = false }) => {
  const awal = mulaiKomunitas(settings);
  const lantai = geser(awal, -1);
  const mulaiOf = w => { const m = geser(lunasOf(w.id), 1); return m > awal ? m : awal; };
  const kandidat = [geser(umum, 1), ...daftar.map(mulaiOf)].sort()[0];
  const komunitas = bolehGeser && kandidat > awal ? kandidat : awal;
  const ubah = daftar.flatMap(w => {
    const mulai = mulaiOf(w) > komunitas ? mulaiOf(w) : '';
    const lama = getWargaIuranMulai(w);
    if (mulai === lama || (!mulai && lama <= komunitas)) return [];
    const iuran = { ...(w.iuran || {}) };
    if (mulai) iuran[IURAN_MULAI_KEY] = mulai; else delete iuran[IURAN_MULAI_KEY];
    return [{ id: w.id, iuran }];
  });
  const hitung = cek => daftar.filter(w => cek(lunasOf(w.id))).length;
  return {
    komunitas: komunitas === awal ? '' : komunitas,
    ubah,
    sama: hitung(l => l === umum),
    dimuka: hitung(l => l > umum),
    belum: hitung(l => l < umum && l >= lantai),
    bukuLama: hitung(l => l < lantai && l < umum),
  };
};
