// Alat kocok arisan gratis di halaman publik (tanpa login). Semua hanya di HP pemakai, tidak ada yang dikirim ke server.
export const MAKS_NAMA = 100;
export const PUTAR_RODA_MS = 7000;
const KUNCI = 'kocok_arisan_gratis';

// Satu baris satu nama. Nomor urut dan tanda daftar dari WA dibuang. Koma hanya dianggap pemisah bila semuanya
// ditulis dalam satu baris, supaya gelar seperti "Siti, S.Pd" tidak terbelah.
export function bacaNama(teks) {
  const isi = String(teks || '').trim();
  const potongan = isi.includes('\n') ? isi.split(/\r?\n/) : isi.split(/[,;]/);
  const hitung = new Map();
  return potongan
    .map(s => s.replace(/^\s*(?:\d{1,3}\s*[.)-]\s*|[-*•]\s*)/, '').replace(/\s+/g, ' ').trim().slice(0, 40))
    .filter(Boolean)
    .map(nama => {
      const kunci = nama.toLowerCase();
      const slot = (hitung.get(kunci) || 0) + 1;
      hitung.set(kunci, slot);
      return { id: `${kunci}#${slot}`, nama, slot };
    })
    .map(p => ({ ...p, totalSlot: hitung.get(p.nama.toLowerCase()) }));
}
export const labelNama = p => (p.totalSlot > 1 ? `${p.nama} (slot ${p.slot})` : p.nama);
export const sisaNama = (peserta, menang) => peserta.filter(p => !menang.some(m => m.id === p.id));

// Acak rata: setiap nama punya peluang yang sama. Angka di ujung yang membuat peluang tidak rata dibuang.
export function acakIndeks(jumlah, ambil = () => globalThis.crypto.getRandomValues(new Uint32Array(1))[0]) {
  if (!(jumlah > 0)) return -1;
  const batas = Math.floor(2 ** 32 / jumlah) * jumlah;
  let angka = ambil();
  while (angka >= batas) angka = ambil();
  return angka % jumlah;
}

// Derajat putaran supaya jarum di atas menunjuk ke irisan pemenang. geser: -0.4..0.4 dari tengah irisan.
export const sudutRoda = (indeks, jumlah, putaran, geser = 0) => 360 * putaran - (indeks + 0.5 + geser) * (360 / jumlah);

export const pesanMenang = (menang, tautan) => [
  '*Hasil Kocok Arisan*',
  ...menang.map((m, i) => `${i + 1}. ${m.label} (${m.tanggal})`),
  '',
  `Mau kocok arisan juga? Gratis, tanpa login: ${tautan}`,
].join('\n');

export function muatKocok() {
  try {
    const d = JSON.parse(localStorage.getItem(KUNCI) || 'null');
    if (d && typeof d.teks === 'string' && Array.isArray(d.menang)) return { teks: d.teks, menang: d.menang.filter(m => m?.id && m?.label), cara: d.cara === 'roda' ? 'roda' : 'botol' };
  } catch { /* penyimpanan ditolak: mulai kosong */ }
  return { teks: '', menang: [], cara: 'botol' };
}
export function simpanKocok(data) {
  try {
    if (!data.teks && !data.menang.length) localStorage.removeItem(KUNCI);
    else localStorage.setItem(KUNCI, JSON.stringify(data));
  } catch { /* penyimpanan penuh: alat tetap jalan */ }
}
