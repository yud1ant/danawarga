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
  ['2026-10-03', 'dibayar', 750000],
  ['2026-11-03', 'belum', 750000],
  ['2026-12-03', 'tenggang', 750000],
  ['2027-01-03', 'mendatang', 750000],
], 'Jadwal Rydo per 6 Des (mulai dari tanggal cair)');
eq([jadwal[0].tanggalBayar, jadwal[0].jumlahBayar], ['2026-10-06', 750000], 'Tanggal & jumlah bayar cicilan 1');
eq(jadwal.map(i => i.akhir), [false, false, false, true], 'Cicilan terakhir = pelunasan');
eq(getTunggakan(rydo, payR, '2026-12-03').kali, 1, '3 Des: cicilan Des masih hari jatuh tempo');
eq(getJadwalCicilan(rydo, payR, '2026-12-06')[2].status, 'tenggang', '6 Des: hari terakhir tenggang 3 hari');
eq(getTunggakan(rydo, payR, '2026-12-06'), { nunggak: true, kali: 1, nominal: 750000, hariTerlambat: 33, jatuhTempoTertua: '2026-11-03', lewatAkhir: false }, '6 Des: nunggak 1×');
eq(getTunggakan(rydo, payR, '2026-12-07'), { nunggak: true, kali: 2, nominal: 1.5 * JT, hariTerlambat: 34, jatuhTempoTertua: '2026-11-03', lewatAkhir: false }, '7 Des: nunggak 2×');

// Bayar di hari terakhir tenggang = tepat waktu; sehari sesudahnya = terlambat.
eq(getJadwalCicilan(rydo, [{ loan_id: 'R', tanggal: '2026-10-06', jumlah: 750000 }], '2026-10-20')[0].status, 'dibayar', 'Bayar di hari ke-3 tenggang = tepat waktu');
const telat = getJadwalCicilan(rydo, [{ loan_id: 'R', tanggal: '2026-10-07', jumlah: 750000 }], '2026-10-20')[0];
eq([telat.status, telat.tanggalLunas], ['telat_dibayar', '2026-10-07'], 'Bayar hari ke-4 = telat');

