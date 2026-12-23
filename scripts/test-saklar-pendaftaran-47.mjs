// Uji SQL 47 (saklar pendaftaran) di PostgreSQL dalam memori. Tidak pernah terhubung ke Supabase.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const sql = name => readFileSync(new URL(`../supabase/sql/${name}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const ambil = (isi, awal, akhir) => { const i = isi.indexOf(awal); assert.ok(i >= 0, awal); return isi.slice(i, isi.indexOf(akhir, i) + akhir.length); };
const INSTALL = sql('supabase-saklar-pendaftaran-47-install.sql');
const ROLLBACK = sql('supabase-saklar-pendaftaran-47-rollback.sql');
// Fungsi pendaftaran asli (bisa diganti file lain lewat argumen, untuk mencoba versi yang sedang terpasang).
const DAFTAR = ambil(sql(process.argv[2] || 'supabase-keamanan-tahap2c-24-install.sql'), 'CREATE OR REPLACE FUNCTION public.dw_register_community(', 'END $$;');
const s24 = sql('supabase-keamanan-tahap2c-24-install.sql');

const db = new PGlite();
const satu = async (t, p) => Object.values((await db.query(t, p)).rows[0])[0];
await db.exec(`
  CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA danawarga_private;
  CREATE TABLE komunitas(id text PRIMARY KEY, nama text, created_by_account_id text, created_at timestamptz DEFAULT now());
  CREATE TABLE settings(tenant_id text PRIMARY KEY, nama_komunitas text, jenis_iuran jsonb);
  CREATE TABLE accounts(id text PRIMARY KEY, username text UNIQUE, nama text, no_hp text);
  CREATE TABLE warga(id text PRIMARY KEY, tenant_id text, account_id text, nama text, hp text, roles text[], aktif boolean, status text, iuran jsonb);
  CREATE TABLE memberships(id text PRIMARY KEY, account_id text, tenant_id text, warga_id text, roles text[], status text, aktif boolean, joined_at timestamptz);
  CREATE TABLE admin_notifs(id text PRIMARY KEY, judul text, waktu timestamptz, tenant_id text);
  CREATE TABLE funds(id text, tenant_id text, nama text, saldo numeric, UNIQUE(tenant_id, id));
  INSERT INTO komunitas(id, nama, created_at) VALUES('LAMA', 'Komunitas Lama', now() - interval '1 year');
  INSERT INTO funds VALUES('SP', 'LAMA', 'SP', 1250000);
  CREATE TABLE danawarga_private.credentials(username text PRIMARY KEY, account_id text, password_hash text, password_changed_at timestamptz);
  CREATE FUNCTION danawarga_private.hash_password(p text, c int) RETURNS text LANGUAGE sql AS 'SELECT ''h:''||p';
  CREATE FUNCTION danawarga_private.password_weakness(p text, u text) RETURNS text LANGUAGE sql AS 'SELECT NULL::text';
  CREATE FUNCTION danawarga_private.find_credential(u text) RETURNS danawarga_private.credentials LANGUAGE sql AS 'SELECT * FROM danawarga_private.credentials WHERE username = u';
  CREATE FUNCTION danawarga_private.superadmin_from_token(p_token text) RETURNS text LANGUAGE sql AS 'SELECT CASE WHEN p_token = ''sah'' THEN ''bos'' END';
`);
await assert.rejects(db.exec(INSTALL), /SQL 35 belum/); await db.exec('ROLLBACK');
await db.exec(ambil(sql('supabase-reset-password-admin-35-install.sql'), 'CREATE TABLE IF NOT EXISTS danawarga_private.superadmin_audit', ');'));
await assert.rejects(db.exec(INSTALL), /dw_register_community tidak ditemukan/); await db.exec('ROLLBACK');
await db.exec(ambil(s24, 'CREATE OR REPLACE FUNCTION danawarga_private.reg_uid()', '$$;') + ambil(s24, 'CREATE OR REPLACE FUNCTION danawarga_private.reg_fail(', '$$;') + DAFTAR);
await db.exec('REVOKE ALL ON FUNCTION dw_register_community FROM PUBLIC; GRANT EXECUTE ON FUNCTION dw_register_community TO anon, authenticated');

