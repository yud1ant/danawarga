// Halaman /panduan/ harus memuat setiap artikel tepat satu kali (footer tidak lagi menautkannya).
import assert from 'node:assert/strict';
import { daftarPanduan } from '../src/seo/panduan.js';
import { SEO_PAGES, getSeoPage } from '../src/seo/seoCatalog.js';

const artikel = SEO_PAGES.filter(p => p.type === 'article').map(p => p.path).sort();
const kelompok = daftarPanduan();
const tampil = kelompok.flatMap(k => k.isi.map(p => p.path));
assert.deepEqual([...tampil].sort(), artikel);
assert.equal(new Set(tampil).size, tampil.length);
assert.ok(!kelompok.some(k => k.id === 'lainnya'), 'ada artikel yang belum dikelompokkan');
assert.equal(new Set(kelompok.map(k => k.id)).size, kelompok.length);

// Artikel baru yang belum dikelompokkan tetap muncul.
const baru = daftarPanduan([...SEO_PAGES, { path: '/artikel-baru', type: 'article', title: 'Baru' }]);
assert.deepEqual(baru.at(-1).isi.map(p => p.path), ['/artikel-baru']);
assert.ok(getSeoPage('/panduan')?.daftarPanduan);
for (const p of SEO_PAGES) for (const r of p.related || []) assert.ok(getSeoPage(r), `${p.path} -> ${r}`);
console.log(`OK: ${tampil.length} artikel dalam ${kelompok.length} kelompok`);
