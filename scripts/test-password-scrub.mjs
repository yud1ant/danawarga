// Tes pembersihan password dari localStorage (Fase A keamanan password).
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = {
  getItem: k => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: k => store.delete(k),
  key: i => Array.from(store.keys())[i] ?? null,
  get length() { return store.size; },
};

const { scrubStoredPasswords, stripSessionPasswords } = await import('../src/lib/passwordAuth.js');
const { composeTenantSession, cacheAccount, accountCache } = await import('../src/lib/accountMembership.js');

const old = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();
const fresh = new Date().toISOString();
store.set('dw_session', JSON.stringify({
  isLoggedIn: true, tenant_id: 'T1',
  user: { id: 'w1', hp: 'alice', password: '123456', nama: 'Alice' },
  account: { id: 'a1', username: 'alice', password: '123456' },
}));
store.set('dw_accounts', JSON.stringify([{ id: 'a1', username: 'alice', password: '123456' }, { id: 'a2', username: 'bob' }]));
store.set('dw_T1_warga', JSON.stringify([
  { id: 'w1', hp: 'alice', password: '123456', account_id: 'a1', created_at: fresh },
  { id: 'w2', hp: 'lama', password: 'x', created_at: old },
  { id: 'w3', hp: 'import-baru', password: 'belumsync', created_at: fresh },
]));
store.set('dw_T1_txns', JSON.stringify([{ id: 't1', password: 'bukan-urusan-kita' }]));

scrubStoredPasswords();

const session = JSON.parse(store.get('dw_session'));
assert.equal('password' in session.user, false, 'sesi: user tanpa password');
assert.equal('password' in session.account, false, 'sesi: akun tanpa password');
assert.equal(session.user.nama, 'Alice', 'sesi: data lain tetap');
assert.ok(JSON.parse(store.get('dw_accounts')).every(a => !('password' in a)), 'cache akun tanpa password');
const warga = JSON.parse(store.get('dw_T1_warga'));
assert.equal('password' in warga[0], false, 'warga terhubung akun dibersihkan');
assert.equal('password' in warga[1], false, 'warga lama dibersihkan');
assert.equal(warga[2].password, 'belumsync', 'warga baru (belum tersinkron) dibiarkan');
assert.equal(JSON.parse(store.get('dw_T1_txns'))[0].password, 'bukan-urusan-kita', 'tabel lain tidak disentuh');

scrubStoredPasswords(); // aman diulang
assert.equal(JSON.parse(store.get('dw_T1_warga'))[2].password, 'belumsync');

const composed = composeTenantSession({
  account: { id: 'a1', username: 'alice', password: 'p' },
  membership: { id: 'm1', tenant_id: 'T1', roles: ['warga'] },
  warga: { id: 'w1', hp: 'alice', password: 'p', pin: '1' },
});
assert.equal('password' in composed.user, false, 'sesi baru tanpa password');
assert.equal('pin' in composed.user, false, 'sesi baru tanpa pin');
assert.equal('password' in composed.account, false, 'akun di sesi tanpa password');
cacheAccount({ id: 'a3', username: 'carol', password: 'rahasia' });
assert.equal('password' in accountCache.findById('a3'), false, 'cacheAccount tidak menyimpan password');
assert.deepEqual(stripSessionPasswords(null), null);

console.log('Tes pembersihan password lokal: lulus.');
