// Menyusun surat ke halaman A4 (satuan titik, 595 x 842). Hasilnya dipakai pratinjau di layar dan PDF sekaligus,
// jadi yang dilihat admin sama dengan yang dicetak. Lebar huruf mengikuti Times bawaan PDF.
const HALAMAN = { l: 595, t: 842, tepi: 62, atas: 46, bawah: 50 };
const L = [250, 333, 408, 500, 500, 833, 778, 180, 333, 333, 500, 564, 250, 333, 250, 278, 500, 500, 500, 500, 500, 500, 500, 500, 500, 500, 278, 278, 564, 564, 564, 444, 921, 722, 667, 667, 722, 611, 556, 722, 722, 333, 389, 722, 611, 889, 722, 722, 556, 722, 667, 556, 611, 722, 722, 944, 722, 722, 611, 333, 278, 333, 469, 500, 333, 444, 500, 444, 500, 444, 333, 500, 500, 278, 278, 500, 278, 778, 500, 500, 500, 500, 333, 389, 278, 500, 500, 722, 500, 500, 444, 480, 200, 480, 541];
const B = [250, 333, 555, 500, 500, 1000, 833, 278, 333, 333, 500, 570, 250, 333, 250, 278, 500, 500, 500, 500, 500, 500, 500, 500, 500, 500, 333, 333, 570, 570, 570, 500, 930, 722, 667, 722, 722, 667, 611, 778, 778, 389, 500, 778, 667, 944, 722, 778, 611, 778, 722, 556, 667, 722, 722, 1000, 722, 722, 667, 333, 278, 333, 581, 500, 333, 500, 556, 444, 556, 444, 333, 500, 556, 278, 333, 556, 278, 833, 556, 500, 556, 556, 444, 389, 333, 556, 500, 722, 500, 500, 444, 394, 220, 394, 520];

// Hanya huruf yang ada di huruf bawaan PDF; yang lain disederhanakan.
const GANTI = { '‘': "'", '’': "'", '“': '"', '”': '"', '–': '-', '—': '-', '…': '...', '\u00a0': ' ', '\t': ' ', '✓': 'V', '✔': 'V', '•': '-' };
export const bersih = s => String(s ?? '').replace(/[‘’“”–—…\u00a0\t✓✔•]/g, c => GANTI[c]).normalize('NFKD').replace(/[^\n\x20-\x7e]/g, '');
export const lebar = (s, ukuran, tebal) => { let n = 0; for (const c of s) n += (tebal ? B : L)[c.charCodeAt(0) - 32] || 500; return (n * ukuran) / 1000; };

const TITIK = '.'.repeat(30);
// "RT {{rt}}, x" -> potongan [{t, isi}] ; isi = true bila berasal dari kolom.
const isiTeks = (teks, nilai) => String(teks || '').split(/(\{\{\w+\}\})/).filter(Boolean).map(p => {
  const id = p.match(/^\{\{(\w+)\}\}$/)?.[1];
  if (!id) return { t: bersih(p), isi: false };
  const v = bersih(nilai[id]).trim();
  return { t: v || TITIK, isi: true };
});
// Potongan -> kata. Satu kata bisa terdiri dari beberapa potongan, misalnya "{{kota}},".
const jadiKata = potongan => {
  const kata = [[]];
  potongan.forEach(({ t, isi }) => t.split(/( +)/).forEach(x => {
    if (!x) return;
    if (/^ +$/.test(x)) { if (kata.at(-1).length) kata.push([]); } else kata.at(-1).push({ t: x, isi });
  }));
  return kata.filter(x => x.length);
};
const lebarKata = (kata, u, tebal) => kata.reduce((n, p) => n + lebar(p.t, u, tebal), 0);
// Kata yang lebih panjang dari barisnya dipotong supaya tidak keluar kertas.
const potongPanjang = (kata, maks, u, tebal) => kata.flatMap(k => {
  if (lebarKata(k, u, tebal) <= maks) return [k];
  const hasil = [[]]; let n = 0;
  k.forEach(p => { for (const c of p.t) {
    const w = lebar(c, u, tebal);
    if (n + w > maks) { hasil.push([]); n = 0; }
    const akhir = hasil.at(-1).at(-1);
    if (akhir && akhir.isi === p.isi) akhir.t += c; else hasil.at(-1).push({ t: c, isi: p.isi });
    n += w;
  } });
  return hasil;
});
const bungkus = (kata, maks, u, tebal) => {
  const spasi = lebar(' ', u, tebal), baris = [];
  let kini = [], n = 0;
  potongPanjang(kata, maks, u, tebal).forEach(k => {
    const w = lebarKata(k, u, tebal);
    if (kini.length && n + spasi + w > maks) { baris.push({ kata: kini, n }); kini = []; n = 0; }
    n += (kini.length ? spasi : 0) + w; kini.push(k);
  });
  if (kini.length) baris.push({ kata: kini, n });
  return baris;
};

