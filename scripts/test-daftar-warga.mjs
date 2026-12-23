import assert from 'node:assert/strict';
import { cocokCari, isTampilDiDirektori, labelKeluarga, nomorWa, statusWarga, tingkatPengurus, urutDirektori, urutKelola, urutPengurus } from '../src/lib/daftarWarga.js';

const settings = { badge_defs: [{ id: 'b1', label: 'Sesepuh' }, { id: 'b2', label: 'Mati', active: false }] };
const nama = (l) => l.map(w => w.nama).join(',');
const list = [
  { nama: 'citra', id: 1 }, { nama: 'Budi', id: 2, custom_values: { badges: ['b1'] } },
  { nama: 'Ani', id: 3, foto: null, custom_values: { badges: ['b2'] } }, { nama: 'Adi', id: 4, custom_values: { badges: ['b1'] } }, { nama: 'Zed', id: 5, foto: 'x' },
];
assert.equal(nama(urutKelola(list, settings)), 'Adi,Budi,Ani,citra,Zed');
assert.equal(nama(urutDirektori(list, settings)), 'Adi,Budi,Zed,Ani,citra');
assert.equal(nama(urutPengurus([{ nama: 'K', roles: ['koordinator'] }, { nama: 'B', roles: ['warga', 'bendahara'] }, { nama: 'A', roles: ['admin'] }])), 'A,B,K');
assert.equal(tingkatPengurus({ roles: ['warga'] }), -1);

assert.equal(nomorWa({ hp2: '0812-3456-7890' }), '6281234567890');
assert.equal(nomorWa({ hp2: '', hp: '+62 812 3456 7890' }), '6281234567890');
assert.equal(nomorWa({ hp: 'budi81234567' }), '');
assert.equal(nomorWa({ hp: '3374010101010001' }), '');
assert.equal(nomorWa({}), '');

const w = { nama: 'Budi', hp: 'budi01', hp2: '6281234567890', alamat: null };
assert.ok(cocokCari(w, '0812 3456', { denganKontak: true }));
assert.ok(cocokCari(w, '+62812', { denganKontak: true }));
assert.ok(cocokCari(w, 'BUDI01', { denganKontak: true }));
assert.ok(!cocokCari(w, '0812')); // akun warga tidak bisa mencari nomor HP
assert.ok(!cocokCari(w, '0813', { denganKontak: true }));

for (const status of ['pending', 'pending_join', 'rejected', 'ditolak']) assert.ok(!isTampilDiDirektori({ status }));
assert.ok(isTampilDiDirektori({ status: 'approved' }) && isTampilDiDirektori({}) && !isTampilDiDirektori({ aktif: false }));
assert.equal(statusWarga({ status: 'pending_join', aktif: false }), 'pending');
assert.equal(statusWarga({ status: 'rejected', aktif: false }), 'non_aktif');

const kel = [{ admin_id: 2, anggota: [{ id: 2, status: 'active' }, { id: 1, status: 'active' }] }];
assert.equal(labelKeluarga(list[0], kel, list), 'Keluarga Budi');
assert.equal(labelKeluarga(list[1], kel, list), 'Kepala Keluarga');
assert.equal(labelKeluarga(list[2], kel, list), '');
console.log('daftar warga OK');
