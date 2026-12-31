// Komunitas baru: koordinator mati dan daftarnya kosong. Komunitas lama: tidak berubah.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { daftarKoordinator, isKoordinatorAktif, KAS_SAJA_SETTINGS, TANPA_KOORDINATOR_SETTINGS } from '../src/lib/fiturKomunitas.js';

const baca = p => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');
const list = [{ id: '1', nama: 'Koordinator 1' }];

assert.equal(isKoordinatorAktif(undefined), true);
assert.deepEqual(daftarKoordinator(undefined), []);
assert.deepEqual(daftarKoordinator({ koordinator_list: list }), list, 'komunitas lama tanpa saklar tetap melihat daftarnya');
assert.deepEqual(daftarKoordinator({ gunakan_koordinator: true, koordinator_list: list }), list);
assert.deepEqual(daftarKoordinator({ gunakan_koordinator: false, koordinator_list: list }), [], 'saklar mati: tidak ditawarkan');
assert.deepEqual(daftarKoordinator({ ...TANPA_KOORDINATOR_SETTINGS, gunakan_koordinator: true }), [], 'dinyalakan: mulai dari daftar kosong');
assert.equal(isKoordinatorAktif({ ...TANPA_KOORDINATOR_SETTINGS, ...KAS_SAJA_SETTINGS }), false);

// Bawaan lama tetap: komunitas lama yang kolomnya kosong digabung dengan INIT_SETTINGS.
assert.match(baca('constants.js'), /gunakan_koordinator: true/);
const daftar = baca('pages/RegisterPage.jsx');
assert.match(daftar, /\.\.\.INIT_SETTINGS,\s+\.\.\.TANPA_KOORDINATOR_SETTINGS,/);
assert.doesNotMatch(daftar, /Sebutan Koordinator/);
for (const f of ['WargaForm', 'IuranForm', 'AdminMultiPaymentPage']) {
  const isi = baca(`components/${f}.jsx`);
  assert.match(isi, /daftarKoordinator\(settings\)/, f);
  assert.doesNotMatch(isi, /koordinator_list/, `${f} tidak membaca daftar tanpa memeriksa saklar`);
}
console.log('test-koordinator-bawaan: lulus');
