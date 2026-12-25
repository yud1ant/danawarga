// Uji SQL 52 (nonaktifkan komunitas) di PostgreSQL dalam memori. Tidak pernah terhubung ke Supabase.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const sql = n => readFileSync(new URL(`../supabase/sql/supabase-nonaktifkan-komunitas-52-${n}.sql`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const INSTALL = sql('install'), ROLLBACK = sql('rollback');
const db = new PGlite();
const satu = async (t, p) => Object.values((await db.query(t, p)).rows[0])[0];
const UANG = ['transaksi', 'funds', 'loans', 'payments', 'withdrawals', 'transfer_reports', 'dawis_collections', 'loan_unlocks', 'arisan', 'settings'];

await db.exec(`
  CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA danawarga_private;
  CREATE TABLE komunitas(id text PRIMARY KEY, nama text);
  CREATE TABLE push_subscriptions(id text PRIMARY KEY, tenant_id text, aktif boolean);
  ${[...UANG, 'warga', 'memberships'].map(t => `CREATE TABLE ${t}(id text PRIMARY KEY, tenant_id text, saldo numeric, jumlah numeric);`).join('\n')}
  GRANT ALL ON ALL TABLES IN SCHEMA public TO anon;
  INSERT INTO komunitas VALUES('RT','RT'),('DEMO','Demo'),('UJI1','Uji 1'),('UJI2','Uji 2'),('LAIN','Lain');
  INSERT INTO push_subscriptions VALUES('p1','UJI1',true),('p2','RT',true);
  CREATE FUNCTION danawarga_private.superadmin_from_token(p_token text) RETURNS text LANGUAGE sql AS 'SELECT CASE WHEN p_token = ''sah'' THEN ''bos'' END';
`);
for (const t of [...UANG, 'warga', 'memberships']) for (const k of ['RT', 'UJI1', 'LAIN']) await db.query(`INSERT INTO ${t} VALUES($1,$2,100000,5000)`, [`${k}-1`, k]);

await assert.rejects(db.exec(INSTALL), /SQL 35 belum/); await db.exec('ROLLBACK');
await db.exec('CREATE TABLE danawarga_private.superadmin_audit(id bigserial PRIMARY KEY, superadmin text NOT NULL, aksi text NOT NULL, tenant_id text, target text, created_at timestamptz DEFAULT now())');
await assert.rejects(db.exec(INSTALL), /SQL 46 belum/); await db.exec('ROLLBACK');
await db.exec(`CREATE TABLE danawarga_private.kunci_uang_saklar_tenant(tenant_id text PRIMARY KEY, nyala boolean);
  INSERT INTO danawarga_private.kunci_uang_saklar_tenant VALUES('*',true),('RT',true),('DEMO',true),('LAIN',false)`);

const isi = async () => JSON.stringify(await Promise.all([...UANG, 'warga', 'memberships'].map(async t => (await db.query(`SELECT * FROM ${t} ORDER BY id`)).rows)));
const awal = await isi();
await db.exec(INSTALL); await db.exec(INSTALL);
assert.equal(await isi(), awal, 'Memasang tidak mengubah data');
assert.equal(await satu("SELECT count(*)::int FROM pg_trigger WHERE tgname='ab_komunitas_ditutup'"), 12);

// Lewat API: peran anon + klaim JWT, seperti PostgREST.
const api = async (t, p, klaim = { role: 'anon' }) => {
  await db.query("SELECT set_config('request.jwt.claims', $1, false)", [JSON.stringify(klaim)]);
  await db.exec('SET ROLE anon');
  try { return await db.query(t, p); } finally { await db.exec("RESET ROLE; SELECT set_config('request.jwt.claims', '', false)"); }
};
const rpc = async (t, p) => Object.values((await api(t, p)).rows[0])[0];
const sa = (token, ids = null, tutup = null, alasan = null) => rpc('SELECT dw_superadmin_nonaktif($1,$2,$3,$4)', [token, ids, tutup, alasan]);
const cek = ids => rpc('SELECT dw_komunitas_ditutup($1)', [ids]);
const ditolak = async (t, p) => assert.rejects(api(t, p), e => e.code === '42501' && e.hint === 'kunci_uang' && /dinonaktifkan/.test(e.message) && /tolak:komunitas_ditutup$/.test(e.detail), t);

// Hak akses dan sesi
await assert.rejects(api('SELECT * FROM danawarga_private.komunitas_nonaktif'), /permission denied/);
assert.equal((await sa('palsu', ['UJI1'], true)).unauthorized, true);
assert.equal((await sa(null)).unauthorized, true);
assert.deepEqual((await sa('sah')).dilindungi.sort(), ['DEMO', 'RT'], 'Baris * dan yang mati tidak ikut dilindungi');

