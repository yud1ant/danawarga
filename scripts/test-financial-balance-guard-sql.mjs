// In-memory PostgreSQL only. Never connects to Supabase or loads environment secrets.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const db = new PGlite();
const tenant = 'mp5qe6rt1c1k';
const install = readFileSync(new URL('../supabase/sql/supabase-financial-balance-guard-10-install.sql', import.meta.url), 'utf8');
try {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated;
    CREATE TABLE komunitas(id text PRIMARY KEY);
    CREATE TABLE loans(tenant_id text, id text, sisa numeric, status text, proporsi jsonb);
    CREATE TABLE payments(tenant_id text, keterangan text);
    CREATE TABLE withdrawals(tenant_id text);
    CREATE TABLE transfer_reports(id text PRIMARY KEY, tenant_id text, status text, total numeric,
      items jsonb, warga_id text, bukti text, bukti_url text, diproses_at timestamptz, read boolean);
    INSERT INTO komunitas VALUES ('${tenant}'), ('OTHER');
    CREATE TABLE funds(tenant_id text, id text, nama text, saldo numeric DEFAULT 0,
      is_arisan boolean DEFAULT false, arisan_id text, created_at timestamptz DEFAULT now(),
      updated_at timestamptz DEFAULT now(), PRIMARY KEY(tenant_id,id));
    CREATE TABLE transaksi(id text PRIMARY KEY, tenant_id text, tanggal date DEFAULT current_date,
      jenis_txn text, jenis text, dana text, jumlah numeric, keterangan text, warga_id text,
      jenis_simpanan text, bulan text, bukti text, metode text, metadata jsonb, idempotency_key text,
      created_by text, bukti_url text, arisan_id text, round_no integer,
      created_at timestamptz DEFAULT now(), UNIQUE(tenant_id,idempotency_key));
    INSERT INTO funds(tenant_id,id,nama,saldo) VALUES
      ('${tenant}','AR','Arisan',1650000), ('${tenant}','RT','Kas RT',234567),
      ('${tenant}','SP','Simpan Pinjam',5000000), ('${tenant}','DONASI','Donasi',125000),
      ('OTHER','RT','Unrelated tenant',777);
    INSERT INTO transaksi(id,tenant_id,jenis_txn,jenis,dana,jumlah) VALUES
      ('historical','${tenant}','IURAN','MASUK','AR',1650000);
  `);
  const originalFunds = (await db.query('SELECT tenant_id,id,saldo FROM funds ORDER BY tenant_id,id')).rows;
  const originalTxns = (await db.query('SELECT * FROM transaksi ORDER BY id')).rows;
  await db.exec(install);
  assert.deepEqual((await db.query('SELECT tenant_id,id,saldo FROM funds ORDER BY tenant_id,id')).rows, originalFunds);
  assert.deepEqual((await db.query('SELECT * FROM transaksi ORDER BY id')).rows, originalTxns);
  await db.exec(install);
  assert.deepEqual((await db.query('SELECT tenant_id,id,saldo FROM funds ORDER BY tenant_id,id')).rows, originalFunds, 'Reinstall preserves every balance');
  const balance = async id => Number((await db.query('SELECT saldo FROM funds WHERE tenant_id=$1 AND id=$2', [tenant,id])).rows[0].saldo);
  const insert = (id, fund, amount, direction = 'MASUK', type = 'IURAN', description = '') => db.query(
    'INSERT INTO transaksi(id,tenant_id,dana,jumlah,jenis,jenis_txn,keterangan) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(id) DO UPDATE SET jumlah=EXCLUDED.jumlah',
    [id,tenant,fund,amount,direction,type,description]);
  await insert('new','AR',100000);
  assert.equal(await balance('AR'),1750000);
  await insert('new','AR',100000);
  assert.equal(await balance('AR'),1750000, 'Replay cannot double count');
  await db.query('UPDATE funds SET saldo=saldo+100000 WHERE tenant_id=$1 AND id=$2',[tenant,'AR']);
  assert.equal(await balance('AR'),1750000, 'Legacy RPC extra increment clamped');
  await db.query('UPDATE funds SET saldo=42 WHERE tenant_id=$1 AND id=$2',[tenant,'AR']);
  assert.equal(await balance('AR'),1750000, 'Stale browser overwrite clamped');
  await insert('new','AR',125000);
  assert.equal(await balance('AR'),1775000, 'Correction only applies delta');
  await db.query("UPDATE transaksi SET dana='RT' WHERE id='new'");
  assert.equal(await balance('AR'),1650000);
  assert.equal(await balance('RT'),359567, 'Move preserves legacy RT baseline');
  await db.query("DELETE FROM transaksi WHERE id='new'");
  assert.equal(await balance('RT'),234567);
  await insert('payout','AR',900000,'KELUAR','PENGELUARAN','Pencairan Arisan PKK');
  assert.equal(await balance('AR'),750000);
  await insert('loan','SP',1000000,'KELUAR','PENGELUARAN','Pencairan pinjaman');
  await insert('principal','SP',100000,'MASUK','ANGSURAN');
  assert.equal(await balance('SP'),5000000, 'Loan principal policy preserved');
  await insert('savings','SP',100000,'MASUK','SIMPANAN');
  await insert('withdrawal','SP',50000,'KELUAR','PENARIKAN');
  assert.equal(await balance('SP'),5050000);
  await assert.rejects(insert('invalid','AR',-1));
  await assert.rejects(insert('nan','AR','NaN'));
  await assert.rejects(insert('infinity','AR','Infinity'));
  assert.equal((await db.query("SELECT count(*)::int n FROM transaksi WHERE id='invalid'")).rows[0].n,0);
  assert.equal(await balance('AR'),750000, 'Failure rolls back both ledger and balance');
  await assert.rejects(insert('missing','MISSING',100));
  await db.exec("UPDATE funds SET saldo=888 WHERE tenant_id='OTHER'");
  assert.equal(Number((await db.query("SELECT saldo FROM funds WHERE tenant_id='OTHER'")).rows[0].saldo),888);
  await db.query('SELECT save_fund_metadata($1,$2::jsonb)',[tenant,JSON.stringify({id:'AR',nama:'Arisan renamed',saldo:999,is_arisan:true,persen_cadangan:12,bisa_dipinjam:false})]);
  assert.equal(await balance('AR'),750000);
  const settings = (await db.query("SELECT nama,persen_cadangan,bisa_dipinjam FROM funds WHERE tenant_id=$1 AND id='AR'",[tenant])).rows[0];
  assert.equal(settings.nama,'Arisan renamed'); assert.equal(Number(settings.persen_cadangan),12); assert.equal(settings.bisa_dipinjam,false);
  await db.exec(readFileSync(new URL('../supabase/sql/supabase-financial-transaction-rpc-04-install.sql', import.meta.url),'utf8'));
  await db.query("SELECT post_financial_transaction($1,'rpc-1',current_date,'IURAN','MASUK','AR',50000)",[tenant]);
  assert.equal(await balance('AR'),800000,'Real existing RPC is not doubled by trigger');
  await db.query("SELECT post_financial_transaction($1,'rpc-1',current_date,'IURAN','MASUK','AR',50000)",[tenant]);
  assert.equal(await balance('AR'),800000,'RPC retry is idempotent');
  // Exercise the actual installed RPC sources, not a hand-written approximation.
  await db.exec('BEGIN');
  await db.query('SELECT save_fund_metadata($1,$2::jsonb)',[tenant,JSON.stringify({id:'NEW',nama:'New wallet',saldo:999999})]);
  assert.equal(await balance('NEW'),0,'A new wallet cannot smuggle in an unrecorded balance');
  await db.exec('ROLLBACK');
  await db.exec(readFileSync(new URL('../supabase/sql/supabase-financial-balance-rpc-01-install.sql', import.meta.url),'utf8'));
  await db.exec(readFileSync(new URL('../supabase/sql/supabase-fund-transfer-rpc-08-install.sql', import.meta.url),'utf8'));
  await db.exec(readFileSync(new URL('../supabase/sql/supabase-multi-payment-rpc-09-install.sql', import.meta.url),'utf8'));
  await db.exec('BEGIN');
  await db.query("SELECT post_balance_transaction($1,'adjust-1',current_date,'PENYESUAIAN_REKONSILIASI','KELUAR','AR',10000,'Test adjustment')",[tenant]);
  assert.equal(await balance('AR'),790000);
  await db.query("SELECT post_fund_transfer($1,'transfer-1',current_date,'AR','RT',50000,'Test transfer')",[tenant]);
  assert.equal(await balance('AR'),740000);
  assert.equal(await balance('RT'),284567);
  await db.query("SELECT post_fund_transfer($1,'transfer-1',current_date,'AR','RT',50000,'Test transfer')",[tenant]);
  assert.equal(await balance('RT'),284567,'Transfer replay is not doubled');
  const items = [
    {jenis:'iuran',nominal:20000,meta:{dana:'RT',bulan:['2026-10']}},
    {jenis:'arisan',nominal:100000,meta:{fund_id:'AR',bulan:'2026-10'}},
    {jenis:'simpanan',nominal:30000},
    {jenis:'donasi',nominal:1100},
  ];
  await db.query("INSERT INTO transfer_reports(id,tenant_id,status,total,items,warga_id) VALUES('mixed',$1,'MENUNGGU_KONFIRMASI',151100,$2::jsonb,'resident')",[tenant,JSON.stringify(items)]);
  await db.query("SELECT finalize_multi_payment_report($1,'mixed',current_date)",[tenant]);
  assert.equal(await balance('AR'),840000);
  assert.equal(await balance('RT'),304567);
  assert.equal(await balance('SP'),5080000);
  assert.equal(await balance('DONASI'),126100);
  await db.query("SELECT finalize_multi_payment_report($1,'mixed',current_date)",[tenant]);
  assert.equal(await balance('DONASI'),126100,'Multi-payment retry does not repost donation');
  await db.exec('ROLLBACK');
  const snap = (await db.query('SELECT get_financial_sync_snapshot($1) result',[tenant])).rows[0].result;
  assert.equal(snap.guarded,true);
  assert.equal(Number(snap.funds.find(f=>f.id==='AR').saldo),800000);
  assert.ok(snap.txns.every(t=>t.tenant_id===tenant));
  await assert.rejects(db.query("UPDATE transaksi SET tenant_id='OTHER' WHERE id='historical'"));
  await assert.rejects(db.query('SELECT reset_empty_financial_funds($1)',[tenant]));
  await db.exec('BEGIN');
  await db.query('DELETE FROM transaksi WHERE tenant_id=$1',[tenant]);
  await db.query('SELECT reset_empty_financial_funds($1)',[tenant]);
  assert.equal(await balance('RT'),0,'Explicit full reset clears legacy baseline only after ledger deletion');
  await db.exec('ROLLBACK');
  assert.equal(await balance('RT'),234567);
  await db.exec('SET ROLE anon');
  await assert.rejects(db.query('SELECT * FROM danawarga_private.fund_balances'));
  await db.exec('RESET ROLE');
  const verification = await db.exec(readFileSync(new URL('../supabase/sql/supabase-financial-balance-guard-10-verify.sql', import.meta.url),'utf8'));
  assert.ok(verification[0].rows.every(row => row.hasil === 'OK'));
  assert.equal(verification[1].rows.length,3);
  assert.ok(verification[1].rows.every(row => row.tgenabled === 'O'));
  console.log('PostgreSQL guard tests passed: historical preservation, reinstall, stale writes, retry, correction, move, delete, payout, SP, metadata, actual RPC 01/04/08/09, rollback, tenant isolation, private-table permissions, verification SQL.');
} finally { await db.close(); }
