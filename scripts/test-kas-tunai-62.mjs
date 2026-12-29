// Uji SQL 62 (uang kas ada di mana) di PostgreSQL dalam memori. Tidak pernah terhubung ke Supabase.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const sql = n => readFileSync(new URL(`../supabase/sql/${n}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const PASANG = sql('supabase-kas-tunai-62-install.sql');
const s23 = sql('supabase-keamanan-tahap2a-23-install.sql');
const HELPER = s23.slice(s23.indexOf('CREATE SCHEMA IF NOT EXISTS danawarga_rls;'), s23.indexOf('GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA danawarga_rls'));
const db = new PGlite();
const satu = async (t, p) => Object.values((await db.query(t, p)).rows[0])[0];
await db.exec(`
  CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA danawarga_private;
  CREATE TABLE settings(tenant_id text PRIMARY KEY);
  CREATE TABLE accounts(id text PRIMARY KEY, username text, no_hp text);
  CREATE TABLE warga(id text PRIMARY KEY, tenant_id text, nama text, account_id text, parent_id text, roles text[], status text, aktif boolean);
  CREATE TABLE memberships(id text PRIMARY KEY, account_id text, tenant_id text, warga_id text, roles text[], status text, aktif boolean);
  CREATE TABLE family_groups(id text, tenant_id text, admin_id text, anggota jsonb);
  CREATE TABLE funds(id text, tenant_id text, saldo numeric);
  CREATE TABLE loans(id text, tenant_id text, metode text, sisa numeric, admin_fee numeric, admin_fee_dipotong boolean, admin_fee_lunas boolean);
  CREATE TABLE withdrawals(id text, tenant_id text, metode text);
  CREATE TABLE transaksi(id text PRIMARY KEY, tenant_id text, tanggal date DEFAULT '2026-12-29', jenis_txn text, jenis text, dana text, jumlah numeric,
    keterangan text, metode text DEFAULT 'reguler', loan_id text, metadata jsonb, created_at timestamptz DEFAULT now());
  INSERT INTO settings VALUES ('A'),('B');
  INSERT INTO accounts SELECT a, a, a FROM unnest(ARRAY['adm','ben','budi','btt']) a;
  INSERT INTO warga VALUES ('wadm','A','Adm','adm',NULL,'{warga,admin}','active',true),('wben','A','Ben','ben',NULL,'{warga,bendahara}','active',true),
    ('wbudi','A','Budi','budi',NULL,'{warga}','active',true),('wbtt','B','Btt','btt',NULL,'{admin}','active',true);
  INSERT INTO memberships VALUES ('m1','adm','A','wadm','{warga,admin}','approved',true),('m2','ben','A','wben','{warga,bendahara}','approved',true),
    ('m3','budi','A','wbudi','{warga}','approved',true),('m4','btt','B','wbtt','{admin}','approved',true);
  INSERT INTO funds VALUES ('KAS','A',1000000),('KAS','B',7);
  INSERT INTO loans(id,tenant_id,metode,sisa) VALUES ('L1','A','transfer',500000),('L2','A','cash',200000);
  INSERT INTO withdrawals VALUES ('W1','A','cash');
  INSERT INTO transaksi(id,tenant_id,jenis_txn,jenis,dana,jumlah,metode) VALUES ('lama','A','IURAN','MASUK','KAS',1000000,'cash'),('b1','B','IURAN','MASUK','KAS',7,'cash');`);
await assert.rejects(db.exec(PASANG), /SQL 23 atau 52/); await db.exec('ROLLBACK');
await db.exec(`${HELPER}GRANT USAGE ON SCHEMA danawarga_rls TO anon, authenticated; GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA danawarga_rls TO anon, authenticated;
  CREATE TABLE danawarga_private.komunitas_nonaktif(tenant_id text);`);
for (let i = 0; i < 2; i += 1) assert.deepEqual(Object.values((await db.exec(PASANG)).at(-1).rows[0]), [1, 3, 5, 1, false]);

