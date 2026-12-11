// Tes aturan kirim pinjaman dari HP (kasus angsuran dobel 11 Des 2026).
// Murni logika, tidak menghubungi Supabase.
import assert from 'node:assert/strict';
import { diffLoans, diffWithdrawals, loanAfterPayment, cleanLoanRow } from '../src/lib/loanSyncDiff.js';
import { stripBatchMarker } from '../src/utils.js';
import { isBuildOutdated } from '../src/lib/appVersion.js';

let passed = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); passed++; };

const aktif = { id: 'L1', tenant_id: 't1', status: 'AKTIF', jumlah: 2000000, sisa: 500000, admin_fee_lunas: false, proporsi: { SP: 1 } };
const lunasLain = { id: 'L2', tenant_id: 't1', status: 'LUNAS', jumlah: 1000000, sisa: 0, admin_fee_lunas: true };

// 1. Kasus 11 Des: HP basi (L1 masih AKTIF sisa 500rb) mengajukan pinjaman baru.
//    Dulu: semua pinjaman dikirim ulang -> L1 di server kembali AKTIF.
//    Sekarang: hanya pinjaman baru yang dikirim.
{
  const baru = { id: 'L3', tenant_id: 't1', status: 'PENDING', jumlah: 300000, sisa: 300000 };
  const prev = [aktif, lunasLain];
  const next = [baru, ...prev];
  const { inserts, patches } = diffLoans(prev, next);
  eq(inserts.map(l => l.id), ['L3'], 'hanya pinjaman baru yang dikirim');
  eq(patches, [], 'pinjaman lain tidak disentuh');
}

// 2. Setujui pinjaman lain lewat map(): objek lain tetap sama -> tidak dikirim.
{
  const pending = { id: 'L4', tenant_id: 't1', status: 'PENDING', jumlah: 500000, sisa: 500000, admin_fee_lunas: false };
  const prev = [aktif, pending];
  const next = prev.map(l => l.id === 'L4' ? { ...l, status: 'DISETUJUI', tanggal_disetujui: '2026-12-11', admin_fee: 10000, admin_fee_lunas: false } : l);
  const { inserts, patches } = diffLoans(prev, next);
  eq(inserts, [], 'tidak ada insert');
  eq(patches.length, 1, 'satu pinjaman berubah');
  eq(patches[0].id, 'L4');
  eq(patches[0].patch, { status: 'DISETUJUI', tanggal_disetujui: '2026-12-11', admin_fee: 10000 }, 'hanya kolom yang berubah');
  eq(patches[0].expectStatus, 'PENDING', 'status hanya berubah bila server masih PENDING');
}

// 3. Objek baru tapi isi sama (mis. hasil spread) tidak dikirim.
{
  const { patches } = diffLoans([aktif], [{ ...aktif, proporsi: { SP: 1 } }]);
  eq(patches, [], 'isi sama tidak dikirim');
}

// 4. Sisa & admin_fee_lunas pinjaman yang sudah cair tidak pernah dikirim dari HP.
{
  const { patches } = diffLoans([aktif], [{ ...aktif, sisa: 1000000, admin_fee_lunas: true, tujuan: 'Modal' }]);
  eq(patches.length, 1);
  eq(patches[0].patch, { tujuan: 'Modal' }, 'sisa/admin_fee_lunas dibuang untuk pinjaman AKTIF');
  eq(patches[0].expectStatus, undefined, 'tanpa syarat status bila status/sisa tidak dikirim');
}
{
  const { patches } = diffLoans([lunasLain], [{ ...lunasLain, sisa: 500000 }]);
  eq(patches, [], 'pinjaman LUNAS tidak bisa dihidupkan lagi lewat sisa');
}

// 5. Edit pengajuan (belum cair) boleh mengubah jumlah & sisa, dengan syarat status.
{
  const pending = { id: 'L5', tenant_id: 't1', status: 'PENDING', jumlah: 500000, sisa: 500000, tanggal: '2026-12-01' };
  const { patches } = diffLoans([pending], [{ ...pending, jumlah: 700000, sisa: 700000, tanggal: '' }]);
  eq(patches[0].patch, { jumlah: 700000, sisa: 700000, tanggal: null }, 'tanggal kosong jadi null');
  eq(patches[0].expectStatus, 'PENDING');
}

