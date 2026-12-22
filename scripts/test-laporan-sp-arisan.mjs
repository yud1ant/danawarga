// Tes rumus laporan Simpan Pinjam & Arisan. Tanpa jaringan.
import assert from 'node:assert/strict';
import { computeSimpanPinjam } from '../src/lib/laporan/simpanPinjam.js';
import { computeArisanReport, visibleArisans } from '../src/lib/laporan/arisan.js';

let passed = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); passed++; };

const financeFunds = [{ id: 'SP', nama: 'Dana Simpan Pinjam', saldo: 1000000 }];
const wargaList = [{ id: 'W1', nama: 'Ahmad' }, { id: 'W2', nama: 'Budi' }, { id: 'W3', nama: 'Citra' }];
const txns = [
  { id: 'a', tanggal: '2026-11-02', jenis_txn: 'SIMPANAN', jenis: 'MASUK', dana: 'SP', jumlah: 300000, warga_id: 'W1' },
  { id: 'b', tanggal: '2026-12-02', jenis_txn: 'SIMPANAN', jenis: 'MASUK', dana: 'SP', jumlah: 200000, warga_id: 'W1' },
  { id: 'c', tanggal: '2026-12-05', jenis_txn: 'ANGSURAN', jenis: 'MASUK', dana: 'SP', jumlah: 100000, warga_id: 'W2' },
  { id: 'd', tanggal: '2026-12-06', jenis_txn: 'PENARIKAN', jenis: 'KELUAR', dana: 'SP', jumlah: 50000, warga_id: 'W1' },
  { id: 'e', tanggal: '2026-12-07', jenis_txn: 'PENGELUARAN', jenis: 'KELUAR', dana: 'SP', jumlah: 400000, keterangan: 'Pencairan pinjaman Budi', warga_id: 'W2' },
];
const loans = [
  { id: 'L1', warga_id: 'W2', jumlah: 400000, sisa: 300000, status: 'AKTIF', tanggal: '2026-12-07', jumlah_cicilan: 4 },
  { id: 'L2', warga_id: 'W3', jumlah: 100000, sisa: 0, status: 'LUNAS', tanggal: '2026-08-01' },
];
const payments = [{ loan_id: 'L1', jumlah: 100000 }];
const sp = computeSimpanPinjam({ txns, financeFunds, loans, payments, withdrawals: [], wargaList, startMonth: '2026-12', endMonth: '2026-12' });
eq(sp.saldoAkhir, 1000000, 'saldo akhir = saldo dompet SP sekarang');
eq(sp.saldoAwal + sp.masuk - sp.keluar, sp.saldoAkhir, 'identitas saldo SP');
eq([sp.masuk, sp.keluar], [300000, 50000], 'pencairan pinjaman tidak dihitung keluar (rumus lama)');
eq([sp.piutang, sp.angsuranMasuk, sp.pinjamanBaru], [300000, 100000, 400000]);
eq(sp.pinjamanBerjalan.map(p => [p.nama, p.dibayar, p.tenor]), [['Budi', 1, 4]]);
eq(sp.rekapSimpanan.map(w => [w.nama, w.saldo]), [['Ahmad', 450000]], 'rekap simpanan s.d. akhir periode');

const arisan = {
  id: 'AR1', nama: 'Ibu-ibu', nominal: 100000, current_round: 1, fund_id: 'FUND-AR1',
  participants: [
    { warga_id: 'W1', status: 'ACCEPTED' },
    { warga_id: 'W2', status: 'ACCEPTED', slots: 2 },
    { warga_id: 'W3', status: 'INVITED' },
  ],
  history: [{ round_no: 1, winner_id: 'W2', bulan: '2026-11', payout_due: 300000 }],
};
const atx = [
  { jenis_txn: 'IURAN', dana: 'FUND-AR1', bulan: '2026-12', warga_id: 'W1', jumlah: 100000 },
];
const r = computeArisanReport({ arisan, txns: atx, wargaList, month: '2026-12' });
eq([r.pesertaCount, r.totalSlots, r.pot, r.undianKe], [2, 3, 300000, 1]);
eq([r.sudahSetor, r.setoranBulan, r.belumMenang], [1, 100000, 2], 'Budi punya 2 slot, baru menang 1');
eq(r.pemenang[0].nama, 'Budi');
eq(visibleArisans([arisan], { wargaId: 'W3' }).length, 0, 'warga yang hanya diundang tidak melihat');
eq(visibleArisans([arisan], { wargaId: 'W1' }).length, 1, 'peserta melihat');
eq(visibleArisans([arisan], { isPengurus: true }).length, 1, 'pengurus melihat');

console.log(`[test-laporan-sp-arisan] lolos ${passed} cek, gagal=0`);