// Ketua RT berhalangan: tanda tangannya menjadi "a.n. Ketua RT", lalu jabatan dan nama yang mewakili.
const diwakili = (ttd, kop) => (!kop.atas_nama || !kop.wakil_nama?.trim() ? ttd : ttd.map(x => {
  const baris = x.atas.split('\n'), i = baris.findIndex(b => /ketua\s+(RT|rukun tetangga)/i.test(b));
  if (i < 0 && !x.nama.includes('{{ketua_rt}}')) return x;
  const n = i < 0 ? baris.length - 1 : i;
  return { ...x, atas: [...baris.slice(0, n), /^\s*a\.?\s?n\b/i.test(baris[n]) ? baris[n] : `a.n. ${baris[n]}`, '{{wakil_jabatan}}', ...baris.slice(n + 1)].join('\n'), nama: '{{wakil_nama}}' };
}));

function coba({ template: asli, kop, nilai: isian }, u) {
  const t = { ...asli, ttd: diwakili(asli.ttd, kop) }, nilai = { ...isian, wakil_nama: kop.wakil_nama || '', wakil_jabatan: kop.wakil_jabatan || 'Sekretaris' };
  const halaman = [[]], kiri = HALAMAN.tepi, kanan = HALAMAN.l - HALAMAN.tepi, isiLebar = kanan - kiri, jarak = u * 1.42;
  let y = HALAMAN.atas;
  const taruh = x => halaman.at(-1).push(x);
  const muat = tinggi => { if (y + tinggi > HALAMAN.t - HALAMAN.bawah && halaman.at(-1).length) { halaman.push([]); y = HALAMAN.atas; } };
  // Satu baris: kata-kata ditaruh satu per satu; `renggang` = tambahan spasi untuk rata kiri-kanan.
  const tulis = (kata, x, dasar, uk, tebal, renggang = 0) => kata.forEach((k, i) => {
    if (i) x += lebar(' ', uk, tebal) + renggang;
    k.forEach(p => { const l = lebar(p.t, uk, tebal); taruh({ jenis: 'teks', x, y: dasar, l, t: p.t, u: uk, tebal, isi: p.isi }); x += l; });
  });
  const blok = (teks, { x = kiri, maks = isiLebar, uk = u, tebal = false, rata = 'kiri', garis = false, sumber = nilai } = {}) => String(teks || '').split('\n').forEach(alinea => {
    const jb = uk * 1.42, baris = bungkus(jadiKata(isiTeks(alinea, sumber)), maks, uk, tebal);
    if (!baris.length) { y += jb; return; }
    baris.forEach((b, i) => {
      muat(jb);
      const penuh = rata === 'penuh' && i < baris.length - 1 && b.kata.length > 1;
      const mulai = rata === 'tengah' ? x + (maks - b.n) / 2 : x;
      tulis(b.kata, mulai, y + uk, uk, tebal, penuh ? (maks - b.n) / (b.kata.length - 1) : 0);
      if (garis) taruh({ jenis: 'garis', x1: mulai, x2: mulai + b.n, y: y + uk + 2, tebal: 0.8 });
      y += jb;
    });
  });

  // Kop
  const atasKop = y, adaLogo = Boolean(kop.logo), sisi = adaLogo ? 66 : 0;
  // Baris kop yang ditulis huruf besar, isiannya ikut huruf besar.
  const besar = Object.fromEntries(Object.entries(nilai).map(([id, v]) => [id, String(v ?? '').toUpperCase()]));
  const barisKop = kop.baris.filter(b => b.teks.trim()).map(b => ({ ...b, sumber: /[a-z]/.test(b.teks.replace(/\{\{\w+\}\}/g, '')) ? nilai : besar }));
  const maksKop = isiLebar - 2 * sisi;
  // Huruf besar kop dikecilkan bersama-sama secukupnya supaya baris terpanjang tetap satu baris.
  const muatKop = uk => barisKop.filter(b => b.tebal).every(b => bungkus(jadiKata(isiTeks(b.teks, b.sumber)), maksKop, uk, true).length < 2);
  let ukKop = u + 2;
  while (ukKop > u - 1 && !muatKop(ukKop)) ukKop -= 0.5;
  barisKop.forEach(b => blok(b.teks, { sumber: b.sumber, x: kiri + sisi, maks: maksKop, uk: b.tebal ? ukKop : u - 1.5, tebal: b.tebal, rata: 'tengah' }));
  if (adaLogo) { taruh({ jenis: 'gambar', x: kiri, y: atasKop, l: 58, t: 58, src: kop.logo }); y = Math.max(y, atasKop + 58); }
  y += 5;
  taruh({ jenis: 'garis', x1: kiri, x2: kanan, y, tebal: 1.6 }); taruh({ jenis: 'garis', x1: kiri, x2: kanan, y: y + 2.8, tebal: 0.6 });
  y += u * 1.6;

  blok(t.judul, { uk: u + 2, tebal: true, rata: 'tengah', garis: true });
  y += 1.5;
  if (t.nomor.trim()) blok(t.nomor, { rata: 'tengah' });
  y += u * 0.9;

  t.isi.forEach(b => {
    if (b.jenis === 'paragraf') { blok(b.teks, { rata: 'penuh' }); y += u * 0.7; }
    if (b.jenis === 'subjudul') { muat(jarak * 3); y += u * 0.2; blok(b.teks, { tebal: true }); y += u * 0.2; }
    if (b.jenis === 'isian') {
      const lNo = b.bernomor ? 24 : 0, label = b.baris.map(x => jadiKata(isiTeks(x.label, nilai)));
      const lLabel = Math.min(isiLebar * 0.42, Math.max(120, ...label.map(k => k.reduce((n, w) => n + lebarKata(w, u), 0) + Math.max(0, k.length - 1) * lebar(' ', u)))) + 10;
      b.baris.forEach((x, i) => {
        const kl = bungkus(label[i], lLabel - 10, u), xIsi = kiri + lNo + lLabel, kv = bungkus(jadiKata(isiTeks(x.nilai, nilai)), kanan - xIsi - 9, u);
        for (let n = 0; n < Math.max(1, kl.length, kv.length); n++) {
          muat(jarak);
          if (!n) { if (lNo) tulis([[{ t: `${i + 1}.`, isi: false }]], kiri, y + u, u); tulis([[{ t: ':', isi: false }]], xIsi, y + u, u); }
          if (kl[n]) tulis(kl[n].kata, kiri + lNo, y + u, u);
          if (kv[n]) tulis(kv[n].kata, xIsi + 9, y + u, u);
          y += jarak;
        }
      });
      y += u * 0.7;
    }
    if (b.jenis === 'pilihan') {
      b.butir.filter(x => x.trim()).forEach(x => {
        muat(jarak);
        taruh({ jenis: 'kotak', x: kiri, y: y + u * 0.22, s: u * 0.8, centang: nilai[b.kolom] === x });
        blok(x, { x: kiri + u * 1.5, maks: isiLebar - u * 1.5 });
      });
      y += u * 0.7;
    }
  });

  // Tanda tangan: kiri dan kanan sebaris, yang di tengah di bawahnya. Garis namanya disejajarkan.
  const ruang = u * 5.4, kolomTtd = isiLebar * 0.46;
  const kelompok = [t.ttd.filter(x => x.posisi !== 'tengah'), ...t.ttd.filter(x => x.posisi === 'tengah').map(x => [x])].filter(g => g.length);
  kelompok.forEach(g => {
    const jumlah = x => x.atas.split('\n').length, terbanyak = Math.max(...g.map(jumlah));
    muat(terbanyak * jarak + ruang + jarak + u * 0.6);
    y += u * 0.6;
    const awal = y, hitung = { kiri: 0, kanan: 0, tengah: 0 };
    let akhir = y;
    g.forEach(x => {
      const xk = x.posisi === 'kanan' ? kanan - kolomTtd : x.posisi === 'kiri' ? kiri : kiri + (isiLebar - kolomTtd) / 2;
      const turun = hitung[x.posisi]++ * (terbanyak * jarak + ruang + jarak * 1.6);
      y = awal + turun + (terbanyak - jumlah(x)) * jarak;
      blok(x.atas, { x: xk, maks: kolomTtd, rata: 'tengah' });
      y = Math.max(y, awal + turun + terbanyak * jarak) + ruang - jarak;
      const nama = isiTeks(x.nama, nilai).map(p => p.t).join('').trim();
      if (nama && !nama.includes(TITIK)) blok(x.nama, { x: xk, maks: kolomTtd, tebal: true, rata: 'tengah', garis: true });
      else blok(`( ${TITIK} )`, { x: xk, maks: kolomTtd, rata: 'tengah' });
      akhir = Math.max(akhir, y);
    });
    y = akhir;
  });
  if (t.catatan.trim()) { y += u * 0.8; blok(t.catatan, { uk: u - 2 }); }
  return halaman;
}

// Dicoba muat satu halaman dengan huruf 12 sampai 10; kalau tetap tidak muat, dipecah ke halaman berikutnya.
export const susunSurat = bahan => {
  for (const u of [12, 11.5, 11, 10.5, 10]) { const h = coba(bahan, u); if (h.length === 1) return h; }
  return coba(bahan, 11);
};
export const UKURAN = HALAMAN;
