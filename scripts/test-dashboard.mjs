// Dashboard pengurus dan warga: angka tetap dari getFin(), rincian kas lengkap, talangan hanya untuk pengurus.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const simpanan = new Map();
globalThis.localStorage = globalThis.sessionStorage = { getItem: k => simpanan.get(k) ?? null, setItem: (k, v) => simpanan.set(k, v), removeItem: k => simpanan.delete(k) };
const R = await import('react-router-dom');
const vite = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', esbuild: { jsx: 'automatic' } });
try {
  const muat = f => vite.ssrLoadModule(f);
  const { fmt, fmtNum, todayStr, fmtMonth } = await muat('/src/utils.js');
  const ada = (s, ...t) => t.forEach(x => assert.ok(s.includes(x), x));

  // Daftar kas
  const { default: DaftarKas } = await muat('/src/components/dashboard/DaftarKas.jsx');
  const funds = [{ id: 'SP', nama: 'Dana Simpan Pinjam', saldo: 5000000 }, { id: 'IURAN', nama: 'Dana Iuran RT', saldo: 900000 }, { id: 'FUND-AR1', nama: 'Arisan: Ibu PKK', saldo: -250000, is_arisan: true }];
  const fin = { piutangByFund: { SP: 3000000 }, cadanganByFund: { SP: 500000 }, loanCapacityByFund: { SP: 1500000 }, reservasiJP: 120000 };
  const kas = p => renderToStaticMarkup(h(DaftarKas, { fin, funds, ...p }));
  const tutup = kas(); ada(tutup, 'Daftar kas', '3 kas, tekan untuk melihat saldonya'); assert.doesNotMatch(tutup, /Iuran RT/);
  const buka = kas({ bukaAwal: true });
  ada(buka, 'Iuran RT', fmtNum(900000), 'Arisan Ibu PKK', fmtNum(-250000), 'Hutang talangan', 'Dipakai untuk', fmt(250000), fmt(5000000), `- ${fmt(3000000)}`, `- ${fmt(500000)}`, `- ${fmt(120000)}`, fmt(2000000), fmt(1500000), 'Kas Efektif', 'Batas Pinjaman');
  assert.ok(buka.indexOf('Simpan Pinjam') < buka.indexOf('Iuran RT'), 'urut dari saldo terbesar');
  assert.doesNotMatch(buka, /Ditalangkan|Utang talangan/);
  ada(kas({ bukaAwal: true, talangan: { total: 400000, byFund: { IURAN: { fund_id: 'IURAN', sisa: 400000 } } } }), 'Ditalangkan ke SP', fmt(1300000), 'Utang talangan', `Dana Iuran RT ${fmt(400000)}`);
  assert.doesNotMatch(kas({ bukaAwal: true, siap: false }), /Iuran RT/);

  // Pengeluaran warga
  const { default: Keluar } = await muat('/src/components/dashboard/PengeluaranBulanan.jsx');
  const t = (id, x) => ({ id, jenis_txn: 'PENGELUARAN', dana: 'IURAN', jumlah: 10000, tanggal: `2026-12-0${id}`, keterangan: `Belanja ${id}`, ...x });
  const keluar = txns => renderToStaticMarkup(h(Keluar, { txns, funds, bulanIni: '2026-12' }));
  const s = keluar([1, 2, 3, 4, 5, 6].map(i => t(i)).concat(t(7, { dana: 'SAWERAN' }), t(8, { keterangan: 'Pencairan pinjaman Budi' }), t(9, { arisan_id: 'a' }), t(1, { id: 'l', tanggal: '2026-11-01', keterangan: 'Bulan lalu' })));
  ada(s, '6 transaksi', fmt(60000), 'Belanja 6', 'Belanja 2', 'Lihat semua (6)', fmtMonth('2026-11'), 'Dana Iuran RT');
  assert.doesNotMatch(s, /Belanja [1789]|Pencairan|Bulan lalu/);
  ada(keluar([]), `Belum ada pengeluaran pada ${fmtMonth('2026-12')}`);

  // Halaman utuh
  const { default: Dashboard } = await muat('/src/pages/Dashboard.jsx');
  const { default: Warga } = await muat('/src/pages/LaporanRTPage.jsx');
  const S = (await muat('/src/store/appStore.js')).default.getInitialState();
  const hasil = { ...fin, totalKas: 60669050, danaArsedia: 18965755, totalPiutang: 30350000, cadangan: 11353295, jumlahPeminjam: 1, funds, activeLoans: [{ id: 'L', nama_peminjam: 'Budi', sisa: 777000, status: 'DISETUJUI' }] };
  const w = (id, x) => ({ id, nama: id, aktif: true, roles: ['warga'], ...x });
  Object.assign(S, { activeCommunityId: 'T', kasStatus: 'siap', funds, loans: [], payments: [], familyGroups: [], wargaList: [w('a'), w('b'), w('c', { aktif: false })], txns: [t(1, { tanggal: todayStr() })], getFin: () => hasil, settings: { ...S.settings, sp_aktif: true } });
  const halaman = (H, ctx) => renderToStaticMarkup(h(R.MemoryRouter, { initialEntries: ['/x'] }, h(R.Routes, null, h(R.Route, { element: h(R.Outlet, { context: ctx }) }, h(R.Route, { path: '/x', element: h(H) })))));
  const empat = ['<h1>Dashboard</h1>', 'Tercatat', 'Tersedia', 'Piutang', 'Cadangan', fmtNum(60669050), fmtNum(18965755), fmtNum(30350000), fmtNum(11353295), 'ringkasan-saldo'];
  for (const ctx of [{ isAdmin: true }, { isBendahara: true }]) {
    const x = halaman(Dashboard, ctx);
    ada(x, ...empat, '<dt>Terdaftar</dt><dd>2</dd>', 'Ditambah 1 ', 'Semua cicilan lancar', 'Pinjaman aktif', 'Budi', 'Disetujui', fmt(777000));
  }
  const biasa = halaman(Dashboard, {}); ada(biasa, 'Daftar kas'); assert.doesNotMatch(biasa, /Tercatat|Terdaftar|Pinjaman aktif/);
  const x = halaman(Warga, {}); ada(x, ...empat, 'Belanja 1'); assert.doesNotMatch(x, /Terdaftar|Pinjaman aktif/);

  const kode = ['src/pages/Dashboard.jsx', 'src/pages/LaporanRTPage.jsx', 'src/components/dashboard/DaftarKas.jsx', 'src/components/dashboard/PengeluaranBulanan.jsx'].map(f => readFileSync(f, 'utf8')).join('\n');
  assert.doesNotMatch(kode, /setFunds|setTxns|addTxn|sync\.|supabase/, 'hanya menampilkan');
  console.log('OK test-dashboard');
} catch (e) { console.error(e); process.exitCode = 1; } finally { await vite.close(); }
process.exit();
