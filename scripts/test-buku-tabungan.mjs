// Tes buku tabungan per warga: hitungan saldo berjalan dan tampilan. Tanpa jaringan.
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';
import { getBukuTabungan, getSaldoTabunganGabungan } from '../src/lib/bukuTabungan.js';

// Rincian Transaksi memuat store aplikasi, yang membaca localStorage saat dimuat.
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
let passed = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); passed++; };

const t = (id, tanggal, jenis_txn, jenis, jumlah, extra = {}) => ({
  id, tenant_id: 'x', tanggal, created_at: `${tanggal}T08:00:00Z`, jenis_txn, jenis, dana: 'SP', jumlah, warga_id: 'A', ...extra,
});
const txns = [
  t('s3', '2026-03-12', 'SIMPANAN', 'MASUK', 1000000, { jenis_simpanan: 'keluarga' }),
  t('s1', '2026-01-05', 'SIMPANAN', 'MASUK', 500000),
  t('p1', '2026-04-20', 'PENARIKAN', 'KELUAR', 300000, { keterangan: 'Penarikan Simpanan: Bayar sekolah (A)' }),
  t('s2', '2026-02-05', 'SIMPANAN', 'MASUK', 500000),
  // Tanggal sama dengan s2, diinput lebih dulu: harus di atas s2.
  t('s2a', '2026-02-05', 'SIMPANAN', 'MASUK', 100000, { created_at: '2026-02-05T07:00:00Z' }),
  // Bukan simpanan: angsuran dan pencairan pinjaman tidak boleh masuk buku.
  t('a1', '2026-02-10', 'ANGSURAN', 'MASUK', 250000),
  t('c1', '2026-01-10', 'PENGELUARAN', 'KELUAR', 2000000, { keterangan: 'Pencairan Pinjaman: Modal (A)' }),
  // Warga lain dan dana lain tidak ikut.
  t('b1', '2026-01-06', 'SIMPANAN', 'MASUK', 999000, { warga_id: 'B' }),
  t('r1', '2026-01-07', 'SIMPANAN', 'MASUK', 777000, { dana: 'RT' }),
];
const withdrawals = [
  { id: 'w1', warga_id: 'A', status: 'APPROVED', jumlah: 300000, tanggal: '2026-04-20' },
  { id: 'w2', warga_id: 'A', status: 'DISETUJUI', jumlah: 200000, tanggal: '2026-05-01' },
  { id: 'w3', warga_id: 'A', status: 'DITOLAK', jumlah: 900000, tanggal: '2026-05-02' },
  { id: 'w4', warga_id: 'C', status: 'PENDING', jumlah: 500000, tanggal: '2026-05-03', allocation: [{ warga_id: 'C', jumlah: 350000 }, { warga_id: 'A', jumlah: 150000 }] },
];

const buku = getBukuTabungan(txns, withdrawals, 'A');
eq(buku.rows.map(r => r.txn.id), ['s1', 's2a', 's2', 's3', 'p1'], 'Urutan paling lama dulu, tanggal sama menurut waktu input');
eq(buku.rows.map(r => r.saldo), [500000, 600000, 1100000, 2100000, 1800000], 'Saldo berjalan');
eq([buku.totalSetor, buku.countSetor, buku.totalTarik, buku.countTarik, buku.saldo], [2100000, 4, 300000, 1, 1800000], 'Jumlah');
eq(buku.rows.find(r => r.txn.id === 's3').keluarga, true, 'Setoran keluarga ditandai');
eq(buku.menunggu.map(w => [w.id, w.jumlah]), [['w2', 200000], ['w4', 150000]], 'Menunggu: milik sendiri + porsi keluarga, tanpa yang ditolak/cair');
eq(buku.totalMenunggu, 350000, 'Total menunggu');

// Saldo akhir buku = rumus Rekap Simpanan per Warga di SIMPIN.
const rekap = (wid) => {
  const masuk = txns.filter(x => x.dana === 'SP' && x.warga_id === wid && x.jenis_txn === 'SIMPANAN' && x.jenis === 'MASUK').reduce((s, x) => s + x.jumlah, 0);
  const tarik = txns.filter(x => x.dana === 'SP' && x.warga_id === wid && x.jenis_txn === 'PENARIKAN').reduce((s, x) => s + x.jumlah, 0);
  return masuk - tarik;
};
eq(buku.saldo, rekap('A'), 'Saldo buku sama dengan rekap warga A');
eq(getBukuTabungan(txns, withdrawals, 'B').saldo, rekap('B'), 'Saldo buku sama dengan rekap warga B');
eq(getBukuTabungan(txns, withdrawals, '').rows, [], 'Tanpa warga: kosong');

// Laporan per periode: sampai akhir bulan, tanpa catatan penarikan menunggu.
const feb = getBukuTabungan(txns, withdrawals, 'A', { sampaiBulan: '2026-02' });
eq(feb.rows.map(r => r.txn.id), ['s1', 's2a', 's2'], 'Sampai akhir Februari');
eq([feb.totalSetor, feb.totalTarik, feb.saldo], [1100000, 0, 1100000], 'Jumlah sampai Februari');
eq(feb.menunggu, [], 'Buku periode tidak menampilkan penarikan menunggu');
eq(getBukuTabungan(txns, withdrawals, 'A', { sampaiBulan: '2026-12' }).saldo, buku.saldo, 'Periode sampai sekarang = buku terkini');
// Rumus lama Laporan (semua MASUK/KELUAR dana SP) ikut menghitung angsuran dan pencairan pinjaman.
const lamaMasuk = txns.filter(x => x.dana === 'SP' && x.warga_id === 'A' && x.jenis === 'MASUK').reduce((s, x) => s + x.jumlah, 0);
assert.notEqual(lamaMasuk, buku.totalSetor, 'Rumus lama memang berbeda (angsuran ikut)'); passed++;
eq(getBukuTabungan(txns, withdrawals, 'Z').saldo, 0, 'Warga tanpa transaksi: saldo 0');

