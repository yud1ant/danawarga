import assert from 'node:assert/strict';

import { localDateStr } from '../src/utils.js';

assert.equal(localDateStr(new Date(2026, 6, 23, 0, 30, 0)), '2026-07-23');
assert.equal(localDateStr(new Date(2026, 0, 1, 23, 59, 59)), '2026-01-01');
assert.equal(localDateStr(new Date(2026, 11, 31, 23, 59, 59)), '2026-12-31');

console.log('Local date tests passed.');

