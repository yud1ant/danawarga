// Pindahan dari buku/Excel: tempel nama (boleh dengan kolom "Lunas sampai") dan menghitung bulan mulai ditagih.
// Hanya hitungan: tidak membuat transaksi dan tidak mengubah saldo. Diuji: scripts/test-lunas-sampai.mjs.
import { IURAN_MULAI_KEY, getJenisIuranMulai, getTunggakanLama, getWargaIuranMulai, isIuranActiveForWarga, resolveIuranNominal } from '../utils.js';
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

export const BATAS_MUNDUR = 24; // bulan
export const rentang = (dari, sampai) => { const h = []; for (let b = dari; b <= sampai && h.length < 240; b = geser(b, 1)) h.push(b); return h; };
export const kunciLepas = (id, jenisId, bulan) => `${id}|${jenisId}|${bulan}`;

// Iuran biasa (bukan arisan) yang ditagih ke warga ini.
const iuranWarga = (w, settings, familyGroups) => (settings?.jenis_iuran || []).filter(j => j && !j.arisan_id && !j.is_arisan
  && isIuranActiveForWarga(w, j, familyGroups) && Number(resolveIuranNominal(w, j)) > 0);

// Warga yang memang ditagih iuran biasa. Anggota keluarga yang ikut kepalanya tidak ditampilkan.
export const wargaDitagih = ({ wargaList = [], settings = {}, familyGroups = [] }) => (wargaList || [])
  .filter(w => w && w.aktif !== false && !w.is_sub_account && !['pending', 'pending_join', 'rejected', 'ditolak'].includes(w.status)
    && (w.roles || ['warga']).includes('warga') && iuranWarga(w, settings, familyGroups).length > 0)
  .sort((a, b) => String(a.nama).localeCompare(String(b.nama), 'id-ID'));

// Isian yang sudah tersimpan: { lunas: { id: bulan }, lepas: [kunci] }. lepas = bulan di antaranya yang tidak menunggak.
export const isianTersimpan = ({ daftar, settings, familyGroups = [] }) => {
  const awal = mulaiKomunitas(settings);
  const lunas = {}; const lepas = [];
  daftar.forEach(w => {
    const mulai = getWargaIuranMulai(w) > awal ? getWargaIuranMulai(w) : awal;
    const jenis = iuranWarga(w, settings, familyGroups);
    const tertua = jenis.flatMap(j => getTunggakanLama(w, j)).filter(m => m < mulai).sort()[0];
    if (!tertua) { if (mulai > awal) lunas[w.id] = geser(mulai, -1); return; }
    lunas[w.id] = geser(tertua, -1);
    jenis.forEach(j => rentang(tertua, geser(mulai, -1)).forEach(m => { if (!getTunggakanLama(w, j).includes(m)) lepas.push(kunciLepas(w.id, j.id, m)); }));
  });
  return { lunas, lepas };
};

// lunasOf: id → 'YYYY-MM'. lepas: Set kunciLepas, bulan yang tidak dimasukkan (sudah dibayar, atau tetap di buku lama).
// utuh: id yang belum diubah di layar, bulan mulainya sendiri dipertahankan.
// bolehGeser: iuran belum pernah dibayar di sini, jadi bulan mulai komunitas ikut maju, supaya warga yang menyusul tidak ditagih
// bulan yang sudah lunas di buku. Tagihan yang tertinggal pindah menjadi tunggakan per warga, tidak hilang.
export const rencanaLunas = ({ daftar, settings, familyGroups = [], umum, lunasOf, lepas = new Set(), utuh = () => false, bolehGeser = false }) => {
  const awal = mulaiKomunitas(settings);
  const komunitas = bolehGeser && geser(umum, 1) > awal ? geser(umum, 1) : awal;
  const batas = geser(komunitas, -BATAS_MUNDUR);
  const ubah = []; const rincian = new Map();
  daftar.forEach(w => {
    const sesudah = geser(lunasOf(w.id), 1);
    const punya = getWargaIuranMulai(w);
    let mulai = sesudah > komunitas ? sesudah : komunitas;
    if (utuh(w.id) && punya > mulai) mulai = punya;
    const bulan = rentang(sesudah > batas ? sesudah : batas, geser(komunitas, -1));
    const jenis = iuranWarga(w, settings, familyGroups).map(j => ({
      id: j.id, nama: j.nama, dana: j.fund_id, nominal: Number(resolveIuranNominal(w, j)),
      bulan: bulan.filter(m => m >= getJenisIuranMulai(w, j)).map(m => ({ m, lepas: lepas.has(kunciLepas(w.id, j.id, m)) })),
      // Bulan sesudah mulai komunitas ditagih dengan cara biasa, tidak perlu ditandai.
      biasa: rentang(mulai, umum).filter(m => m >= getJenisIuranMulai(w, j)),
    }));
    rincian.set(w.id, jenis);

    const iuran = { ...(w.iuran || {}) };
    if (mulai > komunitas) iuran[IURAN_MULAI_KEY] = mulai;
    else if (punya > komunitas) delete iuran[IURAN_MULAI_KEY];
    (settings?.jenis_iuran || []).forEach(j => {
      if (!j?.id) return;
      const lama = (jenis.find(x => x.id === j.id)?.bulan || []).filter(b => !b.lepas).map(b => b.m);
      if (lama.length) { iuran[j.id] = { ...(iuran[j.id] || {}), lama }; return; }
      if (!iuran[j.id]?.lama) return;
      const { lama: _lama, ...sisa } = iuran[j.id];
      void _lama;
      if (Object.keys(sisa).length) iuran[j.id] = sisa; else delete iuran[j.id];
    });
    if (JSON.stringify(iuran) !== JSON.stringify(w.iuran || {})) ubah.push({ id: w.id, iuran });
  });
  return { komunitas: komunitas === awal ? '' : komunitas, ubah, rincian };
};

// Rupiah yang masih menunggak satu orang, tanpa bulan yang sudah dibayar di aplikasi. sudah: (dana, bulan) → true bila sudah.
export const totalTunggak = (jenis = [], sudah = () => false) => jenis.reduce((t, j) => t + j.nominal
  * [...j.bulan.filter(b => !b.lepas).map(b => b.m), ...j.biasa].filter(m => !sudah(j.dana, m)).length, 0);
