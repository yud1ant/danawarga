// Uji SQL 43 di PostgreSQL dalam memori. Tidak pernah terhubung ke Supabase.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const sql = name => readFileSync(new URL(`../supabase/sql/${name}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const INSTALL = sql('supabase-reset-lintas-komunitas-43-install.sql');
const ROLLBACK = sql('supabase-reset-lintas-komunitas-43-rollback.sql');
const ambil = (isi, awal, akhir) => { const i = isi.indexOf(awal); return isi.slice(i, isi.indexOf(akhir, i) + akhir.length); };
const F14 = ambil(sql('supabase-popup-pengumuman-14-install.sql'), 'CREATE OR REPLACE FUNCTION public.dw_admin_set_password(', 'END $$;');
const F35 = ambil(sql('supabase-reset-password-admin-35-install.sql'), 'CREATE OR REPLACE FUNCTION danawarga_private.tenant_admin_list(', '$$;');
const db = new PGlite();
const q = async (t, p) => (await db.query(t, p)).rows;

// Pemeriksa password diganti versi sederhana: yang diuji di sini hanya aturan siapa boleh mereset siapa.
await db.exec(`
  CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA danawarga_private;
  CREATE TABLE accounts(id text PRIMARY KEY, username text, nama text);
  CREATE TABLE warga(id text PRIMARY KEY, tenant_id text, hp text, nama text, roles text[], aktif boolean, status text);
  CREATE TABLE memberships(id text PRIMARY KEY, account_id text, tenant_id text, warga_id text, roles text[], aktif boolean, status text);
  CREATE TABLE funds(saldo numeric); CREATE TABLE transaksi(id text);
  CREATE TABLE danawarga_private.credentials(username text PRIMARY KEY, account_id text, password_hash text, password_changed_at timestamptz, updated_at timestamptz);
  CREATE TABLE danawarga_private.login_attempts(key text PRIMARY KEY);
  CREATE FUNCTION danawarga_private.hash_password(p text, c int) RETURNS text LANGUAGE sql AS 'SELECT ''h:''||p';
  CREATE FUNCTION danawarga_private.password_weakness(p text, u text) RETURNS text LANGUAGE sql AS 'SELECT CASE WHEN p=''123456'' THEN ''lemah'' END';
  CREATE FUNCTION danawarga_private.verify_user(u text, p text, OUT ok boolean, OUT cred danawarga_private.credentials, OUT message text) LANGUAGE plpgsql AS $$
    BEGIN SELECT * INTO cred FROM danawarga_private.credentials c WHERE c.username=u; ok := cred.password_hash = 'h:'||p; END $$;
`);
await db.exec(F14.replaceAll('\n', '\r\n')); // di server tersimpan dengan CRLF
await db.exec(F35.replaceAll('\n', '\r\n'));

const orang = async (u, daftar) => {
  await db.query('INSERT INTO accounts VALUES($1,$2,$2)', [`acc_${u}`, u]);
  await db.query("INSERT INTO danawarga_private.credentials VALUES($1,$2,'h:lama-'||$1,now(),now())", [u, `acc_${u}`]);
  for (const [t, roles, aktif = true, status = 'approved', hanya = ''] of daftar) {
    if (hanya !== 'membership') await db.query('INSERT INTO warga VALUES($1,$2,$3,$3,$4,$5,$6)', [`w_${t}_${u}`, t, u, roles, aktif, status]);
    if (hanya !== 'warga') await db.query('INSERT INTO memberships VALUES($1,$2,$3,$4,$5,$6,$7)', [`m_${t}_${u}`, `acc_${u}`, t, `w_${t}_${u}`, roles, aktif, status]);
  }
};
await orang('adminA', [['A', ['admin']]]);
await orang('adminAB', [['A', ['admin']], ['B', ['admin']]]);
await orang('biasa', [['A', ['warga']]]);
await orang('bendaharaA', [['A', ['warga', 'bendahara']]]);
await orang('wargaAB', [['A', ['warga']], ['B', ['warga', 'fotografer']]]);
await orang('adminB', [['A', ['warga']], ['B', ['admin', 'warga']]]);
await orang('bendB', [['A', ['warga']], ['B', ['bendahara'], true, null, 'membership']]);
await orang('koorB', [['A', ['warga']], ['B', ['koordinator'], null, null, 'warga']]);
await orang('mantanB', [['A', ['warga']], ['B', ['admin'], false]]);
await orang('calonB', [['A', ['warga']], ['B', ['admin'], true, 'pending_join']]);
await orang('duaPengurus', [['A', ['bendahara']], ['B', ['koordinator']]]);

