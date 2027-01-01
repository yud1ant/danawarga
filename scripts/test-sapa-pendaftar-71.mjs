// Uji SQL 71 (nomor WA pendaftar & catatan bingung) di PostgreSQL dalam memori. Tidak pernah terhubung ke Supabase.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const sql = n => readFileSync(new URL(`../supabase/sql/${n}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const PASANG = sql('supabase-sapa-pendaftar-71-install.sql'), BATAL = sql('supabase-sapa-pendaftar-71-rollback.sql');
const s23 = sql('supabase-keamanan-tahap2a-23-install.sql');
const db = new PGlite();
const satu = async (t, p) => Object.values((await db.query(t, p)).rows[0])[0];
await db.exec(`
  CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA danawarga_private;
  CREATE TABLE accounts(id text PRIMARY KEY, username text, no_hp text DEFAULT '');
  CREATE TABLE komunitas(id text PRIMARY KEY, nama text, admin_hp text);
  CREATE TABLE warga(id text PRIMARY KEY, tenant_id text, account_id text, parent_id text);
  CREATE TABLE memberships(id text PRIMARY KEY, account_id text, tenant_id text, warga_id text, roles text[], status text DEFAULT 'approved', aktif boolean DEFAULT true);
  CREATE TABLE funds(id text, tenant_id text, saldo numeric);
  INSERT INTO accounts(id, username) VALUES ('a1','sri'),('a2','ani'),('a3','lain');
  INSERT INTO komunitas VALUES ('A','RT A'),('B','RT B'),('D','Demo');
  INSERT INTO memberships VALUES ('m1','a1','A','w1','{admin,warga}'),('m2','a2','A','w2','{warga,bendahara}'),('m3','a3','B','w3','{admin}'),('m4','a3','D','w4','{admin}');
  INSERT INTO funds VALUES ('F','A',500000);
  CREATE TABLE danawarga_private.superadmin_audit(id bigserial, superadmin text, aksi text, tenant_id text, target text);
  CREATE TABLE danawarga_private.komunitas_dilindungi(tenant_id text PRIMARY KEY); INSERT INTO danawarga_private.komunitas_dilindungi VALUES ('D');
  CREATE FUNCTION danawarga_private.superadmin_from_token(p_token text) RETURNS text LANGUAGE sql AS 'SELECT CASE WHEN p_token = ''sah'' THEN ''bos'' END';`);
await assert.rejects(db.exec(PASANG), /SQL 23, 35, atau 52/); await db.exec('ROLLBACK');
await db.exec(s23.slice(s23.indexOf('CREATE SCHEMA IF NOT EXISTS danawarga_rls;'), s23.indexOf('GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA danawarga_rls')));
const isiAwal = async () => JSON.stringify([(await db.query('SELECT * FROM funds')).rows, (await db.query('SELECT * FROM accounts ORDER BY id')).rows, (await db.query('SELECT * FROM komunitas ORDER BY id')).rows]);
const awal = await isiAwal();
for (let i = 0; i < 2; i += 1) assert.deepEqual(Object.values((await db.exec(PASANG)).at(-1).rows[0]), [3, 2, false]);

const sebagai = async (akun, t, p) => {
  await db.query("SELECT set_config('request.jwt.claims', $1, false)", [JSON.stringify(akun ? { role: 'authenticated', app_metadata: { account_id: akun } } : { role: 'anon' })]);
  await db.exec(`SET ROLE ${akun ? 'authenticated' : 'anon'}`);
  try { return await satu(t, p); } finally { await db.exec('RESET ROLE'); }
};
const simpan = (akun, t, wa) => sebagai(akun, 'SELECT dw_kontak_pendaftar($1,$2)', [t, wa]);
const bingung = (akun, t, l, a = '') => sebagai(akun, 'SELECT dw_bingung_mulai($1,$2,$3)', [t, l, a]);
const sapa = (token, t = null, aksi = null, j = '') => sebagai(null, 'SELECT dw_superadmin_sapa($1,$2,$3,$4)', [token, t, aksi, j]);