// 6. Tolak: status berubah, syarat status lama ikut.
{
  const pending = { id: 'L6', tenant_id: 't1', status: 'MENUNGGU_BENDAHARA', jumlah: 1, sisa: 1 };
  const { patches } = diffLoans([pending], [{ ...pending, status: 'DITOLAK', alasan_tolak: 'x', tanggal_ditolak: '2026-12-11', siklus_angsuran: 'bulanan' }]);
  eq(patches[0].patch, { status: 'DITOLAK', alasan_tolak: 'x', tanggal_ditolak: '2026-12-11' }, 'alasan tolak ikut, kolom di luar tabel tidak');
  eq(patches[0].expectStatus, 'MENUNGGU_BENDAHARA');
}

// 7. Hapus pinjaman dari daftar tidak mengirim apa pun (perilaku lama: tidak hapus di server).
{
  const r = diffLoans([aktif, lunasLain], [lunasLain]);
  eq(r, { inserts: [], patches: [] });
}

// 8. Hitung angsuran dari data server terbaru.
eq(loanAfterPayment({ sisa: 500000, status: 'AKTIF', admin_fee_lunas: false }, 500000, 20000), { sisa: 0, status: 'LUNAS', admin_fee_lunas: true });
eq(loanAfterPayment({ sisa: 1000000, status: 'TERLAMBAT', admin_fee_lunas: true }, 500000, 0), { sisa: 500000, status: 'TERLAMBAT', admin_fee_lunas: true });
eq(loanAfterPayment({ sisa: 200000, status: 'AKTIF' }, 500000, 0), { sisa: 0, status: 'LUNAS', admin_fee_lunas: false }, 'sisa tidak minus');

// 9. cleanLoanRow membuang kolom asing & tanggal kosong.
eq(cleanLoanRow({ id: 'x', foo: 1, tgl_lunas: '', sisa: 5 }), { id: 'x', tgl_lunas: null, sisa: 5 });

// 9b. Penarikan: HP basi mengajukan penarikan baru -> penarikan lain tidak dikirim.
{
  const cair = { id: 'W1', tenant_id: 't1', status: 'APPROVED', jumlah: 300000, bukti_admin: 'b.jpg' };
  const setuju = { id: 'W2', tenant_id: 't1', status: 'DISETUJUI', jumlah: 100000 };
  const baru = { id: 'W3', tenant_id: 't1', status: 'PENDING', jumlah: 50000 };
  let r = diffWithdrawals([cair, setuju], [baru, cair, setuju]);
  eq([r.inserts.map(w => w.id), r.patches], [['W3'], []], 'hanya penarikan baru');
  r = diffWithdrawals([cair, setuju], [cair, { ...setuju, status: 'APPROVED', tanggal_dicairkan: '2026-12-11', bukti_admin: 'x.jpg' }]);
  eq(r.patches, [{ id: 'W2', tenant_id: 't1', patch: { status: 'APPROVED', tanggal_dicairkan: '2026-12-11', bukti_admin: 'x.jpg' }, expectStatus: 'DISETUJUI' }], 'cair hanya berlaku dari DISETUJUI');
  r = diffWithdrawals([setuju], [{ ...setuju, keterangan: 'catatan', tanggal_proses: '' }]);
  eq(r.patches[0], { id: 'W2', tenant_id: 't1', patch: { keterangan: 'catatan', tanggal_proses: null }, expectStatus: undefined }, 'ubah catatan tanpa syarat status');
}

// 10. Tanda laporan transfer disembunyikan di riwayat.
eq(stripBatchMarker('Transfer [TR:mxis00qcg0rk]'), 'Transfer');
eq(stripBatchMarker('Setoran [AMP:abc] cash'), 'Setoran cash');

// 11. Versi minimal aplikasi (update wajib).
eq(isBuildOutdated('20261211093000123', '20261212000000000'), true, 'versi lama wajib update');
eq(isBuildOutdated('20261212000000000', '20261212000000000'), false, 'versi sama lolos');
eq(isBuildOutdated('20261213000000000', '20261212000000000'), false, 'versi lebih baru lolos');
eq(isBuildOutdated('20261211093000123', ''), false, 'versi minimal kosong tidak memaksa');
eq(isBuildOutdated('', '20261212000000000'), false, 'versi HP tidak terbaca tidak diblokir');
eq(isBuildOutdated('20261211', 'abc'), false, 'versi minimal tidak valid tidak memaksa');

console.log(`test-loan-sync-diff: ${passed} cek lulus`);