const uang = async () => JSON.stringify([(await db.query('SELECT * FROM funds ORDER BY 2,1')).rows, (await db.query('SELECT * FROM loans ORDER BY 1')).rows, (await db.query('SELECT * FROM transaksi ORDER BY id')).rows]);
const sebagai = async (akun, t, p) => {
  await db.query("SELECT set_config('request.jwt.claims', $1, false)", [JSON.stringify(akun ? { role: 'authenticated', app_metadata: { account_id: akun } } : { role: 'anon' })]);
  await db.exec(`SET ROLE ${akun ? 'authenticated' : 'anon'}`);
  try { return await satu(t, p); } finally { await db.exec('RESET ROLE'); }
};
const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const lihat = (a = 'ben', t = 'A') => sebagai(a, 'SELECT dw_kas_lihat($1)', [t]);
const hitung = (n, tunai, bank, tl = null, bl = null, a = 'ben') => sebagai(a, 'SELECT dw_kas_hitung($1,$2,$3,$4,$5,$6)', ['A', id(n), tunai, bank, tl, bl]);
const pindah = (n, arah, jumlah, a = 'ben', tgl = '2026-01-02') => sebagai(a, 'SELECT dw_kas_pindah($1,$2,$3,$4,$5)', ['A', id(n), arah, jumlah, tgl]);
const batal = (n, a = 'ben') => sebagai(a, 'SELECT dw_kas_pindah_batal($1,$2)', ['A', id(n)]);
const tandai = (txn, tempat, a = 'ben') => sebagai(a, 'SELECT dw_kas_tandai($1,$2,$3)', ['A', txn, tempat]);
const posisi = async () => { const h = await lihat(); return [h.tunai, h.bank, h.belum.length]; };
const tx = (n, jt, arah, jml, x = {}) => db.query('INSERT INTO transaksi(id,tenant_id,jenis_txn,jenis,dana,jumlah,metode,keterangan,loan_id,metadata,created_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)',
  [n, x.t || 'A', jt, arah, 'KAS', jml, x.metode || 'reguler', x.ket || '', x.loan || null, JSON.stringify(x.meta || {}), x.at || '2026-12-29T03:00:00Z']);

// ── Mati sejak awal, dan hanya pengurus komunitas itu ──
await assert.rejects(lihat(null), /permission denied/);
await assert.rejects(sebagai('adm', 'SELECT count(*) FROM danawarga_private.kas_hitung'), /permission denied/);
assert.equal((await lihat()).alasan, 'mati');
await db.exec("UPDATE settings SET kas_tunai_aktif = true");
for (const a of ['budi', 'btt']) {
  assert.equal((await lihat(a)).alasan, 'ditolak');
  assert.equal((await hitung(90, 1, 1, null, null, a)).alasan, 'ditolak');
  assert.equal((await pindah(90, 'tarik', 1, a)).alasan, 'ditolak');
  assert.equal((await batal(90, a)).alasan, 'ditolak');
  assert.equal((await tandai('lama', 'bank', a)).alasan, 'ditolak');
}
await db.exec("INSERT INTO danawarga_private.komunitas_nonaktif VALUES ('A')");
assert.equal((await lihat()).alasan, 'mati');
await db.exec('DELETE FROM danawarga_private.komunitas_nonaktif');

// ── Isi awal ──
assert.deepEqual(await lihat(), { ok: true, siap: false });
assert.equal((await pindah(1, 'tarik', 1)).alasan, 'belum_awal');
for (const [t, b] of [[-1, 0], [0, -1], [1.5, 0], [null, 0], [2e12, 0]]) assert.equal((await hitung(1, t, b)).alasan, 'tidak_sah');
let saldo = await uang();
assert.equal((await hitung(1, 300000, 700000)).ok, true);
assert.equal((await hitung(1, 9, 9)).ok, true, 'ditekan ulang tidak menambah');
assert.deepEqual(await posisi(), [300000, 700000, 0], 'transaksi lama tidak ikut terhitung lagi');

