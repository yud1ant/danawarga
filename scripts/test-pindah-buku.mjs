// Pindah buku lama: batas tanggal, status tiap kas, dan pencocokan uang (hanya hitungan).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { batasBuku, cocokkanUang, mulaiSah, pilihanMulai, ringkasKas } from '../src/lib/pindahBuku.js';

assert.equal(batasBuku('2027-01-01'), '2026-12-31');
assert.equal(batasBuku('2028-03-01'), '2028-02-29');
assert.equal(batasBuku(''), '');
assert.equal(batasBuku('2027-02-30'), '');
assert.deepEqual(pilihanMulai(new Date(2026, 11, 31, 23, 50)), ['2026-12-31', '2026-12-01', '2027-01-01']);
assert.deepEqual(pilihanMulai(new Date(2027, 0, 1, 0, 5)), ['2027-01-01', '2027-02-01']);
assert.ok(mulaiSah('2027-01-01', new Date(2026, 11, 31)));
assert.ok(!mulaiSah('2072-01-01', new Date(2026, 11, 31)) && !mulaiSah('', new Date()));

const kas = [{ id: 'A', nama: 'Kas Umum' }, { id: 'B', nama: 'Kas Sosial' }, { id: 'SP', nama: 'Simpan Pinjam' }];
const isiA = new Map([['A', 2000000]]);
let r = ringkasKas(kas, isiA, {});
assert.deepEqual([r.lengkap, r.ditunda, r.total, r.belum.map(k => k.id)], [false, false, 2000000, ['B']], 'satu kas terisi belum berarti selesai');
r = ringkasKas(kas, isiA, { B: 'tunggu' });
assert.deepEqual([r.lengkap, r.ditunda], [false, true], 'belum tahu bukan nol');
assert.equal(cocokkanUang({ tunai: 500000, bank: 2000000 }, r).hasil, 'sisa');
assert.equal(cocokkanUang({ tunai: 2000000, bank: '' }, r).hasil, 'sisa', 'pas pun belum cocok selama ada kas belum jelas');
assert.equal(cocokkanUang({ tunai: 1000000 }, r).hasil, 'lebih');
r = ringkasKas(kas, isiA, { A: 'nol', B: 'nol' });
assert.deepEqual([r.lengkap, r.total], [true, 2000000], 'saldo resmi menang atas penanda nol');
assert.equal(cocokkanUang({ tunai: 0, bank: 2000000 }, r).hasil, 'cocok');
assert.equal(cocokkanUang({ tunai: 1, bank: 2000000 }, r).hasil, 'beda');
assert.equal(cocokkanUang({}, r), null);
const denganLL = [{ id: 'A', nama: 'Kas Umum' }, { id: 'LL', nama: 'Dana Lain-Lain' }];
assert.equal(ringkasKas(denganLL, isiA, {}).lengkap, true, 'Dana Lain-Lain bawaan tidak menahan');
assert.equal(ringkasKas(denganLL, isiA, { LL: 'tunggu' }).lengkap, false);
assert.equal(ringkasKas([denganLL[1]], new Map(), {}).lengkap, false, 'kalau satu-satunya kas, tetap harus dijawab');
assert.equal(ringkasKas([], new Map(), {}).lengkap, false);

const kartu = readFileSync('src/components/OnboardingCard.jsx', 'utf8');
const form = readFileSync('src/components/BalanceTransactionForm.jsx', 'utf8');
const modal = readFileSync('src/components/Modal.jsx', 'utf8');
assert.ok(!/postBalanceTransaction|addTxn|setTxns|setFunds/.test(kartu), 'kartu tidak boleh menulis transaksi atau saldo');
assert.ok(kartu.includes('(iuranDone && kasDulu && activeWarga'), 'komunitas berjalan tidak boleh melihat kartu lagi');
assert.ok(!kartu.includes('sisanya mulai dari nol'));
assert.ok(form.includes('date: initialDate || todayStr()'));
assert.ok(modal.includes('Tanggal: ${fmtDateLong(payload.date)}'));
assert.ok(/import \{[^}]*fmtDateLong[^}]*\} from '..\/utils'/.test(modal), 'fmtDateLong belum diimpor');
console.log('OK test-pindah-buku');
