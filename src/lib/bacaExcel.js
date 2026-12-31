// Membaca isi berkas .xlsx tanpa pustaka tambahan (pasangan excelSederhana.js). Hasilnya nilai sel saja: angka tetap
// number, selain itu teks. Rumus tidak dijalankan, yang dipakai hasil terakhir yang disimpan Excel.
const BATAS_ISI = 60 * 1024 * 1024;

const DASAR_PANJANG = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const EKSTRA_PANJANG = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const DASAR_JARAK = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
const EKSTRA_JARAK = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
const URUTAN = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

const pohon = panjang => {
  const jumlah = new Uint16Array(16); const simbol = [];
  panjang.forEach(p => { jumlah[p] += 1; });
  jumlah[0] = 0;
  for (let p = 1; p < 16; p += 1) panjang.forEach((q, s) => { if (q === p) simbol.push(s); });
  return { jumlah, simbol };
};
const TETAP = [
  pohon(Array.from({ length: 288 }, (_, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8))),
  pohon(Array(30).fill(5)),
];

// Pembuka kompresi "deflate" (RFC 1951). Ditulis sendiri karena DecompressionStream belum ada di HP lama.
export const bukaDeflate = (masuk, ukuran) => {
  if (ukuran > BATAS_ISI) throw new Error('isi terlalu besar');
  const keluar = new Uint8Array(ukuran);
  let baca = 0; let tulis = 0; let simpan = 0; let sisa = 0;
  const bit = n => {
    while (sisa < n) {
      if (baca >= masuk.length) throw new Error('berkas terpotong');
      simpan |= masuk[baca] << sisa; baca += 1; sisa += 8;
    }
    const v = simpan & ((1 << n) - 1);
    simpan >>>= n; sisa -= n;
    return v;
  };
  const ambil = ({ jumlah, simbol }) => {
    let kode = 0; let awal = 0; let posisi = 0;
    for (let p = 1; p < 16; p += 1) {
      kode |= bit(1);
      const n = jumlah[p];
      if (kode - n < awal) return simbol[posisi + (kode - awal)];
      posisi += n; awal = (awal + n) << 1; kode <<= 1;
    }
    throw new Error('kode rusak');
  };
  for (let akhir = 0; !akhir;) {
    akhir = bit(1);
    const jenis = bit(2);
    if (jenis === 3) throw new Error('blok rusak');
    if (jenis === 0) {
      simpan = 0; sisa = 0;
      const n = masuk[baca] | (masuk[baca + 1] << 8);
      baca += 4;
      if (!(baca + n <= masuk.length) || tulis + n > ukuran) throw new Error('berkas terpotong');
      keluar.set(masuk.subarray(baca, baca + n), tulis);
      baca += n; tulis += n;
      continue;
    }
    let [huruf, jarak] = TETAP;
    if (jenis === 2) {
      const nHuruf = bit(5) + 257; const nJarak = bit(5) + 1; const nKode = bit(4) + 4;
      const panjangKode = Array(19).fill(0);
      for (let i = 0; i < nKode; i += 1) panjangKode[URUTAN[i]] = bit(3);
      const kode = pohon(panjangKode); const panjang = [];
      while (panjang.length < nHuruf + nJarak) {
        const s = ambil(kode);
        if (s < 16) panjang.push(s);
        else {
          const ulang = s === 16 ? 3 + bit(2) : s === 17 ? 3 + bit(3) : 11 + bit(7);
          const nilai = s === 16 ? panjang[panjang.length - 1] : 0;
          for (let i = 0; i < ulang; i += 1) panjang.push(nilai);
        }
      }
      huruf = pohon(panjang.slice(0, nHuruf)); jarak = pohon(panjang.slice(nHuruf, nHuruf + nJarak));
    }
    for (let s = ambil(huruf); s !== 256; s = ambil(huruf)) {
      if (s < 256) {
        if (tulis >= ukuran) throw new Error('ukuran tidak cocok');
        keluar[tulis] = s; tulis += 1;
      } else {
        const n = DASAR_PANJANG[s - 257] + bit(EKSTRA_PANJANG[s - 257]);
        const j = ambil(jarak); const mundur = DASAR_JARAK[j] + bit(EKSTRA_JARAK[j]);
        if (mundur > tulis || !(tulis + n <= ukuran)) throw new Error('ukuran tidak cocok');
        for (let i = 0; i < n; i += 1, tulis += 1) keluar[tulis] = keluar[tulis - mundur];
      }
    }
  }
  if (tulis !== ukuran) throw new Error('ukuran tidak cocok');
  return keluar;
};