// ── Setiap sumber ke tempat yang benar ──
await tx('t1', 'IURAN', 'MASUK', 1000, { metode: 'cash' });
await tx('t2', 'IURAN', 'MASUK', 2000, { metode: 'transfer', at: '2020-01-01T00:00:00Z' }); // jam HP mundur tetap terhitung
assert.deepEqual(await posisi(), [301000, 702000, 0]);
await tx('t3', 'IURAN', 'MASUK', 4000, { meta: { posted_via: 'finalize_iuran_transfer_report', source_report_id: 'r1' } });
await tx('t4', 'IURAN', 'MASUK', 8000, { meta: { dawisCollection: { paymentMethod: 'cash' } } });
await tx('t5', 'IURAN', 'MASUK', 16000, { meta: { dawisCollection: { paymentMethod: 'qris' } } });
assert.deepEqual(await posisi(), [309000, 722000, 0]);
await tx('t6', 'PENGELUARAN', 'KELUAR', 100000, { loan: 'L1', meta: { posted_via: 'disburse_loan' } });
await tx('t7', 'PENGELUARAN', 'KELUAR', 9000, { loan: 'L2', meta: { posted_via: 'disburse_loan' } });
await tx('t8', 'PENARIKAN', 'KELUAR', 50000, { meta: { withdrawal_id: 'W1' } });
await tx('t9', 'LAIN_LAIN', 'MASUK', 500, { meta: { payment_method: 'cash' } });
assert.deepEqual(await posisi(), [250500, 622000, 0]);
await tx('t10', 'TRANSFER_ANTAR_DANA', 'KELUAR', 5000); await tx('t11', 'SALDO_AWAL', 'MASUK', 5000); await tx('t12', 'PENYESUAIAN_REKONSILIASI', 'KELUAR', 5000);
await tx('t13', 'PENGELUARAN', 'KELUAR', 15000, { metode: 'transfer', meta: { kas_tempat: 'sudah' } });
await tx('t14', 'IURAN', 'MASUK', 99, { t: 'B', metode: 'cash' });
assert.deepEqual(await posisi(), [250500, 622000, 0], 'pindah dompet, saldo awal, penyesuaian, dan selisih tidak menggerakkan uang');

// ── Yang belum jelas tidak ditebak ──
await tx('t15', 'PENGELUARAN', 'KELUAR', 20000, { meta: { arisan: {} } });
assert.deepEqual(await posisi(), [250500, 622000, 1]);
assert.equal((await lihat()).belum[0].id, 't15');
assert.equal((await tandai('t15', 'dompet')).alasan, 'tidak_sah');
for (const t of ['lama', 't10', 't14', 'x']) assert.equal((await tandai(t, 'bank')).alasan, 'hilang', t);
assert.equal((await tandai('t15', 'tunai')).ok, true);
assert.deepEqual(await posisi(), [230500, 622000, 0]);
await tandai('t1', 'bank'); assert.deepEqual(await posisi(), [229500, 623000, 0]);
await tandai('t1', 'tunai'); assert.deepEqual(await posisi(), [230500, 622000, 0]);

// ── Pindah uang ──
saldo = await uang();
assert.equal((await pindah(10, 'tarik', 100000)).ok, true);
assert.equal((await pindah(10, 'tarik', 100000)).ok, true);
assert.deepEqual(await posisi(), [330500, 522000, 0], 'ditekan dua kali tercatat sekali');
assert.deepEqual([(await pindah(11, 'setor', 330501)).alasan, (await pindah(11, 'tarik', 522001)).ada], ['kurang', 522000]);
for (const [a, j, d] of [['x', 1, '2026-01-01'], ['tarik', 0, '2026-01-01'], ['tarik', 1.5, '2026-01-01'], ['tarik', 1, '2999-01-01']]) assert.equal((await pindah(12, a, j, 'ben', d)).alasan, 'tidak_sah');
assert.equal((await pindah(13, 'setor', 30500, 'adm')).ok, true);
assert.deepEqual(await posisi(), [300000, 552500, 0]);
assert.equal((await batal(13)).ok, true); assert.equal((await batal(13)).ok, true);
assert.deepEqual(await posisi(), [330500, 522000, 0]);
const r = (await lihat()).riwayat;
assert.equal(r.filter(x => x.tempat === 'pindah').length, 1);
assert.ok(r.every(x => x.id !== 't10' && x.id !== 't13'));

