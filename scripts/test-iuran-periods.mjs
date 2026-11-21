import assert from 'node:assert/strict';

import { genMonthsForYear } from '../src/utils.js';

assert.deepEqual(genMonthsForYear('2025-01', 2027), [
  '2027-12', '2027-11', '2027-10', '2027-09', '2027-08', '2027-07',
  '2027-06', '2027-05', '2027-04', '2027-03', '2027-02', '2027-01',
]);
assert.deepEqual(genMonthsForYear('2027-04', 2027), [
  '2027-12', '2027-11', '2027-10', '2027-09', '2027-08', '2027-07',
  '2027-06', '2027-05', '2027-04',
]);
assert.deepEqual(genMonthsForYear('2027-04', 2026), []);

console.log('Iuran period tests passed.');
