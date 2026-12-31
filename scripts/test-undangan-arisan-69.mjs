// Uji SQL 69 (link undangan arisan & penyambung nama lama) di PostgreSQL dalam memori. Tidak pernah terhubung ke Supabase.
// Yang terpenting: saldo dan transaksi tidak tersentuh, peserta hanya bertambah lewat persetujuan, akun orang lain tidak bisa diambil alih.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const sql = n => readFileSync(new URL(`../supabase/sql/${n}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const potong = (s, awal, akhir) => s.slice(s.indexOf(awal), s.indexOf(akhir, s.indexOf(awal)) + akhir.length);
const PASANG = sql('supabase-undangan-arisan-69-install.sql');
const s23 = sql('supabase-keamanan-tahap2a-23-install.sql'), s24 = sql('supabase-keamanan-tahap2c-24-install.sql'), s46 = sql('supabase-kunci-tabel-uang-46-install.sql');
const HELPER = s23.slice(s23.indexOf('CREATE SCHEMA IF NOT EXISTS danawarga_rls;'), s23.indexOf('GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA danawarga_rls'));
const db = new PGlite();
const satu = async (t, p) => Object.values((await db.query(t, p)).rows[0])[0];
await db.exec(`
  CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA danawarga_private;
  CREATE TABLE accounts(id text PRIMARY KEY, username text UNIQUE, nama text);
  CREATE TABLE warga(id text PRIMARY KEY, tenant_id text, account_id text REFERENCES accounts(id), parent_id text, nama text, hp text NOT NULL, hp2 text DEFAULT '', password text,
    roles text[] DEFAULT '{warga}', aktif boolean DEFAULT true, status text DEFAULT 'approved', is_sub_account boolean DEFAULT false, source text, custom_values jsonb DEFAULT '{}', UNIQUE(tenant_id, hp));
  CREATE TABLE memberships(id text PRIMARY KEY, account_id text REFERENCES accounts(id), tenant_id text, warga_id text REFERENCES warga(id) ON DELETE SET NULL,
    roles text[] DEFAULT '{warga}', status text DEFAULT 'approved', aktif boolean DEFAULT true, UNIQUE(account_id, tenant_id));
  CREATE TABLE arisan(id text PRIMARY KEY, tenant_id text, nama text, status text DEFAULT 'RECRUITING', participants jsonb DEFAULT '[]', history jsonb DEFAULT '[]', current_round integer DEFAULT 1, updated_at timestamptz DEFAULT now());
  CREATE TABLE funds(id text, tenant_id text, saldo numeric);
  CREATE TABLE transaksi(id text, tenant_id text, warga_id text REFERENCES warga(id), jumlah numeric);
  CREATE TABLE loans(warga_id text); CREATE TABLE payments(warga_id text); CREATE TABLE withdrawals(warga_id text); CREATE TABLE transfer_reports(warga_id text);
  CREATE TABLE admin_notifs(id text, judul text, waktu timestamptz, tenant_id text);
  CREATE TABLE danawarga_private.komunitas_nonaktif(tenant_id text);
  CREATE TYPE danawarga_private.kred AS (username text, account_id text);
  CREATE FUNCTION danawarga_private.verify_user(p_username text, p_password text, OUT ok boolean, OUT message text, OUT cred danawarga_private.kred) LANGUAGE plpgsql AS $$
  BEGIN ok := p_password = 'rahasia-' || p_username; message := ''; cred := (p_username, NULL)::danawarga_private.kred; END $$;`);
