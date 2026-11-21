import assert from 'node:assert/strict';
import { filterFinanceFunds, mergeFundSettingsWithoutSaldo } from '../src/utils.js';

const oldTenantFunds = [
  { id: 'SP', nama: 'Dana Simpan Pinjam', saldo: 20_748_000, persen_cadangan: 10 },
];
const newTenantFunds = [
  { id: 'SP', nama: 'Dana Simpan Pinjam', saldo: 0, persen_cadangan: 0 },
  { id: 'DANA_IURAN1', nama: 'Kas Kelas', saldo: 1_450_000 },
];

const savedFunds = mergeFundSettingsWithoutSaldo(oldTenantFunds, newTenantFunds);
assert.equal(savedFunds[0].saldo, 0, 'Settings tidak boleh membawa saldo SP tenant lama');
assert.equal(savedFunds[0].persen_cadangan, 10, 'Pengaturan dompet tetap boleh disimpan');

const visibleFunds = filterFinanceFunds(
  [
    { id: 'SP', nama: 'Dana Simpan Pinjam', saldo: 20_748_000 },
    { id: 'DANA_IURAN1', nama: 'Kas Kelas', saldo: 1_450_000 },
  ],
  {
    sp_aktif: false,
    jenis_iuran: [{ id: 'IURAN1', fund_id: 'DANA_IURAN1' }],
  },
  [],
  []
);

assert.deepEqual(visibleFunds.map(fund => fund.id), ['DANA_IURAN1']);
assert.equal(visibleFunds.reduce((sum, fund) => sum + fund.saldo, 0), 1_450_000);

const historicalSp = filterFinanceFunds(
  [{ id: 'SP', nama: 'Dana Simpan Pinjam', saldo: 500_000 }],
  { sp_aktif: false, jenis_iuran: [] },
  [{ id: 'txn-sp', dana: 'SP', jenis: 'MASUK', jumlah: 500_000 }],
  []
);
assert.equal(historicalSp.length, 1, 'SP historis tidak boleh disembunyikan saat memiliki transaksi');

const legacyLoanSp = filterFinanceFunds(
  [{ id: 'SP', nama: 'Dana Simpan Pinjam', saldo: 500_000 }],
  { sp_aktif: false, jenis_iuran: [] },
  [],
  [],
  [{ id: 'loan-old', status: 'LUNAS' }]
);
assert.equal(legacyLoanSp.length, 1, 'SP historis tidak boleh disembunyikan saat memiliki pinjaman');

console.log('Tenant finance isolation tests passed.');
