// Jalan pintas Home warga: selalu 4 ikon, tidak menunjuk ke fitur yang dimatikan, dan alamatnya ada di aplikasi.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KAS_SAJA_SETTINGS, jalanPintasWarga } from '../src/lib/fiturKomunitas.js';

const id = (s) => jalanPintasWarga(s).map((x) => x.id).join();
assert.equal(id({ tamu_aktif: true }), 'tamu,danaku,riwayat,nomor');
for (const s of [undefined, {}, { tamu_aktif: false }, { tamu_aktif: 'true' }, KAS_SAJA_SETTINGS]) assert.equal(id(s), 'polling,danaku,riwayat,nomor');
const app = readFileSync('src/App.jsx', 'utf8');
const ikon = readFileSync('src/components/JalanPintasHome.jsx', 'utf8');
for (const x of [...jalanPintasWarga({ tamu_aktif: true }), ...jalanPintasWarga({})]) {
  assert.ok(app.includes(`path="${x.path.slice(1)}"`), x.path);
  assert.match(ikon, new RegExp(`\\b${x.id}: \\[`));
}
console.log('OK: jalan pintas Home warga');