// Cicilan boleh kurang (contoh kasus §10): 2 jt 4×, bayar 400 rb, 400 rb, 450 rb tiap bulan.
const kurang = { id: 'K', warga_id: 'W4', status: 'AKTIF', jumlah: 2 * JT, sisa: 750000, tanggal: '2026-09-03', tanggal_dicairkan: null, jenis_pelunasan: 'angsur', jumlah_cicilan: 4 };
const payK = [
  { id: 'k1', loan_id: 'K', tanggal: '2026-10-02', jumlah: 400000 },
  { id: 'k2', loan_id: 'K', tanggal: '2026-11-01', jumlah: 400000 },
  { id: 'k3', loan_id: 'K', tanggal: '2026-12-02', jumlah: 450000 },
];
eq(getJadwalCicilan(kurang, payK, '2026-12-06').map(i => [i.status, i.tanggalBayar, i.jumlahBayar]), [
  ['dibayar', '2026-10-02', 400000], ['dibayar', '2026-11-01', 400000], ['dibayar', '2026-12-02', 450000], ['mendatang', '', 1250000],
], 'Bayar kurang tapi tiap bulan = tepat waktu');
eq(getTunggakan(kurang, payK, '2026-12-06').nunggak, false, 'Bayar kurang tiap bulan tidak nunggak');
const akhirBelum = getJadwalCicilan(kurang, payK, '2027-01-07')[3];
eq([akhirBelum.status, akhirBelum.kurang], ['belum', 750000], 'Pelunasan lewat batas: sisa belum lunas');
eq(getTunggakan(kurang, payK, '2027-01-07'), { nunggak: true, kali: 1, nominal: 750000, hariTerlambat: 4, jatuhTempoTertua: '2027-01-03', lewatAkhir: true }, 'Nunggak = sisa pelunasan');
const lunasK = getJadwalCicilan({ ...kurang, sisa: 0, status: 'LUNAS' }, [...payK, { loan_id: 'K', tanggal: '2027-01-05', jumlah: 750000 }], '2027-02-01')[3];
eq([lunasK.status, lunasK.tanggalLunas], ['lunas', '2027-01-05'], 'Pelunasan dalam tenggang = lunas');
const lunasTelat = getJadwalCicilan({ ...kurang, sisa: 0, status: 'LUNAS' }, [...payK, { loan_id: 'K', tanggal: '2027-01-10', jumlah: 750000 }], '2027-02-01')[3];
eq(lunasTelat.status, 'lunas_telat', 'Pelunasan lewat tenggang = lunas terlambat');
// Bolong satu bulan lalu bayar bulan berikutnya (aturan 12 Des): setoran menutup bulan bolong tertua,
// bulan berikutnya belum ada pembayaran.
const bolong = getJadwalCicilan({ ...kurang, sisa: 1150000 }, [payK[0], payK[2]], '2026-12-20');
eq(bolong.slice(0, 3).map(i => [i.status, i.tanggalLunas || i.tanggalBayar]), [['dibayar', '2026-10-02'], ['telat_dibayar', '2026-12-02'], ['belum', '']], 'Bolong satu bulan: satu setoran hanya menutup satu bulan');
eq(getTunggakan({ ...kurang, sisa: 1150000 }, [payK[0], payK[2]], '2026-12-20').kali, 1, 'Bolong satu bulan: nunggak 1x');
// Kasus Rydo 12 Des: bolong Nov & Des, lalu sekali setor 475 rb -> hanya Ke-2 yang tertutup.
const payR2 = [...payR, { id: 'p2', loan_id: 'R', tanggal: '2026-12-12', jumlah: 475000 }];
const rydo2 = { ...rydo, sisa: 1775000 };
eq(getJadwalCicilan(rydo2, payR2, '2026-12-12').map(i => [i.status, i.tanggalLunas || i.tanggalBayar, i.jumlahBayar]), [
  ['dibayar', '2026-10-06', 750000], ['telat_dibayar', '2026-12-12', 475000], ['belum', '', 0], ['mendatang', '', 1225000],
], 'Rydo: satu setoran telat menutup bulan bolong tertua saja');
eq(getTunggakan(rydo2, payR2, '2026-12-12'), { nunggak: true, kali: 1, nominal: 750000, hariTerlambat: 9, jatuhTempoTertua: '2026-12-03', lewatAkhir: false }, 'Rydo: nunggak 1x (cicilan Des)');
// Setoran telat yang cukup untuk dua bulan menutup keduanya.
const payR3 = [...payR, { id: 'p3', loan_id: 'R', tanggal: '2026-12-12', jumlah: 1500000 }];
eq(getJadwalCicilan({ ...rydo, sisa: 750000 }, payR3, '2026-12-12').slice(0, 3).map(i => [i.status, i.tanggalLunas]), [
  ['dibayar', ''], ['telat_dibayar', '2026-12-12'], ['telat_dibayar', '2026-12-12'],
], 'Setoran telat 1,5 jt menutup dua bulan bolong');
eq(getTunggakan({ ...rydo, sisa: 750000 }, payR3, '2026-12-12').nunggak, false, 'Setoran cukup: tidak nunggak');
// Bolong Nov, setor 10 Nov (jendela Des) -> menutup Nov; Des tetap butuh setoran sendiri.
const payR4 = [...payR, { id: 'p4', loan_id: 'R', tanggal: '2026-11-10', jumlah: 750000 }];
eq(getJadwalCicilan({ ...rydo, sisa: 1.5 * JT }, payR4, '2026-12-10').slice(1, 3).map(i => [i.status, i.tanggalLunas || i.tanggalBayar]), [
  ['telat_dibayar', '2026-11-10'], ['belum', ''],
], 'Setoran di jendela bulan berikut dipakai untuk bulan bolong dulu');
// Bayar di muka: bulan berikutnya tertutup, tidak nunggak.
const muka = getJadwalCicilan({ ...rydo, sisa: 0.75 * JT }, [{ loan_id: 'R', tanggal: '2026-09-10', jumlah: 2.25 * JT }], '2026-12-20');
eq(muka.map(i => [i.status, i.tertutup]), [['dibayar', false], ['dibayar', true], ['dibayar', true], ['mendatang', false]], 'Bayar di muka menutup bulan berikutnya');
eq(getTunggakan({ ...rydo, sisa: 0.75 * JT }, [{ loan_id: 'R', tanggal: '2026-09-10', jumlah: 2.25 * JT }], '2026-12-20').nunggak, false, 'Bayar di muka tidak nunggak');

// Tanpa tanggal cair: pakai tanggal pinjaman. Dibayar sebelum aplikasi dianggap tepat waktu.
const lama = { id: 'L', warga_id: 'W2', nama_peminjam: 'Warga Dua', status: 'AKTIF', jumlah: 1.2 * JT, sisa: 0.8 * JT, tanggal: '2026-06-10', tanggal_dicairkan: null, jenis_pelunasan: 'angsur', jumlah_cicilan: 3 };
eq(getJadwalCicilan(lama, [], '2026-07-20').map(i => [i.jatuhTempo, i.status]), [
  ['2026-07-10', 'dibayar'], ['2026-08-10', 'mendatang'], ['2026-09-10', 'mendatang'],
], 'Data lama: tanggal pinjaman + bayar sebelum aplikasi');
eq(getTunggakan(lama, [], '2026-12-06'), { nunggak: true, kali: 2, nominal: 0.8 * JT, hariTerlambat: 118, jatuhTempoTertua: '2026-08-10', lewatAkhir: true }, 'Lewat jatuh tempo akhir');

