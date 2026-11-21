import assert from 'node:assert/strict';

import {
  isIuranOnlyTransferReport,
  validateIuranTransferRows,
} from '../src/lib/iuranTransfer.js';

assert.equal(isIuranOnlyTransferReport({ items: [{ jenis: 'iuran' }] }), true);
assert.equal(isIuranOnlyTransferReport({ items: [{ jenis: 'iuran' }, { jenis: 'simpanan' }] }), false);
assert.equal(isIuranOnlyTransferReport({ items: [] }), false);

const validRow = {
  row_key: '0-0',
  fund_id: 'DANA_IURAN1',
  warga_id: 'warga-1',
  amount: 17000,
  month: '2026-07',
};
assert.equal(validateIuranTransferRows([validRow]).valid, true);
assert.equal(validateIuranTransferRows([{ ...validRow, month: '2027-01' }]).valid, true);
assert.equal(validateIuranTransferRows([{ ...validRow, amount: 0 }]).valid, false);
assert.equal(validateIuranTransferRows([{ ...validRow, month: '07-2026' }]).valid, false);
assert.equal(validateIuranTransferRows([{ ...validRow, warga_id: '' }]).valid, false);
assert.equal(validateIuranTransferRows([]).valid, false);

console.log('Iuran transfer tests passed.');
