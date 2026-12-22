// Tes aturan pengajuan pinjaman (src/lib/aturanPinjaman.js).
import assert from 'node:assert/strict';
import { cekJumlahPinjaman, plafonPinjaman, isPenjaminWajib } from '../src/lib/aturanPinjaman.js';

let passed = 0;
const eq = (a, b, m) => { assert.deepEqual(a, b, m); passed++; };
const fmt = v => `Rp ${v}`;

eq(cekJumlahPinjaman(1234567, {}, { fmt }), null, 'tanpa aturan: bebas (perilaku lama)');
eq(plafonPinjaman({}, 1e6), null, 'tanpa plafon');
eq(isPenjaminWajib({}), true, 'penjamin bawaan wajib (perilaku lama)');
eq(isPenjaminWajib({ pinjaman_wajib_penjamin: false }), false, 'penjamin bisa dibuat opsional');

const s = { pinjaman_minimal: 100000, pinjaman_kelipatan: 50000, pinjaman_plafon: 5000000 };
eq(cekJumlahPinjaman(50000, s, { fmt }), 'Pinjaman minimal Rp 100000.', 'di bawah minimal');
eq(cekJumlahPinjaman(120000, s, { fmt }), 'Jumlah pinjaman harus kelipatan Rp 50000.', 'bukan kelipatan');
eq(cekJumlahPinjaman(150000, s, { fmt }), null, 'lolos');
eq(cekJumlahPinjaman(5500000, s, { fmt }), 'Pinjaman maksimal Rp 5000000.', 'di atas plafon');
eq(cekJumlahPinjaman(5000000, s, { fmt }), null, 'pas plafon');

const t = { pinjaman_plafon_kali_tabungan: 3 };
eq(plafonPinjaman(t, 400000), { nilai: 1200000, sumber: 'tabungan', kali: 3 }, '3x tabungan');
eq(cekJumlahPinjaman(1300000, t, { saldoTabungan: 400000, fmt }), 'Pinjaman maksimal 3× saldo tabungan, yaitu Rp 1200000.', 'lewat 3x tabungan');
eq(cekJumlahPinjaman(1200000, t, { saldoTabungan: 400000, fmt }), null, 'pas 3x tabungan');
eq(plafonPinjaman({ ...t, pinjaman_plafon: 1000000 }, 400000).nilai, 1000000, 'ambil batas terkecil');
eq(plafonPinjaman(t, 0).nilai, 0, 'tanpa tabungan: plafon 0');
eq(cekJumlahPinjaman(0, s, { fmt }), null, 'jumlah kosong tidak dinilai di sini');

console.log(`test-aturan-pinjaman: ${passed} lulus`);
