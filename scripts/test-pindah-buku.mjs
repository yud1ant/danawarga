// Pindah buku lama: batas tanggal, status tiap kas, dan pencocokan uang (hanya hitungan).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { batasBuku, kasTanpaIuran, bulanPindahBuku, mulaiSah, tanggalPindah, ringkasKas, sisaUang, tempatSah } from '../src/lib/pindahBuku.js';

assert.equal(batasBuku('2027-01-01'), '2026-12-31');
assert.equal(batasBuku('2028-03-01'), '2028-02-29');
assert.equal(batasBuku(''), '');
assert.equal(batasBuku('2027-02-30'), '');
const pindah = bulanPindahBuku(new Date(2026, 11, 31, 23, 50));
assert.deepEqual([pindah.length, pindah[0], pindah[12], pindah[13], pindah[18]], [19, '2025-12', '2026-12', '2027-01', '2027-06']);
assert.ok(pindah.every(b => mulaiSah(`${b}-01`, new Date(2026, 11, 31))));
// Daftar tanggal 10 dan memilih bulan ini: saldo buku sampai tanggal 9, bisa langsung diisi hari itu.
const tgl10 = new Date(2026, 11, 10, 9);
assert.equal(tanggalPindah('2026-12', tgl10), '2026-12-10');
assert.equal(batasBuku(tanggalPindah('2026-12', tgl10)), '2026-12-09');
assert.deepEqual([tanggalPindah('2027-01', tgl10), tanggalPindah('2026-11', tgl10), tanggalPindah('', tgl10)], ['2027-01-01', '2026-11-01', '']);
assert.equal(batasBuku(tanggalPindah('2026-12', new Date(2026, 11, 1))), '2026-11-30');
const kartuMulai = readFileSync('src/components/OnboardingCard.jsx', 'utf8');
assert.match(kartuMulai, /Mau beralih dicatat di DANAWARGA mulai bulan apa\?/);
assert.match(kartuMulai, /const tanyaBulan = !adaIuranDibayar\(txns\) && !saranBulan;/, 'yang pindah buku tidak ditanya bulannya dua kali');
assert.ok(mulaiSah('2027-01-01', new Date(2026, 11, 31)));
assert.ok(!mulaiSah('2072-01-01', new Date(2026, 11, 31)) && !mulaiSah('', new Date()));

const kas = [{ id: 'A', nama: 'Kas Umum' }, { id: 'B', nama: 'Kas Sosial' }, { id: 'SP', nama: 'Simpan Pinjam' }];
const isiA = new Map([['A', 2000000]]);
let r = ringkasKas(kas, isiA, {});
assert.deepEqual([r.lengkap, r.ditunda, r.total, r.belum.map(k => k.id)], [false, false, 2000000, ['B']], 'satu kas terisi belum berarti selesai');
r = ringkasKas(kas, isiA, { B: 'tunggu' });
assert.deepEqual([r.lengkap, r.ditunda], [false, true], 'belum tahu bukan nol');
r = ringkasKas(kas, isiA, { A: 'nol', B: 'nol' });
assert.deepEqual([r.lengkap, r.total], [true, 2000000], 'saldo resmi menang atas penanda nol');
const denganLL = [{ id: 'A', nama: 'Kas Umum' }, { id: 'LL', nama: 'Dana Lain-Lain' }];
assert.equal(ringkasKas(denganLL, isiA, {}).lengkap, true, 'Dana Lain-Lain bawaan tidak menahan');
assert.equal(ringkasKas(denganLL, isiA, { LL: 'tunggu' }).lengkap, false);
assert.equal(ringkasKas([denganLL[1]], new Map(), {}).lengkap, false, 'kalau satu-satunya kas, tetap harus dijawab');
assert.equal(ringkasKas([], new Map(), {}).lengkap, false);

// Tanpa iuran: kas iuran bawaan yang kosong disembunyikan, Dana Lain-Lain menjadi kas utama yang wajib dijawab.
const saja = [{ id: 'DANA_IURAN1', nama: 'Dana Iuran RT Uji', saldo: 0 }, { id: 'KS', nama: 'Kas Sosial', saldo: 0 }, { id: 'LL', nama: 'Dana Lain-Lain', saldo: 0 }];
assert.deepEqual(kasTanpaIuran(saja).map(f => f.id), ['LL', 'KS']);
assert.equal(ringkasKas(kasTanpaIuran(saja), new Map([['KS', 5]]), {}).lengkap, false, 'kas utama belum dijawab');
assert.equal(ringkasKas(kasTanpaIuran(saja), new Map([['LL', 5]]), { KS: 'nol' }).lengkap, true);
assert.deepEqual(kasTanpaIuran(saja, [{ dana: 'DANA_IURAN1' }]), saja, 'yang punya transaksi tetap tampil');
assert.deepEqual(kasTanpaIuran([{ ...saja[0], saldo: 9 }, saja[2]]).map(f => f.id), ['DANA_IURAN1', 'LL'], 'yang berisi tetap tampil');
assert.equal(ringkasKas(kasTanpaIuran([{ ...saja[0], saldo: 9 }, saja[2]]), new Map([['DANA_IURAN1', 9]]), {}).lengkap, true, 'komunitas lama tidak diminta mengisi lagi');
assert.deepEqual(kasTanpaIuran([saja[0]]), [saja[0]], 'tanpa Dana Lain-Lain tidak ada yang disembunyikan');

assert.equal(sisaUang(1500000, '500000'), '1000000');
assert.equal(sisaUang(1500000, '1500000'), '0');
assert.equal(sisaUang(1500000, '1500001'), '', 'melebihi saldo tidak boleh jadi minus');
assert.deepEqual([tempatSah(1500000, { tunai: '500000', bank: '1000000' }), tempatSah(1500000, { tunai: '500000', bank: '' }), tempatSah(1500000, { tunai: '1', bank: '1' })], [true, false, false]);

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
