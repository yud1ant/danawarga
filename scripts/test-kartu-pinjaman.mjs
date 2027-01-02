// Tes kartu pinjaman per warga: hitungan dan tampilan. Tanpa jaringan.
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';
import { getKartuPinjaman, getPaymentAmount, getRekapPinjamanPerWarga } from '../src/lib/kartuPinjaman.js';

let passed = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); passed++; };
const JT = 1000000;

const loan = (id, warga_id, tanggal, jumlah, sisa, status, extra = {}) => ({
  id, warga_id, nama_peminjam: `Warga ${warga_id}`, tanggal, created_at: `${tanggal}T08:00:00Z`, jumlah, sisa, status, tujuan: 'Usaha', ...extra,
});
const loans = [
  loan('L1', 'A', '2026-01-05', 3 * JT, 0, 'LUNAS'),          // migrasi: 1 jt dibayar sebelum aplikasi
  loan('L2', 'A', '2026-03-02', 4 * JT, 0, 'LUNAS'),
  loan('L3', 'A', '2026-11-06', 5 * JT, 4 * JT, 'AKTIF'),
  loan('L4', 'A', '2026-11-20', 2 * JT, 2 * JT, 'DITOLAK'),
  loan('L5', 'A', '2026-12-01', 1 * JT, 1 * JT, 'PENDING'),
  loan('L6', 'B', '2026-10-01', 7 * JT, 6 * JT, 'TERLAMBAT'),
  loan('L7', 'C', '2026-02-01', 1 * JT, 0, 'LUNAS'),
];
const pay = (id, loan_id, tanggal, jumlah, extra = {}) => ({ id, loan_id, tanggal, created_at: `${tanggal}T09:00:00Z`, jumlah, metode: 'cash', ...extra });
const payments = [
  pay('p1', 'L1', '2026-02-10', 2 * JT),
  pay('p2', 'L2', '2026-04-01', 1.5 * JT),
  pay('p3', 'L2', '2026-05-01', 2.5 * JT, { keterangan: 'Pelunasan' }),
  pay('p4', 'L3', '2026-12-01', 1 * JT),
  pay('p5', 'L6', '2026-11-01', 1 * JT),
];
const txns = [
  { id: 'j1', dana: 'JASA_ADMIN', jenis: 'MASUK', jumlah: 120000, warga_id: 'A', jenis_txn: 'LAIN_LAIN' },
  { id: 'j2', dana: 'JASA_ADMIN', jenis: 'MASUK', jumlah: 80000, warga_id: 'A', jenis_txn: 'IURAN' },
  { id: 'j3', dana: 'JASA_ADMIN', jenis: 'MASUK', jumlah: 50000, warga_id: 'B', jenis_txn: 'LAIN_LAIN' },
  { id: 'x1', dana: 'SP', jenis: 'MASUK', jumlah: 999000, warga_id: 'A', jenis_txn: 'ANGSURAN' },
];

eq(getPaymentAmount({ jumlah_bayar: 0, jumlah: 500 }), 500, 'Nominal cicilan dari kolom jumlah');
eq(getPaymentAmount({ jumlah_bayar: 700, jumlah: 500 }), 700, 'jumlah_bayar didahulukan (aturan lama)');

