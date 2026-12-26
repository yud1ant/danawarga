// IndexNow: hanya halaman publik yang berubah yang dikirim, dan kegagalannya tidak menggagalkan pemasangan.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HOST, KUNCI, bacaSitemap, bolehDikirim, halamanBerubah, kirimIndexNow, sitemapLive } from './indexnow.mjs';

assert.match(KUNCI, /^[a-zA-Z0-9-]{8,128}$/);
assert.equal(readFileSync(`public/${KUNCI}.txt`, 'utf8'), KUNCI, 'isi berkas kunci harus persis sama');

const xml = readFileSync('public/sitemap.xml', 'utf8');
const semua = bacaSitemap(xml);
assert.equal(semua.size, xml.match(/<url>/g).length, 'semua halaman sitemap terbaca');

assert.deepEqual(halamanBerubah(xml, xml), []);
assert.deepEqual(halamanBerubah('', xml), [], 'tanpa pembanding tidak mengirim semuanya');
assert.deepEqual(halamanBerubah('<!doctype html><title>x</title>', xml), []);
const beranda = `https://${HOST}/`;
const satu = [...semua.keys()].find((u) => u !== beranda && bolehDikirim(u));
const lama = xml
  .replace(`<loc>${beranda}</loc>\n    <lastmod>${semua.get(beranda)}`, `<loc>${beranda}</loc>\n    <lastmod>2020-01-01`)
  .replace(new RegExp(`<url>\\s*<loc>${satu}</loc>[\\s\\S]*?</url>`), '');
assert.deepEqual(halamanBerubah(lama, xml).sort(), [beranda, satu].sort(), 'satu berubah, satu baru');

for (const p of ['bukti/abc', 'tamu/abc', 'tamu', 'join?kode=x', 'login/', 'panduan/?a=1']) assert.ok(!bolehDikirim(beranda + p), p);
assert.ok(!bolehDikirim('https://contoh.com/') && !bolehDikirim('bukan alamat'));
assert.ok(bolehDikirim(`${beranda}aplikasi-lapor-tamu-rt/`));

const kiriman = [];
const palsu = (status) => async (url, opsi) => { kiriman.push({ url, ...opsi }); return new Response('', { status }); };
assert.match(await kirimIndexNow([beranda, beranda, satu, `${beranda}bukti/abc`], palsu(202)), /2 halaman dikirim \(202\)/);
assert.equal(kiriman[0].url, 'https://api.indexnow.org/indexnow');
assert.deepEqual(JSON.parse(kiriman[0].body), { host: HOST, key: KUNCI, urlList: [beranda, satu] });
assert.match(await kirimIndexNow([], palsu(200)), /tidak ada halaman/);
assert.equal(kiriman.length, 1, 'daftar kosong tidak mengirim');
assert.match(await kirimIndexNow([beranda], palsu(403)), /DITOLAK 403/);
assert.match(await kirimIndexNow([beranda], async () => { throw new Error('putus'); }), /gagal menghubungi/);
assert.equal(await sitemapLive(async () => { throw new Error('putus'); }), '');
assert.equal(await sitemapLive(palsu(500)), '');

const pasang = readFileSync('scripts/pasang-firebase.mjs', 'utf8');
assert.ok(pasang.indexOf('await sitemapLive()') < pasang.indexOf('/releases?versionName='), 'pembanding diambil sebelum rilis');
assert.ok(pasang.indexOf('await kirimIndexNow(') > pasang.indexOf('masih menampilkan build'), 'dikirim sesudah rilis terbukti tampil');
console.log(`OK: IndexNow (${semua.size} halaman di sitemap)`);
