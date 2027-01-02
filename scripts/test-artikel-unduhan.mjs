// Artikel dengan unduhan: berkas & gambar ada, rute terpasang, angka contoh cocok,
// dan isi halaman lama ikut masuk ke HTML statis.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { SEO_PAGES, buildArticleGraph, gambarArtikel, getSeoPage } from '../src/seo/seoCatalog.js';
import { ARTIKEL_UNDUHAN } from '../src/seo/artikelUnduhan.js';
import { ARTIKEL_DATA_WARGA_LANJUTAN } from '../src/seo/artikelDataWargaLanjutan.js';
import { ARTIKEL_SURAT } from '../src/seo/artikelSurat.js';
import { HALAMAN_LAMA, ambilIsiHalamanLama } from './isi-halaman-lama.mjs';

const app = readFileSync('src/App.jsx', 'utf8');
const pilar = readFileSync('src/pages/SeoPillarPages.jsx', 'utf8');
assert.equal(new Set(SEO_PAGES.map(p => p.path)).size, SEO_PAGES.length, 'alamat halaman ganda');
assert.equal(ARTIKEL_UNDUHAN.length, 5);

let berkas = 0;
for (const p of SEO_PAGES) {
  const unduhan = [p.unduhan, ...(p.sections || []).map(s => s.unduhan)].filter(Boolean).flatMap(u => u.berkas);
  for (const b of unduhan) {
    const isi = readFileSync(`public${b.path}`);
    assert.equal(isi.subarray(0, 2).toString(), 'PK', `${b.path} bukan berkas Office`);
    berkas++;
  }
  for (const g of gambarArtikel(p)) {
    assert.ok(existsSync(`public${g.path}`), g.path);
    assert.ok(statSync(`public${g.path}`).size < 120_000, `${g.path} terlalu besar`);
    assert.ok(g.alt && g.keterangan && g.lebar && g.tinggi, g.path);
  }
  if (p.type !== 'article') continue;
  // /surat dipakai bersama menu Surat: pengunjung yang belum login mendapat artikelnya lewat `publik`.
  assert.ok(app.includes(`path="${p.path}"`) || app.includes(`'${p.path}': <Seo`), `rute ${p.path}`);
  // Setiap artikel berasal dari katalog (SeoPillarPages) atau terdaftar sebagai halaman lama.
  assert.ok(pilar.includes(`path="${p.path}"`) !== (p.path in HALAMAN_LAMA), `sumber isi ${p.path}`);
}
assert.ok(berkas >= 10);

const rp = teks => Number(String(teks).replace(/\D/g, '') || 0);
const karang = getSeoPage('/buku-kas-karang-taruna').comparisonTable.rows;
const jumlah = (rows, k) => rows.reduce((t, r) => t + rp(r[k]), 0);
assert.equal(jumlah(karang.slice(0, -2), 1), rp(karang.at(-2)[1]));
assert.equal(jumlah(karang.slice(0, -2), 2), rp(karang.at(-2)[2]));
assert.equal(rp(karang.at(-2)[1]) - rp(karang.at(-2)[2]), rp(karang.at(-1)[1]));
let saldo = 0;
const kelas = getSeoPage('/buku-kas-kelas').comparisonTable.rows;
kelas.slice(0, -1).forEach((r, i) => {
  saldo = i ? saldo + rp(r[1]) - rp(r[2]) : rp(r[3]);
  assert.equal(saldo, rp(r[3]), r[0]);
});
assert.deepEqual([jumlah(kelas.slice(0, -1), 1), jumlah(kelas.slice(0, -1), 2), saldo], kelas.at(-1).slice(1).map(rp));

// Kas himpunan: saldo berjalan dan jumlahnya cocok dengan narasi (36 dari 40 orang x Rp25.000).
const himpunan = getSeoPage('/aplikasi-iuran-kas-kelas-gratis').sections.find(s => s.tabel).tabel.rows;
himpunan.slice(0, -1).forEach((r, i) => {
  saldo = i ? saldo + rp(r[1]) - rp(r[2]) : rp(r[3]);
  assert.equal(saldo, rp(r[3]), r[0]);
});
assert.deepEqual([jumlah(himpunan.slice(0, -1), 1), jumlah(himpunan.slice(0, -1), 2), saldo], himpunan.at(-1).slice(1).map(rp));
assert.equal(rp(himpunan[1][1]), 36 * 25_000);

