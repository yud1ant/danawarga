// Tautan video tutorial: satu alamat playlist, ada di menu semua peran, dan kartu Home bisa ditutup permanen.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TUTORIAL_PLAYLIST_URL, kartuTutorialDitutup, tutupKartuTutorial } from '../src/lib/tutorial.js';

assert.match(TUTORIAL_PLAYLIST_URL, /^https:\/\/www\.youtube\.com\/playlist\?list=[\w-]+$/);

const simpan = new Map();
globalThis.localStorage = { getItem: k => simpan.get(k) ?? null, setItem: (k, v) => simpan.set(k, String(v)) };
assert.equal(kartuTutorialDitutup(), false);
tutupKartuTutorial();
assert.equal(kartuTutorialDitutup(), true);

// Penyimpanan diblokir browser: kartu tetap tampil, tidak membuat aplikasi gagal.
globalThis.localStorage = { getItem() { throw new Error('diblokir'); }, setItem() { throw new Error('diblokir'); } };
assert.equal(kartuTutorialDitutup(), false);
assert.doesNotThrow(tutupKartuTutorial);

const layout = readFileSync(new URL('../src/components/layout/AppLayout.jsx', import.meta.url), 'utf8');
const menu = [...layout.matchAll(/const (\w+_TABS) = \[([\s\S]*?)\n\];/g)];
assert.equal(menu.length, 6);
for (const [, nama, isi] of menu) assert.ok(isi.includes('TUTORIAL_TAB'), `${nama} belum punya menu Tutorial`);

// Halaman /tutorial-danawarga/: setiap video sekali saja, dan urutan per peran menunjuk video yang ada.
const { ARTIKEL_TUTORIAL } = await import('../src/seo/artikelTutorial.js');
const video = ARTIKEL_TUTORIAL[0].sections.flatMap(b => b.video || []);
const nomor = video.map(v => v.no).sort((a, b) => a - b);
assert.deepEqual(nomor, nomor.map((_, i) => i + 1), 'nomor tutorial terlewat atau dobel');
assert.equal(new Set(video.map(v => v.id)).size, video.length);
for (const v of video) assert.match(v.id, /^[\w-]{11}$/);
for (const j of ARTIKEL_TUTORIAL[0].sections.flatMap(b => b.jalur || [])) for (const no of j.nomor) assert.ok(nomor.includes(no), `${j.untuk}: tutorial ${no} tidak ada`);

console.log('OK tautan video tutorial');