// Daftar isi zip: nama → fungsi pembuka teksnya.
const bukaZip = b => {
  const d = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let ujung = b.length - 22;
  while (ujung >= 0 && d.getUint32(ujung, true) !== 0x06054b50) ujung -= 1;
  if (ujung < 0) throw new Error('bukan zip');
  const isi = new Map();
  let p = d.getUint32(ujung + 16, true);
  for (let i = d.getUint16(ujung + 10, true); i > 0; i -= 1) {
    if (d.getUint32(p, true) !== 0x02014b50) throw new Error('daftar isi rusak');
    const cara = d.getUint16(p + 10, true); const padat = d.getUint32(p + 20, true); const ukuran = d.getUint32(p + 24, true);
    const nNama = d.getUint16(p + 28, true); const lokal = d.getUint32(p + 42, true);
    const nama = new TextDecoder().decode(b.subarray(p + 46, p + 46 + nNama));
    isi.set(nama.replace(/^\//, ''), () => {
      const awal = lokal + 30 + d.getUint16(lokal + 26, true) + d.getUint16(lokal + 28, true);
      const data = b.subarray(awal, awal + padat);
      if (cara !== 0 && cara !== 8) throw new Error('kompresi tidak dikenal');
      // Awalan nama (mis. <x:row>) dibuang supaya berkas dari aplikasi selain Excel ikut terbaca.
      return new TextDecoder().decode(cara ? bukaDeflate(data, ukuran) : data).replace(/<(\/?)[\w.-]+:(?=[\w-]+[\s/>])/g, '<$1');
    });
    p += 46 + nNama + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
  }
  return isi;
};

const HURUF = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const teksXml = s => s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (semua, hex, des, nama) => (
  hex ? String.fromCodePoint(parseInt(hex, 16)) : des ? String.fromCodePoint(Number(des)) : HURUF[nama] ?? semua));
const atribut = (s, nama) => { const m = new RegExp(`(?:^|\\s)${nama}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(s); return m ? teksXml(m[1] ?? m[2]) : ''; };
const gabungTeks = s => [...s.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').matchAll(/<t\b[^>]*?(?:\/>|>([\s\S]*?)<\/t>)/g)].map(m => teksXml(m[1] || '')).join('');
const nomorKolom = ref => [...ref.replace(/[^A-Z]/gi, '').toUpperCase()].reduce((n, h) => n * 26 + h.charCodeAt(0) - 64, 0) - 1;

const bacaLembar = (xml, kamus) => [...xml.matchAll(/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)].map(([, isi = '']) => {
  const baris = []; let berikut = 0;
  for (const [, atr, dalam = ''] of isi.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
    const ref = atribut(atr, 'r'); const k = ref ? nomorKolom(ref) : berikut;
    berikut = k + 1;
    if (k < 0 || k > 200) continue;
    const jenis = atribut(atr, 't');
    const v = teksXml(/<v\b[^>]*>([\s\S]*?)<\/v>/.exec(dalam)?.[1] ?? '');
    if (jenis === 's') baris[k] = kamus[Number(v)] ?? '';
    else if (jenis === 'inlineStr') baris[k] = gabungTeks(dalam);
    else if (jenis === 'str' || jenis === 'd') baris[k] = v;
    else if (jenis === 'b' || jenis === 'e' || v === '') baris[k] = '';
    else baris[k] = Number.isFinite(Number(v)) ? Number(v) : v;
  }
  return Array.from(baris, x => x ?? '');
});

export const adalahXlsx = b => b[0] === 0x50 && b[1] === 0x4b;
// Excel lama (.xls) dan Excel yang dikunci password memakai bungkus yang sama.
export const adalahExcelLama = b => b[0] === 0xd0 && b[1] === 0xcf && b[2] === 0x11 && b[3] === 0xe0;

// → { lembar: [{ nama, baris }], sejak1904 }
export const bacaExcel = b => {
  const isi = bukaZip(b);
  const buka = nama => isi.get(nama)?.() ?? '';
  const buku = buka('xl/workbook.xml');
  if (!buku) throw new Error('bukan Excel');
  const tujuan = new Map([...buka('xl/_rels/workbook.xml.rels').matchAll(/<Relationship\b([^>]*)>/g)]
    .map(([, a]) => [atribut(a, 'Id'), atribut(a, 'Target')]));
  const kamus = [...buka('xl/sharedStrings.xml').matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g)].map(m => gabungTeks(m[1] || ''));
  const lembar = [...buku.matchAll(/<sheet\b([^>]*)>/g)].map(([, a]) => {
    const t = tujuan.get(atribut(a, 'r:id') || atribut(a, '[\\w]+:id')) || '';
    const berkas = t.startsWith('/') ? t.slice(1) : `xl/${t}`;
    return isi.has(berkas) ? { nama: atribut(a, 'name'), baris: bacaLembar(buka(berkas), kamus) } : null;
  }).filter(Boolean);
  return { lembar, sejak1904: /^(1|true)$/.test(atribut(/<workbookPr\b([^>]*)>/.exec(buku)?.[1] || '', 'date1904')) };
};
