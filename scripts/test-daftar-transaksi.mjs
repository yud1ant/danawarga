// Transaksi admin dan bendahara: angka sesuai hitungan lama, semua saringan lama tetap ada, dan halamannya terbuka per peran.
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const simpanan = new Map();
globalThis.localStorage = globalThis.sessionStorage = { getItem: k => simpanan.get(k) ?? null, setItem: (k, v) => simpanan.set(k, v), removeItem: k => simpanan.delete(k) };
const R = await import('react-router-dom');
const vite = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', esbuild: { jsx: 'automatic' } });
try {
  const muat = async f => vite.ssrLoadModule(f);
  const { default: Daftar, RingkasanPeriode } = await muat('/src/components/transaksi/DaftarTransaksi.jsx');
  const { fmt } = await muat('/src/utils.js');
  const html = (K, p) => renderToStaticMarkup(h(K, p));
  const ada = (s, ...t) => t.forEach(x => assert.ok(s.includes(x), x));

  const t = (id, tanggal, jenis, jumlah, lain = {}) => ({ id, jenis, jumlah, tanggal, _date: tanggal, dana: 'rt', jenis_txn: jenis === 'MASUK' ? 'IURAN' : 'PENGELUARAN', keterangan: `Ket ${id}`, created_at: `${tanggal}T01:00:00Z`, ...lain });
  const items = [t('a', '2027-01-02', 'MASUK', 50000, { warga_id: 'w1' }), t('b', '2027-01-02', 'KELUAR', 20000, { talangan: { type: 'BAILOUT', source: 'Kas RW' } }), t('c', '2027-01-01', 'MASUK', 7000)];
  const cari = { teks: '', onTeks() {}, semuaBulan: false, onSemuaBulan() {} };
  const dasar = { cari, jenis: { nilai: 'SEMUA', pilihan: [{ id: 'SEMUA', label: 'Semua' }, { id: 'IURAN', label: 'Iuran' }], onPilih() {} }, iuran: null, pesan: '', jumlah: 23, items, namaKas: { rt: 'Kas RT' }, namaWarga: () => 'Budi', keterangan: x => x.keterangan, onBuka() {}, halaman: 1, totalHalaman: 3, onHalaman() {} };
  const a = html(Daftar, dasar);
  ada(a, '23 transaksi', 'Kas RT, Budi', `+${fmt(50000)}`, `−${fmt(20000)}`, 'Ditalangi oleh Kas RW', '1 / 3', 'Cari nama atau keterangan');
  assert.equal((a.match(/class="trx-tanggal"/g) || []).length, 2, 'tanggal yang sama ditulis sekali'); assert.doesNotMatch(a, /semua bulan/i);
  const iuran = { nilai: 'SEMUA', pilihan: [{ id: 'rt', nama: 'Iuran RT' }], onPilih() {}, dasar: 'PAYMENT', onDasar() {} };
  const b = html(Daftar, { ...dasar, cari: { ...cari, teks: 'budi', semuaBulan: true }, iuran });
  ada(b, 'Cari di semua bulan', '23 transaksi, semua bulan', 'Iuran RT', 'Saat dibayar', 'Bulan iurannya');
  ada(html(Daftar, { ...dasar, cari: { ...cari, teks: 'b' }, pesan: 'Ketik minimal 2 karakter.' }), 'Ketik minimal 2 karakter.');
  ada(html(Daftar, { ...dasar, jumlah: 0, items: [] }), 'Belum ada transaksi');
  assert.doesNotMatch(html(Daftar, { ...dasar, cari: null }), /type="search"/);

  const r = { dari: '2026-12', sampai: '2027-01', bulan: ['2027-01', '2026-12', '2026-11'], onGanti() {} };
  const s = html(RingkasanPeriode, { ...r, total: { masuk: 57000, keluar: 20000 } });
  ada(s, fmt(57000), fmt(20000)); assert.equal((s.match(/value="2026-11"/g) || []).length, 1, 'bulan akhir tidak boleh sebelum bulan mulai');
  const sm = html(RingkasanPeriode, { ...r, semuaBulan: true, total: null }); ada(sm, 'Semua bulan', '<b class="masuk">-</b>'); assert.doesNotMatch(sm, /<select/);

  // Halaman utuh per peran. Transfer antar kas tidak dihitung sebagai uang masuk atau keluar.
  const { default: Halaman } = await muat('/src/pages/TransaksiPage.jsx');
  const S = (await muat('/src/store/appStore.js')).default.getInitialState(), A = (await muat('/src/store/authStore.js')).default.getInitialState();
  const { todayStr } = await muat('/src/utils.js'); const kini = todayStr();
  Object.assign(S, { funds: [{ id: 'rt', nama: 'Kas RT' }], wargaList: [{ id: 'w1', nama: 'Budi' }], txns: [t('a', kini, 'MASUK', 50000, { warga_id: 'w1' }), t('b', kini, 'KELUAR', 20000), t('c', kini, 'MASUK', 900000, { jenis_txn: 'TRANSFER_ANTAR_DANA' }), t('d', '2020-01-05', 'MASUK', 1000)] });
  A.user = { id: 'w1', warga_id: 'w1', account_id: 'x' };
  const buka = peran => renderToStaticMarkup(h(R.MemoryRouter, { initialEntries: ['/x'] }, h(R.Routes, null, h(R.Route, { element: h(R.Outlet, { context: { [peran]: true } }) }, h(R.Route, { path: '/x', element: h(Halaman) })))));
  for (const peran of ['isAdmin', 'isBendahara']) {
    const x = buka(peran);
    ada(x, '+ Dana masuk', '− Dana keluar', 'Ket a', '3 transaksi', `<b class="masuk">${fmt(50000)}</b>`, `<b class="keluar">${fmt(20000)}</b>`, 'Transfer Antar Kas', 'Saldo Awal');
    assert.equal((x.match(/class="hd-buat"/g) || []).length, 1); assert.doesNotMatch(x, /Ket d/);
  }
  const w = buka('isWarga'); ada(w, 'Lapor Bayar', 'Ket a'); assert.doesNotMatch(w, /Dana keluar|Ket b/);
  assert.match(buka('isKoordinator'), /Kas Dawis Belum Disetor/);
  console.log('OK test-daftar-transaksi');
} catch (e) { console.error(e); process.exitCode = 1; } finally { await vite.close(); }
process.exit();