// Sekaligus tanpa target: satu jatuh tempo, 1 bulan setelah cair. Pembulatan masuk cicilan terakhir.
const sekaligus = { id: 'S', warga_id: 'W3', status: 'AKTIF', jumlah: 1 * JT, sisa: 1 * JT, tanggal_dicairkan: '2026-11-04', jenis_pelunasan: 'sekaligus', jumlah_cicilan: 1 };
eq(getJadwalCicilan(sekaligus, [], '2026-12-06').map(i => [i.jatuhTempo, i.status]), [['2026-12-04', 'tenggang']], 'Sekaligus (masih tenggang)');
eq(getJadwalCicilan(sekaligus, [], '2026-12-08').map(i => i.status), ['belum'], 'Sekaligus lewat tenggang');
// Sekaligus mengikuti target pelunasan yang dipilih.
const duaMinggu = { ...sekaligus, tgl_lunas: '2026-11-18' };
const jt = (loan, hari) => getJadwalCicilan(loan, [], hari).map(i => [i.jatuhTempo, i.status]);
eq(jt(duaMinggu, '2026-11-17'), [['2026-11-18', 'mendatang']], 'Target 2 minggu: belum jatuh tempo');
eq(jt(duaMinggu, '2026-11-21'), [['2026-11-18', 'tenggang']], 'Target 2 minggu: hari ke-3 tenggang');
eq(getTunggakan(duaMinggu, [], '2026-11-22'), { nunggak: true, kali: 1, nominal: 1 * JT, hariTerlambat: 4, jatuhTempoTertua: '2026-11-18', lewatAkhir: true }, 'Target 2 minggu: lewat tenggang');
eq(jt({ ...sekaligus, tgl_lunas: '2027-01-05' }, '2026-12-20'), [['2027-01-05', 'mendatang']], 'Data lama target 2 bulan: tidak dianggap telat');
eq(jt({ ...sekaligus, tgl_lunas: '2026-11-01' }, '2026-11-10'), [['2026-12-04', 'mendatang']], 'Target lewat sebelum cair: 1 bulan setelah cair');
eq(jt({ ...sekaligus, tgl_lunas: '2026-11-18T00:00:00+00:00' }, '2026-11-10'), [['2026-11-18', 'mendatang']], 'Target berformat jam');
eq(getJadwalCicilan({ ...rydo, tgl_lunas: '2026-09-20' }, payR, '2026-12-06'), jadwal, 'Cicilan tidak terpengaruh target pelunasan');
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
  has(html, 'Nunggak 1 kali, Rp 750.000, 33 hari', 'label tunggakan di kartu');
  has(html, 'Lihat jadwal cicilan', 'tombol jadwal');
  const { fmtDate } = await vite.ssrLoadModule('/src/utils.js');
  has(html, `Cair ${fmtDate('2026-09-03')}`, 'kartu menampilkan tanggal cair');
  assert.ok(!html.includes(fmtDate('2026-09-01')), 'tanggal pengajuan tidak dipakai di kartu'); passed++;
  const { getTanggalTampilPinjaman } = await import('../src/lib/tunggakanPinjaman.js');
  eq([getTanggalTampilPinjaman(rydo), getTanggalTampilPinjaman(lama), getTanggalTampilPinjaman({ ...rydo, status: 'PENDING' })],
    [{ label: 'Cair', tanggal: '2026-09-03' }, { label: 'Cair', tanggal: '2026-06-10' }, { label: 'Diajukan', tanggal: '2026-09-01' }], 'Label tanggal pinjaman');
  const kartuKurang = renderToStaticMarkup(createElement(Modal, {
    warga: { warga_id: 'W4', nama: 'Warga Empat' }, loans: [kurang], payments: payK, txns: [], today: '2026-12-06', onClose: () => {},
  }));
  has(kartuKurang, `Cair ${fmtDate('2026-09-03')}`, 'tanpa tanggal cair: tanggal pinjaman = tanggal cair');
  assert.ok(!kartuKurang.includes('Nunggak'), 'bayar kurang tiap bulan tidak nunggak di kartu'); passed++;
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
