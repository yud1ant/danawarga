// Uji SQL 60 (link tamu 24 jam, boleh diisi beberapa tamu) di PostgreSQL dalam memori. Tidak terhubung ke Supabase.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const sql = f => readFileSync(new URL(`../supabase/sql/${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const S50 = sql('supabase-tamu-menginap-50-install.sql'), S51 = sql('supabase-tamu-ktp-51-install.sql'), S60 = sql('supabase-tamu-link-60-install.sql'), s23 = sql('supabase-keamanan-tahap2a-23-install.sql');
const db = new PGlite();
const satu = async (t, p) => Object.values((await db.query(t, p)).rows[0])[0];
await db.exec(`
  CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA danawarga_private;
  CREATE SCHEMA cron; CREATE TABLE cron.job(jobname text PRIMARY KEY, schedule text, command text, active boolean DEFAULT true);
  CREATE FUNCTION cron.schedule(a text, b text, c text) RETURNS bigint LANGUAGE sql AS
    'INSERT INTO cron.job VALUES(a,b,c) ON CONFLICT (jobname) DO UPDATE SET schedule = excluded.schedule RETURNING 1::bigint';
  CREATE FUNCTION cron.unschedule(a text) RETURNS boolean LANGUAGE sql AS 'DELETE FROM cron.job WHERE jobname = a RETURNING true';
  CREATE SCHEMA net; CREATE TABLE net.kirim(url text, headers jsonb, body jsonb);
  CREATE FUNCTION net.http_post(url text, headers jsonb, body jsonb, timeout_milliseconds int) RETURNS bigint LANGUAGE sql AS 'INSERT INTO net.kirim VALUES($1,$2,$3) RETURNING 1::bigint';
  CREATE SCHEMA storage; CREATE TABLE storage.buckets(id text PRIMARY KEY, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  CREATE TABLE storage.objects(bucket_id text, name text, PRIMARY KEY(bucket_id, name)); ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
  CREATE TABLE komunitas(id text PRIMARY KEY, nama text); CREATE TABLE settings(tenant_id text PRIMARY KEY, nama_komunitas text);
  CREATE TABLE warga(id text, tenant_id text, nama text, alamat text, dawis text, aktif boolean, account_id text, parent_id text);
  CREATE TABLE memberships(account_id text, tenant_id text, warga_id text, roles text[], status text, aktif boolean);
  CREATE TABLE family_groups(id text, tenant_id text, admin_id text, anggota jsonb);
  CREATE TABLE transaksi(id text, jumlah numeric); CREATE TABLE funds(id text, saldo numeric);
  INSERT INTO transaksi VALUES('t', 1); INSERT INTO funds VALUES('f', 5);
  INSERT INTO settings VALUES('A','RT A'),('B','RT B');
  INSERT INTO warga VALUES('w1','A','Budi','','D1',true,'ac1',NULL),('w2','A','Agus','','D2',true,'ac2',NULL),('wa','A','Bu Admin','','D9',true,'aca',NULL),
    ('wk','A','Pak Koor','','D1',true,'ack',NULL),('wb','A','Bendahara','','D1',true,'acb',NULL),('w9','B','Admin B','','D1',true,'ac9',NULL);
  INSERT INTO memberships VALUES('ac1','A','w1','{warga}','approved',true),('ac2','A','w2','{warga}','approved',true),('aca','A','wa','{admin,warga}','approved',true),
    ('ack','A','wk','{koordinator,warga}','approved',true),('acb','A','wb','{bendahara,warga}','approved',true),('ac9','B','w9','{admin}','approved',true);
`);
await db.exec(s23.slice(s23.indexOf('CREATE SCHEMA IF NOT EXISTS danawarga_rls;'), s23.indexOf('GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA danawarga_rls')) + 'GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA danawarga_rls TO anon, authenticated, service_role;');
await assert.rejects(db.exec(S60), /SQL 50 dan 51 belum/); await db.exec('ROLLBACK');
await db.exec(S50); await db.exec(S51); await db.exec('UPDATE settings SET tamu_aktif = true');

