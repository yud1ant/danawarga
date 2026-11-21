import assert from 'node:assert/strict';
import { applyFinancialRealtimeEvent, mergeFinancialFundDefaults } from '../src/lib/financialRealtime.js';
import { financialSyncToken, canApplyFinancialSnapshot, trackFinancialWrite, observeFinancialChange } from '../src/lib/financialSyncState.js';

assert.deepEqual(mergeFinancialFundDefaults(
  [{ id: 'FUND-AR-TEST', saldo: 1650000 }, { id: 'CUSTOM', saldo: 123 }],
  [{ id: 'FUND-AR-TEST', saldo: 0 }, { id: 'SP', saldo: 0 }],
), [{ id: 'FUND-AR-TEST', saldo: 1650000 }, { id: 'CUSTOM', saldo: 123 }, { id: 'SP', saldo: 0 }],
'Refresh preserves server arisan/custom balances while retaining missing default wallets');

for (const fundId of ['FUND-AR-TEST', 'RT', 'DONASI', 'LL', 'SP']) {
  const baseline = { funds: [{ id: fundId, saldo: 1550000, balance_revision: 0 }], txns: [] };
  const txn = { id: 't1', dana: fundId, jenis: 'MASUK', jumlah: 100000 };
  const fund = { id: fundId, saldo: 1650000, balance_revision: 1 };
  for (const order of [['funds', 'transaksi'], ['transaksi', 'funds']]) {
    let state = structuredClone(baseline);
    for (const table of order) state = { ...state, ...applyFinancialRealtimeEvent(state, table, table === 'funds' ? 'UPDATE' : 'INSERT', table === 'funds' ? fund : txn, {}) };
    state = { ...state, ...applyFinancialRealtimeEvent(state, 'transaksi', 'INSERT', txn, {}) };
    assert.equal(state.funds[0].saldo, 1650000, `${fundId}: order-independent balance`);
    assert.equal(state.txns.length, 1, 'Duplicate delivery is idempotent');
    state = { ...state, ...applyFinancialRealtimeEvent(state, 'funds', 'UPDATE', baseline.funds[0], {}) };
    assert.equal(state.funds[0].saldo, 1650000, 'Stale balance event ignored');
    state = { ...state, ...applyFinancialRealtimeEvent(state, 'transaksi', 'UPDATE', { ...txn, dana: 'OTHER', jumlah: 125000 }, txn) };
    assert.equal(state.funds[0].saldo, 1650000, 'Correction waits for authoritative fund event');
    state = { ...state, ...applyFinancialRealtimeEvent(state, 'transaksi', 'DELETE', {}, txn) };
    assert.equal(state.txns.length, 0);
    assert.equal(state.funds[0].saldo, 1650000, 'Delete never subtracts the same amount twice');
  }
}
const tenant = 'test-sync';
const before = financialSyncToken(tenant);
assert.ok(canApplyFinancialSnapshot(tenant, before));
let finish;
const pending = trackFinancialWrite(tenant, () => new Promise(resolve => { finish = resolve; }));
assert.equal(canApplyFinancialSnapshot(tenant, before), false);
const during = financialSyncToken(tenant);
finish();
await pending;
assert.equal(canApplyFinancialSnapshot(tenant, during), false, 'Snapshot started during write cannot overwrite committed data');
assert.equal(canApplyFinancialSnapshot(tenant, before), false);
const after = financialSyncToken(tenant);
assert.ok(canApplyFinancialSnapshot(tenant, after));
observeFinancialChange(tenant);
assert.equal(canApplyFinancialSnapshot(tenant, after), false, 'Snapshot predating realtime event rejected');
await assert.rejects(trackFinancialWrite(tenant, () => Promise.reject(new Error('offline'))));
assert.equal(financialSyncToken(tenant).pending, 0);
console.log('Financial realtime tests passed: five funds, reversed/duplicate/stale events, correction, deletion, pending/failing writes.');