const k = getKartuPinjaman(loans, payments, txns, 'A');
eq(k.loans.map(r => r.loan.id), ['L5', 'L4', 'L3', 'L2', 'L1'], 'Daftar pinjaman terbaru di atas');
eq([k.totalDipinjam, k.totalDibayar, k.totalSisa], [12 * JT, 8 * JT, 4 * JT], 'Total dipinjam/dibayar/sisa (tanpa ditolak & diproses)');
eq([k.countAktif, k.countLunas, k.countDitolak, k.countProses], [1, 2, 1, 1], 'Hitungan status');
eq(k.cicilan.map(r => [r.id, r.jumlah, r.sisa]), [
  ['L1:sebelum-aplikasi', 1 * JT, 2 * JT],
  ['p1', 2 * JT, 0],
  ['p2', 1.5 * JT, 2.5 * JT],
  ['p3', 2.5 * JT, 0],
  ['p4', 1 * JT, 4 * JT],
], 'Riwayat cicilan paling lama di atas, sisa per pinjaman');
eq(k.cicilan.reduce((s, r) => s + r.jumlah, 0), k.totalDibayar, 'Jumlah cicilan = total dibayar (jumlah − sisa)');
eq([k.totalJasa, k.countJasa], [200000, 2], 'Jasa/admin per warga dari dompet Jasa Admin');
eq(k.loans.find(r => r.loan.id === 'L3').pct, 20, 'Persen terbayar pinjaman aktif');
eq(getKartuPinjaman(loans, payments, txns, '').loans, [], 'Tanpa warga: kosong');

const rekap = getRekapPinjamanPerWarga(loans);
eq(rekap.rows.map(r => r.warga_id), ['B', 'A', 'C'], 'Urut sisa aktif terbesar');
eq(rekap.rows.find(r => r.warga_id === 'A'), {
  warga_id: 'A', nama: 'Warga A', countPinjaman: 5, countAktif: 1, countLunas: 2, countDitolak: 1,
  totalDipinjam: 12 * JT, totalSisa: 4 * JT, terbaru: '2026-12-01',
}, 'Baris warga A');
eq(rekap.ringkasan, { totalDipinjam: 20 * JT, countDipinjam: 5, totalSisa: 10 * JT, countAktif: 2, countPeminjamAktif: 2 }, 'Ringkasan komunitas');
eq(getRekapPinjamanPerWarga(loans, 'LUNAS').rows.map(r => r.warga_id), ['A', 'C'], 'Filter status: warga yang punya pinjaman LUNAS');
eq(getRekapPinjamanPerWarga(loans, 'TERLAMBAT').rows.map(r => r.warga_id), ['B'], 'Filter status TERLAMBAT');

// Tampilan.
const vite = await createServer({
  configFile: false,
  plugins: [react()],
  cacheDir: 'node_modules/.vite-test-kartu',
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
});
try {
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { default: Modal, KartuPinjamanContent } = await vite.ssrLoadModule('/src/components/KartuPinjaman.jsx');
  const has = (html, text, msg) => { assert.ok(html.includes(text), `${msg}: "${text}" tidak ada`); passed++; };

  const html = renderToStaticMarkup(createElement(Modal, {
    warga: { warga_id: 'A', nama: 'Warga A' }, loans, payments, txns, onOpenLoan: () => {}, onClose: () => {},
  }));
  has(html, 'Kartu pinjaman', 'judul');
  has(html, 'Rp 12.000.000', 'total dipinjam');
  has(html, 'Rp 8.000.000', 'sudah dibayar');
  has(html, 'Rp 4.000.000', 'sisa');
  has(html, '1 ditolak (tidak dihitung)', 'ditolak disebut tapi tidak dihitung');
  has(html, 'Dibayar sebelum aplikasi', 'baris migrasi');
  has(html, 'Jasa/admin dibayar', 'jasa admin');
  has(html, '>Lunas<', 'cicilan pelunasan');
  assert.ok(html.indexOf('<b>1 Des 2026</b>') > 0 && html.indexOf('<b>1 Des 2026</b>') < html.indexOf('Dibayar sebelum aplikasi'), 'cicilan terbaru di atas'); passed++;
  eq(renderToStaticMarkup(createElement(Modal, { warga: null, loans, payments, txns, onClose: () => {} })), '', 'tanpa warga tidak tampil');
  has(renderToStaticMarkup(createElement(KartuPinjamanContent, { kartu: getKartuPinjaman([], [], [], 'Z') })), 'Belum ada pinjaman', 'kartu kosong');
} finally {
  await vite.close();
}

console.log(`✓ test-kartu-pinjaman: ${passed} cek lulus`);
