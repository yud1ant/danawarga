// Uji SQL 50 (tamu menginap) di PostgreSQL dalam memori. Tidak pernah terhubung ke Supabase.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const sql = name => readFileSync(new URL(`../supabase/sql/${name}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const INSTALL = sql('supabase-tamu-menginap-50-install.sql');
const s23 = sql('supabase-keamanan-tahap2a-23-install.sql');
const HELPER = s23.slice(s23.indexOf('CREATE SCHEMA IF NOT EXISTS danawarga_rls;'), s23.indexOf('GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA danawarga_rls'));

const db = new PGlite();
const satu = async (t, p) => Object.values((await db.query(t, p)).rows[0])[0];
await db.exec(`
  CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA danawarga_private;
  CREATE SCHEMA cron; CREATE TABLE cron.job(jobname text PRIMARY KEY, schedule text, command text, active boolean DEFAULT true);
  CREATE FUNCTION cron.schedule(a text, b text, c text) RETURNS bigint LANGUAGE sql AS
    'INSERT INTO cron.job VALUES(a,b,c) ON CONFLICT (jobname) DO UPDATE SET schedule = excluded.schedule RETURNING 1::bigint';
  CREATE FUNCTION cron.unschedule(a text) RETURNS boolean LANGUAGE sql AS 'DELETE FROM cron.job WHERE jobname = a RETURNING true';
  CREATE TABLE komunitas(id text PRIMARY KEY, nama text);
  CREATE TABLE settings(tenant_id text PRIMARY KEY, nama_komunitas text);
  CREATE TABLE warga(id text, tenant_id text, nama text, alamat text, dawis text, aktif boolean, account_id text, parent_id text);
  CREATE TABLE memberships(account_id text, tenant_id text, warga_id text, roles text[], status text, aktif boolean);
  CREATE TABLE family_groups(id text, tenant_id text, admin_id text, anggota jsonb);
  CREATE TABLE transaksi(id text, jumlah numeric); CREATE TABLE funds(id text, saldo numeric);
  INSERT INTO transaksi VALUES('t', 1); INSERT INTO funds VALUES('f', 5);
  INSERT INTO komunitas VALUES('A','RT A'),('B','RT B');
  INSERT INTO settings VALUES('A','RT 05 Melati'),('B',NULL);
  INSERT INTO warga VALUES('w1','A','Budi','No. 12','D1',true,'ac1',NULL),('w2','A','Agus','No. 7','D2',true,'ac2',NULL),
    ('w3','A','Anak Agus','','D1',true,NULL,NULL),('wa','A','Bu Admin','','D9',true,'aca',NULL),('wk','A','Pak Koor','','D1',true,'ack',NULL),
    ('wb','A','Bendahara','','D1',true,'acb',NULL),('wn','A','Nonaktif','','D1',false,NULL,NULL),('w9','B','Admin B','','D1',true,'ac9',NULL);
  INSERT INTO family_groups VALUES('f1','A','w2','[{"id":"w2","status":"active"},{"id":"w3","status":"active"}]');
  INSERT INTO memberships VALUES('ac1','A','w1','{warga}','approved',true),('ac2','A','w2','{warga}','approved',true),('aca','A','wa','{admin,warga}','approved',true),
    ('ack','A','wk','{koordinator,warga}','approved',true),('acb','A','wb','{bendahara,warga}','approved',true),('ac9','B','w9','{admin}','approved',true),
    ('acp','A','w1','{admin}','pending_join',true);
`);
await assert.rejects(db.exec(INSTALL), /SQL 23 belum/); await db.exec('ROLLBACK');
await db.exec(HELPER + 'GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA danawarga_rls TO anon, authenticated, service_role;');
await db.exec(INSTALL); await db.exec(INSTALL);

const sebagai = async (akun, t, p) => {
  await db.query("SELECT set_config('request.jwt.claims', $1, false)", [akun ? JSON.stringify({ role: 'authenticated', app_metadata: { account_id: akun } }) : '']);
  await db.exec(`SET ROLE ${akun ? 'authenticated' : 'anon'}`);
  try { return await satu(t, p); } finally { await db.exec('RESET ROLE'); }
};
const hari = await satu("SELECT danawarga_private.tamu_hari_ini()::text");
const plus = n => new Date(Date.parse(hari) + n * 864e5).toISOString().slice(0, 10);
const isi = (x = {}) => ({ nama: ' Rudi  Hartono ', tamu_lain: ['Sri', 'Joko'], anak: 2, asal: 'Semarang', hubungan: 'Saudara', datang: hari, pulang: plus(3), hp: '0812-3456', plat: 'h 1234 ab', catatan: '', ...x });
const simpan = (akun, warga, x, id = null, tenant = 'A') => sebagai(akun, 'SELECT dw_tamu_simpan($1,$2,$3,$4)', [tenant, warga, x, id]);
const link = (akun, warga, tenant = 'A') => sebagai(akun, 'SELECT dw_tamu_link($1,$2)', [tenant, warga]);
const aksi = (akun, id, a, tenant = 'A') => sebagai(akun, 'SELECT dw_tamu_aksi($1,$2,$3)', [tenant, id, a]);
const daftar = async (akun, tenant = 'A') => (await sebagai(akun, 'SELECT dw_tamu_daftar($1)', [tenant]));
const form = kode => sebagai(null, 'SELECT dw_tamu_form($1)', [kode]);
const kirim = (kode, x) => sebagai(null, 'SELECT dw_tamu_isi($1,$2)', [kode, x]);