await assert.rejects(db.exec(PASANG), /SQL 23, 24, atau 52/); await db.exec('ROLLBACK');
await db.exec(`${HELPER}GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA danawarga_rls TO anon, authenticated, service_role;`);
await db.exec(potong(s24, 'CREATE OR REPLACE FUNCTION danawarga_private.reg_uid()', "IF account_id IS NULL THEN msg := 'Akun tidak ditemukan.'; END IF;\nEND $$;"));
// Penjaga tabel uang yang sebenarnya (SQL 46), dinyalakan: persetujuan admin harus tetap lolos.
await db.exec(`CREATE FUNCTION danawarga_private.kunci_uang_nyala(p text) RETURNS boolean LANGUAGE sql AS 'SELECT p = ''A''';`);
for (const [mulai, akhir] of [['CREATE OR REPLACE FUNCTION danawarga_private.kunci_uang_aktif', '$$;'], ['CREATE OR REPLACE FUNCTION danawarga_private.kunci_uang_nilai', 'END $$;'], ['CREATE OR REPLACE FUNCTION danawarga_private.kunci_uang()', 'END $$;']]) {
  const f = potong(s46, mulai, akhir); assert.ok(f.startsWith(mulai), mulai); await db.exec(`SET check_function_bodies = off; ${f}`);
}
const ubahKolom = potong(s23, 'CREATE OR REPLACE FUNCTION danawarga_private.fase_b_changed_cols', '$$;'); await db.exec(ubahKolom);
for (const t of ['warga', 'memberships']) await db.exec(`CREATE TRIGGER k BEFORE UPDATE OR DELETE ON ${t} FOR EACH ROW EXECUTE FUNCTION danawarga_private.kunci_uang();`);

