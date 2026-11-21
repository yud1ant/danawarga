import assert from 'node:assert/strict';

import {
  isDawisBatchRpcEligible,
  validateDawisBatchForRpc,
} from '../src/lib/dawisCollection.js';
import { normalizeTxnMetadata } from '../src/utils.js';

const validBatch = {
  id: 'batch-1',
  status: 'submitted',
  items: [{
    id: 'item-1',
    itemType: 'iuran',
    dana: 'DANA_IURAN1',
    warga_id: 'warga-1',
    bulan: '2026-07',
    jumlah: 17000,
  }],
};

assert.equal(isDawisBatchRpcEligible(validBatch), true);
assert.equal(validateDawisBatchForRpc(validBatch).valid, true);
assert.equal(isDawisBatchRpcEligible({ ...validBatch, status: 'draft' }), false);
assert.equal(isDawisBatchRpcEligible({ ...validBatch, items: [{ ...validBatch.items[0], itemType: 'simpanan' }] }), false);
assert.equal(validateDawisBatchForRpc({ ...validBatch, items: [{ ...validBatch.items[0], jumlah: 0 }] }).valid, false);
assert.equal(validateDawisBatchForRpc({ ...validBatch, items: [{ ...validBatch.items[0], bulan: '' }] }).valid, false);

const malformedRpcMetadata = [
  null,
  {
    posted_via: 'finalize_dawis_collection',
    dawisCollection: { coordinatorName: 'Prissila Purba', acceptedByName: 'Administrator' },
  },
];
assert.deepEqual(normalizeTxnMetadata(malformedRpcMetadata), malformedRpcMetadata[1]);

const otherIncomeBatch = {
  ...validBatch,
  items: [{ id: 'item-2', itemType: 'lain_lain', dana: 'LL', jumlah: 25000 }],
};
assert.equal(isDawisBatchRpcEligible(otherIncomeBatch), true);
assert.equal(validateDawisBatchForRpc(otherIncomeBatch).valid, true);

console.log('Dawis collection tests passed.');
