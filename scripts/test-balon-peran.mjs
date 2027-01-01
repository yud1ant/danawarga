// Balon tips ganti peran: muncul sendiri sekali, hanya untuk yang punya lebih dari satu peran.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';

const simpan = new Map();
globalThis.localStorage = { getItem: k => simpan.get(k) ?? null, setItem: (k, v) => simpan.set(k, String(v)) };
const { bacaBalon, catatBalon, balonOtomatis, jenisBalon } = await import('../src/lib/balonPeran.js');
const o = x => balonOtomatis({ jumlahMode: 2, aktif: 'admin', diHome: true, adaWargaLain: true, tahan: false, dilihat: {}, ...x });
assert.equal(o(), 'peran'); assert.equal(o({ aktif: 'bendahara' }), 'peran');
assert.equal(o({ adaWargaLain: false }), null, 'komunitas masih kosong: kartu Mulai dulu');
assert.equal(o({ aktif: 'warga', adaWargaLain: false }), 'warga', 'baru pindah ke Mode Warga');
for (const x of [{ jumlahMode: 1 }, { diHome: false }, { tahan: true }, { dilihat: { peran: true } }, { dilihat: { warga: true } }]) assert.equal(o(x), null);
assert.equal(o({ aktif: 'warga', dilihat: { peran: true } }), 'warga'); assert.equal(o({ aktif: 'warga', dilihat: { warga: true } }), null);
assert.deepEqual([jenisBalon('admin'), jenisBalon('warga')], ['peran', 'warga']);
catatBalon('a1', 'peran'); catatBalon('a1', 'warga');
assert.deepEqual(bacaBalon('a1'), { peran: true, warga: true }); assert.deepEqual(bacaBalon('a2'), {}, 'akun lain di HP yang sama terpisah');
simpan.set('dw_balon_peran_a3', '{rusak'); assert.deepEqual(bacaBalon('a3'), {});

const vite = await createServer({
  configFile: false, plugins: [react()], cacheDir: 'node_modules/.vite-test-balon-peran', optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', css: { postcss: { plugins: [] } },
});
try {
  const { createElement: h } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { default: Balon } = await vite.ssrLoadModule('/src/components/BalonPeran.jsx');
  const admin = { id: 'admin', nama: 'Admin', ikon: 'K' }, bendahara = { id: 'bendahara', nama: 'Bendahara', ikon: 'B' }, warga = { id: 'warga', nama: 'Jamaah', ikon: 'W' };
  const isi = x => renderToStaticMarkup(h(Balon, { jenis: 'peran', modes: [admin, warga], sebutan: 'jamaah', onPindah() {}, onTutup() {}, ...x }));
  assert.match(isi(), /Anda punya 2 peran/); assert.match(isi(), />Lihat sebagai jamaah</);
  assert.match(isi({ modes: [admin, bendahara, warga] }), /Anda punya 3 peran/);
  const tanpa = isi({ modes: [admin, bendahara] }); assert.doesNotMatch(tanpa, /Lihat sebagai/); assert.match(tanpa, /class="utama">Mengerti/);
  assert.match(isi({ jenis: 'warga' }), /tampilan yang dilihat jamaah/); assert.match(isi({ jenis: 'warga' }), /kembali ke Mode Admin/);
} finally { await vite.close(); }
const layout = readFileSync(new URL('../src/components/layout/AppLayout.jsx', import.meta.url), 'utf8');
assert.match(layout, /data-mode=\{m\.id\}/, 'panah balon membutuhkan penanda ini');
console.log('OK test-balon-peran');
