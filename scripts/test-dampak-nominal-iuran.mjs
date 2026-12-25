// Peringatan ganti nominal iuran di Setting (src/lib/dampakNominalIuran.js). Tanpa jaringan.
import assert from 'node:assert/strict';
import { hitungDampakNominal } from '../src/lib/dampakNominalIuran.js';
import { computeTunggakanIuran } from '../src/lib/tunggakanIuran.js';

const th = new Date().getFullYear();
const b = m => `${th}-${String(m).padStart(2, '0')}`;
const jenis = { id: 'K', fund_id: 'KAS', nama: 'Kas', nominal_default: 17000 };
const settings = { iuran_mulai: b(6), jenis_iuran: [jenis, { id: 'A', fund_id: 'FUND-X', nominal_default: 50000, is_arisan: true }] };
const wargaList = [
  { id: '1' },                                              // bayar 6-7, nunggak 8
  { id: '2' },                                              // nunggak 6-8
  { id: '3', iuran: { K: { nominal: 17000 } } },            // nominal sendiri = lama
  { id: '4', iuran: { K: { nominal: 10000 } } },            // nominal khusus
  { id: '5', iuran: { K: { aktif: false } } },
  { id: '6', aktif: false },
  { id: '7', roles: ['bendahara'] },
  { id: '8', iuran: { _mulai: b(8) } },                     // nunggak 8 saja
];
const bayar = (w, m) => ({ jenis_txn: 'IURAN', dana: 'KAS', warga_id: w, bulan: b(m), jumlah: 17000 });
const dasar = { settings, wargaList, txns: [bayar('1', 6), bayar('1', 7)], bulanIni: b(8), jenis: { id: 'K' } };
const beku = JSON.stringify(dasar);

const naik = hitungDampakNominal({ ...dasar, nominalBaru: 25000 });
assert.deepEqual(naik, {
  lama: 17000, baru: 25000, bulanTunggakan: 5, wargaTunggakan: 3,
  totalLama: 85000, totalBaru: 125000, nominalSendiri: 2, sendiriSamaLama: 1,
});
// Angka peringatan harus sama dengan rumus tunggakan sebelum dan sesudah disimpan.
const total = nominal => computeTunggakanIuran({
  warga: wargaList.filter(w => ['1', '2', '3', '4', '8'].includes(w.id)), txns: dasar.txns, settings,
  jenisIuran: [{ ...jenis, nominal_default: nominal }], months: [b(6), b(7), b(8)],
}).reduce((n, w) => n + w.total, 0);
assert.equal(total(25000) - total(17000), naik.totalBaru - naik.totalLama);

assert.equal(hitungDampakNominal({ ...dasar, nominalBaru: 17000 }), null, 'nominal sama');
assert.equal(hitungDampakNominal({ ...dasar, jenis: { id: 'BARU' }, nominalBaru: 5000 }), null, 'iuran baru');
assert.equal(hitungDampakNominal({ ...dasar, jenis: { id: 'A' }, nominalBaru: 60000 }), null, 'arisan');
assert.equal(hitungDampakNominal({ ...dasar, nominalBaru: '' }).totalBaru, 0, 'dikosongkan');
const dariNol = hitungDampakNominal({ ...dasar, settings: { ...settings, jenis_iuran: [{ ...jenis, nominal_default: 0 }] }, nominalBaru: 5000 });
assert.deepEqual([dariNol.bulanTunggakan, dariNol.totalLama, dariNol.totalBaru], [5, 0, 25000]);
assert.equal(JSON.stringify(dasar), beku, 'data masukan tidak boleh berubah');
console.log('OK: peringatan nominal iuran');
