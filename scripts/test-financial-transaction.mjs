import assert from 'node:assert/strict';

import {
  createFinancialTransactionKey,
  shouldDetectAutomaticTalangan,
  validateFinancialTransaction,
} from '../src/lib/financialTransactions.js';

const validInput = {
  tenantId: 'tenant-1',
  transactionType: 'LAIN_LAIN',
  direction: 'MASUK',
  fundId: 'LL',
  amount: 50000,
  date: '2026-07-22',
};

assert.equal(validateFinancialTransaction(validInput).valid, true);
assert.equal(
  createFinancialTransactionKey({ tenantId: 'tenant-1', transactionType: 'lain_lain', requestId: 'request-1' }),
  'FINANCIAL:tenant-1:LAIN_LAIN:request-1',
);
assert.equal(shouldDetectAutomaticTalangan({}), true);
assert.equal(shouldDetectAutomaticTalangan({ skipAutoTalangan: true }), false);

for (const invalid of [
  { ...validInput, tenantId: 'default' },
  { ...validInput, direction: 'LAINNYA' },
  { ...validInput, fundId: '' },
  { ...validInput, amount: 0 },
  { ...validInput, date: '22-07-2026' },
]) {
  assert.equal(validateFinancialTransaction(invalid).valid, false);
}

console.log('Financial transaction tests passed.');
