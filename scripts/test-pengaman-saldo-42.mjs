// Uji SQL 42 di PostgreSQL dalam memori. Tidak pernah terhubung ke Supabase.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const sql = name => readFileSync(new URL(`../supabase/sql/${name}`, import.meta.url), 'utf8');
const INSTALL = sql('supabase-pengaman-saldo-semua-42-install.sql');
const ROLLBACK = sql('supabase-pengaman-saldo-semua-42-rollback.sql');
const RT = 'mp5qe6rt1c1k';
const DEMO = 'demogriya05';
const db = new PGlite();
const q = async (text, params) => (await db.query(text, params)).rows;
const saldo = async (t, id) => Number((await q('SELECT saldo FROM funds WHERE tenant_id=$1 AND id=$2', [t, id]))[0]?.saldo);
const semua = () => q('SELECT tenant_id,id,nama,saldo,balance_revision FROM funds ORDER BY 1,2');
const txn = (id, t, dana, jumlah, jenis = 'MASUK', jt = 'IURAN') => db.query(
  'INSERT INTO transaksi(id,tenant_id,dana,jumlah,jenis,jenis_txn) VALUES($1,$2,$3,$4,$5,$6)', [id, t, dana, jumlah, jenis, jt]);
// Cara HP lama menyimpan saldo: menulis angka hasil hitungannya sendiri.
const tulisSaldo = (t, id, n) => db.query('INSERT INTO funds(tenant_id,id,nama,saldo) VALUES($1,$2,$2,$3) ON CONFLICT(tenant_id,id) DO UPDATE SET saldo=EXCLUDED.saldo', [t, id, n]);

await db.exec(`
  CREATE ROLE anon; CREATE ROLE authenticated;
  CREATE TABLE komunitas(id text PRIMARY KEY, nama text);
  CREATE TABLE settings(tenant_id text PRIMARY KEY, admin_fee_aktif boolean, bunga_aktif boolean, bunga_persen numeric, jenis_iuran jsonb);
  CREATE TABLE loans(tenant_id text, id text, sisa numeric, status text, proporsi jsonb);
  CREATE TABLE payments(tenant_id text, keterangan text);
  CREATE TABLE withdrawals(tenant_id text);
  CREATE TABLE funds(id text NOT NULL, tenant_id text NOT NULL REFERENCES komunitas ON DELETE CASCADE, nama text NOT NULL,
    saldo numeric DEFAULT 0, is_arisan boolean DEFAULT false, arisan_id text, created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now(), UNIQUE(tenant_id,id));
  CREATE TABLE transaksi(id text PRIMARY KEY, tenant_id text REFERENCES komunitas ON DELETE CASCADE, tanggal date DEFAULT current_date,
    jenis_txn text, jenis text, dana text, jumlah numeric, keterangan text, warga_id text, jenis_simpanan text, bulan text,
    bukti text, metode text, metadata jsonb, idempotency_key text, created_by text, bukti_url text, arisan_id text, round_no integer,
    created_at timestamptz DEFAULT now(), UNIQUE(tenant_id,idempotency_key), FOREIGN KEY(tenant_id,dana) REFERENCES funds(tenant_id,id));
  INSERT INTO komunitas VALUES ('${RT}','RT'),('${DEMO}','Demo'),('A','Aktif'),('KOSONG','Baru daftar'),('TANPASET','Lama');
  INSERT INTO settings VALUES
    ('A',true,true,1.5,'[{"id":"S","nama":"Sosial","fund_id":"SOS"},{"id":"L","nama":"Lain","fund_id":"LL"}]'),
    ('KOSONG',false,false,0,'[{"id":"X","nama":"Sampah","fund_id":"DANA_X"},{"id":"Y","nama":"Ronda","fund_id":"DANA_X"},{"id":"Z","nama":"","fund_id":""}]'),
    ('${RT}',true,false,0,'[{"id":"R","nama":"Belum ada","fund_id":"BELUM_ADA"}]'),
    ('${DEMO}',true,false,0,'[{"id":"R","nama":"Belum ada","fund_id":"BELUM_ADA"}]');
  INSERT INTO funds(tenant_id,id,nama,saldo) VALUES ('${RT}','KAS','Kas RT',1000000),('${DEMO}','KAS','Kas demo',500),
    ('A','SOS','Nama asli dompet',517500),('A','LL','Dana Lain-Lain',410000),('A','MINUS','Minus',-70000);
  INSERT INTO transaksi(id,tenant_id,jenis_txn,jenis,dana,jumlah,created_at) VALUES
    ('rt-lama','${RT}','IURAN','MASUK','KAS',900000,now()-interval '1 day'),
    ('a-lama','A','IURAN','MASUK','SOS',937500,now()-interval '1 day');
`);

