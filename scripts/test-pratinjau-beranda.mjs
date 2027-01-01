// Pratinjau link beranda (WA) punya kalimat sendiri; judul, deskripsi, dan H1 untuk Google tidak ikut berubah.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SEO_PAGES } from '../src/seo/seoCatalog.js';

const baca = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const b = SEO_PAGES.find(p => p.path === '/');
assert.equal(b.shareTitle, 'DANAWARGA');
assert.equal(b.shareDescription, 'Aplikasi Digital RT/RW, Gratis. Keuangan lengkap, data warga, surat dan administrasi lainnya.');
assert.equal(b.title, 'Aplikasi Iuran Warga RT/RW Gratis: Bendahara Kas & Laporan');
assert.equal(b.h1, 'Kelola dana warga tanpa ribet, tanpa biaya.');
assert.deepEqual(SEO_PAGES.filter(p => p.shareTitle).map(p => p.path), ['/'], 'halaman lain memakai judulnya sendiri');
const html = baca('index.html');
const isi = nama => html.match(new RegExp(`<meta (?:property|name)="${nama}" content="([^"]*)"`))[1];
for (const t of ['og', 'twitter']) assert.deepEqual([isi(`${t}:title`), isi(`${t}:description`)], [b.shareTitle, b.shareDescription]);
assert.deepEqual([isi('og:image'), isi('twitter:image'), b.shareImage], Array(3).fill('https://danawarga.id/og-beranda.jpg'));
assert.ok(readFileSync(new URL('../public/og-beranda.jpg', import.meta.url)).length < 300000, 'WhatsApp butuh gambar ringan');
assert.equal(isi('description'), b.description);
assert.match(html, /<title>Aplikasi Iuran Warga RT\/RW Gratis: Bendahara Kas &amp; Laporan<\/title>/);
// Prerender menimpa tag saat dibangun, jadi harus memakai kalimat yang sama.
assert.equal(baca('scripts/prerender-seo.mjs').match(/page\.shareTitle \|\| page\.title/g).length, 2);
console.log('OK test-pratinjau-beranda');