const f = async (akun, nama, a) => {
  const k = Object.keys(a);
  await db.query("SELECT set_config('request.jwt.claims', $1, false)", [akun ? JSON.stringify({ app_metadata: { account_id: akun } }) : '']);
  await db.exec(`SET ROLE ${akun ? 'authenticated' : 'anon'}`);
  try { return await satu(`SELECT public.${nama}(${k.map((x, i) => `${x} => $${i + 1}`)})`, Object.values(a)); } finally { await db.exec('RESET ROLE'); }
};
const hari = await satu('SELECT danawarga_private.tamu_hari_ini()::text');
const plus = n => new Date(Date.parse(hari) + n * 864e5).toISOString().slice(0, 10);
const isi = (x = {}) => ({ nama: 'Rudi', tamu_lain: [], anak: 0, asal: 'Solo', hubungan: 'Teman', datang: hari, pulang: plus(2), setuju: true, ...x });
const link = (w = 'w1', akun = 'ac1') => f(akun, 'dw_tamu_link', { p_tenant_id: 'A', p_warga_id: w });
const kirim = (kode, x) => f(null, 'dw_tamu_isi', { p_kode: kode, p_isi: isi(x) });
const form = kode => f(null, 'dw_tamu_form', { p_kode: kode });
const daftar = async (akun = 'aca') => (await f(akun, 'dw_tamu_daftar', { p_tenant_id: 'A' })).daftar;
const jam = async kode => Number(await satu('SELECT round(extract(epoch FROM link_sampai - now()) / 3600) FROM danawarga_private.tamu WHERE kode = $1', [kode]));

// Data sebelum SQL 60: satu link sudah diisi, satu belum.
const lamaIsi = (await link()).kode, lamaKosong = (await link()).kode;
assert.equal((await kirim(lamaIsi, { nama: 'Tamu Lama' })).ok, true);
const sebelum = await satu("SELECT to_jsonb(t) FROM danawarga_private.tamu t WHERE nama = 'Tamu Lama'");
await db.exec(S60);
assert.deepEqual(Object.values((await db.exec(S60)).at(-1).rows[0]).map(String), ['1', 'true', 'true', 'false', 'true'], 'hasil akhir SQL 60, dua kali dijalankan');
const { link_id, ...sesudah } = await satu("SELECT to_jsonb(t) FROM danawarga_private.tamu t WHERE nama = 'Tamu Lama'");
assert.equal(link_id, null); assert.deepEqual(sesudah, sebelum, 'laporan lama tidak berubah');
assert.equal((await kirim(lamaIsi)).sudah, true, 'link lama yang sudah diisi tetap tertutup'); assert.equal(await jam(lamaKosong), 72, 'batas link lama tetap');

// Tiga tamu mengisi sendiri lewat satu link.
const k = (await link()).kode; assert.equal(await jam(k), 24);
for (const nama of ['Ani', 'Beni', 'Citra']) { assert.equal((await form(k)).ada, true); assert.deepEqual(await kirim(k, { nama }), { ok: true }); }
const dariK = async () => (await daftar()).filter(t => ['Ani', 'Beni', 'Citra'].includes(t.nama));
assert.deepEqual((await dariK()).map(t => [t.status, t.sumber, t.warga_id, t.tuan_rumah, t.kode]), Array(3).fill(['menunggu', 'link', 'w1', 'Budi', null]));
assert.equal((await daftar()).filter(t => t.status === 'link' && t.kode === k).length, 1, 'link tetap satu dan masih aktif');
// Kiriman ulang yang sama tidak dobel; yang berbeda tetap masuk; yang ditolak boleh dikirim lagi.
assert.equal((await kirim(k, { nama: ' ani ' })).ok, true); assert.equal((await dariK()).length, 3);
assert.equal((await kirim(k, { nama: 'Ani', pulang: plus(4) })).ok, true); assert.equal((await dariK()).length, 4);
const beni = (await dariK()).find(t => t.nama === 'Beni'); await f('aca', 'dw_tamu_aksi', { p_tenant_id: 'A', p_id: beni.id, p_aksi: 'tolak' });
await kirim(k, { nama: 'Beni' }); assert.equal((await dariK()).filter(t => t.nama === 'Beni').length, 2);
// Isian salah tidak masuk; warga lain tidak melihat; tuan rumah melihat.
for (const x of [{ setuju: false }, { nama: '' }, { pulang: plus(-1) }]) assert.equal((await kirim(k, x)).ok, false);
assert.equal((await daftar('ac2')).length, 0); assert.ok((await daftar('ac1')).some(t => t.nama === 'Citra'));
// Link dibatalkan: tidak bisa diisi lagi, laporan yang sudah masuk tetap.
const idLink = (await daftar()).find(t => t.kode === k).id, n = (await dariK()).length;
assert.equal((await f('ac1', 'dw_tamu_aksi', { p_tenant_id: 'A', p_id: idLink, p_aksi: 'hapus' })).ok, true);
assert.equal((await form(k)).alasan, 'tidak_ada'); assert.equal((await kirim(k, { nama: 'Dodi' })).ok, false); assert.equal((await dariK()).length, n);