// ── Tidak boleh minus ──
const tolak = (n, jt, jml, x) => assert.rejects(tx(n, jt, 'KELUAR', jml, x), e => e.code === '42501' && e.hint === 'kunci_uang' && /tolak:kas_kurang$/.test(e.detail) && /Pindah uang/.test(e.message));
await assert.rejects(tx('m1', 'PENGELUARAN', 'KELUAR', 750000, { metode: 'cash' }), /Uang tunai tercatat hanya Rp 330\.500, tidak cukup untuk Rp 750\.000/);
await tolak('m1', 'PENGELUARAN', 330501, { metode: 'cash' });
await tolak('m1', 'PENGELUARAN', 522001, { meta: { payment_method: 'transfer' } });
await tolak('m1', 'PENARIKAN', 330501, { meta: { withdrawal_id: 'W1' } });
await tolak('m1', 'PENGELUARAN', 522001, { loan: 'L1', meta: { posted_via: 'disburse_loan' } });
await assert.rejects(db.exec(`INSERT INTO transaksi(id,tenant_id,jenis_txn,jenis,dana,jumlah,metode) VALUES ('m1','A','PENGELUARAN','KELUAR','KAS',200000,'cash'),('m2','A','PENGELUARAN','KELUAR','KAS',200000,'cash')`), /tidak cukup/);
assert.deepEqual(await posisi(), [330500, 522000, 0], 'yang ditolak tidak meninggalkan jejak');
await tx('m3', 'PENGELUARAN', 'KELUAR', 330500, { metode: 'cash' }); // pas habis boleh
assert.deepEqual(await posisi(), [0, 522000, 0]);
assert.equal((await batal(10)).alasan, 'kurang', 'tarikan yang sudah dipakai tidak bisa dibatalkan');
assert.equal((await tandai('t1', 'bank')).alasan, 'kurang');
await db.exec("DELETE FROM transaksi WHERE id = 'm3'");
await tx('m4', 'PENGELUARAN', 'KELUAR', 900000); assert.equal((await tandai('m4', 'tunai')).alasan, 'kurang'); assert.equal((await tandai('m4', 'bank')).alasan, 'kurang');
await db.exec("DELETE FROM transaksi WHERE id = 'm4'");
// Jasa admin dipotong saat cair: yang diserahkan 330.000 dari pinjaman 340.000.
await db.exec("INSERT INTO loans VALUES ('L3','A','cash',340000,10000,true,false)");
await tolak('m5', 'PENGELUARAN', 340501, { loan: 'L3', meta: { posted_via: 'disburse_loan' } });
await tx('m5', 'PENGELUARAN', 'KELUAR', 340000, { loan: 'L3', meta: { posted_via: 'disburse_loan' } });
await tx('m6', 'LAIN_LAIN', 'MASUK', 10000, { loan: 'L3', meta: { posted_via: 'disburse_loan' } });
assert.deepEqual(await posisi(), [500, 522000, 0]);
await db.exec("DELETE FROM transaksi WHERE id IN ('m5','m6'); DELETE FROM loans WHERE id = 'L3'");
// Fitur mati, komunitas lain, dan pindah antar dompet tidak pernah ditolak.
await tx('m7', 'PENGELUARAN', 'KELUAR', 9000000, { t: 'B', metode: 'cash' });
await tx('m8', 'TRANSFER_ANTAR_DANA', 'KELUAR', 9000000, { metode: 'cash' });
await db.exec("UPDATE settings SET kas_tunai_aktif = false WHERE tenant_id = 'A'");
await tx('m9', 'PENGELUARAN', 'KELUAR', 9000000, { metode: 'cash' });
await db.exec("DELETE FROM transaksi WHERE id IN ('m7','m8','m9'); UPDATE settings SET kas_tunai_aktif = true WHERE tenant_id = 'A'");
assert.deepEqual(await posisi(), [330500, 522000, 0]);

// ── Mencocokkan ──
assert.equal((await hitung(2, 330000, 507000, 330500, 1)).alasan, 'berubah');
assert.equal((await hitung(2, 330000, 507000)).alasan, 'berubah');
assert.equal((await hitung(2, 330000, 507000, 330500, 522000)).ok, true);
assert.deepEqual(await posisi(), [330000, 507000, 0]);
const h = (await lihat()).hitung;
assert.deepEqual([h.tunai_catatan, h.bank_catatan], [330500, 522000]);
assert.equal((await batal(10)).alasan, 'hilang', 'pindah uang yang sudah ikut dihitung terkunci');
await db.query("DELETE FROM transaksi WHERE id = 't1'");
assert.deepEqual(await posisi(), [330000, 507000, 0]);
await tx('t1', 'IURAN', 'MASUK', 1000, { metode: 'cash' });
assert.equal(await uang(), saldo, 'saldo, pinjaman, dan transaksi tidak pernah ditulis');

// ── Pembatalan ──
await db.exec(sql('supabase-kas-tunai-62-rollback.sql'));
assert.equal(await satu("SELECT count(*)::int FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='danawarga_private' AND relname LIKE 'kas\\_%'"), 0);
assert.equal(await uang(), saldo);
await tx('akhir', 'PENGELUARAN', 'KELUAR', 9000000, { metode: 'cash' });
console.log('OK: kas tunai & bank SQL 62');
