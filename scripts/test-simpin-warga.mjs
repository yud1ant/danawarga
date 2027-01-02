// Simpan Pinjam untuk warga: angka dari buku dan kartu yang sama dengan pengurus, syarat dan tombol lama tetap ada.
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
  const { fmt } = await muat('/src/utils.js');
  const { default: Halaman } = await muat('/src/pages/SimpanPinjamPage.jsx');
  const S = (await muat('/src/store/appStore.js')).default.getInitialState(), A = (await muat('/src/store/authStore.js')).default.getInitialState();
  const ada = (s, ...t) => t.forEach(x => assert.ok(s.includes(x), x));
  const jumlah = (s, r) => (s.match(r) || []).length;
  const buka = (tab, data = {}) => {
    Object.assign(S, { activeCommunityId: 'T', kasStatus: 'siap', funds: [], communities: [], loans: [], payments: [], loanUnlocks: [], transferReports: [], withdrawals: [], txns: [], familyGroups: [], wargaList: [{ id: 'budi', nama: 'Budi' }], ...data, settings: { sp_aktif: true, pinjaman_aktif: true, nama_komunitas: 'RT 08', ...data.settings } });
    Object.assign(A, { user: { id: 'budi', warga_id: 'budi' } });
    return renderToStaticMarkup(h(R.MemoryRouter, { initialEntries: [`/x?tab=${tab}`] }, h(R.Routes, null, h(R.Route, { element: h(R.Outlet, { context: { isWarga: true } }) }, h(R.Route, { path: '/x', element: h(Halaman) })))));
  };
  const t = (id, jenis, n, x) => ({ id, dana: 'SP', warga_id: 'budi', jenis_txn: jenis, jenis: jenis === 'SIMPANAN' ? 'MASUK' : 'KELUAR', jumlah: n, tanggal: `2026-12-${id}`, ...x });

  // Simpanan
  const isi = [t('01', 'SIMPANAN', 500000), t('02', 'SIMPANAN', 300000, { jenis_simpanan: 'keluarga', keterangan: 'Untuk keluarga' }), t('03', 'PENARIKAN', 100000)];
  const a = buka('simpanan', { txns: isi, wargaList: [{ id: 'budi', nama: 'Budi', nama_tabungan: 'Dana sekolah', target_nominal: 800000 }] });
  ada(a, fmt(700000), fmt(400000), fmt(300000), 'Tabungan keluarga', 'Dana sekolah', '50%', `+${fmt(500000)}`, `−${fmt(100000)}`, `Saldo ${fmt(800000)}`, `Disetor ${fmt(800000)}`, `Ditarik ${fmt(100000)}`, '>Setor<', '>Tarik<', 'yang bisa melihat ini');
  assert.ok(a.indexOf('Penarikan simpanan') < a.indexOf('Untuk keluarga'), 'terbaru di atas');
  assert.doesNotMatch(a, /Honda|disabled/); assert.equal(jumlah(a, /class="hd-buat"/g), 1);
  const kosong = buka('simpanan'); ada(kosong, 'Belum ada tabungan', fmt(0)); assert.match(kosong, /disabled=""[^>]*>Tarik/); assert.doesNotMatch(kosong, /Mutasi/);
  const wd = (id, status, x) => ({ id, warga_id: 'budi', status, jumlah: 50000, tanggal: '2026-12-20', ...x });
  const p = buka('simpanan', { txns: isi, withdrawals: [wd('p', 'PENDING'), wd('q', 'DITOLAK', { alasan_tolak: 'Kas kurang' }), wd('r', 'APPROVED')] });
  ada(p, `Penarikan ${fmt(50000)} menunggu pengurus`, 'Pengajuan penarikan', 'Alasan: Kas kurang', 'Ditolak'); assert.doesNotMatch(p, />Tarik</); assert.equal(jumlah(p, /sim-tanda/g), 2);
  ada(buka('simpanan', { txns: Array.from({ length: 12 }, (_, i) => t(String(i + 10), 'SIMPANAN', 1000)) }), 'Lihat semua (12)');

  // Pinjaman
  const l = (id, status, x) => ({ id, warga_id: 'budi', status, jumlah: 1000000, sisa: 1000000, tanggal: '2026-11-01', tanggal_dicairkan: '2026-11-10', tujuan: `Tujuan ${id}`, jenis_pelunasan: 'angsur', jumlah_cicilan: 10, ...x });
  const loans = [l('baru', 'PENDING', { tanggal: '2026-12-30' }), l('jalan', 'AKTIF', { sisa: 600000 }), l('beres', 'LUNAS', { sisa: 0 }), l('tolak', 'DITOLAK', { alasan_tolak: 'Belum lengkap' }), l('oranglain', 'AKTIF', { warga_id: 'siti' })];
  const payments = [{ id: 'p1', loan_id: 'jalan', jumlah: 400000, tanggal: '2026-12-10', metode: 'Transfer' }];
  const b = buka('pinjaman', { loans, payments });
  ada(b, 'Sisa pinjaman Anda', fmt(600000), fmt(1400000), fmt(2000000), 'Berjalan', 'Lunas', 'Ditolak', 'Menunggu', 'Alasan: Belum lengkap', 'Lihat jadwal cicilan', 'class="hd-buat">Bayar angsuran', 'class="hd-garis">Ajukan pinjaman baru', 'Riwayat cicilan', '2 pembayaran');
  assert.equal(jumlah(b, /Bayar angsuran/g), 1); assert.equal(jumlah(b, /Tujuan jalan/g), 1, 'tiap pinjaman tampil sekali'); assert.doesNotMatch(b, /oranglain|SEMUA/);
  assert.ok(b.indexOf('Tujuan jalan') < b.indexOf('Tujuan baru'), 'yang berjalan di atas');
  const d = buka('pinjaman', { loans, payments, transferReports: [{ status: 'MENUNGGU_KONFIRMASI', items: [{ meta: { loan_id: 'jalan' } }] }] });
  ada(d, 'Pembayaran sedang diperiksa pengurus'); assert.doesNotMatch(d, /Bayar angsuran/);
  const telat = buka('pinjaman', { loans: [l('telat', 'AKTIF', { tanggal_dicairkan: '2026-06-01' })] }); ada(telat, 'Nunggak');

  // Syarat pengajuan
  ada(buka('pinjaman'), 'Belum ada pinjaman berjalan', 'class="hd-buat">Ajukan pinjaman<');
  const s = { syarat_pinjaman_menabung: true, pinjaman_min_saldo: 900000 };
  for (const [x, teks, ajukan] of [
    [{ settings: s }, 'Mulai menabung dulu di RT 08', false],
    [{ settings: s, txns: isi }, `saldonya minimal ${fmt(900000)}`, false],
    [{ loans, settings: { pinjaman_boleh_aktif_ganda: false } }, 'setelah pinjaman sebelumnya selesai', false],
    [{ familyGroups: [{ admin_id: 'siti', anggota: [{ id: 'budi' }, { id: 'siti' }] }] }, 'hanya lewat kepala keluarga', false],
  ]) { const y = buka('pinjaman', x); ada(y, teks); assert.equal(/Ajukan pinjaman/.test(y), ajukan, teks); }
  console.log('OK test-simpin-warga');
} catch (e) { console.error(e); process.exitCode = 1; } finally { await vite.close(); }
process.exit();
