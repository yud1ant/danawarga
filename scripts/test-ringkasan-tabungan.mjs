// Beranda, SIMPIN, dan Riwayat memakai angka tabungan yang sama.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getBukuTabungan, getRingkasanTabungan } from '../src/lib/bukuTabungan.js';

const setor = (warga_id, jumlah, jenis_simpanan = 'pribadi') => ({ id: `s${warga_id}${jumlah}${jenis_simpanan}`, dana: 'SP', jenis_txn: 'SIMPANAN', jenis: 'MASUK', warga_id, jumlah, jenis_simpanan, tanggal: '2026-12-01' });
const tarik = (warga_id, jumlah) => ({ id: `t${warga_id}${jumlah}`, dana: 'SP', jenis_txn: 'PENARIKAN', jenis: 'KELUAR', warga_id, jumlah, tanggal: '2026-12-02' });

// 01: kepala w02 menarik 200rb dari tabungan anggota w01.
const txns = [setor('w01', 500000), tarik('w01', 200000), setor('w02', 400000)];
const wd = [{ id: 'p1', warga_id: 'w02', status: 'APPROVED', jumlah: 200000, allocation: [{ warga_id: 'w01', jumlah: 200000 }] }];
const a = getRingkasanTabungan(txns, wd, 'w01');
assert.deepEqual([a.tercatat, a.tersedia, a.ditarik, a.menungguCair], [300000, 300000, 200000, 0]);
assert.equal(a.tercatat, getBukuTabungan(txns, wd, 'w01').saldo);
assert.equal(getRingkasanTabungan(txns, wd, 'w02').tercatat, 400000, 'kepala keluarga tidak ikut berkurang');

// 10: disetujui tetapi belum cair, lalu cair, lalu batal.
const dasar = [setor('w1', 1000000)];
const ajuan = status => [{ id: 'p', warga_id: 'w1', status, jumlah: 300000 }];
const ringkas = (t, s) => { const r = getRingkasanTabungan(t, ajuan(s), 'w1'); return [r.tercatat, r.menungguCair, r.tersedia, r.ditarik]; };
assert.deepEqual(ringkas(dasar, 'PENDING'), [1000000, 0, 1000000, 0]);
assert.deepEqual(ringkas(dasar, 'DISETUJUI'), [1000000, 300000, 700000, 0]);
assert.deepEqual(ringkas([...dasar, tarik('w1', 300000)], 'APPROVED'), [700000, 0, 700000, 300000]);
assert.deepEqual(ringkas(dasar, 'DITOLAK'), [1000000, 0, 1000000, 0]);

// Pribadi dulu, baru kontribusi keluarga; jumlahnya selalu sama dengan yang tersedia.
const c = getRingkasanTabungan([setor('w1', 100000), setor('w1', 50000, 'keluarga'), tarik('w1', 120000)], [], 'w1');
assert.deepEqual([c.pribadi, c.keluarga, c.tersedia, c.tercatat], [0, 30000, 30000, 30000]);
assert.equal(getRingkasanTabungan([], [], '').tercatat, 0);

for (const f of ['src/pages/HomePage.jsx', 'src/pages/SimpananPage.jsx']) {
  assert.match(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), /getRingkasanTabungan\(txns, withdrawals, wargaId\)/, f);
}
console.log('Ringkasan tabungan: OK');
