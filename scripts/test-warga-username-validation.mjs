import assert from 'node:assert/strict';

import {
  hasUsernameChanged,
  shouldValidateUsernameForWargaSave,
} from '../src/lib/accountMembership.js';

assert.equal(hasUsernameChanged(123456, '123456'), false);
assert.equal(hasUsernameChanged(' 123456 ', '123456'), false);
assert.equal(hasUsernameChanged('123456', '654321'), true);

assert.equal(shouldValidateUsernameForWargaSave({
  wargaId: 'warga-komunitas-x',
  previousUsername: '123456',
  nextUsername: '123456',
}), false);
assert.equal(shouldValidateUsernameForWargaSave({
  wargaId: 'warga-komunitas-x',
  previousUsername: '123456',
  nextUsername: '654321',
}), true);
assert.equal(shouldValidateUsernameForWargaSave({
  wargaId: null,
  previousUsername: '',
  nextUsername: '123456',
}), true);
assert.equal(shouldValidateUsernameForWargaSave({
  wargaId: 'penabung-1',
  previousUsername: '',
  nextUsername: '',
}), false);

console.log('Warga username validation tests passed.');
