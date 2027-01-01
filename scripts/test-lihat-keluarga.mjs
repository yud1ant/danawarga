// Data keluarga saya: yang tersimpan tampil sebagai bacaan, nomor KK/NIK samar, dan formulir punya tombol Batal.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';

const vite = await createServer({
  configFile: false, plugins: [react()], cacheDir: 'node_modules/.vite-test-lihat-keluarga', optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', css: { postcss: { plugins: [] } },
});
try {
  const { createElement: h } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { default: Lihat } = await vite.ssrLoadModule('/src/components/datawarga/LihatKeluarga.jsx');
  const { default: Form } = await vite.ssrLoadModule('/src/components/datawarga/FormKeluarga.jsx');
  const KOLOM_BAWAAN = (await vite.ssrLoadModule('/src/lib/dataWarga.js')).KOLOM_BAWAAN.map(k => ({ ...k, aktif: true }));
  const budi = { id: 'a', nama: 'Budi', hubungan: 'kepala', status: 'tetap', warga_id: 'w1', n: { nik: '3578010101800001', lahir: '1980-05-01' } };
  const siti = { id: 'b', nama: 'Siti', hubungan: 'istri', status: 'sementara', warga_id: null, n: {} };
  const isi = { k: { kk: '3578010101010009', alamat: 'Blok A 1' }, orang: [budi] };
  const lihat = x => renderToStaticMarkup(h(Lihat, { kolom: KOLOM_BAWAAN, isi, onUbah() {}, ...x }));
  const html = lihat({});
  assert.doesNotMatch(html, /<input|<select/, 'tampilan baca tidak punya isian');
  assert.doesNotMatch(html, /3578010101/, 'KK dan NIK tidak tampil utuh');
  assert.match(html, /•0001/); assert.match(html, /•0009/); assert.match(html, /Blok A 1/); assert.match(html, /1 Mei 1980 \(\d+ tahun\)/);
  assert.match(html, /Belum diisi: Status rumah/); assert.match(html, />Ubah data</);
  assert.doesNotMatch(html, /Data keluarga|Anggota keluarga/, 'judulnya umum, tidak menyebut keluarga');
  assert.match(lihat({ baru: 2 }), />Lengkapi data</);
  const dua = lihat({ isi: { ...isi, orang: [budi, siti] } });
  assert.match(dua, /Istri, tinggal sementara/); assert.doesNotMatch(dua, /•0001/, 'keluarga lebih dari satu orang: rincian tertutup dulu');
  assert.doesNotMatch(lihat({ kolom: [], isi: { k: {}, orang: [budi, siti] } }), /Lihat</, 'tanpa kolom orang: tidak ada tombol kosong');

  const form = x => renderToStaticMarkup(h(Form, { kolom: KOLOM_BAWAAN, awal: { k: {}, orang: [budi, siti] }, pemilik: 'w1', calon: [], onSimpan() {}, ...x }));
  assert.doesNotMatch(form({}), />Batal</); assert.match(form({ onBatal() {} }), />Batal</);
  const kolomLahir = KOLOM_BAWAAN.filter(k => k.id === 'lahir');
  assert.deepEqual([...form({ kolom: kolomLahir }).matchAll(/<b>(\w+)<\/b>/g)].map(x => x[1]), ['Ubah', 'Isi'], 'yang sudah lengkap berlabel Ubah');
} finally { await vite.close(); }
const { kolomBaruDiminta, teksDiminta, teksHasilHp } = await import('../src/lib/perluLengkapi.js');
const k = (id, aktif) => ({ id, label: id.toUpperCase(), aktif });
assert.deepEqual(kolomBaruDiminta([k('a', true), k('b', false)], [k('a', true), k('b', true), k('c', true)]), ['B', 'C'], 'yang baru dicentang atau baru dibuat');
assert.deepEqual(kolomBaruDiminta([k('a', true), k('b', true)], [k('a', true), k('b', false)]), [], 'hanya mengurangi: warga tidak diberi tahu, pop-up tidak muncul');
assert.match(teksDiminta({ diminta: ['Pekerjaan', 'Agama'] }).isi, /Pekerjaan, Agama/);
assert.match(teksDiminta({ diminta: ['a', 'b', 'c', 'd'] }).isi, /4 data baru/);
assert.match(teksHasilHp({ jumlah: 5 }), /terkirim ke 5 perangkat/);
assert.match(teksHasilHp({ jumlah: 0, kosong: true }), /Belum ada warga/);
assert.match(teksHasilHp({ jumlah: 0 }), /belum terkirim/, 'gagal kirim tidak boleh disebut terkirim');
const page = readFileSync('src/pages/DataWargaPage.jsx', 'utf8');
assert.match(page, /isi=\{d\.keluarga\.isi\}/, 'yang dibaca harus isi tersimpan, bukan isian awal');
console.log('OK test-lihat-keluarga');
