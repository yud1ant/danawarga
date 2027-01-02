// Halaman Iuran warga: sisa iurannya harus sama dengan halaman Tunggakan pengurus, dan tidak tertulis lunas bila belum.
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
  const { fmt, fmtMonth, bulanIniStr, genMonths } = await muat('/src/utils.js');
  const { computeTunggakanIuran } = await muat('/src/lib/tunggakanIuran.js');
  const { default: Halaman } = await muat('/src/pages/IuranWargaPage.jsx');
  const S = (await muat('/src/store/appStore.js')).default.getInitialState(), A = (await muat('/src/store/authStore.js')).default.getInitialState();
  const ini = bulanIniStr(), tahunIni = +ini.slice(0, 4), lalu = `${tahunIni - 1}-11`;
  const ji = [{ id: 'RT', fund_id: 'RT', nama: 'Iuran RT', nominal: 50000 }, { id: 'KB', fund_id: 'KB', nama: 'Kebersihan', nominal: 15000, berlaku_kk: true, berlaku_anggota: true }];
  const w = (id, x) => ({ id, nama: id, aktif: true, roles: ['warga'], iuran: {}, ...x });
  const bayar = (id, j, bulan, x) => ({ id: `${id}${j}${bulan}`, jenis: 'MASUK', jenis_txn: 'IURAN', warga_id: id, dana: j, bulan, jumlah: j === 'RT' ? 50000 : 15000, tanggal: '2026-11-05', keterangan: '', ...x });
  const semuaBulan = mulai => genMonths(mulai).filter(m => m <= ini);
  const buka = (data, mulai = ini) => {
    Object.assign(S, { activeCommunityId: 'T', kasStatus: 'siap', arisans: [], familyGroups: [], transferReports: [], txns: [], wargaList: [w('budi')], ...data, settings: { iuran_mulai: mulai, jenis_iuran: ji, ...data.settings } });
    Object.assign(A, { user: { id: 'budi', warga_id: 'budi' } });
    return renderToStaticMarkup(h(R.MemoryRouter, { initialEntries: ['/x'] }, h(R.Routes, null, h(R.Route, { element: h(R.Outlet, { context: { isWarga: true } }) }, h(R.Route, { path: '/x', element: h(Halaman) })))));
  };
  const admin = (mulai, ids) => computeTunggakanIuran({ warga: S.wargaList.filter(x => ids.includes(x.id)), txns: S.txns, settings: S.settings, jenisIuran: ji, arisans: S.arisans, familyGroups: S.familyGroups, months: semuaBulan(mulai) }).reduce((n, x) => n + x.total, 0);

  // Masih kurang satu jenis bulan ini
  const a = buka({ txns: [bayar('budi', 'RT', ini)] });
  for (const t of ['Belum dibayar', fmt(15000), `Kebersihan, ${fmtMonth(ini)}`, 'class="hd-buat"', 'Bayar iuran', '1 dari 2 iuran lunas', '1 belum', `Sudah dibayar tahun ${tahunIni}`, fmt(50000), 'yang bisa melihat ini']) assert.ok(a.includes(t), t);
  assert.equal(admin(ini, ['budi']), 15000); assert.doesNotMatch(a, /sudah lunas/);
  // Bulan yang belum tiba tidak ditulis belum bayar
  const des = `${tahunIni}-12`;
  if (ini !== des) { assert.ok(!a.includes(`<b>${fmtMonth(des)}</b>`)); assert.ok(buka({ txns: [bayar('budi', 'RT', des)] }).includes(`<b>${fmtMonth(des)}</b>`), 'dibayar di muka tetap tampil'); }

  // Lunas, lalu tahun lalu masih kurang
  const penuh = mulai => semuaBulan(mulai).flatMap(m => ['RT', 'KB'].map(j => bayar('budi', j, m)));
  const b = buka({ txns: penuh(ini) });
  for (const t of ['Iuran Anda sudah lunas', 'Bayar lagi', '2 dari 2 iuran lunas']) assert.ok(b.includes(t), t);
  assert.doesNotMatch(b, /hd-buat|Belum dibayar/);
  const c = buka({ txns: penuh(lalu).filter(t => t.bulan !== lalu) }, lalu);
  assert.ok(c.includes(fmt(65000)) && c.includes(fmtMonth(lalu)), 'tahun lalu ikut'); assert.doesNotMatch(c, /sudah lunas/); assert.equal(admin(lalu, ['budi']), 65000);
  // Arisan yang sudah ditutup tidak ditagih, sama seperti di halaman pengurus
  const ar = buka({ txns: [bayar('budi', 'RT', ini)], arisans: [{ id: 'A', fund_id: 'KB', status: 'CLOSED' }] });
  assert.match(ar, /sudah lunas/);

  // Bukti sedang diperiksa bukan belum bayar dan bukan lunas
  const lapor = [{ id: 'r', warga_id: 'budi', status: 'MENUNGGU_KONFIRMASI', total: 15000, items: [{ jenis: 'iuran', jumlah: 15000, meta: { dana: 'KB', bulan: [ini] } }] }];
  const d = buka({ txns: [bayar('budi', 'RT', ini)], transferReports: lapor });
  for (const t of ['Sedang diperiksa pengurus', 'Diperiksa']) assert.ok(d.includes(t), t);
  assert.doesNotMatch(d, /Belum dibayar|sudah lunas|class="hd-buat"/);

  // Keluarga: kepala melihat anggotanya, anggota diarahkan ke kepala
  const keluarga = { wargaList: [w('budi'), w('siti')], familyGroups: [{ admin_id: 'budi', anggota: [{ id: 'budi' }, { id: 'siti' }] }] };
  const e = buka(keluarga); assert.ok(e.includes(fmt(80000)), 'RT + kebersihan kepala + kebersihan anggota'); assert.equal(admin(ini, ['budi', 'siti']), 80000);
  const f = buka({ ...keluarga, familyGroups: [{ admin_id: 'siti', anggota: [{ id: 'budi' }, { id: 'siti' }] }] });
  assert.match(f, /ditagihkan lewat akun siti/); assert.doesNotMatch(f, /Bayar|Status per bulan/);

  // Donasi tertutup dulu, totalnya terlihat
  const g = buka({ txns: [{ id: 'd', jenis: 'MASUK', jenis_txn: 'LAIN_LAIN', dana: 'DONASI', warga_id: 'budi', jumlah: 16111, tanggal: '2026-10-15', keterangan: 'Sumbangan sukarela' }] });
  assert.ok(g.includes('Donasi saya') && g.includes(fmt(16111)) && g.includes('1 kali')); assert.doesNotMatch(g, /Sumbangan sukarela/);
  console.log('OK test-iuran-warga');
} catch (e) { console.error(e); process.exitCode = 1; } finally { await vite.close(); }
process.exit();
