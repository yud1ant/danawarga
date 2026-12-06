// Tes tunggakan cicilan: jadwal, masa tenggang 3 hari, dan tampilan. Tanpa jaringan.
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';
import {
  MASA_TENGGANG_HARI, addMonths, getJadwalCicilan, getRingkasanTunggakan, getTunggakan,
} from '../src/lib/tunggakanPinjaman.js';

let passed = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); passed++; };
const JT = 1000000;

eq(MASA_TENGGANG_HARI, 3, 'Masa tenggang 3 hari (keputusan bos)');
eq([addMonths('2026-01-31', 1), addMonths('2026-01-31', 2), addMonths('2024-01-31', 1), addMonths('2026-11-15', 2)],
  ['2026-02-28', '2026-03-31', '2024-02-29', '2027-01-15'], 'Tambah bulan: akhir bulan & ganti tahun');

// Contoh Rydo: 3 jt, 4×, cair 3 Sep, bayar 750 rb tanggal 6 Okt.
const rydo = { id: 'R', warga_id: 'W1', nama_peminjam: 'Warga Satu', status: 'AKTIF', jumlah: 3 * JT, sisa: 2.25 * JT, tanggal: '2026-09-01', tanggal_dicairkan: '2026-09-03', jenis_pelunasan: 'angsur', jumlah_cicilan: 4 };
const payR = [{ id: 'p1', loan_id: 'R', tanggal: '2026-10-06', jumlah: 750000 }];
const jadwal = getJadwalCicilan(rydo, payR, '2026-12-06');
eq(jadwal.map(i => [i.jatuhTempo, i.status, i.nominal]), [
  ['2026-10-03', 'lunas', 750000],
  ['2026-11-03', 'belum', 750000],
  ['2026-12-03', 'tenggang', 750000],
  ['2027-01-03', 'mendatang', 750000],
], 'Jadwal Rydo per 6 Des (mulai dari tanggal cair)');
eq(jadwal[0].tanggalLunas, '2026-10-06', 'Tanggal pelunasan cicilan 1');
eq(getTunggakan(rydo, payR, '2026-12-03').kali, 1, '3 Des: cicilan Des masih hari jatuh tempo');
eq(getJadwalCicilan(rydo, payR, '2026-12-06')[2].status, 'tenggang', '6 Des: hari terakhir tenggang 3 hari');
eq(getTunggakan(rydo, payR, '2026-12-06'), { nunggak: true, kali: 1, nominal: 750000, hariTerlambat: 33, jatuhTempoTertua: '2026-11-03', lewatAkhir: false }, '6 Des: nunggak 1×');
eq(getTunggakan(rydo, payR, '2026-12-07'), { nunggak: true, kali: 2, nominal: 1.5 * JT, hariTerlambat: 34, jatuhTempoTertua: '2026-11-03', lewatAkhir: false }, '7 Des: nunggak 2×');

// Bayar di hari terakhir tenggang = tepat waktu; sehari sesudahnya = terlambat.
eq(getJadwalCicilan(rydo, [{ loan_id: 'R', tanggal: '2026-10-06', jumlah: 750000 }], '2026-10-20')[0].status, 'lunas', 'Bayar di hari ke-3 tenggang = lunas tepat waktu');
eq(getJadwalCicilan(rydo, [{ loan_id: 'R', tanggal: '2026-10-07', jumlah: 750000 }], '2026-10-20')[0].status, 'lunas_telat', 'Bayar hari ke-4 = lunas terlambat');
// Bayar sebagian.
const sebagian = getJadwalCicilan({ ...rydo, sisa: 2.5 * JT }, [{ loan_id: 'R', tanggal: '2026-10-01', jumlah: 500000 }], '2026-10-10');
eq([sebagian[0].status, sebagian[0].dibayar], ['sebagian', 500000], 'Cicilan kurang bayar');
eq(getTunggakan({ ...rydo, sisa: 2.5 * JT }, [{ loan_id: 'R', tanggal: '2026-10-01', jumlah: 500000 }], '2026-10-10').nominal, 250000, 'Tunggakan = kekurangan saja');
// Bayar di muka: tidak nunggak.
eq(getTunggakan({ ...rydo, sisa: 0.75 * JT }, [{ loan_id: 'R', tanggal: '2026-09-10', jumlah: 2.25 * JT }], '2026-12-20').nunggak, false, 'Bayar di muka tidak nunggak');

// Tanpa tanggal cair: pakai tanggal pinjaman. Dibayar sebelum aplikasi dianggap tepat waktu.
const lama = { id: 'L', warga_id: 'W2', nama_peminjam: 'Warga Dua', status: 'AKTIF', jumlah: 1.2 * JT, sisa: 0.8 * JT, tanggal: '2026-06-10', tanggal_dicairkan: null, jenis_pelunasan: 'angsur', jumlah_cicilan: 3 };
eq(getJadwalCicilan(lama, [], '2026-07-20').map(i => [i.jatuhTempo, i.status]), [
  ['2026-07-10', 'lunas'], ['2026-08-10', 'mendatang'], ['2026-09-10', 'mendatang'],
], 'Data lama: tanggal pinjaman + bayar sebelum aplikasi');
eq(getTunggakan(lama, [], '2026-12-06'), { nunggak: true, kali: 2, nominal: 0.8 * JT, hariTerlambat: 118, jatuhTempoTertua: '2026-08-10', lewatAkhir: true }, 'Lewat jatuh tempo akhir');