// Kas & Bank: rumus selisih benar, dan tarik tunai tidak mengubah total.
const [cocok, gerak] = getSeoPage('/cara-mencocokkan-kas-tunai-dan-bank').sections.filter(s => s.tabel).map(s => s.tabel.rows.map(r => r.slice(1).map(rp)));
const [catat, pinjam, harus, tunai, bank, ada, beda] = cocok.map(r => r[0]);
assert.deepEqual([catat - pinjam, tunai + bank, harus - ada], [harus, ada, beda]);
const perubahan = [[0, 0], [300, 0], [0, 700], [1000, -1000], [-750, 0]];
gerak.forEach(([t, b, total], i) => {
  assert.equal(t + b, total);
  if (i) assert.deepEqual([t - gerak[i - 1][0], b - gerak[i - 1][1]], perubahan[i]);
});

// Kas masjid: buku kas berjalan benar, dan laporan Jumat (1-7 Jan) cocok dengan buku kasnya.
const masjid = getSeoPage('/aplikasi-kas-masjid-gratis').sections.filter(s => s.tabel).map(s => s.tabel.rows);
saldo = rp(masjid[0][0][4]);
masjid[0].slice(1, -1).forEach(r => { saldo += rp(r[2]) - rp(r[3]); assert.equal(saldo, rp(r[4]), r[0]); });
assert.deepEqual([jumlah(masjid[0].slice(0, -1), 2), jumlah(masjid[0].slice(0, -1), 3), saldo], masjid[0].at(-1).slice(2).map(rp));
const pekan = masjid[0].slice(1, 5);
for (const r of masjid[1]) {
  assert.equal(rp(r[1]) + rp(r[2]) - rp(r[3]), rp(r[4]), r[0]);
  const isiDana = pekan.filter(x => r[0] === 'Jumlah' || x[1] === r[0]);
  assert.deepEqual([jumlah(isiDana, 2), jumlah(isiDana, 3)], [rp(r[2]), rp(r[3])], r[0]);
}
for (const k of [1, 2, 3, 4]) assert.equal(jumlah(masjid[1].slice(0, -1), k), rp(masjid[1].at(-1)[k]));
assert.equal(rp(masjid[1].at(-1)[1]), rp(masjid[0][0][4]));

// Patungan kurban & lelang amal: angka contoh sama dengan rumus aplikasinya.
const [kurban, lelang] = getSeoPage('/aplikasi-manajemen-masjid-gratis').sections.filter(s => s.tabel).map(s => s.tabel.rows);
for (const r of kurban) assert.equal(rp(r[1]) / rp(r[2]) + rp(r[3]), rp(r[4]), r[0]);
for (const r of lelang.slice(0, -1)) assert.equal(rp(r[1]) * rp(r[2]), rp(r[3]), r[0]);
assert.equal(jumlah(lelang.slice(0, -1), 3), rp(lelang.at(-1)[3]));

// Buku kas RT: saldo berjalan benar dan narasi laporannya cocok.
const [, bukuRt] = getSeoPage('/buku-kas-rt-excel').sections.filter(s => s.tabel).map(s => s.tabel.rows);
saldo = rp(bukuRt[0][3]);
bukuRt.slice(1, -1).forEach(r => { saldo += rp(r[1]) - rp(r[2]); assert.equal(saldo, rp(r[3]), r[0]); });
assert.deepEqual([jumlah(bukuRt.slice(0, -1), 1), jumlah(bukuRt.slice(0, -1), 2), saldo], bukuRt.at(-1).slice(1).map(rp));
assert.deepEqual([32 * 50_000, 4 * 2 * 50_000, 1_305_000 + 4_000_000], [rp(bukuRt[1][1]), rp(bukuRt[3][1]), saldo]);

// IPL perumahan: jumlah biaya, dana cadangan 10%, bagi rata, dan bagi menurut luas cocok.
const [, ipl, bagi] = getSeoPage('/panduan/ipl-perumahan').sections.filter(s => s.tabel).map(s => s.tabel.rows);
const totalIpl = rp(ipl.at(-1)[1]);
assert.equal(jumlah(ipl.slice(0, -1), 1), totalIpl);
assert.equal(jumlah(ipl.slice(0, -2), 1) / 10, rp(ipl.at(-2)[1]));
assert.deepEqual(bagi[0].slice(1).map(rp), [totalIpl / 120, totalIpl / 120]);
assert.deepEqual(bagi[1].slice(1).map(rp), [72 * 2500, 120 * 2500]);
assert.equal(80 * rp(bagi[1][1]) + 40 * rp(bagi[1][2]), totalIpl);

