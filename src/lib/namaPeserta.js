// Membaca daftar nama yang ditempel dan mencari nama yang mungkin orangnya sama.
// Hanya memberi saran: penggabungan selalu dijawab admin. Diuji: scripts/test-onboarding-arisan.mjs.
const SAPAAN = new Set(['bu', 'ibu', 'pak', 'bapak', 'bpk', 'mbak', 'mba', 'mas', 'kak', 'hj', 'haji', 'hajjah', 'h', 'ny', 'nyonya', 'tn', 'tuan', 'sdr', 'sdri', 'dr', 'drs', 'dra', 'ust', 'ustadz', 'ustadzah', 'ustad']);
export const BATAS_NAMA = 200;

const kata = nama => String(nama || '').toLowerCase().normalize('NFKD').replace(/['’`.]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter(Boolean);
export const kunciNama = nama => kata(nama).join(' ');
const inti = nama => {
  const semua = kata(nama);
  const isi = semua.filter(k => !SAPAAN.has(k));
  return isi.length ? isi : semua;
};

// Beda paling banyak satu huruf (Suryani / Suriani), hanya untuk kata yang cukup panjang.
const hampirSama = (a, b) => {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i += 1;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
};

// "Bu Ani" mirip "Ani Suryani": semua kata nama yang lebih pendek ada di nama yang lebih panjang.
export const mirip = (a, b) => {
  const [x, y] = [inti(a), inti(b)].sort((p, q) => p.length - q.length);
  return x.length > 0 && x.every(k => y.some(l => hampirSama(k, l)));
};
export const namaMirip = (nama, daftar) => (daftar || []).filter(w => mirip(nama, w?.nama))
  .sort((a, b) => (kunciNama(b.nama) === kunciNama(nama)) - (kunciNama(a.nama) === kunciNama(nama)) || String(a.nama).localeCompare(String(b.nama), 'id-ID'));

// Satu baris satu nama. Nomor urut, tanda, dan emoji dari pesan WhatsApp dibuang.
export const pecahNama = teks => {
  const isi = String(teks || '').replace(/\r/g, '');
  const baris = isi.trim().includes('\n') ? isi.split('\n') : isi.split(/[,;\n]/);
  const nama = [];
  const dobel = [];
  const ada = new Set();
  for (const b of baris) {
    const n = b.replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').replace(/[*_~]/g, '')
      .replace(/^[\s\p{P}\p{S}]*(?:\d{1,3}\s*[.)\-:]?\s*(?=\D))?[\s\p{P}\p{S}]*/u, '')
      .replace(/[\s\p{Extended_Pictographic}\ufe0f,;:\-✓✔]+$/u, '').replace(/\s+/g, ' ').slice(0, 100).trim();
    const k = kunciNama(n);
    if (!/\p{L}/u.test(n) || !k) continue;
    if (ada.has(k)) { if (!dobel.includes(n)) dobel.push(n); } else { ada.add(k); nama.push(n); }
  }
  return { nama, dobel };
};