// Sekaligus: satu jatuh tempo, 1 bulan setelah cair. Pembulatan masuk cicilan terakhir.
const sekaligus = { id: 'S', warga_id: 'W3', status: 'AKTIF', jumlah: 1 * JT, sisa: 1 * JT, tanggal_dicairkan: '2026-11-04', jenis_pelunasan: 'sekaligus', jumlah_cicilan: 1 };
eq(getJadwalCicilan(sekaligus, [], '2026-12-06').map(i => [i.jatuhTempo, i.status]), [['2026-12-04', 'tenggang']], 'Sekaligus (masih tenggang)');
eq(getJadwalCicilan(sekaligus, [], '2026-12-08').map(i => i.status), ['belum'], 'Sekaligus lewat tenggang');
eq(getJadwalCicilan({ ...rydo, jumlah: 1000000, sisa: 1000000, jumlah_cicilan: 3 }, [], '2026-09-10').map(i => i.nominal), [333333, 333333, 333334], 'Pembulatan');

// Pinjaman lunas / ditolak / belum cair tidak pernah nunggak.
['LUNAS', 'DITOLAK', 'PENDING', 'DISETUJUI'].forEach(status => {
  eq(getTunggakan({ ...rydo, status }, payR, '2026-12-06').nunggak, false, `${status} tidak nunggak`);
});

// Ringkasan komunitas.
const r = getRingkasanTunggakan([rydo, lama, sekaligus, { ...rydo, id: 'R2', status: 'LUNAS' }], payR, '2026-12-06');
eq([r.totalNominal, r.countPinjaman, r.countPenunggak, r.countLewatAkhir], [1.55 * JT, 2, 2, 1], 'Ringkasan komunitas (sekaligus masih tenggang)');
eq(r.warga.map(w => w.warga_id), ['W2', 'W1'], 'Penunggak urut nominal terbesar');

// Tampilan.
const vite = await createServer({
  configFile: false,
  plugins: [react()],
  cacheDir: 'node_modules/.vite-test-tunggakan',
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
});
try {
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { default: Modal, TunggakanBadge } = await vite.ssrLoadModule('/src/components/KartuPinjaman.jsx');
  const has = (html, text, msg) => { assert.ok(html.includes(text), `${msg}: "${text}" tidak ada`); passed++; };
  const html = renderToStaticMarkup(createElement(Modal, {
    warga: { warga_id: 'W1', nama: 'Warga Satu' }, loans: [rydo], payments: payR, txns: [], today: '2026-12-06', onClose: () => {},
  }));
  has(html, 'Nunggak 1× · Rp 750.000 · 33 hari', 'label tunggakan di kartu');
  has(html, 'Lihat jadwal cicilan', 'tombol jadwal');
  const { fmtDate } = await vite.ssrLoadModule('/src/utils.js');
  has(html, `Cair ${fmtDate('2026-09-03')}`, 'kartu menampilkan tanggal cair');
  assert.ok(!html.includes(fmtDate('2026-09-01')), 'tanggal pengajuan tidak dipakai di kartu'); passed++;
  const { getTanggalTampilPinjaman } = await import('../src/lib/tunggakanPinjaman.js');
  eq([getTanggalTampilPinjaman(rydo), getTanggalTampilPinjaman(lama), getTanggalTampilPinjaman({ ...rydo, status: 'PENDING' })],
    [{ label: 'Cair', tanggal: '2026-09-03' }, { label: 'Pinjam', tanggal: '2026-06-10' }, { label: 'Diajukan', tanggal: '2026-09-01' }], 'Label tanggal pinjaman');
  const lancar = renderToStaticMarkup(createElement(Modal, {
    warga: { warga_id: 'W1', nama: 'Warga Satu' }, loans: [rydo], payments: payR, txns: [], today: '2026-10-20', onClose: () => {},
  }));
  assert.ok(!lancar.includes('Nunggak'), 'tidak ada label bila lancar'); passed++;
  eq(renderToStaticMarkup(createElement(TunggakanBadge, { tunggakan: { nunggak: false } })), '', 'badge kosong bila tidak nunggak');
  has(renderToStaticMarkup(createElement(TunggakanBadge, { tunggakan: getTunggakan(lama, [], '2026-12-06') })), 'lewat jatuh tempo akhir', 'badge lewat akhir');
} finally {
  await vite.close();
}

console.log(`✓ test-tunggakan-pinjaman: ${passed} cek lulus`);
