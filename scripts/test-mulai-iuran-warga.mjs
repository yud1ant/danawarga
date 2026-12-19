// Tes bulan mulai ditagih iuran per warga (ANALISIS-MULAI-IURAN-PER-WARGA-2026-12-12.md). Tanpa jaringan.
import assert from 'node:assert/strict';
import { getIuranStartMonth, getJenisIuranMulai, getWargaIuranMulai, isIuranMonthBilled, IURAN_MULAI_KEY } from '../src/utils.js';
import { buildAdminIuranItems, countUnpaidIuranMonths } from '../src/lib/adminMultiPayment.js';

let passed = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); passed++; };

const settings = {
  iuran_mulai: '2026-06',
  jenis_iuran: [{ id: 'IUR1', nama: 'Iuran RT', fund_id: 'KAS', nominal: 25000, berlaku_kk: true }],
};
const lama = { id: 'w1', nama: 'Lama', roles: ['warga'], iuran: {} };
const baru = { id: 'w2', nama: 'Baru', roles: ['warga'], iuran: { [IURAN_MULAI_KEY]: '2026-10' } };
const salah = { id: 'w3', nama: 'Isian salah', roles: ['warga'], iuran: { [IURAN_MULAI_KEY]: '2026-13' } };
const awal = { id: 'w4', nama: 'Lebih awal', roles: ['warga'], iuran: { [IURAN_MULAI_KEY]: '2026-01' } };

eq(getWargaIuranMulai(baru), '2026-10', 'Bulan mulai warga terbaca');
eq(getWargaIuranMulai(salah), '', 'Isian bulan tidak sah diabaikan');
eq(getIuranStartMonth(lama, settings), '2026-06', 'Kosong = ikut mulai komunitas');
eq(getIuranStartMonth(baru, settings), '2026-10', 'Warga baru mulai Oktober');
eq(getIuranStartMonth(salah, settings), '2026-06', 'Isian salah = ikut komunitas');
eq(getIuranStartMonth(awal, settings), '2026-06', 'Tidak bisa lebih awal dari komunitas');
eq([isIuranMonthBilled(baru, settings, '2026-09'), isIuranMonthBilled(baru, settings, '2026-10')], [false, true], 'Bulan sebelum mulai tidak ditagih');

const months = ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];
const wargaList = [lama, baru];
const txns = [
  { jenis_txn: 'IURAN', dana: 'KAS', warga_id: 'w2', bulan: '2026-10', jumlah: 25000 },
  // Terlanjur bayar sebelum bulan mulai: tetap tampil sebagai lunas.
  { jenis_txn: 'IURAN', dana: 'KAS', warga_id: 'w2', bulan: '2026-08', jumlah: 25000 },
];
const args = { settings, wargaList, familyGroups: [], txns, transferReports: [], arisans: [], months };
const itemBaru = buildAdminIuranItems({ ...args, warga: baru })[0];
eq(itemBaru.unpaid, ['2026-11', '2026-12'], 'Multi Payment: belum bayar hanya mulai Oktober');
eq(itemBaru.allMonths, ['2026-08', '2026-10', '2026-11', '2026-12'], 'Bulan lunas sebelum mulai tetap tampil');
const itemLama = buildAdminIuranItems({ ...args, warga: lama })[0];
eq(itemLama.unpaid.length, 7, 'Warga lama tetap dari Juni');
eq(countUnpaidIuranMonths({ ...args, warga: baru }, '2026-12'), 2, 'Hitungan nunggak warga baru');

// ── Mulai per jenis iuran (ANALISIS-MULAI-IURAN-PER-JENIS-2026-12-19.md) ──
const jenisA = settings.jenis_iuran[0];
const perJenis = { id: 'w5', nama: 'Per jenis', roles: ['warga'], iuran: { [IURAN_MULAI_KEY]: '2026-08', IUR1: { aktif: true, mulai: '2026-10' } } };
const perJenisAwal = { id: 'w6', nama: 'Jenis lebih awal', roles: ['warga'], iuran: { [IURAN_MULAI_KEY]: '2026-08', IUR1: { aktif: true, mulai: '2026-07' } } };
eq(getJenisIuranMulai(perJenis, jenisA), '2026-10', 'Mulai per jenis terbaca');
eq(getIuranStartMonth(perJenis, settings, jenisA), '2026-10', 'Jenis C mulai Oktober');
eq(getIuranStartMonth(perJenis, settings), '2026-08', 'Tanpa jenis = mulai warga (perilaku lama)');
eq(getIuranStartMonth(perJenis, settings, { id: 'LAIN' }), '2026-08', 'Jenis lain ikut mulai warga');
eq(getIuranStartMonth(perJenisAwal, settings, jenisA), '2026-08', 'Mulai jenis tidak bisa lebih awal dari mulai warga');
eq(getIuranStartMonth({ iuran: { IUR1: { mulai: '2026-99' } } }, settings, jenisA), '2026-06', 'Isian jenis salah diabaikan');
eq(isIuranMonthBilled(perJenis, settings, '2026-09', jenisA), false, 'September belum ditagih untuk jenis C');
const itemPerJenis = buildAdminIuranItems({ ...args, wargaList: [perJenis], warga: perJenis })[0];
eq(itemPerJenis.unpaid, ['2026-10', '2026-11', '2026-12'], 'Multi Payment: jenis C belum bayar mulai Oktober');

console.log(`✓ test-mulai-iuran-warga: ${passed} cek lulus`);
