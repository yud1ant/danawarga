// Warga yang tidak memakai aplikasi: username otomatis, password acak, dan tampilannya.
import assert from 'node:assert/strict';
import { kontakWarga, passwordAcak, tanpaAplikasi, usernameOtomatis } from '../src/lib/wargaTanpaAplikasi.js';
import { nomorWa } from '../src/lib/daftarWarga.js';
import { passwordWeakness } from '../src/lib/passwordAuth.js';

assert.match(usernameOtomatis('Siti Aminah'), /^siti-[a-z2-9]{8}$/);
assert.match(usernameOtomatis('H. Muhammad'), /^h-[a-z2-9]{8}$/);
assert.match(usernameOtomatis('  '), /^warga-/);
assert.match(usernameOtomatis('李'), /^warga-/);
assert.ok(usernameOtomatis('Abcdefghijklmnopqrst').length <= 21);
assert.equal(new Set(Array.from({ length: 2000 }, () => usernameOtomatis('Siti'))).size, 2000, 'nama sama tidak bentrok');
const pw = passwordAcak();
assert.match(pw, /^[a-z2-9]{24}$/); assert.notEqual(pw, passwordAcak());
assert.equal(passwordWeakness(pw, 'siti-abc234'), null);

const flag = { hp: 'siti-abc234', custom_values: { tanpa_aplikasi: true } };
assert.deepEqual([tanpaAplikasi(flag), tanpaAplikasi({ hp: 'x' }), tanpaAplikasi({ custom_values: { tanpa_aplikasi: false } }), tanpaAplikasi(null)], [true, false, false, false]);
assert.deepEqual([kontakWarga(flag), kontakWarga({ ...flag, hp2: '0812' }), kontakWarga({ hp: 'budi' }), kontakWarga({ hp: 'budi', hp2: '0813' })], ['', '0812', 'budi', '0813']);
assert.equal(nomorWa(flag), ''); assert.equal(nomorWa({ ...flag, hp2: '081234567890' }), '6281234567890');
console.log('Warga tanpa aplikasi: OK');
