import assert from 'node:assert/strict';
import { createOrderedWriter } from '../src/lib/orderedWrites.js';

const enqueue = createOrderedWriter();
let release;
const blocked = new Promise(resolve => { release = resolve; });
let balance = 0;
const events = [];
const oldWrite = enqueue('tenant-a:DONASI', async () => {
  events.push('old-start');
  await blocked;
  balance = 999;
});
const newWrite = enqueue('tenant-a:DONASI', async () => {
  events.push('new-start');
  balance = 2099;
});
await enqueue('tenant-b:DONASI', async () => events.push('other-tenant'));
assert.deepEqual(events, ['old-start', 'other-tenant']);
release();
await Promise.all([oldWrite, newWrite]);
assert.equal(balance, 2099);
await assert.rejects(enqueue('tenant-a:DONASI', async () => { throw new Error('offline'); }));
await enqueue('tenant-a:DONASI', async () => { balance = 3099; });
assert.equal(balance, 3099);
console.log('Ordered writes: delayed stale write, tenant isolation, and failure recovery passed.');
