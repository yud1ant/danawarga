// Halaman utama Data Warga admin: semua tindakan lama tetap ada sesudah dirapikan.
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const vite = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', esbuild: { jsx: 'automatic' } });
try {
  const { default: Daftar } = await vite.ssrLoadModule('/src/components/datawarga/DaftarKeluarga.jsx');
  const { KepalaDaftar } = await vite.ssrLoadModule('/src/components/HalamanDaftar.jsx');
  const keluarga = [{ id: 'k1', isi: { k: { alamat: 'Blok A 1' }, orang: [{ id: 'o', nama: 'Budi', hubungan: 'kepala' }] }, diubah_at: '2027-01-01T01:51:00Z', diubah_oleh: 'Admin Uji' }];
  const belum = [{ id: 'w1', nama: 'Siti', hp: '081234567890', alamat: 'Blok B 3' }, { id: 'w2', nama: 'Joko' }];
  const isi = p => renderToStaticMarkup(h(Daftar, { keluarga, belum, komunitas: 'RT Uji', lihat: 'sudah', ...p }));

  const s = isi();
  for (const t of ['+ Isi data warga', 'Statistik', 'Cari data dan unduh', 'Sudah<span>1</span>', 'Belum<span>2</span>', 'Budi', '1 orang, Blok A 1', 'oleh Admin Uji', 'Cari nama anggota']) assert.ok(s.includes(t), t);
  assert.equal((s.match(/class="hd-buat"/g) || []).length, 1); assert.doesNotMatch(s, /Siti|Ajak isi/);

  const b = isi({ lihat: 'belum' });
  for (const t of ['Ajak isi lewat WA', 'Siti', 'Blok B 3', 'Joko', 'Isikan data Siti', 'Ingatkan Siti lewat WA']) assert.ok(b.includes(t), t);
  assert.doesNotMatch(b, /Ingatkan Joko/, 'tanpa nomor HP tidak ada tombol Ingatkan'); assert.match(b, /Isikan data Joko/);
  assert.match(b, /href="https:\/\/[^"]*6281234567890/);
  const habis = isi({ lihat: 'belum', belum: [] }); assert.match(habis, /Semua sudah mengisi/); assert.doesNotMatch(habis, /Ajak isi/);
  assert.match(isi({ keluarga: [] }), /Belum ada yang mengisi/);
  assert.match(renderToStaticMarkup(h(KepalaDaftar, { judul: 'Data Jamaah', ket: '1 orang', atur: 'Atur isian' })), /<h1>Data Jamaah<\/h1><p>1 orang<\/p>.*Atur isian/);
  console.log('OK test-daftar-keluarga');
} finally { await vite.close(); }
