// Baris Tunai/Transfer di dua jendela Rincian Transaksi. Hanya tampilan: isi transaksi tidak boleh berubah.
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({
  // Jendela di TransaksiPage tidak diekspor; dibuka hanya di tes ini supaya bisa digambar.
  configFile: false, plugins: [{ name: 'buka-jendela', enforce: 'pre', transform: (kode, id) => (/\/TransaksiPage\.jsx$/.test(id) ? `${kode}\nexport { TxnDetailModal };` : null) }, react()],
  cacheDir: 'node_modules/.vite-test-label-metode', optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', css: { postcss: { plugins: [] } },
});
try {
  const { labelMetode } = await vite.ssrLoadModule('/src/lib/kasTunai.js');
  const masuk = { id: 'm', jenis: 'MASUK', jenis_txn: 'IURAN', dana: 'KAS', jumlah: 10000, tanggal: '2027-01-01', keterangan: 'Iuran' };
  const keluar = { ...masuk, id: 'k', jenis: 'KELUAR', jenis_txn: 'PENGELUARAN' };
  const tarik = { id: 't', jumlah: 50000, tanggal: '2027-01-01', keterangan: 'Perlu', metode: 'transfer' };
  const sumber = { loans: [{ id: 'L1', metode: 'transfer' }], withdrawals: [{ id: 'W1', metode: 'cash' }] };
  const l = (x, dasar = masuk) => { const h = labelMetode({ ...dasar, ...x }, sumber); return h && `${h.label}: ${h.nilai}`; };

  const kasus = [
    [{ metode: 'cash' }, masuk, 'Diterima lewat: Tunai'],
    [{ metode: 'cash' }, keluar, 'Dibayar lewat: Tunai'],
    [{ metode: 'transfer' }, keluar, 'Dibayar lewat: Transfer'],
    [{ metode: 'TRANSFER' }, masuk, 'Diterima lewat: Transfer'],
    [{ metode: 'qris' }, masuk, 'Diterima lewat: QRIS'],
    [{ metadata: { payment_method: 'transfer' } }, masuk, 'Diterima lewat: Transfer'],
    [{ metadata: { payment: { metode: 'cash' } } }, masuk, 'Diterima lewat: Tunai'],
    [{ metadata: [{ payment_method: 'cash' }] }, masuk, 'Diterima lewat: Tunai'],
    [{ metode: 'cash', metadata: { payment_method: 'transfer' } }, masuk, 'Diterima lewat: Tunai'],
    // 'reguler' dan 'admin' ada di ribuan catatan asli; bukan cara bayar.
    [{ metode: 'reguler', metadata: { payment_method: 'transfer' } }, masuk, 'Diterima lewat: Transfer'],
    [{ metode: 'reguler' }, masuk, 'Diterima lewat: Tidak dicatat'],
    [{ metode: 'admin' }, keluar, 'Dibayar lewat: Tidak dicatat'],
    [{ source_report_id: 'R1' }, masuk, 'Diterima lewat: Transfer'],
    [{ metode: 'reguler', metadata: { source_report_id: 'R1' } }, masuk, 'Diterima lewat: Transfer'],
    [{ keterangan: 'Iuran [TR:R1]' }, masuk, 'Diterima lewat: Transfer'],
    [{}, masuk, 'Diterima lewat: Tidak dicatat'],
    [{ metode: null, metadata: null, keterangan: null }, keluar, 'Dibayar lewat: Tidak dicatat'],
    // Pilihan saat mencairkan tersimpan di pinjaman/penarikannya.
    [{ metode: 'reguler', loan_id: 'L1', metadata: { posted_via: 'disburse_loan' } }, keluar, 'Dibayar lewat: Transfer'],
    [{ metode: 'reguler', jenis_txn: 'PENARIKAN', metadata: { withdrawal_id: 'W1' } }, keluar, 'Dibayar lewat: Tunai'],
    [{ metode: 'transfer', metadata: { arisan: { payout_to: 'w1' } } }, keluar, 'Dibayar lewat: Transfer'],
    [{ metode: 'reguler', jenis_txn: 'PENARIKAN', metadata: { withdrawal_id: 'HILANG' } }, keluar, 'Dibayar lewat: Tidak dicatat'],
    [{ metode: 'reguler', jenis_txn: 'ANGSURAN', loan_id: 'L1' }, masuk, 'Diterima lewat: Tidak dicatat'],
    [{ metode: 'reguler', keterangan: 'Iuran Juni - Transfer' }, masuk, 'Diterima lewat: Transfer'],
    [{ metode: 'reguler', keterangan: 'Simpanan Wajib [Cash]' }, masuk, 'Diterima lewat: Tunai'],
    [{ metode: 'reguler', keterangan: 'Biaya transfer bank' }, keluar, 'Dibayar lewat: Tidak dicatat'],
    [{ jenis_txn: 'SALDO_AWAL', metode: 'admin' }, masuk, null],
    [{ jenis_txn: 'PENYESUAIAN_REKONSILIASI', metode: 'admin' }, keluar, null],
    [{ status: 'PENDING' }, tarik, 'Diminta lewat: Transfer'],
    [{ status: 'DISETUJUI' }, tarik, 'Diminta lewat: Transfer'],
    [{ status: 'APPROVED' }, tarik, 'Dibayar lewat: Transfer'],
    [{ status: 'DITOLAK' }, tarik, null],
    [{ jenis_txn: 'TRANSFER_ANTAR_DANA', metode: 'cash' }, keluar, null],
    [{ metode: 'cash', metadata: { fund_transfer: { id: 'F' } } }, masuk, null],
  ];
  for (const [x, dasar, harap] of kasus) assert.equal(l(x, dasar), harap, JSON.stringify(x));
  assert.equal(labelMetode(null), null);
  const beku = Object.freeze({ ...masuk, metode: 'TRANSFER', metadata: Object.freeze({ payment_method: 'cash' }) });
  labelMetode(beku); assert.equal(beku.metode, 'TRANSFER', 'transaksi tidak diubah');

  const { createElement: h } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { MemoryRouter } = await import('react-router-dom');
  const { default: A } = await vite.ssrLoadModule('/src/components/TxnDetailModal.jsx');
  const { TxnDetailModal: B } = await vite.ssrLoadModule('/src/pages/TransaksiPage.jsx');
  const toko = (await vite.ssrLoadModule('/src/store/appStore.js')).default;
  Object.assign(toko.getInitialState(), sumber);
  const gambar = (J, item) => renderToStaticMarkup(h(MemoryRouter, null, h(J, { item, wName: () => 'Budi', fundNames: { KAS: 'Kas RT' }, onClose() {} })));
  const baris = (label, nilai) => new RegExp(`>${label}</span><span[^>]*>${nilai}</span>`);
  for (const J of [A, B]) {
    assert.match(gambar(J, { ...keluar, metode: 'cash' }), baris('Dibayar lewat', 'Tunai'));
    assert.match(gambar(J, { ...masuk, metode: 'TRANSFER' }), baris('Diterima lewat', 'Transfer'));
    assert.match(gambar(J, { ...keluar, metode: 'reguler', loan_id: 'L1' }), baris('Dibayar lewat', 'Transfer'));
    assert.match(gambar(J, { ...keluar, jenis_txn: 'PENARIKAN', metode: 'reguler', metadata: { withdrawal_id: 'W1' } }), baris('Dibayar lewat', 'Tunai'));
    assert.match(gambar(J, masuk), baris('Diterima lewat', 'Tidak dicatat'));
    assert.doesNotMatch(gambar(J, { ...keluar, metode: 'cash', metadata: { fund_transfer: { id: 'F' } } }), /(Dibayar|Diterima|Diminta) lewat/);
  }
  assert.match(gambar(B, { ...keluar, metode: 'cash' }), /Sumber Dana<.*Dibayar lewat<.*Diinput oleh</, 'tepat di bawah Sumber Dana');
  assert.match(gambar(A, { ...keluar, metode: 'cash' }), /Dibayar lewat<.*Diinput oleh</, 'di atas Diinput oleh');
  assert.match(gambar(A, { ...tarik, status: 'PENDING' }), baris('Diminta lewat', 'Transfer'));
  assert.doesNotMatch(gambar(A, { ...tarik, status: 'DITOLAK' }), /(Dibayar|Diterima|Diminta) lewat/);
  console.log(`OK label metode: ${kasus.length} keadaan dan dua jendela`);
} finally { await vite.close(); }
