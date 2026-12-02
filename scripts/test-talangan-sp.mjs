// Tes logika talangan di aplikasi (src/lib/withdrawalLiquidity.js). Tanpa jaringan.
import assert from 'node:assert/strict';
import {
  getReservedSpWithdrawalAmount,
  getTalanganAgeDays,
  getTalanganCapacityByFund,
  getTalanganHistory,
  getTalanganOutstanding,
  getWithdrawalCapacity,
  getWithdrawalShortfall,
  isTalanganSourceFund,
  validateTalanganPlan,
} from '../src/lib/withdrawalLiquidity.js';

const JT = 1000000;
let passed = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); passed++; };

// Kondisi awal analisa §5: SP kas 2 jt, RT 5 jt, Sosial 3 jt, arisan & dompet tidak boleh dipinjam.
const funds = [
  { id: 'SP', nama: 'Simpan Pinjam', saldo: 6 * JT },
  { id: 'RT', nama: 'Kas RT', saldo: 5 * JT },
  { id: 'SOS', nama: 'Kas Sosial', saldo: 3 * JT },
  { id: 'FUND-ARS', nama: 'Arisan', saldo: 2 * JT, is_arisan: true },
  { id: 'KEG', nama: 'Kas Kegiatan', saldo: 2 * JT, bisa_dipinjam: false },
];
const fin = {
  funds,
  piutangByFund: { SP: 4 * JT },
  loanCapacityByFund: { SP: 2 * JT, RT: 5 * JT, SOS: 3 * JT, KEG: 0 },
};

eq(funds.filter(isTalanganSourceFund).map(f => f.id), ['RT', 'SOS'], 'Hanya RT & Sosial boleh menalangi');
eq(getTalanganCapacityByFund(fin, []), { RT: 5 * JT, SOS: 3 * JT }, 'Batas talangan per dompet');
eq(getWithdrawalCapacity(fin, []).maxWithdrawal, 10 * JT, 'Batas pengajuan = kas SP + talangan');

const wd = { id: 'W1', status: 'PENDING', jumlah: 5 * JT };
eq(getWithdrawalShortfall(fin, [wd], wd), 3 * JT, 'Kekurangan 3 jt');
eq(getWithdrawalShortfall(fin, [{ ...wd, jumlah: 1 * JT }], { ...wd, jumlah: 1 * JT }), 0, 'Tanpa kekurangan');

const okPlan = [{ fund_id: 'RT', jumlah: 2 * JT }, { fund_id: 'SOS', jumlah: 1 * JT }];
eq(validateTalanganPlan(okPlan, 3 * JT, { RT: 5 * JT, SOS: 3 * JT }, funds).valid, true, 'Rencana pas valid');
eq(validateTalanganPlan([{ fund_id: 'RT', jumlah: 2 * JT }], 3 * JT, { RT: 5 * JT }, funds).valid, false, 'Kurang dari kekurangan ditolak');
eq(validateTalanganPlan([{ fund_id: 'RT', jumlah: 4 * JT }], 3 * JT, { RT: 5 * JT }, funds).valid, false, 'Lebih dari kekurangan ditolak');
eq(validateTalanganPlan([{ fund_id: 'SOS', jumlah: 3 * JT + 1 }], 3 * JT + 1, { SOS: 3 * JT }, funds).valid, false, 'Melebihi batas dompet ditolak');
eq(validateTalanganPlan([{ fund_id: 'FUND-ARS', jumlah: 3 * JT }], 3 * JT, { 'FUND-ARS': 3 * JT }, funds).valid, false, 'Arisan ditolak');
eq(validateTalanganPlan([{ fund_id: 'KEG', jumlah: 3 * JT }], 3 * JT, { KEG: 3 * JT }, funds).valid, false, 'Dompet tidak boleh dipinjam ditolak');
eq(validateTalanganPlan([{ fund_id: 'RT', jumlah: 1 * JT }, { fund_id: 'RT', jumlah: 2 * JT }], 3 * JT, { RT: 5 * JT }, funds).valid, false, 'Dobel ditolak');