// Penolakan: tidak ada yang berubah
for (const [ids, alasan, pesan] of [[['UJI1', 'RT'], '', /dilindungi/], [['UJI1', 'DEMO'], '', /dilindungi/], [['UJI1', 'ZZZ'], '', /tidak ditemukan/], [[], '', /Pilih/], [[null], '', /Pilih/], [['UJI1'], 'x'.repeat(201), /200 huruf/]]) {
  const r = await sa('sah', ids, true, alasan);
  assert.equal(r.ok, false); assert.match(r.error, pesan);
}
assert.deepEqual(await cek(['UJI1', 'RT', 'DEMO']), { ok: true, ditutup: {} });
assert.equal(await satu('SELECT count(*)::int FROM danawarga_private.superadmin_audit'), 0);

// Sebelum ditutup semua boleh
await api("UPDATE transaksi SET jumlah=5000 WHERE id='UJI1-1'");

// Tutup dua sekaligus (yang dobel dihitung sekali)
let r = await sa('sah', ['UJI1', 'UJI2', 'UJI1'], true, '  Komunitas uji coba ');
assert.equal(r.diubah, 2); assert.equal(r.ditutup.UJI1.alasan, 'Komunitas uji coba'); assert.ok(r.ditutup.UJI2.sejak);
assert.deepEqual((await cek(['UJI1', 'RT'])).ditutup, { UJI1: 'Komunitas uji coba' }, 'Hanya yang ditanyakan');
assert.deepEqual((await cek(null)).ditutup, {});
assert.equal((await sa('sah', ['UJI1'], true, 'lain')).diubah, 0, 'Sudah tertutup: alasan lama tetap');
assert.equal(await satu("SELECT count(*)::int FROM danawarga_private.superadmin_audit WHERE aksi='nonaktifkan_komunitas'"), 2);
assert.equal(await satu("SELECT aktif FROM push_subscriptions WHERE id='p1'"), false);
assert.equal(await satu("SELECT aktif FROM push_subscriptions WHERE id='p2'"), true, 'Notifikasi komunitas lain tetap');

// Pencatatan ditolak di komunitas tertutup, jalan di komunitas lain
for (const t of UANG) {
  await ditolak(`INSERT INTO ${t} VALUES('b','UJI1',1,1)`);
  await ditolak(`UPDATE ${t} SET jumlah=1 WHERE id='UJI1-1'`);
  await ditolak(`DELETE FROM ${t} WHERE id='UJI1-1'`);
  await ditolak(`UPDATE ${t} SET tenant_id='UJI1' WHERE id='LAIN-1'`);
  await api(`INSERT INTO ${t} VALUES('RT-2','RT',1,1)`);
  await api(`UPDATE ${t} SET jumlah=2 WHERE id='RT-2'`);
  await api(`DELETE FROM ${t} WHERE id='RT-2'`);
}
await ditolak("INSERT INTO transaksi VALUES('c1','RT',1,1),('c2','UJI1',1,1)");
for (const t of ['warga', 'memberships']) {
  await ditolak(`INSERT INTO ${t} VALUES('b','UJI1',1,1)`);
  await api(`UPDATE ${t} SET jumlah=5000 WHERE id IN ('UJI1-1','RT-1')`);
  await api(`INSERT INTO ${t} VALUES('UJI1-1','UJI1',100000,5000) ON CONFLICT(id) DO UPDATE SET jumlah=EXCLUDED.jumlah`);
}
// Fungsi server dan SQL Editor tidak diperiksa
await api("UPDATE transaksi SET jumlah=5000 WHERE id='UJI1-1'", [], { role: 'service_role' });
await db.exec("UPDATE transaksi SET jumlah=5000 WHERE id='UJI1-1'");
assert.equal(await isi(), awal, 'Saldo dan transaksi semua komunitas tetap');

// Pasang ulang tidak membuka yang ditutup; aktifkan lagi
await db.exec(INSTALL);
assert.deepEqual(Object.keys((await cek(['UJI1', 'UJI2'])).ditutup).sort(), ['UJI1', 'UJI2']);
r = await sa('sah', ['UJI1', 'LAIN'], false);
assert.equal(r.diubah, 1); assert.deepEqual(Object.keys(r.ditutup), ['UJI2']);
await api("UPDATE transaksi SET jumlah=5000 WHERE id='UJI1-1'");
assert.equal(await satu("SELECT count(*)::int FROM danawarga_private.superadmin_audit WHERE aksi='aktifkan_komunitas' AND tenant_id='UJI1'"), 1);

await db.exec(ROLLBACK); await db.exec(ROLLBACK);
await api("UPDATE transaksi SET jumlah=5000 WHERE id='UJI1-1'");
assert.equal(await satu("SELECT count(*)::int FROM pg_trigger WHERE tgname='ab_komunitas_ditutup'"), 0);
assert.equal(await isi(), awal);
console.log('OK: SQL 52 nonaktifkan komunitas');
