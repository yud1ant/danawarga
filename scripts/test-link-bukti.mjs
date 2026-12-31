// Uji teks & sumber link bukti setoran (tanpa server).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } });
try {
  const m = await vite.ssrLoadModule('/src/lib/linkBukti.js');
  assert.equal(m.urlBukti('abc'), 'https://danawarga.id/bukti/abc'); assert.equal(m.urlBukti(''), '');

  // Hanya setoran masuk dari admin gabungan atau transfer yang disetujui.
  assert.deepEqual(m.sumberBukti({ jenis: 'MASUK', metadata: { source_admin_batch: 'AMP-1' } }), { sumber: 'AMP', ref: 'AMP-1' });
  assert.deepEqual(m.sumberBukti({ jenis: 'MASUK', keterangan: 'Iuran [TR:mx1]' }), { sumber: 'TR', ref: 'mx1' });
  assert.deepEqual(m.sumberBukti({ jenis: 'MASUK', source_report_id: 'mx2' }), { sumber: 'TR', ref: 'mx2' });
  for (const t of [null, { jenis: 'MASUK', keterangan: 'Iuran manual' }, { jenis: 'KELUAR', keterangan: 'x [TR:mx1]' }]) assert.equal(m.sumberBukti(t), null);

  const cairArisan = { id: 'c1', jenis: 'KELUAR', jenis_txn: 'PENGELUARAN', warga_id: 'w1', metadata: { arisan: { payout_to: 'w1' } } };
  assert.deepEqual(m.sumberBukti(cairArisan), { sumber: 'ARISAN', ref: 'c1' });
  for (const t of [{ ...cairArisan, warga_id: 'w2' }, { ...cairArisan, warga_id: null, metadata: { arisan: {} } }, { ...cairArisan, metadata: {} }]) assert.equal(m.sumberBukti(t), null);
  const teksCair = { nama: 'Jenzen', arisan: 'Melati', jumlah: 200000, tanggal: '2026-12-31', metode: 'cash', sisa: 0 };
  assert.ok(m.teksCair({ ...teksCair, url: 'https://danawarga.id/bukti/aa' }).endsWith('Cek keaslian bukti:\nhttps://danawarga.id/bukti/aa'));
  assert.doesNotMatch(m.teksCair({ ...teksCair, url: '' }), /keaslian/);
  assert.match(m.teksBukti({ nama: 'Jenzen', tanggal: '2026-12-31', metode: 'cash', total: 1, arah: 'keluar' }), /^Bukti pencairan arisan - Jenzen/);

  const isi = { nama: 'Sukarti, Se.', tanggal: '2026-12-24', metode: 'cash', total: 510000, kode: 'AMP-3456b6e0', baris: [{ label: 'Angsuran: Usaha', jumlah: 500000 }, { label: 'Biaya Admin Pelunasan', jumlah: 10000 }] };
  const dengan = m.teksBukti({ ...isi, url: 'https://danawarga.id/bukti/aa' });
  assert.ok(dengan.endsWith('\n\nCek keaslian bukti:\nhttps://danawarga.id/bukti/aa'));
  assert.equal(m.teksBukti({ ...isi, url: '' }), dengan.split('\n\nCek keaslian')[0]);
  assert.match(dengan, /^Bukti setoran - Sukarti, Se\.\n24 Des 2026 · Tunai\n\n- Angsuran: Usaha: Rp\s?500\.000\n/);
  assert.equal(m.labelItemBukti({ jenis: 'Angsuran pinjaman', nama: '', bulan: [] }), 'Angsuran pinjaman');
  assert.match(m.labelItemBukti({ jenis: 'Iuran', nama: 'Kas RT', bulan: ['2026-12'] }), /^Iuran: Kas RT \(Des/);

  const wa = new URL(m.linkKirimWa('62812', dengan));
  assert.equal(wa.pathname, '/62812'); assert.equal(wa.searchParams.get('text'), dengan);
  // Kode yang bentuknya salah tidak pernah dikirim ke server.
  for (const k of ['', 'abc', '../x', 'A'.repeat(20)]) assert.deepEqual(await m.lihatBukti(k), { ada: false });
} finally { await vite.close(); }

const baca = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
assert.match(baca('App.jsx'), /path="\/bukti\/:kode" element=\{<BuktiPage \/>\}/);
assert.match(baca('pages/BuktiPage.jsx'), /noindex/);
assert.doesNotMatch(baca('lib/linkBukti.js') + baca('components/BagikanBukti.jsx'), /addTxn|updateFund|\.insert\(|\.update\(|\.upsert\(/);
// Kedua jendela Rincian Transaksi punya tombol bagikan.
for (const f of ['components/TxnDetailModal.jsx', 'pages/TransaksiPage.jsx']) assert.match(baca(f), /<BagikanBukti key=/, f);
// Pratinjau WA: link bukti, tamu & undangan punya halaman sendiri, diperiksa sebelum aturan umum.
const akar = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const aturan = JSON.parse(akar('firebase.json')).hosting.rewrites.map(r => r.destination);
assert.deepEqual(aturan, ['/bukti.html', '/tamu.html', '/laporan-jumat.html', '/lelang.html', '/kurban.html', '/join.html', '/index.html']);
for (const [n, g] of [['bukti', 'bukti'], ['tamu', 'tamu'], ['join', 'undangan']]) {
  assert.match(akar('scripts/prerender-seo.mjs'), new RegExp(`berkas: '${n}\\.html'`));
  assert.ok(readFileSync(new URL(`../public/og-${g}.png`, import.meta.url)).length < 300_000, `og-${g}.png`);
}
console.log('OK link bukti');
