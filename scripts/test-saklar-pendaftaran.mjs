// Tes saklar pendaftaran di aplikasi (SQL 47) dan saklar fitur yang menyala secara bawaan.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bacaSaklar } from '../src/lib/saklarPendaftaran.js';

// Hanya jawaban tegas "ditutup" dari server yang menutup halaman daftar.
for (const j of [null, undefined, {}, { ok: false, error: 'x' }, { ok: false, dibuka: false }, { ok: true }, { ok: true, dibuka: true, pesan: 'x' }]) {
  assert.deepEqual(bacaSaklar(j), { dibuka: true, pesan: '' });
}
assert.deepEqual(bacaSaklar({ ok: true, dibuka: false, pesan: 'Besok' }), { dibuka: false, pesan: 'Besok' });
assert.deepEqual(bacaSaklar({ ok: true, dibuka: false }), { dibuka: false, pesan: '' });

const baca = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
for (const f of ['pages/HubPage.jsx', 'pages/LandingPage.jsx', 'pages/LoginPage.jsx', 'pages/RegisterPage.jsx']) {
  assert.match(baca(f), /cekPendaftaran\(/, f);
}
assert.match(baca('pages/RegisterPage.jsx'), /result\.code === 'ditutup'/);

// Pengaturan yang kosong di Netlify tidak boleh mematikan fitur; hanya 'false' yang mematikan.
const flags = baca('config/featureFlags.js');
const nama = [...flags.matchAll(/import\.meta\.env\.(VITE_\w+)/g)].map(m => m[1]);
assert.equal(nama.length, 8);
assert.ok(!nama.includes('VITE_COMMUNITY_REGISTRATION_ENABLED'));
const muat = env => import('data:text/javascript,' + encodeURIComponent(flags.replace(/import\.meta\.env/g, `(${JSON.stringify(env)})`)));
const nilai = async v => Object.values(await muat(Object.fromEntries(v === undefined ? [] : nama.map(n => [n, v]))));
for (const v of [undefined, '', 'true', ' TRUE ']) assert.ok((await nilai(v)).every(x => x === true), String(v));
for (const v of ['false', ' False ']) assert.ok((await nilai(v)).every(x => x === false), v);

console.log('OK: saklar pendaftaran & saklar fitur');
