// Uji pickChangedRows (Fase B Tahap 2B): node scripts/test-changed-rows.mjs
import { pickChangedRows, resetChangedRowsMemory } from '../src/lib/changedRows.js';

let failed = 0;
const check = (cond, msg) => { console.log(`${cond ? 'LULUS' : 'GAGAL'} ${msg}`); if (!cond) failed++; };
const ids = rows => rows.map(r => r.id).join(',');

resetChangedRowsMemory();
const a = { id: 'a', nama: 'Ani' };
const b = { id: 'b', nama: 'Budi' };
const c = { id: 'c', nama: 'Cici' };
const prev = [a, b, c];

check(ids(pickChangedRows('w', prev, prev.map(r => r.id === 'b' ? { ...r, nama: 'Budi S' } : r))) === 'b', 'edit satu baris: hanya baris itu');
resetChangedRowsMemory();
check(ids(pickChangedRows('w', prev, [...prev, { id: 'd', nama: 'Dodi' }])) === 'd', 'tambah baris: hanya baris baru');
check(pickChangedRows('w', prev, prev.filter(r => r.id !== 'c')).length === 0, 'hapus lokal: tidak ada yang dikirim');
check(pickChangedRows('w', prev, prev.map(r => ({ ...r }))).length === 0, 'salinan dari server (isi sama): tidak dikirim');
check(pickChangedRows('w', prev, [{ nama: 'tanpa id' }, ...prev]).length === 1, 'baris tanpa id selalu dikirim');

// Mutasi langsung di tempat setelah pernah dikirim
resetChangedRowsMemory();
const list = [{ id: 'x', votes: [] }, { id: 'y', votes: [] }];
pickChangedRows('p', [], list); // kirim awal, memori terisi
list[0].votes = ['u1']; // diubah langsung (objek sama)
check(ids(pickChangedRows('p', list, [...list])) === 'x', 'mutasi langsung terdeteksi lewat memori kiriman terakhir');
check(pickChangedRows('p', list, [...list]).length === 0, 'setelah terkirim, tidak dikirim lagi');

// Per daftar terpisah
resetChangedRowsMemory();
check(pickChangedRows('s1', [a], [{ ...a, nama: 'X' }]).length === 1 && pickChangedRows('s2', [a], [a]).length === 0, 'memori per daftar terpisah');

// Daftar kosong / null
check(pickChangedRows('z', null, null).length === 0, 'null aman');

if (failed) { console.error(`${failed} uji gagal`); process.exit(1); }
console.log('Semua uji lulus');