// Penarikan lain yang sudah direncanakan memakai talangan mengurangi batas & tidak memakan kas SP.
const approved = { id: 'W0', status: 'DISETUJUI', jumlah: 3 * JT, talangan_plan: [{ fund_id: 'RT', jumlah: 2 * JT }] };
eq(getReservedSpWithdrawalAmount([approved]), 1 * JT, 'Hanya bagian SP yang dicadangkan');
eq(getReservedSpWithdrawalAmount([{ ...approved, talangan_plan: undefined }]), 3 * JT, 'Tanpa rencana: seluruhnya dari SP (perilaku lama)');
eq(getTalanganCapacityByFund(fin, [approved]), { RT: 3 * JT, SOS: 3 * JT }, 'Batas RT berkurang oleh rencana lain');
eq(getTalanganCapacityByFund(fin, [approved], 'W0'), { RT: 5 * JT, SOS: 3 * JT }, 'Rencana sendiri tidak mengurangi batasnya');

// Sisa talangan dari buku besar — sama dengan simulasi SQL (FIFO per dompet).
let seq = 0;
const at = () => `2026-12-0${Math.min(9, 2 + Math.floor(seq / 10))}T00:00:${String(seq++).padStart(2, '0')}Z`;
const pair = (kind, fundId, amount, extra = {}) => {
  const meta = { talangan_sp: { kind, fund_id: fundId, ...extra } };
  const created = at();
  return kind === 'TALANGAN'
    ? [
        { id: `o${seq}`, jenis_txn: 'TRANSFER_ANTAR_DANA', jenis: 'KELUAR', dana: fundId, jumlah: amount, metadata: meta, created_at: created, tanggal: '2026-12-02' },
        { id: `i${seq}`, jenis_txn: 'TRANSFER_ANTAR_DANA', jenis: 'MASUK', dana: 'SP', jumlah: amount, metadata: meta, created_at: created, tanggal: '2026-12-02' },
      ]
    : [
        { id: `o${seq}`, jenis_txn: 'TRANSFER_ANTAR_DANA', jenis: 'KELUAR', dana: 'SP', jumlah: amount, metadata: meta, created_at: created, tanggal: '2026-12-03' },
        { id: `i${seq}`, jenis_txn: 'TRANSFER_ANTAR_DANA', jenis: 'MASUK', dana: fundId, jumlah: amount, metadata: meta, created_at: created, tanggal: '2026-12-03' },
      ];
};
const txns = [
  { id: 'x', jenis_txn: 'TRANSFER_ANTAR_DANA', jenis: 'MASUK', dana: 'SP', jumlah: 999, metadata: { fund_transfer: {} } },
  ...pair('TALANGAN', 'RT', 2 * JT, { withdrawal_id: 'W1' }),
  ...pair('TALANGAN', 'SOS', 1 * JT, { withdrawal_id: 'W1' }),
];
let o = getTalanganOutstanding(txns);
eq([o.total, o.byFund.RT.sisa, o.byFund.SOS.sisa], [3 * JT, 2 * JT, 1 * JT], 'Setelah cair');
txns.push(...pair('PENGEMBALIAN', 'RT', 1.5 * JT, { mode: 'OTOMATIS' }));
o = getTalanganOutstanding(txns);
eq([o.byFund.RT.sisa, o.byFund.SOS.sisa], [0.5 * JT, 1 * JT], 'Setelah angsuran 1');
txns.push(...pair('PENGEMBALIAN', 'RT', 0.5 * JT, { mode: 'OTOMATIS' }), ...pair('PENGEMBALIAN', 'SOS', 1 * JT, { mode: 'OTOMATIS' }));
o = getTalanganOutstanding(txns);
eq([o.total, Object.keys(o.byFund)], [0, []], 'Lunas');
eq([o.given, o.repaid], [3 * JT, 3 * JT], 'Total keluar = total kembali');
eq(getTalanganHistory(txns).length, 5, 'Riwayat hanya baris SP (bukan transfer biasa)');
eq(getTalanganHistory(txns)[0].kind, 'PENGEMBALIAN', 'Riwayat terbaru dulu');

// Talangan kedua ke RT: FIFO tetap per catatan.
txns.push(...pair('TALANGAN', 'RT', 0.5 * JT, { withdrawal_id: 'W2' }));
o = getTalanganOutstanding(txns);
eq(o.records.map(r => [r.fund_id, r.sisa, r.withdrawal_id]), [['RT', 0.5 * JT, 'W2']], 'Hanya talangan baru yang tersisa');

eq(getTalanganAgeDays('2026-09-01', new Date('2026-12-02T12:00:00')), 92, 'Umur talangan');
eq(getTalanganAgeDays('', new Date()), 0, 'Tanpa tanggal');

console.log(`✓ test-talangan-sp: ${passed} cek lulus`);
