// Tes: warga diberi tahu saat pengurus belum mengisi rekening atau QRIS, di semua layar pembayaran.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { adaTujuanBayar } from '../src/lib/tujuanBayar.js';

assert.equal(adaTujuanBayar(null), false);
assert.equal(adaTujuanBayar({ rek_aktif: true, rek_nomor: '  ' }), false);
assert.equal(adaTujuanBayar({ rek_aktif: false, rek_nomor: '123' }), false);
assert.equal(adaTujuanBayar({ rek_aktif: true, rek_nomor: '123' }), true);
assert.equal(adaTujuanBayar({ qris_image: 'x' }), true);

const baca = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
for (const f of ['pages/TransferPaymentPage.jsx', 'components/BayarTransferForm.jsx', 'pages/DonasiWargaPage.jsx', 'pages/LelangPage.jsx', 'pages/KurbanPage.jsx', 'pages/TransaksiPage.jsx']) {
  assert.match(baca(f), /<BelumAdaRekening (kerangka )?\/>/, f);
  assert.doesNotMatch(baca(f), /Saya sudah transfer/, f);
  assert.match(baca(f), /adaTujuanBayar\(settings\)/, f);
}
assert.match(baca('components/BelumAdaRekening.jsx'), /Pembayaran belum diatur admin/);
assert.doesNotMatch(baca('components/BelumAdaRekening.jsx') + baca('components/KartuRekening.jsx'), /tunai/);
// Tombol kirim bukti terkunci selama tujuan transfer belum ada.
assert.match(baca('pages/TransferPaymentPage.jsx'), /disabled=\{!adaTujuan\}/);
assert.match(baca('components/BayarTransferForm.jsx'), /disabled=\{!isValid \|\| !adaTujuan\}/);
assert.match(baca('pages/DonasiWargaPage.jsx'), /disabled=\{!adaTujuanBayar\(settings\)\}/);
assert.match(baca('pages/HomePage.jsx'), /isAdminMode && !modeWarga && perluRekening/);
console.log('tujuan bayar: OK');