// Syarat minimal saldo untuk pengajuan pinjaman (contoh di diskusi, minimal 50 rb).
const syarat = [
  { id: 'k1', dana: 'SP', jenis_txn: 'SIMPANAN', jenis: 'MASUK', jumlah: 20000, warga_id: 'KK', tanggal: '2026-01-01' },
  { id: 'k2', dana: 'SP', jenis_txn: 'ANGSURAN', jenis: 'MASUK', jumlah: 1500000, warga_id: 'KK', tanggal: '2026-02-01' },
  { id: 'k3', dana: 'SP', jenis_txn: 'PENGELUARAN', jenis: 'KELUAR', jumlah: 2000000, warga_id: 'KK', tanggal: '2026-01-15', keterangan: 'Pencairan Pinjaman: Modal (KK)' },
  { id: 'i1', dana: 'SP', jenis_txn: 'SIMPANAN', jenis: 'MASUK', jumlah: 40000, warga_id: 'ISTRI', tanggal: '2026-01-02' },
  { id: 'i2', dana: 'SP', jenis_txn: 'SIMPANAN', jenis: 'MASUK', jumlah: 10000, warga_id: 'ISTRI', tanggal: '2026-03-02' },
  { id: 'i3', dana: 'SP', jenis_txn: 'PENARIKAN', jenis: 'KELUAR', jumlah: 10000, warga_id: 'ISTRI', tanggal: '2026-04-02' },
];
const lamaKK = syarat.filter(x => x.warga_id === 'KK' && x.dana === 'SP' && x.jenis === 'MASUK').reduce((s, x) => s + x.jumlah, 0);
eq(lamaKK, 1520000, 'Rumus lama: angsuran ikut jadi tabungan (lolos syarat 50 rb)');
eq(getSaldoTabunganGabungan(syarat, ['KK']), 20000, 'Kepala keluarga sendirian: 20 rb, tidak lolos syarat 50 rb');
eq(getSaldoTabunganGabungan(syarat, ['KK', 'ISTRI']), 60000, 'Akumulasi keluarga: 20 rb + 40 rb, lolos syarat 50 rb');
eq(getSaldoTabunganGabungan(syarat, ['KK', 'KK', '', null]), 20000, 'Anggota dobel/kosong tidak dihitung dua kali');
eq(getSaldoTabunganGabungan(syarat, []), 0, 'Tanpa anggota: 0');

// Tampilan.
const vite = await createServer({
  configFile: false,
  plugins: [react()],
  cacheDir: 'node_modules/.vite-test-buku',
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
});
try {
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { default: Modal, BukuTabunganList } = await vite.ssrLoadModule('/src/components/BukuTabungan.jsx');
  const has = (html, text, msg) => { assert.ok(html.includes(text), `${msg}: "${text}" tidak ada`); passed++; };
  const lacks = (html, text, msg) => { assert.ok(!html.includes(text), `${msg}: "${text}" seharusnya tidak ada`); passed++; };

  const html = renderToStaticMarkup(createElement(Modal, {
    warga: { id: 'A', nama: 'Warga Contoh' }, txns, withdrawals, wName: () => '-', fundNames: {}, onClose: () => {},
  }));
  has(html, 'Buku tabungan', 'judul');
  has(html, 'Warga Contoh', 'nama warga');
  has(html, 'Rp 2.100.000', 'total setor');
  has(html, '4 kali', 'jumlah setoran');
  has(html, 'Saldo Rp 1.800.000', 'saldo berjalan akhir');
  has(html, '−Rp 300.000', 'penarikan merah');
  has(html, 'tabungan keluarga', 'tanda keluarga');
  has(html, 'Penarikan menunggu pencairan', 'catatan menunggu');
  has(html, 'Rp 350.000', 'nominal menunggu');
  lacks(html, 'Rp 250.000', 'angsuran tidak tampil');
  lacks(html, 'Rp 999.000', 'warga lain tidak tampil');
  assert.ok(html.indexOf('5 Jan 2026') < html.indexOf('20 Apr 2026'), 'urutan lama di atas'); passed++;
  eq(renderToStaticMarkup(createElement(Modal, { warga: null, txns, withdrawals, onClose: () => {} })), '', 'tanpa warga modal tidak tampil');

  const periode = renderToStaticMarkup(createElement(Modal, {
    warga: { id: 'A', nama: 'Warga Contoh' }, txns, withdrawals, sampaiBulan: '2026-02', wName: () => '-', fundNames: {}, onClose: () => {},
  }));
  has(periode, 'sampai akhir Feb 2026', 'keterangan periode di Laporan');
  lacks(periode, 'Penarikan menunggu pencairan', 'periode tanpa catatan menunggu');
  lacks(periode, '20 Apr 2026', 'transaksi setelah periode tidak tampil');

  const kosong = renderToStaticMarkup(createElement(BukuTabunganList, { buku: getBukuTabungan([], [], 'A') }));
  has(kosong, 'Belum ada setoran atau penarikan', 'buku kosong');
} finally {
  await vite.close();
}

console.log(`✓ test-buku-tabungan: ${passed} cek lulus`);
