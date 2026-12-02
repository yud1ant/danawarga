// Tes render komponen talangan (panel admin & kartu laporan) tanpa browser.
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';

const vite = await createServer({
  configFile: false,
  plugins: [react()],
  cacheDir: 'node_modules/.vite-test-talangan',
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
});
try {
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { default: Panel } = await vite.ssrLoadModule('/src/components/TalanganPlanPanel.jsx');
  const { default: Card } = await vite.ssrLoadModule('/src/components/TalanganSpCard.jsx');
  let passed = 0;
  const has = (html, text, msg) => { assert.ok(html.includes(text), `${msg}: "${text}" tidak ada`); passed++; };
  const lacks = (html, text, msg) => { assert.ok(!html.includes(text), `${msg}: "${text}" seharusnya tidak ada`); passed++; };

  const JT = 1000000;
  const funds = [
    { id: 'SP', nama: 'Simpan Pinjam', saldo: 6 * JT },
    { id: 'RT', nama: 'Kas RT', saldo: 5 * JT },
    { id: 'SOS', nama: 'Kas Sosial', saldo: 3 * JT },
    { id: 'FUND-ARS', nama: 'Arisan PKK', saldo: 2 * JT, is_arisan: true },
  ];
  const fin = { funds, piutangByFund: { SP: 4 * JT }, loanCapacityByFund: { SP: 2 * JT, RT: 5 * JT, SOS: 3 * JT } };
  const panel = (wd, withdrawals = [wd]) => renderToStaticMarkup(createElement(Panel, {
    withdrawal: wd, fin, withdrawals, onSubmit: () => {}, onCancel: () => {},
  }));

  const html = panel({ id: 'W1', status: 'PENDING', jumlah: 5 * JT });
  has(html, 'Kas RT', 'panel menampilkan dompet penalang');
  has(html, 'Kas Sosial', 'panel menampilkan dompet penalang');
  lacks(html, 'Arisan PKK', 'arisan tidak ditawarkan');
  lacks(html, '>Simpan Pinjam<', 'SP tidak menalangi dirinya');
  has(html, 'Isi otomatis', 'ada tombol isi otomatis');
  has(html, 'disabled', 'tombol setujui mati sebelum total pas');

  const filled = panel({ id: 'W1', status: 'DISETUJUI', jumlah: 5 * JT, talangan_plan: [{ fund_id: 'RT', jumlah: 2 * JT }, { fund_id: 'SOS', jumlah: 1 * JT }] });
  has(filled, '✓ pas', 'rencana tersimpan terisi ulang dan pas');
  lacks(filled, 'disabled=""', 'tombol aktif saat pas');

  const cukup = panel({ id: 'W2', status: 'PENDING', jumlah: 1 * JT });
  has(cukup, 'tidak perlu talangan', 'kas SP cukup');

  const besar = panel({ id: 'W3', status: 'PENDING', jumlah: 20 * JT });
  has(besar, 'belum bisa disetujui penuh', 'dompet lain tidak cukup');
  has(besar, 'Tersedia Rp 5.000.000', 'saldo tersedia tetap tampil walau tidak cukup');

  // Saldo tersedia per dompet.
  has(html, 'Tersedia Rp 5.000.000', 'tersedia Kas RT');
  has(html, 'Tersedia Rp 3.000.000', 'tersedia Kas Sosial');
  has(html, 'Saldo Rp 5.000.000', 'saldo Kas RT');
  const lain = { id: 'W9', status: 'DISETUJUI', jumlah: 3 * JT, talangan_plan: [{ fund_id: 'SOS', jumlah: 3 * JT }] };
  const wd4 = { id: 'W4', status: 'PENDING', jumlah: 5 * JT };
  const terpakai = panel(wd4, [wd4, lain]);
  has(terpakai, 'Tersedia Rp 0', 'dompet yang habis dipakai talangan lain tetap tampil');
  has(terpakai, 'talangan lain Rp 3.000.000', 'rincian talangan lain');

  const meta = (kind, fund, extra = {}) => ({ talangan_sp: { kind, fund_id: fund, ...extra } });
  const txns = [
    { id: 'i1', jenis_txn: 'TRANSFER_ANTAR_DANA', jenis: 'MASUK', dana: 'SP', jumlah: 2 * JT, tanggal: '2026-08-01', created_at: '2026-08-01T00:00:00Z', metadata: meta('TALANGAN', 'RT', { withdrawal_id: 'W1' }) },
    { id: 'o2', jenis_txn: 'TRANSFER_ANTAR_DANA', jenis: 'KELUAR', dana: 'SP', jumlah: 0.5 * JT, tanggal: '2026-09-01', created_at: '2026-09-01T00:00:00Z', metadata: meta('PENGEMBALIAN', 'RT', { mode: 'OTOMATIS' }) },
  ];
  const card = (props) => renderToStaticMarkup(createElement(Card, {
    txns, funds, withdrawals: [{ id: 'W1', nama_penarik: 'Warga A' }], kasSp: 300000, isAdmin: true, onLunasi: async () => ({ success: true }), ...props,
  }));
  const c = card();
  has(c, 'TALANGAN ANTAR DANA', 'kartu tampil');
  has(c, 'SP berutang ke Kas RT', 'sisa per dompet');
  has(c, 'Rp 1.500.000', 'sisa 1,5 jt');
  has(c, 'sudah lama belum kembali', 'peringatan umur talangan');
  has(c, 'penarikan Warga A', 'riwayat menyebut penarikan');
  has(c, 'dari angsuran', 'riwayat pengembalian otomatis');
  has(c, 'Lunasi manual', 'admin melihat tombol lunasi');
  lacks(card({ isAdmin: false }), 'Lunasi manual', 'bendahara tidak melihat tombol lunasi');
  assert.equal(card({ txns: [] }), '', 'tanpa riwayat talangan kartu tidak tampil'); passed++;

  console.log(`✓ test-talangan-ui: ${passed} cek lulus`);
} finally {
  await vite.close();
}