// Hanya admin komunitas itu yang bisa menyimpan; tabelnya tidak bisa dibaca langsung.
assert.deepEqual(await simpan('a1', 'A', '6281234567890'), { ok: true });
for (const [akun, t] of [['a2', 'A'], ['a3', 'A'], ['a1', 'B']]) assert.equal((await simpan(akun, t, '6281111111111')).alasan, 'ditolak');
await assert.rejects(simpan(null, 'A', '6281111111111'), /permission denied/);
for (const wa of ['081234567890', '62812', '62812345678901234', "628123'; drop", 'abc']) assert.equal((await simpan('a1', 'A', wa)).alasan, 'nomor', wa);
for (const akun of ['a1', null]) for (const t of ['kontak_pendaftar', 'bingung_mulai']) await assert.rejects(sebagai(akun, `SELECT count(*) FROM danawarga_private.${t}`), /permission denied/);

// Catatan bingung: satu baris per langkah, membuka lagi tidak menghapus jawaban, yang dilindungi tidak dihitung.
assert.equal((await bingung('a1', 'A', 'kas')).ok, true);
assert.equal((await bingung('a1', 'A', 'kas', 'istilah')).ok, true);
assert.equal((await bingung('a1', 'A', 'kas')).ok, true);
assert.equal((await bingung('a3', 'B', 'kas', 'coba')).ok, true);
assert.equal((await bingung('a3', 'D', 'kas', 'isi')).ok, true);
assert.equal((await bingung('a2', 'A', 'kas', 'isi')).alasan, 'ditolak');
for (const [l, a] of [['pinjaman', ''], ['kas', 'lain']]) assert.equal((await bingung('a1', 'A', l, a)).alasan, 'isi');

// Superadmin.
for (const token of ['palsu', null]) { const r = await sapa(token); assert.equal(r.unauthorized, true); assert.equal(r.kontak, undefined); }
let r = await sapa('sah');
assert.deepEqual(r.kontak, { A: { wa: '6281234567890', disapa_at: null, jawaban: '' } });
assert.deepEqual(r.bingung, [{ langkah: 'kas', dibuka: 2, istilah: 1, isi: 0, coba: 1 }]);
r = await sapa('sah', 'A', 'sapa', 'belum_dibalas'); const t1 = r.kontak.A.disapa_at; assert.ok(t1);
r = await sapa('sah', 'A', 'sapa', 'bingung'); assert.equal(r.kontak.A.disapa_at, t1); assert.equal(r.kontak.A.jawaban, 'bingung');
assert.equal((await sapa('sah', 'A', 'sapa', 'ngawur')).ok, false);
assert.equal((await sapa('sah', 'A', 'ngawur')).ok, false);
assert.equal((await sapa('sah', 'B', 'hapus')).ok, false);
assert.equal((await sapa('sah', 'A', 'batal')).kontak.A.disapa_at, null);
assert.deepEqual((await sapa('sah', 'A', 'hapus')).kontak, {});
assert.equal(await satu('SELECT count(*)::int FROM danawarga_private.superadmin_audit'), 4);
assert.equal(await satu("SELECT count(*)::int FROM danawarga_private.superadmin_audit WHERE target ~ '628'"), 0, 'nomor tidak ikut tercatat di audit');

assert.deepEqual(await simpan('a1', 'A', '6281234567890'), { ok: true });
assert.deepEqual(await simpan('a1', 'A', ''), { ok: true });
assert.deepEqual((await sapa('sah')).kontak, {});
assert.equal(await isiAwal(), awal, 'saldo, akun, dan komunitas tidak berubah');
await db.exec(BATAL); await db.exec(BATAL);
assert.equal(await satu("SELECT to_regclass('danawarga_private.kontak_pendaftar') IS NULL"), true);
assert.equal(await isiAwal(), awal);
console.log('OK SQL 71: nomor WA pendaftar dan catatan bingung');
