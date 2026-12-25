// Tes aturan pengajuan pinjaman (src/lib/aturanPinjaman.js).
import assert from 'node:assert/strict';
import { batasSekaligus, cekTargetSekaligus, cekTargetUbahSkema, cekJumlahPinjaman, plafonPinjaman, isPenjaminWajib } from '../src/lib/aturanPinjaman.js';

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

// Sekaligus maksimal 30 hari dari tanggal pengajuan; cicilan tidak dibatasi di sini.
const sk = (tgl_lunas, jenis_pelunasan = 'sekaligus', tanggal = '2026-12-25') => cekTargetSekaligus({ jenis_pelunasan, tanggal, tgl_lunas });
eq(batasSekaligus('2026-12-25'), '2027-01-24', 'batas melewati ganti tahun');
eq(batasSekaligus('2028-02-10'), '2028-03-11', 'batas melewati Februari kabisat');
eq(sk('2027-01-08'), '', '2 minggu boleh');
eq(sk('2027-01-24'), '', 'tepat 30 hari boleh');
eq(/maksimal 30 hari/.test(sk('2027-01-25')), true, '31 hari ditolak');
eq(sk('2027-12-25', 'angsur'), '', 'cicilan 12 bulan boleh');
eq(sk(''), '', 'belum diisi dinilai di tempat lain');
eq(cekTargetSekaligus(), '', 'tanpa data');
const us = (tgl_lunas, jenis_pelunasan = 'sekaligus') => cekTargetUbahSkema({ jenis_pelunasan, tgl_lunas }, '2026-12-25');
eq([us('2026-12-25'), us('2027-01-24'), us('2020-01-01', 'angsur'), us('', 'angsur')], ['', '', '', ''], 'ubah skema: yang boleh');
eq([/sudah lewat/.test(us('2026-12-24')), /maksimal 30 hari/.test(us('2027-01-25')), /Masukkan/.test(us(''))], [true, true, true], 'ubah skema: yang ditolak');

console.log(`test-aturan-pinjaman: ${passed} lulus`);
