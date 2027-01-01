// Audit UI/UX 1 Jan 2027, temuan 03-08: nama bulan, petunjuk sesuai tujuan transfer, label login.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';

const vite = await createServer({ logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom' });
try {
  const { labelItem, ringkasBulan } = await vite.ssrLoadModule('/src/lib/ringkasBulan.js');
  const { adaTujuanBayar, ajakanTransfer } = await vite.ssrLoadModule('/src/lib/tujuanBayar.js');
  assert.equal(ringkasBulan(['2027-03', '2027-01']), 'Jan, Mar 2027');
  assert.equal(ringkasBulan(['2027-01', '2027-02']), 'Jan, Feb 2027');
  assert.equal(ringkasBulan(['2027-01', '2027-02', '2027-03']), 'Jan–Mar 2027');
  assert.equal(ringkasBulan(['2027-01', '2027-02', '2027-03', '2027-05', '2027-05']), 'Jan–Mar, Mei 2027');
  assert.equal(ringkasBulan(['2026-11', '2026-12', '2027-01']), 'Nov, Des 2026; Jan 2027');
  assert.equal(ringkasBulan('2027-04'), 'Apr 2027');
  assert.equal(ringkasBulan(['salah', '', null, '2027-13']), ''); assert.equal(ringkasBulan(), '');
  const it = { jenis: 'iuran', label: 'Iuran Utama - Budi (2 bln)', nominal: 50000, meta: { bulan: ['2027-01', '2027-03'] } };
  const asli = structuredClone(it);
  assert.equal(labelItem(it), 'Iuran Utama - Budi · Jan, Mar 2027');
  assert.deepEqual(it, asli, 'label tersimpan tidak berubah');
  assert.equal(labelItem({ jenis: 'donasi', label: 'Kas (3 bln)' }), 'Kas (3 bln)');
  assert.equal(labelItem({ jenis: 'iuran', label: 'Lama (2 bln)' }), 'Lama (2 bln)', 'draf lama tanpa bulan tetap terbaca');

  // Pilihan lintas tahun tetap terhitung; bulan yang lunas atau diproses tidak ikut masuk lagi.
  const { payableIuranSelection } = await vite.ssrLoadModule('/src/lib/iuranMonthSelection.js');
  assert.deepEqual(payableIuranSelection([{ selectionKey: 'a', unpaid: ['2027-02', '2028-01'] }], { a: ['2027-01', '2027-02', '2028-01'] }), { a: ['2027-02', '2028-01'] });

  for (const [s, teks] of [
    [{ rek_aktif: true, rek_nomor: '123' }, 'Transfer ke rekening di atas.'],
    [{ qris_image: 'x' }, 'Scan QRIS di atas.'],
    [{ rek_aktif: true, rek_nomor: '123', qris_image: 'x' }, 'Transfer ke rekening atau scan QRIS di atas.'],
    [{ rek_aktif: true, rek_nomor: ' ' }, ''], [{ rek_nomor: '123' }, ''], [{}, ''],
  ]) { assert.equal(ajakanTransfer(s), teks); assert.equal(Boolean(teks), adaTujuanBayar(s)); }

  const baca = f => readFileSync(`src/${f}`, 'utf8').replace(/\r\n/g, '\n');
  const form = baca('pages/TransferPaymentPage.jsx');
  assert.ok(form.includes("label: j.nama + suffix + slotSuffix + ' (' + sel.length + ' bln)'"), 'label untuk pencatatan tidak diubah');
  assert.ok(!/setPaymentYear\([^)]*\);\s*setSelMonths\(\{\}\)/.test(form), 'ganti periode tidak menghapus centang');
  assert.ok(/usePenjagaPerubahan\(belumDisimpan/.test(form));
  assert.ok(baca('pages/TransaksiPage.jsx').includes('lewatPenjaga(tutupWizard)'));
  assert.ok(!/melalui menu Upload/.test(baca('pages/HomePage.jsx')));
  const login = baca('pages/LoginPage.jsx');
  for (const k of ['username', 'password']) assert.ok(login.includes(`htmlFor="login-${k}"`) && login.includes(`id="login-${k}"`), k);
  assert.ok(login.includes("aria-label={showPass ? 'Sembunyikan password' : 'Tampilkan password'}"));
  console.log('OK test-form-bayar-warga');
} finally { await vite.close(); }
