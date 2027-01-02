// Halaman pilih komunitas: kartu besar = terakhir dibuka, yang dinonaktifkan tidak bisa dibuka.
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const simpan = new Map();
globalThis.localStorage = { getItem: k => simpan.get(k) ?? null, setItem: (k, v) => simpan.set(k, String(v)), removeItem: k => simpan.delete(k) };
const vite = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false }, appType: 'custom', esbuild: { jsx: 'automatic' } });
try {
  const H = await vite.ssrLoadModule('/src/lib/hubKomunitas.js');
  const a = { id: 'a', nama: 'RT 34', myRole: 'admin' }, b = { id: 'b', nama: 'Masjid Uji', myRole: 'warga' }, c = { id: 'c', nama: 'Arisan Uji', myRole: 'bendahara' };

  assert.equal(H.bacaTerakhir('x'), ''); H.catatTerakhir('x', 'b');
  assert.equal(H.bacaTerakhir('x'), 'b'); assert.equal(H.bacaTerakhir('y'), '', 'akun lain di HP yang sama tidak ikut');
  H.catatTerakhir('', 'a'); assert.equal(H.bacaTerakhir(''), '');

  let s = H.susunHub([a, b, c], 'b'); assert.deepEqual([s.utama, s.lain, s.label], [b, [a, c], 'Terakhir dibuka']);
  s = H.susunHub([a, b, c], ''); assert.deepEqual([s.utama, s.label], [a, ''], 'belum ada catatan: tidak mengaku terakhir dibuka');
  s = H.susunHub([a, b], 'keluar'); assert.deepEqual([s.utama, s.label], [a, '']);
  s = H.susunHub([a], 'a'); assert.deepEqual([s.utama, s.lain, s.label], [a, [], '']);
  s = H.susunHub([a, b], 'a', { a: '' }); assert.deepEqual([s.utama, s.lain, s.label], [b, [a], '']);
  s = H.susunHub([a], 'a', { a: 'uji' }); assert.deepEqual([s.utama, s.lain], [null, [a]]);
  assert.deepEqual(H.susunHub(), { utama: null, lain: [], label: '' });
  assert.equal(H.namaPeran('super_admin'), 'Super admin'); assert.equal(H.namaPeran(), 'Warga');

  const { default: Daftar } = await vite.ssrLoadModule('/src/components/DaftarHub.jsx');
  const klik = [];
  const isi = p => renderToStaticMarkup(h(Daftar, { nama: 'Jenzen', onPilih: x => klik.push(x.id), ...p }));
  const satu = isi({ komunitas: [a] });
  assert.match(satu, /Komunitas Anda/); assert.match(satu, /Buka RT 34/); assert.doesNotMatch(satu, /Komunitas lain|Terakhir dibuka/);
  for (const t of ['Keluar', 'Buat komunitas baru', 'Data tiap komunitas terpisah, tidak tercampur.', 'Minta link undangan']) assert.ok(satu.includes(t), t);
  const banyak = isi({ komunitas: [a, b, c], terakhir: 'c' });
  assert.match(banyak, /Pilih komunitas/); assert.match(banyak, /Terakhir dibuka/); assert.match(banyak, /Buka Arisan Uji/);
  assert.equal((banyak.match(/<button[^>]*class="hub-item"/g) || []).length, 2);
  const tutup = isi({ komunitas: [a, b], ditutup: { b: 'Alasan uji' } });
  assert.match(tutup, /dinonaktifkan/); assert.match(tutup, /Alasan uji/); assert.doesNotMatch(tutup, /<button[^>]*class="hub-item"/, 'yang dinonaktifkan bukan tombol');
  assert.doesNotMatch(isi({ komunitas: [a], ditutup: { a: '' } }), /hub-utama/);

  // Menekan kartu membuka komunitas yang benar.
  const tombol = el => (Array.isArray(el) ? el.flatMap(tombol) : el?.props ? [...(el.type === 'button' ? [el] : []), ...tombol(el.props.children)] : []);
  for (const t of tombol(Daftar({ nama: '', komunitas: [a, b, c], terakhir: 'b', onPilih: x => klik.push(x.id) }))) if (/hub-(utama|item)/.test(t.props.className)) t.props.onClick();
  assert.deepEqual(klik, ['b', 'a', 'c']);
  console.log('OK test-hub-komunitas');
} finally { await vite.close(); }
