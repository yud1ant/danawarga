import assert from 'node:assert/strict';
import { transactionSearchParams } from '../src/lib/transactionSearch.js';

const base = {
  tenantId: 'tenant-a', query: '  Gatot  ', allPeriods: false,
  from: '2026-08', to: '2026-09', type: 'SEMUA', fundId: 'SEMUA',
  basis: 'PAYMENT', page: 1, pageSize: 10,
};
assert.deepEqual(transactionSearchParams(base), {
  p_tenant_id: 'tenant-a', p_query: 'Gatot', p_from: '2026-08', p_to: '2026-09',
  p_type: null, p_fund_id: null, p_period_basis: 'PAYMENT', p_page: 1, p_page_size: 10,
});
const allPeriods = transactionSearchParams({ ...base, allPeriods: true, type: 'IURAN', fundId: 'RT', basis: 'IURAN', page: 3 });
assert.equal(allPeriods.p_from, null);
assert.equal(allPeriods.p_to, null);
assert.equal(allPeriods.p_type, 'IURAN');
assert.equal(allPeriods.p_fund_id, 'RT');
assert.equal(allPeriods.p_period_basis, 'IURAN');
assert.equal(allPeriods.p_page, 3);
const expense = transactionSearchParams({ ...base, type: 'PENGELUARAN', fundId: 'RT', basis: 'IURAN' });
assert.equal(expense.p_fund_id, null);
assert.equal(expense.p_period_basis, 'PAYMENT');
assert.equal(transactionSearchParams({ ...base, tenantId: 'tenant-b' }).p_tenant_id, 'tenant-b');
assert.equal(transactionSearchParams({ ...base, query: "%'()," }).p_query, "%'(),");
console.log('Transaction search parameter tests passed.');
