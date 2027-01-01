import assert from 'node:assert/strict';
const simpan = new Map();
globalThis.localStorage = { getItem: k => simpan.get(k) ?? null, setItem: (k, v) => simpan.set(k, v) };
const { tipsArisan, tipsDitutup, tipsTransaksi, tipsTunggakan, tutupTips } = await import('../src/lib/tipsHalaman.js');

// Ditutup per halaman dan per akun.
assert.ok(!tipsDitutup('arisan', 'a')); tutupTips('arisan', 'a');
assert.ok(tipsDitutup('arisan', 'a') && !tipsDitutup('arisan', 'b') && !tipsDitutup('transaksi', 'a'));
globalThis.localStorage = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
assert.equal(tipsDitutup('arisan', 'a'), false); tutupTips('arisan', 'a');

const teks = l => l.map(x => x[1]).join('|');
assert.match(teks(tipsTransaksi({})), /bayar iuran/);
assert.doesNotMatch(teks(tipsTransaksi({ iuran_aktif: false })), /iuran/i);
// Bendahara tidak bisa mengatur warga atau mengisi buku lama.
assert.equal(tipsTunggakan({ isAdmin: true }).length, 4);
assert.doesNotMatch(teks(tipsTunggakan({ isAdmin: false })), /halaman Warga|buku lama/);
assert.match(teks(tipsArisan({ bisaUndang: true })), /Undang/);
assert.doesNotMatch(teks(tipsArisan({ bisaUndang: false })), /Undang/);
console.log('tips halaman: lulus');
