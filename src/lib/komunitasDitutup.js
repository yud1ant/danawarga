import { perluDisapa } from './sapaPendaftar.js';

// Komunitas yang dinonaktifkan superadmin (SQL 52). Di sini hanya untuk tampilan: bila server belum
// menjawab, dipakai jawaban terakhir di HP ini; penolakan pencatatan tetap dilakukan server.
const KUNCI = 'dw_komunitas_ditutup';
const terakhirCek = new Map();

export const ditutupTersimpan = () => {
  try {
    const isi = JSON.parse(localStorage.getItem(KUNCI) || '{}');
    return isi && typeof isi === 'object' && !Array.isArray(isi) ? isi : {};
  } catch { return {}; }
};

// Gabungkan jawaban server: yang ditanyakan tetapi tidak disebut berarti terbuka.
export const gabungDitutup = (lama, ids, jawaban) => {
  if (jawaban?.ok !== true || !jawaban.ditutup || typeof jawaban.ditutup !== 'object') return lama;
  const baru = { ...lama };
  ids.forEach(id => {
    if (Object.hasOwn(jawaban.ditutup, id)) baru[id] = String(jawaban.ditutup[id] || '');
    else delete baru[id];
  });
  return baru;
};

// Mengembalikan { [tenantId]: alasan } untuk komunitas yang ditutup.
export async function cekKomunitasDitutup(ids, { umurMaksMs = 0 } = {}) {
  const perlu = [...new Set((ids || []).filter(id => id && id !== 'default' && id !== 'local'))]
    .filter(id => Date.now() - (terakhirCek.get(id) || -Infinity) >= umurMaksMs);
  if (!perlu.length) return ditutupTersimpan();
  const { komunitasDitutup } = await import('./passwordAuth');
  const jawaban = await komunitasDitutup(perlu).catch(() => null);
  const hasil = gabungDitutup(ditutupTersimpan(), perlu, jawaban);
  if (jawaban?.ok === true) {
    perlu.forEach(id => terakhirCek.set(id, Date.now()));
    try { localStorage.setItem(KUNCI, JSON.stringify(hasil)); } catch { /* penyimpanan penuh: cek lagi nanti */ }
  }
  return hasil;
}

// ── Halaman Tenant superadmin ──
const HARI = 86400000;
export const HARI_DIAM = 30;
const umurHari = (iso, kini) => (iso ? (kini - Date.parse(iso)) / HARI : Infinity);

export const SARINGAN = {
  semua: { label: 'Semua', cocok: () => true },
  kosong: { label: 'Belum ada transaksi', cocok: t => !t.nonaktif && !Number(t.txn_total) },
  diam: { label: `Diam ${HARI_DIAM} hari lebih`, cocok: (t, kini) => !t.nonaktif && Number(t.txn_total) > 0 && umurHari(t.txn_terakhir, kini) > HARI_DIAM },
  sapa: { label: 'Perlu disapa', cocok: perluDisapa },
  nonaktif: { label: 'Dinonaktifkan', cocok: t => !!t.nonaktif },
};

export const masihDipakai = (t, kini = Date.now()) => umurHari(t.txn_terakhir, kini) <= HARI_DIAM;
export const baruDaftar = (t, kini = Date.now()) => umurHari(t.created_at, kini) <= HARI_DIAM;
export const bisaDipilih = t => !t.nonaktif && !t.dilindungi;
// "Pilih semua" melewati yang masih bertransaksi atau baru daftar; keduanya hanya bisa dicentang sendiri.
export const ikutPilihSemua = (t, kini = Date.now()) => bisaDipilih(t) && !masihDipakai(t, kini) && !baruDaftar(t, kini);

export const gabungStatus = (tenants, info) => (tenants || []).map(t => ({
  ...t,
  nonaktif: info?.ditutup?.[t.id] || null,
  dilindungi: !!info?.dilindungi?.includes(t.id),
}));
