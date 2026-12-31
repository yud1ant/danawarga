// Arisan yang putarannya sudah jalan di buku lama: yang sudah dapat tidak dikocok lagi, tetap setor, dan tidak dibayar dua kali.
import assert from 'node:assert/strict';
import { arisanSudahJalan, pilihanAwal, ringkasArisanLama, susunArisanLama } from '../src/lib/arisanLama.js';
import { barisPencairan, belumCair, bulanMulaiArisan, mulaiArisan, riwayatPemenang, setoranBulan, sisaTiket, tunggakanSaya } from '../src/lib/arisanView.js';
import { getArisanDrawTickets, getArisanMonthlyDrawHistory, getArisanPayoutDue } from '../src/utils.js';
import { computeArisanReport } from '../src/lib/laporan/arisan.js';

const grup = { id: 'AR', nama: 'Ibu', nominal: 50000, winners_per_draw: 1, current_round: 1, status: 'RECRUITING', participants: [], history: [], round_started_at: mulaiArisan('2027-01') };
const pilihan = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`w${i + 1}`, { slots: 1, dapat: i < 8 ? 1 : 0 }]));
assert.deepEqual(ringkasArisanLama(pilihan, grup), { orang: 20, slot: 20, dapat: 8, sisa: 12, jatah: 1000000 });
const a = susunArisanLama(grup, pilihan).baris;

assert.equal(a.status, 'ACTIVE');
assert.equal(sisaTiket(a), 12);
const tiket = getArisanDrawTickets(a, '2027-01').map(t => t.warga_id);
assert.equal(tiket.length, 12); assert.ok(!tiket.includes('w1') && tiket.includes('w9'));
assert.equal(getArisanPayoutDue(a), 1000000);
assert.equal(getArisanMonthlyDrawHistory(a, '2027-01').length, 0, 'kocokan bulan ini belum terpakai');
assert.equal(setoranBulan({ arisan: a, month: '2027-01' }).filter(r => r.wajib === 50000).length, 20, 'yang sudah dapat tetap setor');
// Yang dapat di buku lama tidak punya jatah lagi, walau kas arisan berisi setoran baru.
const baris = barisPencairan({ arisan: a });
assert.ok(baris.length === 8 && baris.every(r => r.sisa === 0 && !belumCair(r)));
assert.deepEqual(riwayatPemenang(a).map(g => [g.judul, g.items.length]), [['Sudah dapat di buku lama', 8]]);
assert.equal(computeArisanReport({ arisan: a, month: '2027-01' }).belumMenang, 12);

// Tagihan mulai bulan yang dipilih, bulan di buku lama tidak ditagih.
assert.equal(bulanMulaiArisan(a), '2027-01');
assert.deepEqual(tunggakanSaya({ arisan: a, wargaId: 'w1', today: '2027-01-20' }), []);
assert.deepEqual(tunggakanSaya({ arisan: a, wargaId: 'w1', today: '2027-03-02' }), ['2027-01', '2027-02']);

// Dua slot: baru dapat satu, masih punya satu tiket.
const dua = susunArisanLama(grup, { a: { slots: 2, dapat: 1 }, b: { slots: 1, dapat: 0 } }).baris;
assert.equal(sisaTiket(dua), 2);
assert.equal(getArisanDrawTickets(dua, '2027-01').filter(t => t.warga_id === 'a').length, 1);
// Boleh dibuka dan disimpan ulang: hasilnya sama, tidak bertambah.
assert.deepEqual(pilihanAwal(dua), { a: { slots: 2, dapat: 1 }, b: { slots: 1, dapat: 0 } });
assert.deepEqual(susunArisanLama(dua, pilihanAwal(dua)).baris, dua);
// Undangan tetap ada, peserta yang tidak dicentang keluar.
const campur = { ...grup, participants: [{ warga_id: 'a', status: 'ACCEPTED' }, { warga_id: 'c', status: 'ACCEPTED' }, { warga_id: 'd', status: 'INVITED' }] };
assert.deepEqual(susunArisanLama(campur, { a: { slots: 1, dapat: 1 }, b: { slots: 1, dapat: 0 } }).baris.participants.map(p => p.warga_id), ['a', 'd', 'b']);

// Ditolak bila tidak masuk akal atau grupnya sudah dipakai mengocok.
assert.match(susunArisanLama(grup, { a: { slots: 1, dapat: 0 } }).error, /minimal 2/);
assert.match(susunArisanLama(grup, { a: { slots: 1, dapat: 1 }, b: { slots: 1, dapat: 1 } }).error, /putaran baru/);
for (const x of [{ history: [{ winner_id: 'a', source: 'draw' }] }, { history: [{ winner_id: 'a' }] }, { current_round: 2 }, { history: [{ winner_id: 'a', source: 'manual_offline', payout_paid: 5 }] }]) {
  assert.ok(arisanSudahJalan({ ...grup, ...x })); assert.match(susunArisanLama({ ...grup, ...x }, pilihan).error, /sudah dikocok/);
}
// Pemenang yang ditandai manual dengan cara lama tidak berubah hitungannya.
assert.equal(barisPencairan({ arisan: { ...a, history: [{ winner_id: 'w1', source: 'manual_offline', amount: 1000000 }] } })[0].due, 1000000);
console.log('OK test-arisan-lama');
