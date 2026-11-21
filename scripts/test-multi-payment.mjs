import assert from 'node:assert/strict';
import { isMultiPaymentRpcEligible, validateMultiPaymentReport } from '../src/lib/multiPayment.js';

const report = {
  id: 'report-1',
  total: 67000,
  items: [
    { jenis: 'iuran', nominal: 17000, meta: { dana: 'DANA_IURAN1', bulan: ['2026-09'] } },
    { jenis: 'donasi', nominal: 50000, meta: {} },
  ],
};

assert.equal(isMultiPaymentRpcEligible(report), true);
assert.equal(isMultiPaymentRpcEligible({ ...report, items: [report.items[0]], total: 17000 }), false);
assert.equal(isMultiPaymentRpcEligible({ ...report, items: [{ jenis: 'unknown', nominal: 1 }] }), false);
assert.equal(validateMultiPaymentReport(report).valid, true);
assert.equal(validateMultiPaymentReport({ ...report, total: 66000 }).valid, false);
assert.equal(validateMultiPaymentReport({ ...report, items: [{ jenis: 'angsuran', nominal: 1000, meta: {} }], total: 1000 }).valid, false);
assert.equal(validateMultiPaymentReport({ ...report, items: [{ jenis: 'biaya_admin', nominal: 1000, meta: {} }], total: 1000 }).valid, false);
assert.equal(validateMultiPaymentReport({ ...report, items: [{ jenis: 'iuran', nominal: 1000, meta: {} }], total: 1000 }).valid, false);
assert.equal(validateMultiPaymentReport({ ...report, items: [{ jenis: 'donasi', nominal: 0 }], total: 0 }).valid, false);

console.log('Multi-payment tests passed.');