// Mati secara bawaan.
assert.equal((await simpan('ac1', 'w1', isi())).ok, false); assert.equal((await link('aca', 'w1')).ok, false); assert.equal((await daftar('aca')).ok, false);
await db.exec("UPDATE settings SET tamu_aktif = true");

// Tabel tertutup dan fungsi pengurus tidak bisa dipanggil tanpa login.
for (const akun of [null, 'aca']) await assert.rejects(sebagai(akun, 'SELECT count(*) FROM danawarga_private.tamu'), /permission denied/);
await assert.rejects(daftar(null), /permission denied/); await assert.rejects(simpan(null, 'w1', isi()), /permission denied/);

// Hak: tuan rumah sendiri, admin, koordinator wilayahnya. Selain itu ditolak.
const a = await simpan('ac1', 'w1', isi()); assert.equal(a.status, 'menunggu');
for (const [akun, w, t] of [['ac2', 'w1', 'A'], ['acb', 'w1', 'A'], ['ack', 'w2', 'A'], ['ack', 'w3', 'A'], ['ac9', 'w1', 'A'], ['ac1', 'w9', 'B'], ['acp', 'w1', 'A'], ['aca', 'wn', 'A'], ['aca', 'w9', 'A']]) {
  assert.equal((await simpan(akun, w, isi(), null, t)).ok, false, `simpan ${akun} ${w}`);
  assert.equal((await link(akun, w, t)).ok, false, `link ${akun} ${w}`);
}
assert.equal((await simpan('aca', 'w2', isi({ nama: 'Siti' }))).status, 'diketahui');
assert.equal((await simpan('ack', 'w1', isi({ nama: 'Dewi' }))).status, 'diketahui');
const nama = async (akun, t) => ((await daftar(akun, t)).daftar || []).map(x => x.nama).sort().join();
assert.equal(await nama('ac1'), 'Dewi,Rudi Hartono'); assert.equal(await nama('ac2'), 'Siti'); assert.equal(await nama('aca'), 'Dewi,Rudi Hartono,Siti');
assert.equal(await nama('ack'), 'Dewi,Rudi Hartono'); assert.equal(await nama('acb'), ''); assert.equal(await nama('ac9', 'B'), ''); assert.equal((await daftar('ac9')).ok, false);
const rudi = (await daftar('ac1')).daftar.find(x => x.id === a.id);
assert.deepEqual([rudi.nama, rudi.tamu_lain, rudi.anak, rudi.plat, rudi.hp, rudi.alamat, rudi.hak], ['Rudi Hartono', ['Sri', 'Joko'], 2, 'H 1234 AB', '08123456', 'No. 12', 'tuan']);

// Isian yang ditolak.
for (const x of [{ nama: ' ' }, { asal: '' }, { hubungan: 'X' }, { tamu_lain: ['Sri', ' '] }, { tamu_lain: 'Sri' }, { tamu_lain: [1] }, { tamu_lain: Array(21).fill('Sri') },
  { anak: -1 }, { anak: 21 }, { anak: 'x' }, { datang: '' }, { datang: '2026-02-31' }, { pulang: plus(-1) }, { datang: plus(-31) }, { datang: plus(61), pulang: plus(62) }, { pulang: plus(91) }, { catatan: 'a'.repeat(301) }]) {
  const h = await simpan('ac1', 'w1', isi(x)); assert.equal(h.ok, false, JSON.stringify(x)); assert.ok(h.galat);
}
assert.equal((await simpan('ac1', 'w1', null)).ok, false);

// Memeriksa: hanya pengurus wilayahnya. Tuan rumah mengubah = diperiksa ulang.
for (const akun of ['ac1', 'ac2', 'acb']) assert.equal((await aksi(akun, a.id, 'diketahui')).ok, false);
assert.equal((await aksi('ac9', a.id, 'hapus', 'B')).ok, false); assert.equal((await aksi('aca', a.id, 'ngawur')).ok, false);
assert.equal((await aksi('ack', a.id, 'diketahui')).ok, true);
assert.equal((await daftar('ac1')).daftar.find(x => x.id === a.id).diperiksa_oleh, 'Pak Koor');
assert.equal((await aksi('ac1', a.id, 'hapus')).ok, false, 'sudah diperiksa');
assert.equal((await simpan('ac2', 'w2', isi(), a.id)).ok, false, 'laporan orang lain');
const ubah = await simpan('ac1', 'w2', isi({ pulang: plus(10), tamu_lain: ['Sri', 'Joko', 'Tono'] }), a.id);
assert.equal(ubah.status, 'menunggu'); assert.equal(await satu('SELECT warga_id FROM danawarga_private.tamu WHERE id=$1', [a.id]), 'w1');
assert.equal((await aksi('ac1', a.id, 'pulang')).ok, true);
assert.deepEqual((await db.query('SELECT sudah_pulang, pulang::text FROM danawarga_private.tamu WHERE id=$1', [a.id])).rows[0], { sudah_pulang: true, pulang: hari });

