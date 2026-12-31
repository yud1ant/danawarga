import assert from 'node:assert/strict';
import {
  barisPencairan, belumCair, geserBulan, kocokanBerikutnya, namaTanggal, pesanHasil, pesanPengingat,
  riwayatPemenang, setoranBulan, sisaTiket, tanggalKocok, tunggakanSaya,
} from '../src/lib/arisanView.js';

const wargaList = ['a', 'b', 'c', 'd'].map(id => ({ id, nama: id.toUpperCase() }));
const arisan = {
  id: 'AR1', fund_id: 'FUND-AR1', nama: 'PKK', nominal: 50000, tgl_kocok: '31', winners_per_draw: 1, status: 'ACTIVE', current_round: 2,
  round_started_at: '2026-10-03T00:00:00Z',
  participants: [
    { warga_id: 'a', status: 'ACCEPTED', slots: 2 }, { warga_id: 'b', status: 'ACCEPTED' }, { warga_id: 'c', status: 'ACCEPTED' }, { warga_id: 'd', status: 'INVITED' },
  ],
  history: [
    { round_no: 1, winner_id: 'b', source: 'manual_offline' },
    { id: 'W1', round_no: 2, winner_id: 'a', bulan: '2026-10', source: 'draw', payout_due: 200000, payout_paid: 0 },
    { round_no: 2, winner_id: 'c', source: 'manual_offline', date: '2026-10-04T00:00:00Z' },
    { id: 'W2', round_no: 2, winner_id: 'b', bulan: '2026-11', source: 'draw', payout_due: 200000, payout_paid: 50000 },
  ],
};
const iuran = (warga_id, bulan, jumlah, lain = {}) => ({ jenis_txn: 'IURAN', dana: 'FUND-AR1', warga_id, bulan, jumlah, tanggal: `${bulan}-05`, round_no: 2, arisan_id: 'AR1', ...lain });
const cair = (warga_id, jumlah, history_id) => ({ jenis_txn: 'PENGELUARAN', dana: 'FUND-AR1', warga_id, jumlah, round_no: 2, arisan_id: 'AR1', metadata: { arisan: { arisan_id: 'AR1', history_id } } });

// Setoran: sebagian, lunas, menunggu; pencairan dan putaran lama tidak dihitung.
const laporan = { status: 'MENUNGGU_KONFIRMASI', warga_id: 'c', items: [{ jenis: 'iuran', nominal: 50000, meta: { arisan_id: 'AR1', bulan: '2026-12', round_no: 2 } }] };
const txns = [
  iuran('a', '2026-12', 50000), iuran('b', '2026-12', 50000), cair('a', 100000, 'W1'), iuran('c', '2026-12', 50000, { round_no: 1 }),
  iuran('a', '2026-10', 100000), iuran('a', '2026-11', 50000),
];
const rows = setoranBulan({ arisan, month: '2026-12', txns, transferReports: [laporan], wargaList });
assert.deepEqual(rows.map(r => [r.id, r.status, r.kurang]), [['a', 'unpaid', 50000], ['c', 'pending', 0], ['b', 'paid', 0]]);
assert.equal(rows[0].menang, 1);
assert.equal(setoranBulan({ arisan, month: '2026-12', transferReports: [{ ...laporan, status: 'DITOLAK' }], wargaList }).find(r => r.id === 'c').status, 'unpaid');

// Suami (b) mengirim bukti dua bulan untuk istri (c): yang berstatus menunggu istri, dibagi per bulan.
const keluarga = { status: 'MENUNGGU_KONFIRMASI', warga_id: 'b', items: [{ jenis: 'iuran', nominal: 100000, meta: { arisan_id: 'AR1', bulan: ['2026-11', '2026-12'], target_warga_id: 'c' } }] };
const untukIstri = setoranBulan({ arisan, month: '2026-12', transferReports: [keluarga], wargaList });
assert.deepEqual(['b', 'c'].map(id => { const r = untukIstri.find(x => x.id === id); return [r.status, r.pending]; }), [['unpaid', 0], ['pending', 50000]]);
const tunggak = (wargaId, transferReports) => tunggakanSaya({ arisan, wargaId, today: '2026-12-23', transferReports }).includes('2026-11');
assert.deepEqual([tunggak('c', []), tunggak('c', [keluarga]), tunggak('b', [keluarga])], [true, false, true]);

// Pencairan dihitung dari transaksi walau catatan arisan tertinggal; tidak pernah melebihi jatah.
const p1 = barisPencairan({ arisan, txns: [cair('a', 200000, 'W1'), cair('b', 50000, 'W2')], wargaList });
assert.deepEqual(p1.map(r => [r.winner_id, r.paid, r.sisa, belumCair(r)]), [['a', 200000, 0, false], ['c', 0, 200000, false], ['b', 50000, 150000, true]]);
assert.equal(barisPencairan({ arisan, txns: [], wargaList })[2].paid, 50000); // catatan lama tetap dihormati
assert.equal(barisPencairan({ arisan, txns: [cair('c', 200000, '')], wargaList })[1].sisa, 0);

assert.equal(sisaTiket(arisan), 1);
assert.deepEqual(riwayatPemenang(arisan, wargaList).map(g => [g.judul, g.items.map(i => i.nama).join()]), [['November 2026', 'B'], ['Oktober 2026', 'A,C']]);

// Jadwal: tanggal 31 di bulan pendek, lewat, bulan depan, putaran selesai.
assert.equal(tanggalKocok(arisan, '2027-02'), '2027-02-28');
assert.equal(tanggalKocok({ tgl_kocok: '' }, '2027-02'), '');
assert.equal(geserBulan('2026-12', 1), '2027-01');
assert.equal(geserBulan('2026-01', -1), '2025-12');
assert.deepEqual(kocokanBerikutnya({ ...arisan, tgl_kocok: 10 }, '2026-12-23'), { tanggal: '2026-12-10', lewat: true });
assert.deepEqual(kocokanBerikutnya({ ...arisan, tgl_kocok: 10 }, '2026-11-23'), { tanggal: '2026-12-10', lewat: false });
assert.equal(kocokanBerikutnya({ ...arisan, status: 'CLOSED' }, '2026-12-23'), null);
assert.equal(namaTanggal('2026-12-05'), '5 Desember 2026');

assert.deepEqual(tunggakanSaya({ arisan, wargaId: 'a', today: '2026-12-23', txns }), ['2026-11']);
assert.deepEqual(tunggakanSaya({ arisan, wargaId: 'd', today: '2026-12-23', txns }), []);
assert.deepEqual(tunggakanSaya({ arisan: { ...arisan, round_started_at: null }, wargaId: 'a', today: '2026-12-23', txns: [] }), []);

const pesan = pesanPengingat({ arisan, month: '2026-12', rows });
assert.ok(/1\. A \(2 slot\/nama\): Rp\s?50\.000/.test(pesan) && !/\bB\b/.test(pesan) && pesan.includes('31 Desember 2026'), pesan);
assert.ok(pesanHasil({ arisan, month: '2026-12', winners: [{ nama: 'A', due: 200000 }] }).includes('Pemenang: A'));
console.log('arisan view OK');
