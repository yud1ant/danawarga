// Kartu Mulai: Kembali dan Lanjut antar langkah, tanpa menghapus jawaban.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { langkahTampil } from '../src/lib/langkahMulai.js';

const steps = ['asal', 'iuran', 'kas', 'ajak'].map(key => ({ key }));
const [asal, iuran, kas, ajak] = steps;
assert.deepEqual(langkahTampil(steps, asal, ''), { tampil: asal, mundur: '', maju: null }, 'langkah pertama tidak punya Kembali');
assert.deepEqual(langkahTampil(steps, ajak, ''), { tampil: ajak, mundur: 'kas', maju: null });
assert.deepEqual(langkahTampil(steps, ajak, 'kas'), { tampil: kas, mundur: 'iuran', maju: '' }, 'Lanjut kembali ke langkah yang dikerjakan');
assert.deepEqual(langkahTampil(steps, ajak, 'asal'), { tampil: asal, mundur: '', maju: 'iuran' });
assert.deepEqual(langkahTampil(steps, iuran, 'iuran'), { tampil: iuran, mundur: 'asal', maju: null });
assert.deepEqual(langkahTampil(steps, iuran, 'ajak'), { tampil: ajak, mundur: 'kas', maju: '' }, 'langkah terakhir tidak buntu');
assert.equal(langkahTampil(steps, kas, 'hilang').tampil, kas, 'langkah yang sudah tidak ada diabaikan');
assert.equal(langkahTampil(steps, undefined, '').tampil, undefined);

const kartu = readFileSync('src/components/OnboardingCard.jsx', 'utf8');
assert.equal(kartu.match(/Ada yang salah\? Ubah langkahnya/g).length, 2, 'setelah semua selesai masih bisa diubah');
assert.match(kartu, /tidak: spOn \? \(adaDataSp \? null/, 'simpan pinjam yang sudah berisi tidak bisa dibatalkan dari kartu');
console.log('OK test-langkah-mulai');