await assert.rejects(db.exec(INSTALL), /SQL 10|balance_guard|does not exist/, 'Tanpa SQL 10 harus ditolak');
await db.exec('ROLLBACK');
await db.exec(sql('supabase-financial-balance-guard-10-install.sql'));
await db.exec(sql('supabase-financial-transaction-rpc-04-install.sql'));
await db.exec(sql('supabase-financial-balance-rpc-01-install.sql'));
await db.exec(sql('supabase-fund-transfer-rpc-08-install.sql'));
await txn('rt-2', RT, 'KAS', 50000); // RT sudah terlindungi dan pernah bergerak
const rtPengaman = await q('SELECT * FROM danawarga_private.fund_balances WHERE tenant_id=$1', [RT]);
const rtDompet = await q('SELECT * FROM funds WHERE tenant_id=$1 ORDER BY id', [RT]);

// Masalah yang diperbaiki memang terjadi tanpa pengaman: dua HP, salinan lama menang.
await db.exec('BEGIN');
await txn('hpA', 'A', 'SOS', 20000); await txn('hpB', 'A', 'SOS', 20000);
await tulisSaldo('A', 'SOS', 537500); await tulisSaldo('A', 'SOS', 537500);
assert.equal(await saldo('A', 'SOS'), 537500, 'Tanpa pengaman satu iuran hilang dari saldo');
await db.exec('ROLLBACK');

// Transaksi yang baru masuk menahan pemasangan.
await txn('barusan', 'A', 'SOS', 1);
await assert.rejects(db.exec(INSTALL), /Tunggu 2 menit/); await db.exec('ROLLBACK');
await db.query("DELETE FROM transaksi WHERE id='barusan'");
// Saldo kosong membatalkan semuanya.
await db.query("UPDATE funds SET saldo=NULL WHERE tenant_id='A' AND id='LL'");
await assert.rejects(db.exec(INSTALL), /saldo kosong/); await db.exec('ROLLBACK');
assert.equal((await q('SELECT * FROM danawarga_private.balance_guard_tenants')).length, 1);
await db.query("UPDATE funds SET saldo=410000 WHERE tenant_id='A' AND id='LL'");

const sebelum = await semua();
const txnSebelum = await q('SELECT * FROM transaksi ORDER BY id');
const hasil = (await db.exec(INSTALL)).at(-1).rows[0];
assert.equal(Number(hasil.belum_terlindungi_harus_1_demo), 1);
assert.equal(Number(hasil.komunitas_terlindungi), 4);
assert.equal(Number(hasil.saldo_beda_harus_0), 0);
assert.equal(Number(hasil.otomatis_komunitas_baru_harus_1), 1);

// Saldo, nama dompet, dan transaksi lama identik; dompet tambahan semuanya 0.
const sesudah = await semua();
const kunci = f => `${f.tenant_id}|${f.id}`;
const lama = new Set(sebelum.map(kunci));
assert.deepEqual(sesudah.filter(f => lama.has(kunci(f))), sebelum);
assert.ok(sesudah.filter(f => !lama.has(kunci(f))).every(f => Number(f.saldo) === 0));
assert.deepEqual(await q('SELECT * FROM transaksi ORDER BY id'), txnSebelum);
const ids = async t => (await q('SELECT id FROM funds WHERE tenant_id=$1 ORDER BY id', [t])).map(r => r.id);
assert.deepEqual(await ids('A'), ['BUNGA', 'DONASI', 'JASA_ADMIN', 'LL', 'MINUS', 'SOS', 'SP']);
assert.deepEqual(await ids('KOSONG'), ['DANA_X', 'DONASI', 'LL', 'SP']);
assert.deepEqual(await ids('TANPASET'), ['DANA_UTAMA', 'DONASI', 'LL', 'SP']);
assert.deepEqual(await ids(DEMO), ['KAS'], 'Demo tidak disentuh');
// RT tidak disentuh sama sekali.
assert.deepEqual(await q('SELECT * FROM danawarga_private.fund_balances WHERE tenant_id=$1', [RT]), rtPengaman);
assert.deepEqual(await q('SELECT * FROM funds WHERE tenant_id=$1 ORDER BY id', [RT]), rtDompet);

