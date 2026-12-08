// Tes fungsi murni setoran gabungan admin (src/lib/adminMultiPayment.js). Tanpa jaringan.
import assert from 'node:assert/strict';
import {
  adminIuranMonths,
  buildAdminIuranItems,
  buildAdminMultiItems,
  calcLoanAdminFee,
  countUnpaidIuranMonths,
  createAdminBatchId,
  filterWargaOptions,
  getWargaActiveLoans,
  parseNominal,
  sumItems,
  validateAdminMultiItems,
} from '../src/lib/adminMultiPayment.js';

let passed = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); passed++; };
const ok = (v, msg) => { assert.ok(v, msg); passed++; };

const settings = {
  iuran_mulai: '2026-01',
  jenis_iuran: [
    { id: 'rt', nama: 'Kas RT', fund_id: 'RT', nominal: 20000 },
    { id: 'sos', nama: 'Sosial', fund_id: 'SOS', nominal: 5000, berlaku_anggota: true },
    { id: 'ars', nama: 'Arisan', fund_id: 'FUND-A1', nominal: 50000 },
  ],
  admin_fee_aktif: true,
};
const wargaList = [
  { id: 'kk', nama: 'Budi', roles: ['warga'], hp: '0811', dawis: 'D1' },
  { id: 'istri', nama: 'Sri', roles: ['warga'], hp: '0812' },
  { id: 'solo', nama: 'Andi', roles: ['warga'], hp: '0813', dawis: 'D2' },
  { id: 'off', nama: 'Nonaktif', roles: ['warga'], aktif: false },
];
const familyGroups = [{ id: 'f1', admin_id: 'kk', anggota: [{ id: 'kk', status: 'active' }, { id: 'istri', status: 'active' }], goals: [{ id: 'goal_1', nama: 'Lebaran' }] }];
const arisans = [{ id: 'A1', fund_id: 'FUND-A1', status: 'ACTIVE' }];
const txns = [{ jenis_txn: 'IURAN', dana: 'RT', warga_id: 'kk', bulan: '2026-01' }];
const transferReports = [
  { id: 'TR1', status: 'MENUNGGU_KONFIRMASI', warga_id: 'kk', items: [
    { jenis: 'iuran', meta: { dana: 'RT', bulan: ['2026-02'] } },
    { jenis: 'angsuran', meta: { loan_id: 'L2' } },
  ] },
];
const months = adminIuranMonths('2026-01', new Date(2026, 11, 8));
eq(months.length, 24, 'Bulan iuran 2026 + 2027');
ok(months.includes('2027-12') && months.includes('2026-01'), 'Rentang bulan benar');

const items = buildAdminIuranItems({ warga: wargaList[0], settings, wargaList, familyGroups, txns, transferReports, arisans, months });
eq(items.map(i => i.selectionKey), ['kk__rt', 'kk__sos', 'istri__sos'], 'KK + anggota, tanpa iuran arisan');
const rt = items[0];
ok(rt.paid.has('2026-01') && !rt.unpaid.includes('2026-01'), 'Bulan lunas terkunci');
ok(rt.pending.has('2026-02') && !rt.unpaid.includes('2026-02'), 'Bulan menunggu verifikasi terkunci');
eq(items[2].scope, 'anggota', 'Iuran istri bertanda anggota');
const solo = buildAdminIuranItems({ warga: wargaList[2], settings, wargaList, familyGroups, txns, arisans, months });
eq(solo.map(i => [i.selectionKey, i.scope]), [['solo__rt', 'kepala'], ['solo__sos', 'kepala']], 'Warga tanpa keluarga');
eq(countUnpaidIuranMonths({ warga: wargaList[0], settings, wargaList, familyGroups, txns, transferReports, arisans, months }, '2026-03'), 3, 'Tunggakan s/d Maret dihitung per bulan');

eq(filterWargaOptions({ wargaList, familyGroups, scope: 'kepala' }).map(w => w.id), ['solo', 'kk'], 'Filter kepala keluarga + urut nama');
eq(filterWargaOptions({ wargaList, familyGroups, scope: 'semua', query: '0812' }).map(w => w.id), ['istri'], 'Cari lewat HP');
eq(filterWargaOptions({ wargaList, familyGroups, scope: 'semua', dawis: 'D1' }).map(w => w.id), ['kk', 'istri'], 'Anggota ikut dawis kepala');

