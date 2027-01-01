import assert from 'node:assert/strict';
import { isiTips, pilihanWarga } from '../src/lib/tipsWarga.js';

const lengkap = { badge_defs: [{ id: 'b', label: 'Sekretaris' }], sebutan_koordinator: 'Dawis' };
const teks = o => isiTips(o).map(x => x[1]).join('|');
assert.equal(teks({ settings: lengkap, adaKeluarga: true }), 'Jadikan bendahara atau dawis|Beri jabatan, misalnya sekretaris|Atur iuran khusus atau bebas iuran|Atur anggota keluarganya');
// Fitur yang mati tidak disebut.
assert.equal(teks({ settings: { gunakan_koordinator: false, iuran_aktif: false, badge_defs: [{ id: 'x', label: 'Mati', active: false }] } }), 'Jadikan bendahara');

const label = (w, o) => pilihanWarga(w, o).map(x => x.label).join('|');
assert.equal(label({ roles: ['warga'] }, { settings: lengkap, adaKeluarga: true }), 'Peran & jabatan|Atur iuran|Riwayat iuran|Keluarga|Edit data');
assert.equal(label({}, { settings: {} }), 'Peran|Atur iuran|Riwayat iuran|Lihat detail|Edit data');
assert.equal(label({ roles: ['admin', 'warga'] }, { settings: lengkap, sendiri: true }), 'Jabatan|Atur iuran|Riwayat iuran|Lihat detail|Edit data');
assert.equal(label({ roles: ['admin', 'warga'] }, { settings: {}, sendiri: true }), 'Atur iuran|Riwayat iuran|Lihat detail|Edit data');
assert.equal(label({ roles: ['penabung'] }, { settings: lengkap }), 'Riwayat iuran|Lihat detail|Edit data');
assert.equal(label({ roles: ['warga'] }, { settings: lengkap, pending: true }), 'Lihat detail|Edit data');
assert.deepEqual(pilihanWarga({}, { settings: {} })[1].modal, { type: 'warga_form', bagian: 'iuran' });

console.log('tips warga: lulus');
