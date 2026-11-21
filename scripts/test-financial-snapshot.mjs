import assert from 'node:assert/strict';
import {
  buildClientFinancialSnapshot,
  compareFinancialSnapshots,
} from '../src/lib/financialSnapshotCompare.js';
import { capCadanganByKasEfektif, sumLoanCapacityByFund } from '../src/utils.js';

assert.equal(capCadanganByKasEfektif(11164005, 10106660), 10106660);
assert.equal(capCadanganByKasEfektif(5000000, 8000000), 5000000);
assert.equal(capCadanganByKasEfektif(5000000, -100000), 0);
assert.equal(sumLoanCapacityByFund({ SP: 250000, PKK: 649868.6, RW: 0 }), 899868.6);
assert.equal(sumLoanCapacityByFund({ SP: -1000, PKK: 250000 }), 250000);

const fin = {
  totalKas: 150000,
  totalPiutang: 50000,
  kasPhysical: 100000,
  cadangan: 10000,
  danaArsedia: 90000,
  reservasiJP: 0,
  poolSaldo: 140000,
  jumlahPeminjam: 1,
  funds: [{ id: 'SP', nama: 'Dana Simpan Pinjam', saldo: 150000 }],
  piutangByFund: { SP: 50000 },
  cadanganByFund: { SP: 10000 },
  loanCapacityByFund: { SP: 90000 },
};

const client = buildClientFinancialSnapshot('tenant-1', fin, 25);
const server = JSON.parse(JSON.stringify(client));

assert.deepEqual(compareFinancialSnapshots(client, server), { matches: true, differences: [] });

server.financial.total_kas = 149999;
server.funds[0].saldo = 149999;
const comparison = compareFinancialSnapshots(client, server);
assert.equal(comparison.matches, false);
assert.deepEqual(comparison.differences.map(item => item.path), [
  'financial.total_kas',
  'funds.SP.saldo',
]);

assert.equal(compareFinancialSnapshots(client, { ...client, funds: [] }).matches, false);
assert.equal(compareFinancialSnapshots(client, { ...client, tenant_id: 'tenant-2' }).matches, false);

console.log('Financial snapshot comparison tests passed.');
