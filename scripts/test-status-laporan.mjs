// Status laporan transfer di Home, Iuran, dan Riwayat (audit pengguna awam, 2 Jan 2027).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { iuranMenunggu, kunciIuran, laporanSaya } from '../src/lib/laporanSaya.js';

const item = (bulan, target, dana = 'KAS') => ({ jenis: 'iuran', label: 'Iuran', nominal: 25000, meta: { dana, bulan, target_warga_id: target } });
const lap = (id, status, items, x = {}) => ({ id, status, warga_id: 'w1', items, total: 25000, ...x });
const txns = [{ id: 't', keterangan: 'Iuran [TR:r3]' }, { id: 't2', metadata: { source_report_id: 'r4' } }, { id: 't5', source_report_id: 'r5' }];
const transferReports = [
  lap('r0', 'DRAFT', [item(['2027-02'])]),
  lap('r6', 'DRAFT', [item(['2027-03'])], { catatan_admin: 'Foto buram' }),
  lap('r1', 'MENUNGGU_KONFIRMASI', [item(['2027-01', '2027-02']), item(['2027-01'], 'w2')]),
  lap('r2', 'DISETUJUI', [item(['2026-12'])]),
  ...['r3', 'r4', 'r5'].map((id, i) => lap(id, 'MENUNGGU_KONFIRMASI', [item([`2026-0${i + 1}`])])),
  lap('r7', 'menunggu konfirmasi', [{ jenis: 'simpanan', label: 'Tabungan', nominal: 1 }], { warga_id: 'w9' }),
  lap('r8', 'MENUNGGU_KONFIRMASI', []),
];
// Menunggu di depan; yang sudah disetujui atau sudah jadi transaksi tidak tampil; milik orang lain tidak ikut.
assert.deepEqual(laporanSaya({ transferReports, txns, wargaId: 'w1' }).map(x => [x.laporan.id, x.keadaan]), [['r1', 'menunggu'], ['r6', 'ditolak'], ['r0', 'draf']]);
assert.deepEqual(laporanSaya({ transferReports, txns, wargaId: 'w9' }).map(x => x.laporan.id), ['r7']);
assert.deepEqual(laporanSaya({ transferReports, txns }), []);
assert.deepEqual(laporanSaya({ wargaId: 'w1' }), []);
// Hanya bulan, nama, dan jenis yang tertulis di laporan menunggu. Draf dan yang ditolak tidak dihitung.
assert.deepEqual([...iuranMenunggu({ transferReports, txns })].sort(), [
  kunciIuran('w1', 'KAS', '2027-01'), kunciIuran('w1', 'KAS', '2027-02'), kunciIuran('w2', 'KAS', '2027-01'),
].sort());
assert.equal(iuranMenunggu({ transferReports: [lap('x', 'MENUNGGU_KONFIRMASI', [{ jenis: 'iuran', meta: { fund_id: 'K2', bulan: '2027-01' } }])] }).has('w1__K2__2027-01'), true);

const baca = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
for (const f of ['pages/HomePage.jsx', 'pages/IuranWargaPage.jsx', 'pages/TransaksiPage.jsx']) assert.match(baca(f), /<StatusLaporan/, f);
// Tanpa rekening/QRIS warga tidak dibawa ke halaman transfer.
assert.match(baca('pages/TransferPaymentPage.jsx'), /disabled=\{!canProceed \|\| !adaTujuan\}/);
// Persetujuan tetap melewati pertanyaan terakhir, dan nama yang dipakai tutorial tetap terlihat.
assert.match(baca('pages/TransaksiPage.jsx'), /requestTransactionConfirm\('Apakah Anda sudah yakin bukti transfer/);
assert.match(baca('components/kas/PilihUangMasuk.jsx'), />Catat pembayaran warga</);
console.log('OK status laporan');
