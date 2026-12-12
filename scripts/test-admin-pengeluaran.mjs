// Tes halaman Dana Keluar: logika (sama dengan PengeluaranForm lama) dan tampilan. Tanpa jaringan.
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';
import {
  OTHER_EXPENSE_TYPE, buildPengeluaranPayload, getEffectiveBalance, getExpenseFunds, getExpenseTypes,
  getTalanganInfo, normalizeExpenseTypeId, validatePengeluaran,
} from '../src/lib/adminPengeluaran.js';

let passed = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); passed++; };

const funds = [
  { id: 'KAS', nama: 'Kas RT', saldo: 1000000 },
  { id: 'SP', nama: 'Simpan Pinjam', saldo: 9000000 },
  { id: 'ARS', nama: 'Arisan', saldo: 5000000, is_arisan: true },
  { id: 'SOSIAL', nama: 'Dana Sosial', saldo: 600000 },
  { id: 'LAIN_LAIN', nama: 'Dana Lain-Lain', saldo: 0 },
];
const fin = { piutangByFund: { SOSIAL: 100000 } };

eq(getEffectiveBalance(funds[3], fin), 500000, 'Saldo efektif = saldo - piutang');
eq(getEffectiveBalance({ id: 'X', saldo: 100 }, { piutangByFund: { X: 500 } }), 0, 'Saldo efektif tidak minus');
eq(getExpenseFunds(funds, fin).map(f => [f.id, f.efektif]), [['KAS', 1000000], ['SOSIAL', 500000], ['LAIN_LAIN', 0]], 'Tanpa SP & arisan, saldo terbesar dulu');

const types = getExpenseTypes(
  [{ id: 'KONSUMSI', nama: 'Konsumsi' }, { id: 'LAMA', nama: 'Lama', aktif: false }, { id: 'LAINNYA', nama: 'Lainnya' }],
  [
    { jenis_txn: 'PENGELUARAN', metadata: { expense_category: { id: 'LISTRIK', name: 'Listrik' } } },
    { jenis_txn: 'PENGELUARAN', metadata: { expense_category: { id: 'LAMA', name: 'Lama' } } },
    { jenis_txn: 'IURAN', metadata: { expense_category: { id: 'X', name: 'X' } } },
  ],
);
eq(types, [{ id: 'KONSUMSI', nama: 'Konsumsi' }, { id: 'LISTRIK', nama: 'Listrik' }], 'Jenis: pengaturan + riwayat, yang disembunyikan & Lainnya tidak ikut');
eq(normalizeExpenseTypeId('  Konsumsi rapat RT! '), 'KONSUMSI_RAPAT_RT', 'ID jenis dinormalisasi');

eq(getTalanganInfo({ funds, fin, dana: 'KAS', jumlah: 900000 }), '', 'Saldo cukup: tanpa talangan');
assert.match(getTalanganInfo({ funds, fin, dana: 'SOSIAL', jumlah: 700000 }), /kurang Rp 200\.000.*ditalangi otomatis oleh Dana Kas RT/); passed++;
assert.match(getTalanganInfo({ funds: [funds[4]], fin, dana: 'LAIN_LAIN', jumlah: 10000 }), /MINUS/); passed++;

eq(validatePengeluaran({}), 'Pilih sumber dana.', 'Wajib sumber dana');
eq(validatePengeluaran({ dana: 'KAS' }), 'Isi jumlah pengeluaran.', 'Wajib jumlah');
eq(validatePengeluaran({ dana: 'KAS', jumlah: 5000 }), 'Pilih jenis pengeluaran.', 'Wajib jenis');
eq(validatePengeluaran({ dana: 'KAS', jumlah: 5000, jenis: OTHER_EXPENSE_TYPE, ket: '  ' }), 'Keterangan wajib diisi untuk jenis Lainnya.', 'Lainnya wajib keterangan');
eq(validatePengeluaran({ dana: 'KAS', jumlah: 5000, jenis: 'KONSUMSI', uploading: true }), 'Tunggu upload bukti selesai.', 'Tunggu upload');
eq(validatePengeluaran({ dana: 'KAS', jumlah: 5000, jenis: 'KONSUMSI' }), '', 'Valid');

// Payload harus sama persis dengan PengeluaranForm lama.
eq(buildPengeluaranPayload({ dana: 'KAS', jumlah: 75000, jenis: 'KONSUMSI', jenisNama: 'Konsumsi', ket: ' rapat RT ', tgl: '2026-12-12', bukti: 'img', metode: 'transfer' }), {
  dana: 'KAS', jumlah: 75000, ket: 'Konsumsi - rapat RT', tgl: '2026-12-12', bukti: 'img', metode: 'transfer',
  expense_category: { id: 'KONSUMSI', name: 'Konsumsi' },
}, 'Payload jenis tersimpan');
eq(buildPengeluaranPayload({ dana: 'KAS', jumlah: 75000, jenis: 'KONSUMSI', jenisNama: 'Konsumsi', tgl: '2026-12-12' }).ket, 'Konsumsi', 'Tanpa keterangan: nama jenis saja');
eq(buildPengeluaranPayload({ dana: 'KAS', jumlah: 1000, jenis: OTHER_EXPENSE_TYPE, ket: 'Beli paku', tgl: '2026-12-12' }), {
  dana: 'KAS', jumlah: 1000, ket: 'Beli paku', tgl: '2026-12-12', bukti: '', metode: 'cash',
  expense_category: { id: 'LAINNYA', name: 'Lainnya' },
}, 'Payload Lainnya');

// Tampilan.
const vite = await createServer({
  configFile: false,
  plugins: [react()],
  cacheDir: 'node_modules/.vite-test-pengeluaran',
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
  css: { postcss: { plugins: [] } },
});
try {
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { default: Page } = await vite.ssrLoadModule('/src/components/AdminPengeluaranPage.jsx');
  const html = renderToStaticMarkup(createElement(Page, { funds, fin, txns: [], expenseTypes: [{ id: 'KONSUMSI', nama: 'Konsumsi' }], onSave: () => true, onClose: () => {} }));
  const has = (text, msg) => { assert.ok(html.includes(text), `${msg}: "${text}" tidak ada`); passed++; };
  has('Dana Keluar', 'judul');
  has('Hari ini,', 'tanggal sebagai teks');
  has('<select id="apg-dana"', 'sumber dana berupa dropdown');
  has('Kas RT · Rp 1.000.000', 'pilihan dompet beserta saldo');
  assert.ok(!html.includes('Dana Lain-Lain'), 'Dompet bersaldo nol tidak tampil'); passed++;
  assert.ok(!html.includes('Simpan Pinjam') && !html.includes('>Arisan<'), 'SP & arisan tidak tampil'); passed++;
  has('inputMode="numeric"', 'jumlah pakai keyboard angka');
  has('Konsumsi', 'chip jenis');
  has('Lainnya', 'chip Lainnya');
  has('Kelola jenis', 'tautan kelola');
  has('Transfer', 'tombol metode');
  has('Periksa &amp; simpan', 'tombol periksa');
  assert.ok(!html.includes('type="date"'), 'Tidak ada kolom tanggal yang bisa diubah'); passed++;
} finally {
  await vite.close();
}

console.log(`✓ test-admin-pengeluaran: ${passed} cek lulus`);