// Dua HP bersamaan, urutan mana pun: kedua iuran terhitung.
await txn('hpA', 'A', 'SOS', 20000); await txn('hpB', 'A', 'SOS', 20000);
await tulisSaldo('A', 'SOS', 537500); await tulisSaldo('A', 'SOS', 517500);
assert.equal(await saldo('A', 'SOS'), 557500);
await db.query("UPDATE transaksi SET jumlah=30000 WHERE id='hpB'");
assert.equal(await saldo('A', 'SOS'), 567500, 'Ubah nominal');
await db.query("DELETE FROM transaksi WHERE id IN ('hpA','hpB')");
assert.equal(await saldo('A', 'SOS'), 517500, 'Hapus kembali ke titik awal');
await txn('keluar', 'A', 'LL', 10000, 'KELUAR', 'PENGELUARAN');
assert.equal(await saldo('A', 'LL'), 400000);
await txn('minus', 'A', 'MINUS', 70000);
assert.equal(await saldo('A', 'MINUS'), 0, 'Dompet minus tetap bisa dipakai');

// Transaksi pertama komunitas yang tadinya tanpa dompet.
await txn('pertama', 'KOSONG', 'DANA_X', 15000);
assert.equal(await saldo('KOSONG', 'DANA_X'), 15000);

// Fungsi server yang juga menulis saldo tidak menghitung dobel, termasuk saat diulang.
for (let i = 0; i < 2; i += 1) {
  await db.query("SELECT post_financial_transaction('A','r1',current_date,'IURAN','MASUK','SOS',50000)");
  await db.query("SELECT post_balance_transaction('A','r2',current_date,'PENYESUAIAN_REKONSILIASI','KELUAR','SOS',10000,'Uji penyesuaian')");
  await db.query("SELECT post_fund_transfer('A','r3',current_date,'SOS','LL',7500,'Uji transfer')");
}
assert.equal(await saldo('A', 'SOS'), 550000);
assert.equal(await saldo('A', 'LL'), 407500);

// Pendaftaran komunitas baru: terlindungi, saldo 0, langsung bisa dipakai.
await db.exec("INSERT INTO komunitas VALUES('BARU','Baru'); INSERT INTO funds(id,tenant_id,nama,saldo) VALUES('SP','BARU','SP',0),('KAS','BARU','Kas',0)");
assert.equal((await q("SELECT is_financial_balance_guarded('BARU') g"))[0].g, true);
await txn('b1', 'BARU', 'KAS', 5000); await tulisSaldo('BARU', 'KAS', 1);
assert.equal(await saldo('BARU', 'KAS'), 5000);

// Demo tetap di luar pengaman supaya reset-nya jalan.
assert.equal((await q('SELECT is_financial_balance_guarded($1) g', [DEMO]))[0].g, false);
await tulisSaldo(DEMO, 'KAS', 777); assert.equal(await saldo(DEMO, 'KAS'), 777);

// Pengguna aplikasi tidak bisa membaca atau mengubah daftar pengaman.
await db.exec('SET ROLE anon');
await assert.rejects(db.query('DELETE FROM danawarga_private.balance_guard_tenants'));
await db.exec('RESET ROLE');

// Dijalankan ulang tidak mengubah apa pun.
await db.exec("UPDATE transaksi SET created_at=now()-interval '1 hour'");
const sebelumUlang = await semua();
await db.exec(INSTALL);
assert.deepEqual(await semua(), sebelumUlang);

// Pembatalan: saldo tetap, RT tetap terlindungi, lalu bisa dipasang lagi.
await db.exec(ROLLBACK);
assert.deepEqual(await semua(), sebelumUlang);
assert.deepEqual((await q('SELECT tenant_id FROM danawarga_private.balance_guard_tenants')).map(r => r.tenant_id), [RT]);
await tulisSaldo('A', 'SOS', 123); assert.equal(await saldo('A', 'SOS'), 123, 'Kembali ke cara lama');
await txn('rt-3', RT, 'KAS', 1000); assert.equal(await saldo(RT, 'KAS'), 1051000);
await db.exec("UPDATE transaksi SET created_at=now()-interval '1 hour'");
await db.exec(INSTALL);
await txn('lagi', 'A', 'SOS', 7); assert.equal(await saldo('A', 'SOS'), 130);

const hapus = await db.query("DELETE FROM komunitas WHERE id='A'").then(() => 'bisa', e => `ditolak: ${e.message}`);
console.log('hapus komunitas terlindungi:', hapus);
console.log('Uji SQL 42 lolos.');
