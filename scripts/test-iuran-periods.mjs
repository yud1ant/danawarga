import assert from 'node:assert/strict';

import { genMonthsForYear } from '../src/utils.js';
import { groupIuranPeriods, iuranPeriodForYear } from '../src/lib/iuranMonthSelection.js';

assert.deepEqual(genMonthsForYear('2025-01', 2027), [
  '2027-12', '2027-11', '2027-10', '2027-09', '2027-08', '2027-07',
  '2027-06', '2027-05', '2027-04', '2027-03', '2027-02', '2027-01',
]);
assert.deepEqual(genMonthsForYear('2027-04', 2027), [
  '2027-12', '2027-11', '2027-10', '2027-09', '2027-08', '2027-07',
  '2027-06', '2027-05', '2027-04',
]);
assert.deepEqual(genMonthsForYear('2027-04', 2026), []);

// Ganti tahun: tahun berjalan -> triwulan bulan ini, tahun lain -> triwulan pertama yang berisi bulan.
const groupsFor = months => months.map(month => ({ month, selectedCount: 0 }));
const periods = groupIuranPeriods(groupsFor([
  ...genMonthsForYear('2026-03', 2026), ...genMonthsForYear('2026-03', 2027),
]));
assert.equal(iuranPeriodForYear(periods, '2027', '2026-12'), '2027-0', 'Tahun depan mulai Jan-Mar');
assert.equal(iuranPeriodForYear(periods, '2026', '2026-12'), '2026-3', 'Kembali ke tahun berjalan = Okt-Des');
assert.equal(iuranPeriodForYear(periods, '2027', '2027-05'), '2027-1', 'Setelah ganti tahun, otomatis triwulan berjalan');
assert.equal(iuranPeriodForYear(periods, '2026', '2027-05'), '2026-0', 'Tahun lalu mulai triwulan pertama yang ada bulannya');

console.log('Iuran period tests passed.');
