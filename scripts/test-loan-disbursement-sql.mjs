// Isolated PostgreSQL tests; never contacts Supabase or reads credentials.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';

const db = new PGlite();
const tenant = 'mp5qe6rt1c1k';
const source = file => readFileSync(new URL(file.endsWith('.sql') ? `../supabase/sql/${file}` : `../${file}`, import.meta.url), 'utf8');
const fixture = file => readFileSync(new URL(`./fixtures/${file}`, import.meta.url), 'utf8');
const loanId = 'mv0gv5oqnv4g';
try {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated;
    CREATE TABLE komunitas(id text PRIMARY KEY);
    INSERT INTO komunitas VALUES ('${tenant}'), ('OTHER');
    CREATE TABLE funds(tenant_id text, id text, nama text, saldo numeric DEFAULT 0,
      is_arisan boolean DEFAULT false, arisan_id text, created_at timestamptz DEFAULT now(),
      updated_at timestamptz DEFAULT now(), PRIMARY KEY(tenant_id,id));
    CREATE TABLE loans(id text PRIMARY KEY, tenant_id text, warga_id text, nama_peminjam text,
      jumlah numeric, sisa numeric, status text, proporsi jsonb, tujuan text,
      tanggal_dicairkan date, bukti_pencairan text, bukti_cair_url text, updated_at timestamptz DEFAULT now());
    CREATE TABLE transaksi(id text PRIMARY KEY, tenant_id text, tanggal date, jenis_txn text,
      jenis text, dana text, jumlah numeric, keterangan text, warga_id text,
      jenis_simpanan text, bukti text, loan_id text, metadata jsonb, created_by text,
      created_at timestamptz DEFAULT now());
    CREATE TABLE payments(tenant_id text);
    CREATE TABLE withdrawals(tenant_id text);
    INSERT INTO funds(tenant_id,id,nama,saldo) VALUES
      ('${tenant}','SP','Simpan Pinjam',27213000), ('${tenant}','RT','RT',8176560), ('OTHER','SP','Other',999);
    INSERT INTO loans(id,tenant_id,warga_id,nama_peminjam,jumlah,sisa,status,proporsi,tujuan)
      VALUES ('${loanId}','${tenant}','resident','Warga Contoh',500000,500000,'AKTIF','{"SP":1}','Kebutuhan rumah tangga');
    INSERT INTO transaksi(id,tenant_id,tanggal,jenis_txn,jenis,dana,jumlah,keterangan,loan_id) VALUES
      ('mv0gxysokk38','${tenant}','2026-10-09','PENGELUARAN','KELUAR','SP',500000,'Pencairan Pinjaman: Kebutuhan rumah tangga (Warga Contoh)','${loanId}'),
      ('mv0jinh8ccew','${tenant}','2026-10-09','PENGELUARAN','KELUAR','SP',500000,'Pencairan Pinjaman: Kebutuhan rumah tangga (Warga Contoh)','${loanId}');
  `);
  await db.exec(source('supabase-financial-balance-guard-10-install.sql'));
  const fundsBefore = (await db.query('SELECT * FROM funds ORDER BY tenant_id,id')).rows;
  const loansBefore = (await db.query('SELECT * FROM loans ORDER BY id')).rows;
  await assert.rejects(db.exec(source('supabase-loan-disbursement-11-install.sql')), /Masih ada pencairan dobel/);
  await db.exec('ROLLBACK');
  await db.exec(fixture('repair-duplicate-disbursement.sql'));
  assert.deepEqual((await db.query('SELECT * FROM funds ORDER BY tenant_id,id')).rows, fundsBefore);
  assert.deepEqual((await db.query('SELECT * FROM loans ORDER BY id')).rows, loansBefore);
  assert.equal((await db.query('SELECT count(*)::int n FROM transaksi')).rows[0].n, 1);
  assert.equal((await db.query('SELECT original_row FROM danawarga_private.loan_disbursement_corrections')).rows[0].original_row.id, 'mv0jinh8ccew');
  await db.exec(fixture('repair-duplicate-disbursement.sql'));
  await db.exec(source('supabase-loan-disbursement-11-install.sql'));
  await db.exec(source('supabase-loan-disbursement-11-install.sql'));
  assert.deepEqual((await db.query('SELECT * FROM funds ORDER BY tenant_id,id')).rows, fundsBefore);
  assert.deepEqual((await db.query('SELECT * FROM loans ORDER BY id')).rows, loansBefore);
  // SQL 19 (pengaman data lama) ikut terpasang: RPC harus tetap jalan normal.
  await db.exec(source('supabase-pengaman-status-19-install.sql'));
  const rpc = async id => (await db.query("SELECT disburse_loan($1,$2,'2026-10-09','proof.jpg','{\"id\":\"admin\"}') AS result", [tenant,id])).rows[0].result;
  assert.equal((await rpc(loanId)).duplicate, true, 'Existing historical payout returns existing transaction');
  await assert.rejects(db.query(`INSERT INTO transaksi(id,tenant_id,loan_id,dana,jenis_txn,jenis,jumlah,keterangan)
    VALUES('legacy-duplicate',$1,$2,'SP','PENGELUARAN','KELUAR',500000,'Pencairan Pinjaman: duplicate')`,[tenant,loanId]));
  await assert.rejects(db.query(`INSERT INTO transaksi(id,tenant_id,loan_id,dana,jenis_txn,jenis,jumlah,keterangan)
    VALUES('legacy-other-fund',$1,$2,'RT','PENGELUARAN','KELUAR',500000,'Pencairan Pinjaman: duplicate other fund')`,[tenant,loanId]),/melebihi nominal/);
  await db.query("UPDATE loans SET status='DISETUJUI',tanggal_dicairkan='2026-10-10',bukti_pencairan='stale' WHERE id=$1",[loanId]);
  assert.equal((await db.query('SELECT status FROM loans WHERE id=$1',[loanId])).rows[0].status,'AKTIF', 'Stale browser cannot reopen disbursed loan');
  const seed = async (id, ratios, status = 'DISETUJUI') => db.query(`INSERT INTO loans(id,tenant_id,warga_id,nama_peminjam,jumlah,sisa,status,proporsi,tujuan)
    VALUES($1,$2,'resident','Test',500000,500000,$3,$4::jsonb,'Test')`,[id,tenant,status,JSON.stringify(ratios)]);
  await seed('new', { SP: 1 });
  const first = await rpc('new');
  assert.equal(first.duplicate,false);
  assert.equal(first.loan.status,'AKTIF');
  assert.equal(Number(first.loan.sisa),500000);
  assert.equal(first.transactions.length,1);
  assert.equal(first.transactions[0].metadata.actor.id,'admin');
  const retries = await Promise.all([rpc('new'),rpc('new')]);
  assert.ok(retries.every(result => result.duplicate && result.transactions[0].id === first.transactions[0].id));
  assert.equal((await db.query("SELECT count(*)::int n FROM transaksi WHERE loan_id='new'")).rows[0].n,1);
  await seed('split', { SP: 0.6, RT: 0.4 });
  const split = await rpc('split');
  assert.equal(split.transactions.length,2);
  assert.equal(split.transactions.reduce((sum,t)=>sum+Number(t.jumlah),0),500000);
  assert.equal(Number(split.transactions.find(t=>t.dana==='SP').jumlah),300000);
  assert.equal((await rpc('split')).duplicate,true);
  await seed('pending', { SP: 1 }, 'PENDING');
  await assert.rejects(rpc('pending'),/belum disetujui/);
  await seed('bad-fund', { MISSING: 1 });
  await assert.rejects(rpc('bad-fund'),/Dompet sumber/);
  await seed('rollback', { RT: 0.5, SP: 0.5 });
  await db.exec(`CREATE FUNCTION test_second_insert_failure() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
    IF NEW.loan_id='rollback' AND NEW.dana='SP' THEN RAISE EXCEPTION 'test failure'; END IF; RETURN NEW; END $$;
    CREATE TRIGGER test_second_insert_failure BEFORE INSERT ON transaksi FOR EACH ROW EXECUTE FUNCTION test_second_insert_failure();`);
  await assert.rejects(rpc('rollback'),/test failure/);
  assert.equal((await db.query("SELECT count(*)::int n FROM transaksi WHERE loan_id='rollback'")).rows[0].n,0,'Second insert failure rolls back first insert');
  assert.equal((await db.query("SELECT status FROM loans WHERE id='rollback'")).rows[0].status,'DISETUJUI');
  await assert.rejects(db.query(`INSERT INTO transaksi(id,tenant_id,dana,jenis_txn,jenis,jumlah,keterangan)
    VALUES('missing-link',$1,'SP','PENGELUARAN','KELUAR',500000,'Pencairan Pinjaman: legacy')`,[tenant]));
  await db.query("INSERT INTO transaksi(id,tenant_id,dana,jenis_txn,jenis,jumlah,keterangan) VALUES('expense',$1,'RT','PENGELUARAN','KELUAR',1000,'Pengeluaran biasa')",[tenant]);
  assert.equal(Number((await db.query("SELECT saldo FROM funds WHERE tenant_id=$1 AND id='RT'",[tenant])).rows[0].saldo),8175560,'Ordinary expense still works');
  assert.equal(Number((await db.query("SELECT saldo FROM funds WHERE tenant_id=$1 AND id='SP'",[tenant])).rows[0].saldo),27213000,'Disbursements do not alter book balance');
  await assert.rejects(db.query("SELECT disburse_loan('OTHER','new','2026-10-09')"),/tidak ditemukan/);
  await db.exec('SET ROLE anon');
  await assert.rejects(db.query('SELECT * FROM danawarga_private.loan_disbursement_corrections'));
  await assert.rejects(rpc('new'),/permission denied/,'RPC respects caller table privileges');
  await db.exec('RESET ROLE');
  console.log('Loan SQL passed: exact audited correction, balance/loan preservation, reinstall, duplicate RPC/direct writes, stale status, split funding, rollback, ordinary expense, tenant isolation and privileges.');
} finally { await db.close(); }

const server = await createServer({ configFile: false, plugins: [react()],
  cacheDir: 'scratch/iuran-picker-test-cache', optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true }, appType: 'custom' });
try {
  for (const file of ['/src/components/Modal.jsx','/src/store/appStore.js','/src/lib/loanDisbursementRpc.js']) {
    assert.ok((await server.transformRequest(file)).code.length > 0);
  }
  const store = source('src/store/appStore.js');
  const disbursement = store.slice(store.indexOf('cairkanLoan: async'),store.indexOf('rejectLoan:',store.indexOf('cairkanLoan: async')));
  assert.doesNotMatch(disbursement,/addTxn\(|setLoans\(/,'No old non-atomic path remains');
  assert.match(disbursement,/loanDisbursements\[loanId\]/);
  assert.match(disbursement,/finally/);
  // Exercise the actual store action with isolated dependencies, not Supabase.
  const body = disbursement.slice('cairkanLoan: '.length).trim().replace(/,$/, '');
  let state = { activeCommunityId: tenant, loans: [{ id: 'new', tenant_id: tenant, jumlah: 500000 }], loanDisbursements: {}, txns: [], funds: [{id:'SP',saldo:27213000}] };
  let calls = 0;
  let release;
  let rpcResult = { success: true, duplicate: false, loan: { ...state.loans[0], status: 'AKTIF' }, transactions: [{id:'committed',dana:'SP',jumlah:500000}] };
  let fail = false;
  const storage = new Map();
  const cara = []; let caraGagal = false; const kabar = [];
  state.refreshLoanDataFromCloud = async () => ({ success: true });
  state.isSpEnabled = () => true;
  state.ensureFreshLoanData = () => true;
  state.applyCommittedFundTransfer = result => { state.txns = result.transactions; };
  state.refreshFinancialFromCloud = async () => ({ success: true });
  state.setTransferReports = fn => { state.reports = fn(state.reports || []); };
  const action = new Function('get','set','isValidTenantId','ls','disburseLoan','todayStr','getCurrentInputActor','uid','isKasTunaiAktif','simpanCaraCair','kabariWarga',`return (${body});`)(
    () => state,
    next => Object.assign(state, typeof next === 'function' ? next(state) : next),
    id => id === tenant,
    {s:(key,value)=>storage.set(key,value)},
    async () => { calls++; await new Promise(resolve=>{release=resolve;}); if(fail) throw new Error('test offline'); return rpcResult; },
    ()=>'2026-10-09', ()=>({id:'admin'}), ()=>'report-id',
    settings => settings?.kas_tunai_aktif === true, async (...isi) => { cara.push(isi); if (caraGagal) throw new Error('uang tunai kurang'); }, jenis => { kabar.push(jenis); });
  // Cara penyerahan diperiksa dulu, jadi pencairannya terkirim satu putaran kemudian.
  const terkirim = () => new Promise(resolve => setTimeout(resolve));
  const first = action('new','proof');
  assert.equal(state.loanDisbursements.new,true);
  assert.equal((await action('new','proof')).success,false,'Second in-flight click is blocked');
  await terkirim();
  assert.equal(calls,1);
  assert.equal(state.txns.length,0,'No optimistic ledger entry before server commit');
  assert.deepEqual(kabar,[],'Warga belum dikabari sebelum server selesai');
  release(); assert.equal((await first).success,true);
  assert.deepEqual(kabar,['pinjaman_cair']);
  assert.equal(state.loanDisbursements.new,undefined);
  assert.equal(state.loans[0].status,'AKTIF');
  assert.equal(state.txns.length,1);
  assert.equal(state.reports.length,1);
  const before = JSON.stringify({loans:state.loans,txns:state.txns,funds:state.funds,reports:state.reports});
  fail = true;
  const failed = action('new','proof'); await terkirim(); release();
  assert.equal((await failed).msg,'test offline');
  assert.equal(state.loanDisbursements.new,undefined);
  assert.equal(JSON.stringify({loans:state.loans,txns:state.txns,funds:state.funds,reports:state.reports}),before,'RPC failure preserves local financial data');
  fail = false; rpcResult = {...rpcResult,duplicate:true};
  const retry = action('new','proof'); await terkirim(); release(); assert.equal((await retry).duplicate,true);
  assert.equal(state.reports.length,1,'No repeated disbursement notification');
  const switched = action('new','proof'); await terkirim(); state.activeCommunityId='OTHER'; release();
  assert.equal((await switched).success,false);
  assert.equal(state.reports.length,1,'Community switch cannot send notification in another tenant');
  assert.deepEqual(kabar,['pinjaman_cair'],'Gagal, ulangan, dan pindah komunitas tidak mengabari warga');
  // Kas & Bank nyala: cara penyerahan disimpan dulu; bila ditolak, pinjaman tidak dicairkan.
  assert.ok(cara.length > 0 && cara.every(c => c[1].metode === '' && !c[1].settings?.kas_tunai_aktif),'Tanpa pilihan cara: tidak ada yang ditulis (lihat test-kas-tunai)');
  state.activeCommunityId = tenant; state.settings = { kas_tunai_aktif: true }; state.loans = [{ id: 'new', tenant_id: tenant, jumlah: 500000, admin_fee: 10000, admin_fee_dipotong: true }];
  const sebelum = calls; caraGagal = true; cara.length = 0;
  assert.equal((await action('new','proof','cash')).msg,'uang tunai kurang');
  assert.equal(calls,sebelum,'Pencairan tidak dikirim bila cara penyerahan ditolak');
  assert.deepEqual([cara[0][0],cara[0][1].metode,cara[0][1].jumlah],['loans','cash',490000]);
  assert.equal(state.loanDisbursements.new,undefined);
  console.log('Loan UI/store compilation and fail-closed path checks passed.');
} finally { await server.close(); }
