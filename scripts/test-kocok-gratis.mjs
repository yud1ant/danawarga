// Tes alat kocok arisan gratis: baca nama, acak rata, arah roda, dan janji "tidak dikirim ke server".
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { acakIndeks, bacaNama, labelNama, pesanMenang, sisaNama, sudutRoda } from '../src/lib/kocokGratis.js';

const nama = t => bacaNama(t).map(p => p.nama);
assert.deepEqual(nama('1. Bu Ani\n2) Bu Budi\n- Siti, S.Pd\n\n  * Pak  Joko '), ['Bu Ani', 'Bu Budi', 'Siti, S.Pd', 'Pak Joko']);
assert.deepEqual(nama('Ani, Budi; Citra'), ['Ani', 'Budi', 'Citra']);
assert.deepEqual(nama('99 Sari\nRT 05'), ['99 Sari', 'RT 05']);
assert.deepEqual(bacaNama(''), []);
const dua = bacaNama('Ani\nBudi\nani');
assert.deepEqual(dua.map(labelNama), ['Ani (slot 1)', 'Budi', 'ani (slot 2)']);
assert.equal(new Set(dua.map(p => p.id)).size, 3);
assert.deepEqual(sisaNama(dua, [{ id: 'ani#1' }]).map(p => p.id), ['budi#1', 'ani#2']);

// Angka di luar batas rata dibuang, bukan dipaksa masuk.
const antre = [2 ** 32 - 1, 5];
assert.equal(acakIndeks(3, () => antre.shift()), 2);
assert.equal(acakIndeks(0), -1);
const n = 7, N = 70000, hitung = Array(n).fill(0);
for (let i = 0; i < N; i++) hitung[acakIndeks(n)]++;
assert.ok(hitung.every(h => Math.abs(h - N / n) < 600), `sebaran ${hitung}`);

// Irisan di bawah jarum (atas) sesudah berputar harus irisan pemenang, untuk semua jumlah peserta.
for (let j = 1; j <= 100; j++) for (let i = 0; i < j; i++) for (const g of [-0.4, 0, 0.4]) {
  const posisi = ((-sudutRoda(i, j, 9, g)) % 360 + 360) % 360;
  assert.equal(Math.floor(posisi / (360 / j) + 1e-9), i);
}
assert.match(pesanMenang([{ label: 'Ani', tanggal: '29 Des 2026' }], 'https://x'), /1\. Ani \(29 Des 2026\)[\s\S]*https:\/\/x$/);

const alat = ['src/lib/kocokGratis.js', 'src/components/kocok/KocokArisanGratis.jsx', 'src/components/kocok/RodaPutar.jsx'].map(f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')).join('\n');
assert.ok(!/supabase|fetch\(|\bsync\b|sendBeacon/.test(alat), "alat tidak boleh mengirim data");
console.log('OK: alat kocok arisan gratis');
