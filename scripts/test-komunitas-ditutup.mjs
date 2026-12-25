// Uji bagian aplikasi untuk komunitas yang dinonaktifkan (SQL 52). Tanpa server.
import assert from 'node:assert/strict';
import { SARINGAN, baruDaftar, bisaDipilih, gabungDitutup, gabungStatus, ikutPilihSemua, masihDipakai } from '../src/lib/komunitasDitutup.js';

// Jawaban server: yang ditanyakan tetapi tidak disebut = terbuka lagi; yang tidak ditanyakan tetap
assert.deepEqual(gabungDitutup({ A: 'lama', C: '' }, ['A', 'B'], { ok: true, ditutup: { B: 'uji' } }), { C: '', B: 'uji' });
// Server tidak menjawab / SQL belum dipasang: catatan lama dipakai, tidak ada yang tiba-tiba tertutup atau terbuka
for (const j of [null, undefined, { ok: false, missingRpc: true }, { ok: false, error: 'x' }, { ok: true }]) {
  assert.deepEqual(gabungDitutup({ A: 'lama' }, ['A', 'B'], j), { A: 'lama' });
  assert.deepEqual(gabungDitutup({}, ['A'], j), {});
}
assert.deepEqual(gabungDitutup({}, ['constructor'], { ok: true, ditutup: {} }), {});

const kini = Date.parse('2026-12-25T12:00:00Z'), hari = n => new Date(kini - n * 86400000).toISOString();
const [rt, kosongLama, kosongBaru, diam, pakai, tutup] = gabungStatus([
  { id: 'RT', txn_total: 900, txn_terakhir: hari(1), created_at: hari(200) },
  { id: 'KL', txn_total: 0, txn_terakhir: null, created_at: hari(90) },
  { id: 'KB', txn_total: 0, txn_terakhir: null, created_at: hari(3) },
  { id: 'DM', txn_total: 4, txn_terakhir: hari(60), created_at: hari(100) },
  { id: 'PK', txn_total: 8, txn_terakhir: hari(5), created_at: hari(100) },
  { id: 'TT', txn_total: 0, txn_terakhir: null, created_at: hari(90) },
], { ditutup: { TT: { alasan: 'uji', sejak: hari(1) } }, dilindungi: ['RT'] });
assert.equal(bisaDipilih(rt), false); assert.equal(bisaDipilih(tutup), false); assert.equal(bisaDipilih(pakai), true);
assert.deepEqual([rt, kosongLama, kosongBaru, diam, pakai, tutup].filter(t => ikutPilihSemua(t, kini)).map(t => t.id), ['KL', 'DM']);
assert.equal(masihDipakai(pakai, kini), true); assert.equal(masihDipakai(diam, kini), false); assert.equal(baruDaftar(kosongBaru, kini), true);
const saring = k => [rt, kosongLama, kosongBaru, diam, pakai, tutup].filter(t => SARINGAN[k].cocok(t, kini)).map(t => t.id);
assert.deepEqual(saring('kosong'), ['KL', 'KB']); assert.deepEqual(saring('diam'), ['DM']); assert.deepEqual(saring('nonaktif'), ['TT']); assert.equal(saring('semua').length, 6);
assert.deepEqual(gabungStatus(undefined, null), []);
assert.equal(gabungStatus([{ id: 'X' }], { ok: false })[0].dilindungi, false);
console.log('OK: komunitas dinonaktifkan (aplikasi)');
