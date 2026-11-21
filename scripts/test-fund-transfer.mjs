import assert from 'node:assert/strict';

import {
  createFundTransferIdempotencyKey,
  FUND_TRANSFER_TRANSACTION_TYPE,
  getFundEffectiveCash,
  isFundTransferTransaction,
  validateFundTransfer,
} from '../src/lib/fundTransfer.js';

const validInput = {
  tenantId: 'tenant-1',
  sourceFundId: 'FUND-A',
  targetFundId: 'FUND-B',
  amount: 25000,
  sourceEffectiveCash: 50000,
  date: '2026-09-03',
  reason: 'Pemindahan alokasi kas',
};

assert.equal(validateFundTransfer(validInput).valid, true);
assert.equal(getFundEffectiveCash(100000, 40000), 60000);
assert.equal(getFundEffectiveCash(100000, 125000), 0);
assert.equal(
  createFundTransferIdempotencyKey({ tenantId: 'tenant-1', submissionId: 'request-1' }),
  'FUND_TRANSFER:tenant-1:request-1',
);
assert.equal(isFundTransferTransaction({ jenis_txn: FUND_TRANSFER_TRANSACTION_TYPE }), true);
assert.equal(isFundTransferTransaction({ metadata: { fund_transfer: { id: 'FT-1' } } }), true);
assert.equal(isFundTransferTransaction({ jenis_txn: 'IURAN' }), false);

for (const invalid of [
  { ...validInput, tenantId: 'default' },
  { ...validInput, sourceFundId: '' },
  { ...validInput, targetFundId: '' },
  { ...validInput, targetFundId: 'FUND-A' },
  { ...validInput, amount: 0 },
  { ...validInput, amount: 50001 },
  { ...validInput, date: '03-09-2026' },
  { ...validInput, reason: 'cek' },
]) {
  assert.equal(validateFundTransfer(invalid).valid, false);
}

console.log('Fund transfer tests passed.');