// Lewat 24 jam: tertutup. Pengaman 30 laporan.
const h = (await link('w2', 'ac2')).kode;
for (let i = 0; i < 30; i++) assert.equal((await kirim(h, { nama: `Tamu ${i}` })).ok, true);
assert.match((await kirim(h, { nama: 'Tamu 31' })).galat, /terlalu sering/); assert.equal((await kirim(h, { nama: 'Tamu 3' })).ok, true, 'kiriman ulang tetap dijawab berhasil');
await db.query("UPDATE danawarga_private.tamu SET link_sampai = now() - interval '1 minute' WHERE kode = $1", [h]);
assert.equal((await form(h)).alasan, 'hangus'); assert.match((await kirim(h)).galat, /hangus/);

// Foto KTP: setiap tamu punya fotonya sendiri, tiket sekali pakai, kiriman ulang tidak menuntut foto baru.
await db.exec("UPDATE settings SET tamu_wajib_ktp = true WHERE tenant_id = 'A'");
const p = (await link()).kode;
const foto = async () => { const t = await f(null, 'dw_tamu_ktp_minta', { p_kode: p }); assert.equal(t.ok, true); await db.query("INSERT INTO storage.objects VALUES('ktp-tamu',$1)", [t.path]); return t.tiket; };
assert.match((await kirim(p, { nama: 'Eka' })).galat, /wajib/);
const f1 = await foto(), f2 = await foto();
assert.equal((await kirim(p, { nama: 'Eka', ktp: f1 })).ok, true); assert.equal((await kirim(p, { nama: 'Eka', ktp: f1 })).ok, true);
assert.equal((await kirim(p, { nama: 'Fani', ktp: f1 })).ok, false); assert.equal((await kirim(p, { nama: 'Fani', ktp: f2 })).ok, true);
assert.deepEqual((await daftar()).filter(t => ['Eka', 'Fani'].includes(t.nama)).map(t => t.ktp), [true, true]);
for (let i = 0; i < 38; i++) await foto(); assert.equal((await f(null, 'dw_tamu_ktp_minta', { p_kode: p })).ok, false, 'batas foto per link');

// Pembatalan mengembalikan aturan lama tanpa menghapus laporan. Saldo tidak tersentuh.
await db.exec("UPDATE settings SET tamu_wajib_ktp = NULL");
const jumlah = await satu("SELECT count(*)::int FROM danawarga_private.tamu WHERE status <> 'link'");
await db.exec(sql('supabase-tamu-link-60-rollback.sql'));
assert.equal(await satu("SELECT count(*)::int FROM danawarga_private.tamu WHERE status <> 'link'"), jumlah);
const r = (await link()).kode; assert.equal(await jam(r), 72); assert.equal((await kirim(r)).ok, true); assert.equal((await kirim(r)).sudah, true);
assert.deepEqual([await satu('SELECT sum(jumlah)::int FROM transaksi'), await satu('SELECT sum(saldo)::int FROM funds')], [1, 5]);
console.log('OK: SQL 60 link tamu 24 jam, boleh diisi beberapa tamu');
