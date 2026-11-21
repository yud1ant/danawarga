import assert from 'node:assert/strict';

import {
  getReservedSpWithdrawalAmount,
  getSpEffectiveCash,
  getSpWithdrawalLiquidity,
} from '../src/lib/withdrawalLiquidity.js';

const fin = {
  funds: [
    { id: 'SP', saldo: 25115000 },
    { id: 'LL', saldo: 5000000 },
  ],
  piutangByFund: {
    SP: 23526598,
    LL: 1000000,
  },
  danaArsedia: 2721622,
};

const withdrawals = [
  { id: 'WD-1', status: 'PENDING', jumlah: 500000 },
  { id: 'WD-2', status: 'DISETUJUI', jumlah: 250000 },
  { id: 'WD-3', status: 'APPROVED', jumlah: 300000 },
  { id: 'WD-4', status: 'DITOLAK', jumlah: 400000 },
];

assert.equal(getSpEffectiveCash(fin), 1588402);
assert.equal(getReservedSpWithdrawalAmount(withdrawals), 750000);
assert.deepEqual(getSpWithdrawalLiquidity(fin, withdrawals), {
  effectiveCash: 1588402,
  reservedAmount: 750000,
  availableCash: 838402,
});
assert.equal(getSpWithdrawalLiquidity(fin, withdrawals, 'WD-1').availableCash, 1338402);
assert.equal(getSpWithdrawalLiquidity({ funds: [], piutangByFund: {} }, []).availableCash, 0);
assert.equal(getSpEffectiveCash({
  funds: [{ id: 'SP', saldo: 100000 }],
  piutangByFund: { SP: 150000 },
}), 0);

console.log('Withdrawal liquidity tests passed.');
