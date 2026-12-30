import assert from 'node:assert/strict';
import { buatIdKas, iuranSekas, kasIuranBaru, namaDompetAda, namaKasIuran, pilihanKasIuran, sudahAdaPembayaran } from '../src/lib/kasIuran.js';

const funds = [{ id: 'SP', nama: 'Dana Simpan Pinjam' }, { id: 'LL', nama: 'Dana Lain-Lain' }, { id: 'A', nama: 'Dana Iuran RT' },
  { id: 'S', nama: 'Kas Sosial' }, { id: 'FUND-1', nama: 'Arisan: PKK' }, { id: 'X', nama: 'ARSIP - Sampah' }];

assert.equal(namaKasIuran('Iuran Sampah', funds), 'Kas Sampah');
assert.equal(namaKasIuran('  iuran   Sosial ', funds), 'Kas Iuran Sosial', 'nama kas yang sudah ada tidak dipakai dobel');
assert.equal(namaKasIuran('', funds), 'Kas Iuran');
assert.equal(namaDompetAda('sosial', funds), true);
assert.equal(namaDompetAda('Sampah', funds), false, 'kas arsip tidak dihitung');

const [i1, i2] = [buatIdKas(), buatIdKas()];
assert.notEqual(i1, i2);
const iuran = [{ id: '1', nama: 'Iuran RT', fund_id: 'A' }, { id: '2', nama: 'Iuran Sampah', fund_id: i1 }, { id: '3', nama: 'Sampah', fund_id: i2 }];
assert.deepEqual(kasIuranBaru(iuran, funds), [{ id: i1, nama: 'Kas Sampah', saldo: 0 }, { id: i2, nama: 'Kas Iuran Sampah', saldo: 0 }]);
assert.deepEqual(kasIuranBaru([iuran[0]], funds), [], 'kas yang sudah ada tidak dibuat ulang');
assert.equal(funds.length, 6, 'daftar asal tidak berubah');

assert.deepEqual(pilihanKasIuran(iuran[1], iuran, funds).map(f => f.id), ['S'], 'tanpa kas sistem, arisan, arsip, dan kas iuran lain');
assert.deepEqual(iuranSekas({ id: '9', fund_id: 'A' }, iuran).map(j => j.id), ['1']);
assert.equal(sudahAdaPembayaran(iuran[0], [{ jenis_txn: 'IURAN', dana: 'A' }]), true);
assert.equal(sudahAdaPembayaran(iuran[0], [{ jenis_txn: 'SALDO_AWAL', dana: 'A' }]), false);
console.log('test-kas-iuran: lulus');