assert.match(buildArticleGraph(getSeoPage('/contoh-kartu-iuran-rt'))['@graph'][0].image[0], /contoh-kartu-iuran-bulanan-rt\.webp$/);

const isi = await ambilIsiHalamanLama();
assert.equal(isi.size, Object.keys(HALAMAN_LAMA).length);
for (const [path, html] of isi) {
  const kata = html.replace(/<[^>]+>/g, ' ').trim().split(/\s+/).length;
  assert.ok(kata > 250, `${path} hanya ${kata} kata`);
}
// Arisan PKK: hitungan slot cocok, dan jam pada susunan acara bersambung selama 90 menit.
const pkk = getSeoPage('/panduan/arisan-pkk');
const [, arisan, acara] = pkk.sections.filter(s => s.tabel).map(s => s.tabel.rows);
const [setor, pot, terima, lama] = arisan.map(r => r.slice(1).map(x => rp(x)));
[1, 2].forEach((menang, i) => assert.deepEqual([setor[i] * 26, pot[i] / menang, 26 / menang], [pot[i], terima[i], lama[i]]));
const jam = acara.map(r => r[0].split(' - ').map(x => Number(x.slice(0, 2)) * 60 + Number(x.slice(3))));
jam.slice(1).forEach((j, i) => assert.equal(j[0], jam[i][1], acara[i + 1][1]));
assert.equal(jam.at(-1)[1] - jam[0][0], 90);
for (const p of SEO_PAGES) {
  for (const s of (p.sections || []).filter(s => s.tautan)) assert.ok(getSeoPage(s.tautan[1]), `${p.path}: ${s.tautan[1]}`);
  for (const r of p.related || []) assert.ok(getSeoPage(r), `${p.path}: ${r}`);
}
// Kapan beralih: judul pas, hitungan simpan pinjam cocok, bergambar, dan saling tertaut dengan dua panduan cara pindah.
const kapan = getSeoPage('/kapan-waktu-tepat-beralih-ke-danawarga');
assert.ok(kapan.title.length <= 60 && kapan.description.length <= 160, `${kapan.title.length}/${kapan.description.length}`);
const pindahSp = kapan.sections.find(s => s.heading === 'Memindahkan Simpan Pinjam').tabel.rows.map(r => rp(r[1]));
assert.deepEqual([pindahSp[0] - pindahSp[1], pindahSp[3] - pindahSp[2]], [pindahSp[2], pindahSp[4]]);
assert.equal(gambarArtikel(kapan).length, 6);
for (const p of ['/cara-pindah-catatan-manual-ke-digital', '/panduan-migrasi-excel-ke-danawarga']) {
  assert.ok(kapan.related.includes(p) && getSeoPage(p).related.includes(kapan.path), p);
}
assert.doesNotMatch(JSON.stringify(kapan), /dompet|csv|amanah|assalam/i);
// Klaster data warga: tiap halaman punya judul sendiri, dan format Excel hanya diunduh dari panduannya.
const kluster = ['/aplikasi-pendataan-warga-gratis', '/aplikasi-data-warga-rt-digital', '/panduan/data-warga-rt-excel'].map(getSeoPage);
assert.deepEqual(kluster.map(p => /gratis/i.test(p.title) && /aplikasi data warga rt gratis/i.test(p.title)), [true, false, false]);
assert.deepEqual(kluster.map(p => Boolean(p.unduhan)), [false, false, true]);
for (const p of kluster) assert.ok(p.title.length <= 60 && p.description.length <= 160, `${p.path} ${p.title.length}/${p.description.length}`);
// Klaster surat: judul pas di hasil pencarian, contoh nomor mengikuti bulan romawi, dan jumlah template cocok dengan aplikasi.
assert.equal(ARTIKEL_SURAT.length, 7);
for (const p of ARTIKEL_SURAT) assert.ok(p.title.length <= 60 && p.description.length <= 160, `${p.path} ${p.title.length}/${p.description.length}`);
assert.equal(getSeoPage('/surat').sections.find(s => s.tabel).tabel.rows.length, (readFileSync('src/lib/surat/siapPakai.js', 'utf8').match(/\basal: '/g) || []).length);
assert.equal(new Set(ARTIKEL_SURAT.map(p => p.title)).size, 7);
getSeoPage('/contoh-nomor-surat-rt').sections.filter(s => s.tabel)[1].tabel.rows.forEach(([, kode, nomor], i) => assert.match(nomor, new RegExp(`^00${i + 1}/${kode}/RT\\.05-RW\\.02/(I|II)/2027$`)));
assert.match(app, /'\/surat': <SeoSuratPage \/>/);
assert.ok(pkk.sections.some(s => s.tautan?.[1] === '/aplikasi-kocok-arisan-online'));
// Lanjutan klaster data warga: judul pas, tidak merebut kata kunci halaman lama, dan angka contohnya cocok.
assert.equal(ARTIKEL_DATA_WARGA_LANJUTAN.length, 5);
for (const p of ARTIKEL_DATA_WARGA_LANJUTAN) {
  assert.ok(p.title.length <= 60 && p.description.length <= 160, `${p.path} ${p.title.length}/${p.description.length}`);
  assert.doesNotMatch(p.title, /^aplikasi (data|pendataan) warga|aplikasi data warga rt gratis|format data warga/i);
  assert.ok(gambarArtikel(p).length >= 3, p.path);
  assert.ok(kluster.some(k => k.related.includes(p.path)), `belum ditautkan dari halaman lama: ${p.path}`);
  assert.doesNotMatch(JSON.stringify(p), /dompet|csv|amanah|assalam|100% aman|__/i);
}
// Setiap artikel lanjutan menaut ke halaman utama aplikasi data warga, di isi dan di Artikel Terkait.
for (const p of ARTIKEL_DATA_WARGA_LANJUTAN) {
  assert.ok(p.related.includes('/aplikasi-pendataan-warga-gratis'), `${p.path} related`);
  assert.ok(p.sections.some(s => s.tautan?.[1] === '/aplikasi-pendataan-warga-gratis') || p.faqs.some(f => f[2]?.path === '/aplikasi-pendataan-warga-gratis'), `${p.path} isi`);
}
// Halaman fitur data warga memberi tahu mesin pencari bahwa ini aplikasi, dan berandanya menyebut data warga.
for (const p of ['/aplikasi-pendataan-warga-gratis', '/aplikasi-data-warga-rt-digital', '/aplikasi-data-penduduk-rt-rw', '/rekomendasi-aplikasi-data-warga-rt']) {
  const graf = buildArticleGraph(getSeoPage(p))['@graph'];
  const app2 = graf.find(x => x['@type'] === 'SoftwareApplication');
  assert.ok(app2 && graf[0].about['@id'] === app2['@id'] && app2.offers.price === '0' && app2.featureList.some(f => /data warga/i.test(f)), p);
}
assert.ok(!buildArticleGraph(getSeoPage('/buku-kas-rt-excel'))['@graph'].some(x => x['@type'] === 'SoftwareApplication'));
assert.match(getSeoPage('/').tldr, /aplikasi data warga RT gratis/);
// "Tanpa batas KK, sampai 30 orang per keluarga" harus cocok dengan aturan server.
assert.match(readFileSync('supabase/sql/supabase-data-warga-58-install.sql', 'utf8'), /NOT BETWEEN 1 AND 30 THEN/);
const [, rekapRw, biaya] = getSeoPage('/aplikasi-data-penduduk-rt-rw').sections.filter(s => s.tabel).map(s => s.tabel.rows);
for (const k of [1, 2, 3, 4]) assert.equal(jumlah(rekapRw.slice(0, -1), k), rp(rekapRw.at(-1)[k]));
assert.deepEqual([rp(biaya[1][1]), rp(biaya[0][1]) * rp(biaya[1][1]), rp(biaya[2][1]) * 12], [rp(rekapRw.at(-1)[1]), rp(biaya[2][1]), rp(biaya[3][1])]);

console.log(`OK: ${ARTIKEL_UNDUHAN.length} artikel baru, ${berkas} tautan unduhan, ${isi.size} halaman lama terbaca penuh`);
