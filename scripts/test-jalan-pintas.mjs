// Jalan pintas Home: administrasi RT di depan untuk RT/RW, komunitas lain tetap 4 ikon, alamatnya ada di aplikasi.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KAS_SAJA_SETTINGS, jalanPintas } from '../src/lib/fiturKomunitas.js';

const id = (...a) => jalanPintas(...a).map(x => x.id + (x.belumAktif ? '-' : '')).join();
const RT = { jenis_komunitas: 'RT/RW' }, LENGKAP = { ...RT, tamu_aktif: true, data_warga_aktif: true, surat_aktif: true };
const PENGURUS = ['admin', 'koordinator', 'bendahara'];

// Bukan RT/RW: seperti semula, pengurus tidak mendapat apa-apa.
assert.equal(id({ tamu_aktif: true }), 'tamu,danaku,riwayat,nomor');
for (const s of [undefined, {}, { tamu_aktif: false }, { tamu_aktif: 'true' }, KAS_SAJA_SETTINGS, { jenis_komunitas: 'Masjid', data_warga_aktif: true, surat_aktif: true }]) {
  assert.equal(id(s, 'warga'), 'polling,danaku,riwayat,nomor');
  for (const m of [...PENGURUS, 'penabung']) assert.equal(id(s, m), '');
}

// RT/RW.
assert.equal(id(LENGKAP, 'warga'), 'data_warga,tamu,surat,danaku,riwayat,nomor');
assert.equal(id(RT, 'warga'), 'data_warga-,tamu-,surat-,danaku,riwayat,nomor');
assert.equal(id(LENGKAP, 'admin'), 'data_warga,tamu,surat,laporan');
assert.equal(id(RT, 'admin'), 'data_warga,tamu-,surat,laporan', 'admin bisa langsung mengatur Data Warga dan Surat');
assert.equal(id({ ...RT, data_warga_aktif: false }, 'admin'), 'data_warga-,tamu-,surat,laporan');
assert.equal(id(LENGKAP, 'koordinator'), 'data_warga,tamu,surat,laporan');
assert.equal(id(LENGKAP, 'bendahara'), 'data_warga,surat,laporan');
assert.equal(id({ ...RT, tamu_aktif: true }, 'koordinator'), 'tamu,laporan');
assert.equal(id(RT, 'bendahara'), '', 'satu ikon saja tidak perlu ditampilkan');
assert.equal(id(LENGKAP, 'penabung'), '');
assert.match(jalanPintas(RT, 'admin').find(x => x.id === 'tamu').belumAktif.pesan, /Fitur aktif/);
assert.match(jalanPintas({ ...RT, data_warga_aktif: false }, 'admin')[0].belumAktif.pesan, /lalu Data Warga/);

const app = readFileSync('src/App.jsx', 'utf8'), ikon = readFileSync('src/components/JalanPintasHome.jsx', 'utf8');
for (const x of [...jalanPintas(LENGKAP, 'warga'), ...jalanPintas(LENGKAP, 'admin'), ...jalanPintas({})]) {
  assert.ok(app.includes(`path="${x.path.slice(1)}"`), x.path);
  assert.match(ikon, new RegExp(`\\b${x.id}: \\[`));
}
console.log('OK: jalan pintas Home');