const orang = async (id, nama, { t = 'A', akun = `ac-${id}`, status = 'approved', aktif = status === 'approved', roles = '{warga}', cv = {}, hp = `u-${id}` } = {}) => {
  await db.query('INSERT INTO accounts VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [akun, hp, nama]);
  await db.query('INSERT INTO warga(id,tenant_id,account_id,nama,hp,hp2,password,roles,status,aktif,custom_values) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)', [id, t, akun, nama, hp, '08' + id, 'x', roles, status, aktif, JSON.stringify(cv)]);
  await db.query('INSERT INTO memberships VALUES ($1,$2,$3,$4,$5,$6,$7)', [`m-${id}`, akun, t, id, roles, status, aktif]);
};
await orang('sri', 'Bu Sri', { roles: '{warga,admin}' }); await orang('ben', 'Bendahara', { roles: '{warga,bendahara}' });
await orang('ang', 'Rina'); await orang('luar', 'Admin B', { t: 'B', roles: '{admin}' });
await orang('lama', 'Bu Ani', { cv: { tanpa_aplikasi: true, blok: 'C' } }); await orang('lama2', 'Bu Tuti', { cv: { tanpa_aplikasi: true } });
await orang('baru', 'Ani Suryani', { status: 'pending_join', cv: { blok: '', hobi: 'masak' } });
await db.exec(`INSERT INTO funds VALUES ('F','A',500000); INSERT INTO transaksi VALUES ('t1','A','lama',50000);
  INSERT INTO arisan(id,tenant_id,nama,participants) VALUES ('X','A','PKK Melati','[{"warga_id":"lama","status":"ACCEPTED","slots":2},{"warga_id":"ang","status":"INVITED","slots":1}]'),('Y','B','Lain','[]');`);
const uang = async () => JSON.stringify([(await db.query('SELECT * FROM funds')).rows, (await db.query('SELECT * FROM transaksi ORDER BY id')).rows]);
const awal = await uang();
for (let i = 0; i < 2; i += 1) assert.deepEqual(Object.values((await db.exec(PASANG)).at(-1).rows[0]), [5, true]);

const sebagai = async (akun, t, p) => {
  await db.query("SELECT set_config('request.jwt.claims', $1, false)", [JSON.stringify(akun ? { role: 'authenticated', app_metadata: { account_id: akun } } : { role: 'anon' })]);
  await db.exec(`SET ROLE ${akun ? 'authenticated' : 'anon'}`);
  try { return await satu(t, p); } finally { await db.exec('RESET ROLE'); await db.query("SELECT set_config('request.jwt.claims', '', false)"); }
};
const info = (akun, { t = 'A', ref = 'sri', a = 'X' } = {}) => sebagai(akun, 'SELECT dw_arisan_undangan($1,$2,$3)', [t, ref, a]);
const ikut = (akun, { user = null, pass = null, ref = 'sri', a = 'X' } = {}) => sebagai(akun, 'SELECT dw_arisan_ikut($1,$2,$3,$4,$5)', ['A', ref, a, user, pass]);
const minat = akun => sebagai(akun, 'SELECT dw_arisan_minat($1)', ['A']);
const putus = (akun, orangnya, ya = true) => sebagai(akun, 'SELECT dw_arisan_putus($1,$2,$3,$4)', ['A', 'X', orangnya, ya]);
const sambung = (akun, b, l) => sebagai(akun, 'SELECT dw_warga_sambung($1,$2,$3)', ['A', b, l]);
const peserta = async () => (await satu("SELECT participants FROM arisan WHERE id='X'")).filter(p => p.status === 'ACCEPTED').map(p => p.warga_id);

// ── Halaman undangan ──
assert.deepEqual(await info(null), { ok: true, arisan: 'PKK Melati', pengundang: 'Bu Sri', dikocok: false, saya: '' });
for (const x of [{ ref: 'baru' }, { ref: 'hantu' }, { a: 'Y' }, { t: 'B' }]) assert.equal((await info(null, x)).ok, false, JSON.stringify(x));
await assert.rejects(sebagai('ac-sri', 'SELECT count(*) FROM danawarga_private.arisan_minat'), /permission denied/);

// ── Ikut Arisan ──
assert.equal((await ikut(null)).alasan, 'password');
assert.equal((await ikut(null, { user: 'u-baru', pass: 'salah' })).alasan, 'password');
assert.equal((await ikut('ac-luar')).alasan, 'belum_anggota');
assert.equal((await ikut(null, { user: 'u-baru', pass: 'rahasia-u-baru' })).hasil, 'menunggu');
assert.equal(await satu('SELECT count(*)::int FROM admin_notifs'), 0, 'pendaftar baru sudah diberitahukan oleh dw_join');
for (let i = 0; i < 2; i += 1) assert.equal((await ikut('ac-ang')).hasil, 'menunggu');
assert.equal(await satu('SELECT count(*)::int FROM admin_notifs'), 1);
assert.equal((await info('ac-ang')).saya, 'menunggu');
assert.deepEqual(await peserta(), ['lama'], 'belum jadi peserta sebelum disetujui');

// ── Izin pengurus ──
for (const a of [null, 'ac-ang', 'ac-luar', 'ac-baru']) for (const f of [() => minat(a), () => putus(a, 'ac-ang'), () => sambung(a, 'baru', 'lama')]) {
  await f().then(h => assert.equal(h.alasan, 'ditolak'), e => assert.match(e.message, /permission denied/));
}
assert.equal((await sambung('ac-ben', 'baru', 'lama')).alasan, 'ditolak', 'hanya admin yang menyambung akun');
assert.deepEqual((await minat('ac-ben')).minat.map(m => [m.nama, m.anggota]), [['Ani Suryani', false], ['Rina', true]]);

// ── Setujui ──
assert.equal((await putus('ac-sri', 'ac-baru')).alasan, 'belum_anggota');
const p = await putus('ac-sri', 'ac-ang');
assert.equal(p.participants.length, 2, 'undangan lama dijawab, tidak ditulis dua kali');
assert.deepEqual(await peserta(), ['lama', 'ang']);
assert.equal((await putus('ac-sri', 'ac-ang')).alasan, 'hilang');

// ── Orang yang sama ──
await db.exec("INSERT INTO transaksi VALUES ('tb','A','baru',1)");
assert.equal((await sambung('ac-sri', 'baru', 'lama')).alasan, 'ada_catatan');
await db.exec("DELETE FROM transaksi WHERE id='tb'");
for (const l of ['ang', 'sri', 'luar', 'baru', 'hantu']) assert.equal((await sambung('ac-sri', 'baru', l)).alasan, 'bukan_nama_lama', l);
assert.equal((await sambung('ac-sri', 'ang', 'lama')).alasan, 'bukan_pendaftar');
await db.exec("UPDATE memberships SET roles='{warga,bendahara}' WHERE id='m-lama'");
assert.equal((await sambung('ac-sri', 'baru', 'lama')).alasan, 'pengurus');
await db.exec("UPDATE memberships SET roles='{warga,koordinator}' WHERE id='m-lama'");
for (let i = 0; i < 2; i += 1) {
  const h = await sambung('ac-sri', 'baru', 'lama');
  assert.deepEqual([h.ok, h.warga.id, h.warga.nama, h.warga.hp, h.warga.hp2, h.warga.account_id, 'password' in h.warga], [true, 'lama', 'Bu Ani', 'u-baru', '08baru', 'ac-baru', false]);
  assert.deepEqual(h.warga.custom_values, { blok: 'C', hobi: 'masak', tanpa_aplikasi: false });
}
assert.deepEqual((await db.query("SELECT id, warga_id, roles, status, aktif FROM memberships WHERE warga_id='lama' OR account_id='ac-lama'")).rows,
  [{ id: 'm-baru', warga_id: 'lama', roles: ['koordinator', 'warga'], status: 'approved', aktif: true }]);
assert.deepEqual((await db.query("SELECT account_id, roles, status, aktif FROM warga WHERE id='baru'")).rows, [{ account_id: null, roles: [], status: 'ditolak', aktif: false }]);
assert.deepEqual((await minat('ac-sri')).minat, [], 'nama lamanya sudah peserta, tidak diminta lagi');
assert.deepEqual(await peserta(), ['lama', 'ang'], 'peserta tidak bertambah');
assert.equal((await satu("SELECT participants FROM arisan WHERE id='X'"))[0].slots, 2);

// Nama lama yang belum jadi peserta: sesudah disambung masih bisa disetujui ikut arisan.
await orang('tut', 'Tuti', { status: 'pending_join' });
await ikut('ac-tut'); await sambung('ac-sri', 'tut', 'lama2');
assert.equal((await putus('ac-ben', 'ac-tut')).ok, true);
assert.deepEqual(await peserta(), ['lama', 'ang', 'lama2']);

// ── Tolak dan sudah dikocok ──
await orang('w5', 'Wati'); await orang('w6', 'Yuni');
await ikut('ac-w5'); await ikut('ac-w6');
assert.equal((await putus('ac-sri', 'ac-w5', false)).ok, true);
const riwayat = async h => { await db.query("UPDATE arisan SET history=$1 WHERE id='X'", [JSON.stringify(h)]); return (await info(null)).dikocok; };
assert.equal(await riwayat([{ winner_id: 'lama', source: 'buku_lama', round_no: 1 }]), false, 'giliran dari buku lama belum mengunci');
assert.equal(await riwayat([{ winner_id: 'lama', source: 'manual_offline', payout_paid: 0 }]), false);
assert.equal(await riwayat([{ winner_id: 'lama', source: 'buku_lama', payout_paid: 1000 }]), true);
assert.equal(await riwayat([{ winner_id: 'lama', round_no: 1 }]), true);
assert.equal((await ikut('ac-w5')).alasan, 'dikocok');
assert.equal((await putus('ac-sri', 'ac-w6')).alasan, 'dikocok');
assert.equal((await peserta()).length, 3);
await db.exec("UPDATE arisan SET current_round=2 WHERE id='X'");
assert.equal((await info(null)).dikocok, false, 'putaran baru membuka undangan lagi');
await db.exec("INSERT INTO danawarga_private.komunitas_nonaktif VALUES ('A')");
assert.equal((await info(null)).alasan, 'hilang');
assert.equal(await uang(), awal, 'saldo dan transaksi tidak berubah');

await db.exec(sql('supabase-undangan-arisan-69-rollback.sql'));
assert.equal(await satu("SELECT count(*)::int FROM pg_proc WHERE proname LIKE 'dw_arisan%' OR proname = 'dw_warga_sambung'"), 0);
assert.equal(await uang(), awal);
console.log('test-undangan-arisan-69: lulus');