const DEF = "SELECT pg_get_functiondef('public.dw_register_community'::regproc)";
const HAK = "SELECT proacl::text FROM pg_proc WHERE proname = 'dw_register_community'";
const defAsli = await satu(DEF), hakAsli = await satu(HAK);
const anon = async (t, p) => { await db.exec('SET ROLE anon'); try { return await satu(t, p); } finally { await db.exec('RESET ROLE'); } };
let n = 0;
const daftar = () => anon("SELECT dw_register_community($1, '{}', 'Admin Tes', $2, '', 'rahasia-kuat', false)", [`Komunitas ${++n}`, `admin${n}`]);
const info = () => anon('SELECT dw_pendaftaran_info()');
const saklar = (token, dibuka = null, pesan = null) => anon('SELECT dw_superadmin_pendaftaran($1, $2, $3)', [token, dibuka, pesan]);
const jumlah = () => satu('SELECT count(*)::int FROM komunitas');
const catatan = () => satu('SELECT count(*)::int FROM danawarga_private.superadmin_audit');

// Fungsi yang isinya tidak dikenal: dibatalkan, tidak ada yang terpasang.
await db.exec(DAFTAR.replace('Nama komunitas wajib diisi', 'Nama wajib'));
await assert.rejects(db.exec(INSTALL), /berbeda dari yang dikenal/); await db.exec('ROLLBACK');
assert.equal(await satu("SELECT to_regclass('danawarga_private.saklar_pendaftaran')"), null);
await db.exec(DAFTAR);

// Posisi awal dibuka; hak akses dan sisa isi fungsi tidak berubah.
await db.exec(INSTALL);
assert.equal(await satu(HAK), hakAsli);
assert.equal((await satu(DEF)).split('\n').filter(x => !x.includes('SQL 47')).join('\n'), defAsli);
assert.deepEqual(await info(), { ok: true, dibuka: true, pesan: '' });
assert.equal((await daftar()).ok, true);
assert.equal(await jumlah(), 2);

// Tanpa sesi superadmin: tidak bisa melihat atau mengubah, tabelnya pun tertutup.
for (const t of [null, '', 'palsu']) assert.equal((await saklar(t, false, 'x')).unauthorized, true);
await assert.rejects(anon('SELECT dibuka FROM danawarga_private.saklar_pendaftaran'), /permission denied/);
await assert.rejects(anon('UPDATE danawarga_private.saklar_pendaftaran SET dibuka = false RETURNING 1'), /permission denied/);
assert.equal((await info()).dibuka, true);
assert.equal(await catatan(), 0);

// Ditutup: server menolak dan tidak ada apa pun yang tertulis.
const tutup = await saklar('sah', false, '  Dibuka lagi 5 Januari.  ');
assert.equal(tutup.dibuka, false); assert.equal(tutup.pesan, 'Dibuka lagi 5 Januari.'); assert.ok(tutup.diubah_at);
assert.deepEqual(await info(), { ok: true, dibuka: false, pesan: 'Dibuka lagi 5 Januari.' });
const akun = await satu('SELECT count(*)::int FROM accounts');
assert.deepEqual(await daftar(), { ok: false, code: 'ditutup', error: 'Dibuka lagi 5 Januari.' });
assert.equal(await jumlah(), 2); assert.equal(await satu('SELECT count(*)::int FROM accounts'), akun);

// Lihat saja / simpan yang sama tidak menambah catatan; pesan kosong memakai kalimat bawaan.
await saklar('sah'); await saklar('sah', false, 'Dibuka lagi 5 Januari.');
assert.equal(await catatan(), 1);
await saklar('sah', false, '');
assert.match((await daftar()).error, /ditutup sementara/);
assert.equal((await saklar('sah', true, 'a'.repeat(201))).ok, false);
assert.equal((await info()).dibuka, false);

// Dijalankan ulang: posisi saklar tetap, pemeriksaan tidak dobel.
await db.exec(INSTALL);
assert.equal((await info()).dibuka, false);
assert.equal((await satu(DEF)).split('-- SQL 47').length, 2);

// Dibuka lagi.
await saklar('sah', true, '');
assert.equal((await daftar()).ok, true);
assert.deepEqual((await db.query('SELECT superadmin, aksi, target FROM danawarga_private.superadmin_audit ORDER BY id')).rows.map(r => [r.superadmin, r.aksi, r.target]),
  [['bos', 'tutup_pendaftaran', 'Dibuka lagi 5 Januari.'], ['bos', 'tutup_pendaftaran', null], ['bos', 'buka_pendaftaran', null]]);

// Rollback mengembalikan fungsi persis seperti semula, walau saklar sedang ditutup.
await saklar('sah', false, '');
await db.exec(ROLLBACK);
assert.equal(await satu(DEF), defAsli); assert.equal(await satu(HAK), hakAsli);
assert.equal((await daftar()).ok, true);
assert.equal(Number(await satu("SELECT saldo FROM funds WHERE tenant_id = 'LAMA'")), 1250000);

console.log('OK: saklar pendaftaran SQL 47');