const reset = async (admin, target, t = 'A', pass = 'baru-kuat') =>
  (await q('SELECT dw_admin_set_password($1,$2,$3,$4,$5) r', [admin, `lama-${admin}`, t, target, pass]))[0].r;
const sandi = async u => (await q('SELECT password_hash p FROM danawarga_private.credentials WHERE username=$1', [u]))[0].p;
const pulih = u => db.query("UPDATE danawarga_private.credentials SET password_hash='h:lama-'||username WHERE username=$1", [u]);

assert.equal((await reset('adminA', 'adminB')).ok, true, 'Celah memang ada sebelum SQL 43');
await pulih('adminB');

await db.exec(INSTALL);
await db.exec(INSTALL); // aman dijalankan dua kali

for (const u of ['biasa', 'bendaharaA', 'wargaAB', 'mantanB', 'calonB']) {
  assert.equal((await reset('adminA', u)).ok, true, `${u} tetap bisa direset admin A`);
  assert.equal(await sandi(u), 'h:baru-kuat');
}
for (const u of ['adminB', 'bendB', 'koorB', 'duaPengurus']) {
  const r = await reset('adminA', u);
  assert.equal(r.ok, false, `${u} harus ditolak`);
  assert.equal(r.perlu_superadmin, true);
  assert.equal(await sandi(u), `h:lama-${u}`, 'Password tidak berubah');
}
assert.equal((await reset('adminAB', 'adminB')).ok, true, 'Admin di kedua komunitas boleh');
assert.equal((await reset('adminA', 'adminAB')).ok, false);
assert.equal((await reset('biasa', 'wargaAB')).ok, false, 'Bukan admin tetap ditolak');
assert.match((await reset('adminA', 'biasa', 'A', '123456')).error, /mudah ditebak/);
assert.equal((await reset('adminAB', 'adminAB')).ok, true, 'Akun sendiri boleh');

const daftar = async t => (await q('SELECT username FROM danawarga_private.tenant_admin_list($1) ORDER BY 1', [t])).map(r => r.username);
assert.deepEqual((await daftar('A')).sort(), ['adminA', 'adminAB', 'duaPengurus'].sort(), 'Pengurus lintas komunitas muncul di daftar superadmin');
assert.deepEqual((await daftar('B')).sort(), ['adminAB', 'adminB', 'duaPengurus'].sort());
await db.exec('SET ROLE anon');
await assert.rejects(db.query("SELECT * FROM danawarga_private.pengurus_akun('adminB')"), /permission denied/);
await db.exec('RESET ROLE');

await db.exec(ROLLBACK);
await pulih('adminB');
assert.equal((await reset('adminA', 'adminB')).ok, true, 'Rollback kembali seperti semula');
await db.exec(INSTALL);

// Fungsi di server sudah lain → berhenti tanpa mengubah apa pun.
await db.exec(ROLLBACK);
await db.exec(F14.replace('minimal 6 karakter', 'minimal 8 karakter'));
await assert.rejects(db.exec(INSTALL), /berbeda dari yang diperiksa/);
await db.exec('ROLLBACK');
assert.equal((await q("SELECT count(*)::int n FROM pg_proc WHERE proname='pengurus_akun'"))[0].n, 0);
assert.ok(!/(UPDATE|INSERT INTO|DELETE FROM)\s+(public\.)?(funds|transaksi|loans|payments|withdrawals|warga|memberships)\b/i.test(INSTALL + ROLLBACK));
console.log('SQL 43: semua uji lulus');
