// Halaman Tunggakan: baris ringkas dan rinciannya harus memuat semua bulan yang sama dengan hitungan.
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const simpanan = new Map();
globalThis.localStorage = globalThis.sessionStorage = { getItem: k => simpanan.get(k) ?? null, setItem: (k, v) => simpanan.set(k, v), removeItem: k => simpanan.delete(k) };
const R = await import('react-router-dom');
const vite = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', esbuild: { jsx: 'automatic' } });
try {
  const muat = f => vite.ssrLoadModule(f);
  const { gabungBulan } = await muat('/src/lib/gabungBulan.js');
  assert.equal(gabungBulan(['2027-01', '2026-10', '2026-09', '2026-08', '2026-07', '2026-06']), 'Jun sampai Okt 2026, Jan 2027');
  assert.equal(gabungBulan(['2026-12', '2027-01']), 'Des 2026 sampai Jan 2027');
  assert.equal(gabungBulan(['2026-05']), 'Mei 2026'); assert.equal(gabungBulan([]), '');

  const { default: Daftar } = await muat('/src/components/tunggakan/DaftarTunggakan.jsx');
  const { fmt } = await muat('/src/utils.js');
  const rekap = [
    { id: 'a', nama: 'Budi', alamat: 'Blok A 1', total: 190000, usulanMulai: '2026-09', tPerJenis: [{ id: 'rt', nama: 'Iuran RT', tunggakan: ['2026-08', '2026-07', '2027-01'], total: 90000 }, { id: 'rw', nama: 'Iuran RW', tunggakan: ['2027-01'], total: 100000 }, { id: 'x', nama: 'Sinoman', tunggakan: [], total: 0 }] },
    { id: 'b', nama: 'Siti', total: 5000, usulanMulai: '', tPerJenis: [{ id: 'rt', nama: 'Iuran RT', tunggakan: ['2027-01'], total: 5000 }] },
  ];
  const html = p => renderToStaticMarkup(h(Daftar, { rekap, menyimpan: '', onMulai() {}, ...p }));
  const s = html();
  for (const t of ['Budi', '2 iuran, sejak Jul 2026', fmt(190000), 'Siti', '1 iuran, sejak Jan 2027', 'Warga baru?', 'Cari nama warga']) assert.ok(s.includes(t), t);
  assert.doesNotMatch(s, /Mulai ditagih|Blok A 1/); assert.equal((s.match(/Warga baru\?/g) || []).length, 1);
  const b = html({ bukaAwal: 'a' });
  for (const t of ['Blok A 1', 'Jul sampai Ags 2026, Jan 2027', `3 bulan, ${fmt(90000)}`, `1 bulan, ${fmt(100000)}`, 'Mulai ditagih Sep 2026', 'aria-expanded="true"']) assert.ok(b.includes(t), t);
  assert.doesNotMatch(b, /Sinoman/); assert.match(html({ bukaAwal: 'a', menyimpan: 'a' }), /disabled=""[^>]*>Menyimpan/);

  // Halaman utuh per peran
  const { default: Halaman } = await muat('/src/pages/TunggakanPage.jsx');
  const S = (await muat('/src/store/appStore.js')).default.getInitialState(), A = (await muat('/src/store/authStore.js')).default.getInitialState();
  const y = new Date().getFullYear();
  const isi = (warga, settings) => { Object.assign(S, { activeCommunityId: 'T', wargaList: warga, txns: [], arisans: [], familyGroups: [], settings: { ...S.settings, iuran_mulai: `${y}-01`, jenis_iuran: [{ id: 'RT', fund_id: 'RT', nama: 'Iuran RT', nominal: 10000, wajib: true, aktif: true }], ...settings } }); A.user = { id: 'w1', warga_id: 'w1', account_id: 'x' }; };
  const buka = peran => renderToStaticMarkup(h(R.MemoryRouter, { initialEntries: ['/x'] }, h(R.Routes, null, h(R.Route, { element: h(R.Outlet, { context: { [peran]: true } }) }, h(R.Route, { path: '/x', element: h(Halaman) })))));
  isi([{ id: 'w1', nama: 'Budi', aktif: true, roles: ['warga'], iuran: {} }]);
  for (const [peran, lama] of [['isAdmin', true], ['isBendahara', false]]) {
    const x = buka(peran);
    for (const t of ['<h1>Tunggakan</h1>', 'Total belum dibayar', 'Kirim pengingat', 'Budi']) assert.ok(x.includes(t), `${peran}: ${t}`);
    assert.equal((x.match(/class="hd-buat"/g) || []).length, 1); assert.equal(x.includes('Isi tunggakan dari buku lama'), lama, peran);
  }
  const k = buka('isKoordinator'); assert.match(k, /Koordinator/); assert.doesNotMatch(k, /Isi tunggakan|Pengingat otomatis/);
  isi([]); assert.match(buka('isAdmin'), /Semua sudah lunas/);
  console.log('OK test-daftar-tunggakan');
} catch (e) { console.error(e); process.exitCode = 1; } finally { await vite.close(); }
process.exit();