const loans = [
  { id: 'L1', warga_id: 'kk', status: 'AKTIF', sisa: 600000, jumlah: 1000000, admin_fee: 50000, tujuan: 'Modal' },
  { id: 'L2', warga_id: 'kk', status: 'TERLAMBAT', sisa: 300000, jumlah: 300000, tujuan: 'Sekolah' },
  { id: 'L3', warga_id: 'kk', status: 'LUNAS', sisa: 0 },
  { id: 'L4', warga_id: 'solo', status: 'AKTIF', sisa: 100000 },
];
const active = getWargaActiveLoans('kk', loans, transferReports, []);
eq(active.map(l => [l.id, l.pendingTransfer]), [['L1', false], ['L2', true]], 'Pinjaman aktif + tanda transfer menunggu');
eq(getWargaActiveLoans('istri', loans, [], []).length, 0, 'Warga tanpa utang: tidak ada angsuran');
eq(calcLoanAdminFee(loans[0], { settings }), 50000, 'Biaya admin pinjaman');
eq(calcLoanAdminFee({ ...loans[0], admin_fee_lunas: true }, { settings }), 0, 'Biaya admin lunas = 0');
eq(calcLoanAdminFee(loans[0], { settings: { admin_fee_aktif: false } }), 0, 'Biaya admin nonaktif');

const built = buildAdminMultiItems({
  iuranItems: items,
  selection: { kk__rt: ['2026-03', '2026-01', '2026-02', '2026-04'], istri__sos: ['2026-03'] },
  savings: { kk: '50.000', goal_1: '5000' },
  savingTargets: [wargaList[0], wargaList[1]],
  goals: familyGroups[0].goals,
  familySavings: '10.000',
  loans: active,
  loanPayments: { L1: '700000', L2: '300000' },
  loanFees: { L1: 50000 },
  other: { nominal: '15.000', keterangan: 'Sumbangan 17an', donasi: true },
});
eq(built.map(i => i.jenis), ['iuran', 'iuran', 'simpanan', 'tabungan_keluarga', 'simpanan_goal', 'angsuran', 'biaya_admin', 'lain_lain'], 'Urutan & jenis item');
eq(built[0].meta.bulan, ['2026-03', '2026-04'], 'Bulan lunas/menunggu dibuang, sisanya urut');
eq(built[0].nominal, 40000, 'Nominal iuran = bulan x tarif');
eq(built[1].label, 'Sosial - Sri', 'Label iuran anggota');
eq(built[5].nominal, 600000, 'Angsuran dibatasi sisa pinjaman');
ok(!built.some(i => i.meta?.loan_id === 'L2'), 'Pinjaman yang menunggu transfer tidak ikut');
eq(built[7].meta.donasi, true, 'Lain-lain ditandai donasi');
eq(sumItems(built), 40000 + 5000 + 50000 + 10000 + 5000 + 600000 + 50000 + 15000, 'Total');
eq(validateAdminMultiItems(built, { wargaId: 'kk', date: '2026-12-08', method: 'cash' }).valid, true, 'Item sah');

const cicil = buildAdminMultiItems({ loans: active, loanPayments: { L1: '200000' }, loanFees: { L1: 50000 } });
eq(cicil.map(i => i.jenis), ['angsuran'], 'Cicilan biasa tanpa biaya admin');
eq(parseNominal('Rp 1.250.000'), 1250000, 'Parse nominal');
eq(validateAdminMultiItems([], { wargaId: 'kk', date: '2026-12-08', method: 'cash' }).errors, ['Isi minimal satu setoran.'], 'Kosong ditolak');
eq(validateAdminMultiItems([{ jenis: 'biaya_admin', nominal: 1, meta: { loan_id: 'L1' } }], { wargaId: 'kk', date: '2026-12-08', method: 'cash' }).valid, false, 'Biaya admin sendirian ditolak');
eq(validateAdminMultiItems([{ jenis: 'simpanan', nominal: 1 }], { wargaId: '', date: 'x', method: 'qris' }).errors.length, 3, 'Warga/tanggal/metode diperiksa');
const a = createAdminBatchId(); const b = createAdminBatchId();
ok(a.startsWith('AMP-') && a !== b && a.length <= 120, 'Batch id unik');

console.log(`✓ test-admin-multi-payment: ${passed} cek lulus`);