// Link: publik hanya melihat nama komunitas dan tuan rumah; sekali isi; bisa hangus dan dibatalkan.
const l = await link('aca', 'w1'); assert.match(l.kode, /^[0-9a-f]{20}$/);
const f = await form(l.kode);
assert.deepEqual(Object.keys(f).sort(), ['ada', 'hari_ini', 'himbauan', 'komunitas', 'sampai', 'tuan_rumah']);
assert.deepEqual([f.komunitas, f.tuan_rumah, f.himbauan], ['RT 05 Melati', 'Budi', null]);
await db.exec("UPDATE settings SET tamu_himbauan = ' Tamu wajib lapor ' WHERE tenant_id = 'A'"); assert.equal((await form(l.kode)).himbauan, 'Tamu wajib lapor');
assert.equal((await kirim(l.kode, isi())).ok, false, 'tanpa persetujuan'); assert.equal((await kirim(l.kode, isi({ setuju: true, nama: '' }))).ok, false);
assert.equal((await kirim(l.kode, isi({ setuju: true, nama: 'Tamu Link' }))).ok, true);
assert.equal((await kirim(l.kode, isi({ setuju: true, nama: 'Ganti' }))).sudah, true); assert.equal((await form(l.kode)).alasan, 'sudah_diisi');
const dariLink = (await daftar('ac1')).daftar.find(x => x.nama === 'Tamu Link');
assert.deepEqual([dariLink.status, dariLink.sumber, dariLink.kode], ['menunggu', 'link', null]);
const l2 = await link('ac1', 'w1'); await db.query("UPDATE danawarga_private.tamu SET link_sampai = now() - interval '1 minute' WHERE kode=$1", [l2.kode]);
assert.equal((await form(l2.kode)).alasan, 'hangus'); assert.equal((await kirim(l2.kode, isi({ setuju: true }))).ok, false);
const l3 = await link('ac1', 'w1'); const id3 = (await daftar('ac1')).daftar.find(x => x.kode === l3.kode).id;
assert.equal((await aksi('ac2', id3, 'hapus')).ok, false); assert.equal((await aksi('ac1', id3, 'hapus')).ok, true); assert.equal((await form(l3.kode)).ada, false);
for (let i = 0; i < 5; i++) assert.equal((await link('ac1', 'w1')).ok, true); assert.equal((await link('ac1', 'w1')).ok, false, 'batas 5 link');
for (const k of [null, '', "x' or 1=1", '0'.repeat(20)]) { assert.equal((await form(k)).ada, false); assert.equal((await kirim(k, isi({ setuju: true }))).ok, false); }
const l4 = await link('aca', 'w2'); await db.exec("UPDATE settings SET tamu_aktif = false WHERE tenant_id='A'");
assert.equal((await form(l4.kode)).ada, false); assert.equal((await kirim(l4.kode, isi({ setuju: true }))).ok, false); await db.exec("UPDATE settings SET tamu_aktif = true");

// Hapus otomatis: 90 hari setelah pulang masih ada, 91 hari terhapus.
await db.query("INSERT INTO danawarga_private.tamu(tenant_id,warga_id,status,sumber,nama,datang,pulang) VALUES('A','w1','diketahui','warga','Lama90',$1,$1),('A','w1','diketahui','warga','Lama91',$2,$2)", [plus(-90), plus(-91)]);
const terlihat = await nama('aca'); assert.ok(terlihat.includes('Lama90') && !terlihat.includes('Lama91'));
await db.query("UPDATE danawarga_private.tamu SET link_sampai = now() - interval '8 days' WHERE kode=$1", [l2.kode]);
assert.equal(await satu('SELECT danawarga_private.tamu_bersihkan()'), 2);

assert.deepEqual([await satu('SELECT sum(jumlah)::int FROM transaksi'), await satu('SELECT sum(saldo)::int FROM funds')], [1, 5]);
assert.equal(await satu('SELECT count(*)::int FROM cron.job'), 1);
await db.exec(sql('supabase-tamu-menginap-50-rollback.sql'));
assert.equal(await satu("SELECT count(*)::int FROM pg_proc WHERE proname LIKE '%tamu%'"), 0); assert.equal(await satu('SELECT count(*)::int FROM cron.job'), 0);
await db.exec(INSTALL);
console.log('OK: SQL 50 tamu menginap');
