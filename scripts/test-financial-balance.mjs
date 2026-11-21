import assert from 'node:assert/strict';

import {
  BALANCE_DIRECTIONS,
  BALANCE_TRANSACTION_TYPES,
  createBalanceIdempotencyKey,
  getBalanceAfterAdjustment,
  isOpeningBalanceSubmissionBlocked,
  validateBalanceTransaction,
} from '../src/lib/financialBalanceTransactions.js';

const baseInput = {
  tenantId: 'tenant-1',
  transactionType: BALANCE_TRANSACTION_TYPES.OPENING,
  direction: BALANCE_DIRECTIONS.IN,
  fundId: 'fund-1',
  amount: 100000,
  date: '2026-07-22',
  reason: 'Saldo awal hasil verifikasi rekening',
};

assert.equal(
  createBalanceIdempotencyKey({
    tenantId: 'tenant-1',
    transactionType: BALANCE_TRANSACTION_TYPES.OPENING,
    submissionId: 'request-1',
  }),
  'BALANCE:tenant-1:SALDO_AWAL:request-1',
);

assert.equal(validateBalanceTransaction(baseInput).valid, true);

const duplicateOpening = validateBalanceTransaction(baseInput, [{
  tenant_id: 'tenant-1',
  dana: 'fund-1',
  jenis_txn: BALANCE_TRANSACTION_TYPES.OPENING,
}]);
assert.equal(duplicateOpening.valid, false);
assert.match(duplicateOpening.errors.join(' '), /sudah memiliki transaksi saldo awal/i);

const openingOut = validateBalanceTransaction({
  ...baseInput,
  direction: BALANCE_DIRECTIONS.OUT,
});
assert.equal(openingOut.valid, false);
assert.match(openingOut.errors.join(' '), /hanya boleh berupa dana masuk/i);

const invalidAmount = validateBalanceTransaction({ ...baseInput, amount: 0 });
assert.equal(invalidAmount.valid, false);
assert.match(invalidAmount.errors.join(' '), /lebih dari nol/i);

const shortReason = validateBalanceTransaction({
  ...baseInput,
  transactionType: BALANCE_TRANSACTION_TYPES.RECONCILIATION,
  reason: 'cek',
});
assert.equal(shortReason.valid, false);
assert.match(shortReason.errors.join(' '), /minimal 5 karakter/i);

assert.equal(
  isOpeningBalanceSubmissionBlocked(BALANCE_TRANSACTION_TYPES.OPENING, { id: 'opening-1' }),
  true,
);
assert.equal(
  isOpeningBalanceSubmissionBlocked(BALANCE_TRANSACTION_TYPES.RECONCILIATION, { id: 'opening-1' }),
  false,
);

const reconciliationOut = {
  ...baseInput,
  transactionType: BALANCE_TRANSACTION_TYPES.RECONCILIATION,
  direction: BALANCE_DIRECTIONS.OUT,
  currentBalance: 100000,
  reason: 'Koreksi saldo rekening',
};
assert.equal(validateBalanceTransaction(reconciliationOut).valid, true);
assert.equal(getBalanceAfterAdjustment(100000, BALANCE_DIRECTIONS.OUT, 25000), 75000);
assert.equal(getBalanceAfterAdjustment(100000, BALANCE_DIRECTIONS.IN, 25000), 125000);

const excessiveOut = validateBalanceTransaction({ ...reconciliationOut, amount: 100001 });
assert.equal(excessiveOut.valid, false);
assert.match(excessiveOut.errors.join(' '), /tidak boleh melebihi saldo/i);

console.log('Financial balance transaction tests passed.');
