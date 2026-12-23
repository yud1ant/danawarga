// Uji simpan kolom yang berubah saja + aturan akses dicabut: node scripts/test-simpan-kolom.mjs
import assert from 'node:assert/strict';
import { changedColumns, mergeObjectChange, pickRowPatches, resetChangedRowsMemory } from '../src/lib/changedRows.js';
import { isApprovedActiveMembership, isRevokedMembership } from '../src/lib/accountMembership.js';
import { putuskanAksesSesi } from '../src/lib/cekAksesSesi.js';

// Kolom
assert.deepEqual(changedColumns({ a: 1, b: 'x', c: null }, { a: 1, b: 'y', c: '' }), { b: 'y' });
assert.deepEqual(changedColumns({ b: 'x' }, { b: '' }), { b: '' }, 'mengosongkan tetap terkirim');
assert.deepEqual(changedColumns({ on: true }, { on: false }), { on: false });
assert.deepEqual(changedColumns({ a: 1 }, { a: undefined }), {});
assert.deepEqual(changedColumns(null, { a: 1 }), { a: 1 });

// Isi iuran: jenis yang tidak disentuh memakai nilai terbaru dari HP lain.
assert.deepEqual(mergeObjectChange(
  { i1: { aktif: true }, i2: { aktif: true }, mulai: '2026-01' },
  { i1: { aktif: false }, i2: { aktif: true } },
  { i1: { aktif: true }, i2: { aktif: false }, i3: { aktif: true }, mulai: '2026-01' },
), { i1: { aktif: false }, i2: { aktif: false }, i3: { aktif: true } });

// Baris warga
resetChangedRowsMemory();
const a = { id: 'a', nama: 'Ani', foto: '', roles: ['warga'] };
const b = { id: 'b', nama: 'Budi' };
let hasil = pickRowPatches('warga', [a, b], [{ ...a, foto: 'baru.jpg' }, { ...b }, { id: 'c', nama: 'Cici' }]);
assert.deepEqual(hasil.map(h => [h.row.id, h.patch]), [['a', { foto: 'baru.jpg' }], ['c', null]]);
resetChangedRowsMemory();
const m = { id: 'm', nama: 'Mira', alamat: 'A1' };
pickRowPatches('warga', [], [m]);
m.alamat = 'B2'; // diubah langsung di tempat
hasil = pickRowPatches('warga', [m], [m]);
assert.deepEqual(hasil.map(h => h.patch), [{ alamat: 'B2' }]);
assert.equal(pickRowPatches('warga', [m], [m]).length, 0);

// Akses dicabut vs menunggu
for (const s of [{ aktif: false, status: 'approved' }, { aktif: false, status: null }, { aktif: true, status: 'ditolak' }, { status: 'rejected' }]) {
  assert.equal(isRevokedMembership(s), true, JSON.stringify(s)); assert.equal(isApprovedActiveMembership(s), false);
}
for (const s of [null, { aktif: false, status: 'pending_join' }, { aktif: true, status: 'pending' }, { aktif: true, status: 'approved' }, { aktif: null, status: null }]) {
  assert.equal(isRevokedMembership(s), false, JSON.stringify(s));
}

// Sesi
const sesi = { account: { id: 'acc' }, tenant_id: 'T', roles: ['admin', 'warga'], user: { account_id: 'acc', roles: ['admin', 'warga'] } };
const k = (x) => [{ account_id: 'acc', tenant_id: 'T', aktif: true, status: 'approved', roles: ['warga', 'admin'], ...x }];
assert.equal(putuskanAksesSesi(sesi, k()).aksi, 'biarkan');
assert.deepEqual(putuskanAksesSesi(sesi, k({ roles: ['warga'] })), { aksi: 'peran', roles: ['warga'] });
assert.equal(putuskanAksesSesi(sesi, k({ aktif: false })).aksi, 'keluar');
assert.equal(putuskanAksesSesi(sesi, k({ status: 'ditolak' })).aksi, 'keluar');
assert.equal(putuskanAksesSesi(sesi, k({ status: 'pending' })).aksi, 'biarkan');
assert.equal(putuskanAksesSesi(sesi, k({ roles: [] })).aksi, 'biarkan');
assert.equal(putuskanAksesSesi(sesi, []).aksi, 'biarkan', 'tidak ketemu: jangan dikeluarkan');
assert.equal(putuskanAksesSesi(sesi, k({ tenant_id: 'LAIN', aktif: false })).aksi, 'biarkan');
assert.equal(putuskanAksesSesi(sesi, k({ account_id: 'orang-lain', aktif: false })).aksi, 'biarkan');
assert.equal(putuskanAksesSesi({ tenant_id: 'T', roles: ['warga'] }, k({ aktif: false })).aksi, 'biarkan');
console.log('Semua uji lulus');
