import assert from 'node:assert/strict';
import { bacaTujuan, stateTujuan, tujuanDariLokasi } from '../src/lib/tujuanLogin.js';

assert.equal(tujuanDariLokasi({ pathname: '/iuran', search: '' }), '/iuran');
assert.equal(tujuanDariLokasi({ pathname: '/iuran/', search: '' }), '/iuran');
assert.equal(tujuanDariLokasi({ pathname: '/keuangan-pribadi', search: '?catat=1' }), '/keuangan-pribadi?catat=1');
for (const pathname of ['/hub', '/home', '/settings', '/backup', '/register-community', '/superadmin', '//jahat.com', '/iuran/x', '']) {
  assert.equal(tujuanDariLokasi({ pathname }), '', pathname);
}
assert.equal(tujuanDariLokasi(), '');
assert.equal(bacaTujuan(stateTujuan('/iuran')), '/iuran');
assert.equal(bacaTujuan(stateTujuan('/keuangan-pribadi?catat=1')), '/keuangan-pribadi?catat=1');
for (const state of [null, undefined, {}, { intent: 'manage' }, { tujuan: 'https://jahat.com' }, { tujuan: '/settings' }, { tujuan: 5 }]) {
  assert.equal(bacaTujuan(state), '');
}
assert.equal(stateTujuan(''), undefined);
console.log('OK: tujuan setelah login');
