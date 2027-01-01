// Uji SQL 58 (Data Warga terenkripsi) di PostgreSQL dalam memori. Tidak pernah terhubung ke Supabase.
// Yang terpenting: isi tersimpan terenkripsi, hanya admin dan keluarganya sendiri yang bisa membaca, data lama pindah utuh,
// tidak ada yang bisa mengangkat diri menjadi admin, dan saldo/transaksi tidak berubah.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

const sql = n => readFileSync(new URL(`../supabase/sql/${n}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const PASANG = sql('supabase-data-warga-58-install.sql');
const s23 = sql('supabase-keamanan-tahap2a-23-install.sql');
const s46 = sql('supabase-kunci-tabel-uang-46-install.sql');
const ambil = (s, awal, akhir) => { const i = s.indexOf(awal); assert.ok(i >= 0, awal); return s.slice(i, s.indexOf(akhir, i) + akhir.length); };
const HELPER = s23.slice(s23.indexOf('CREATE SCHEMA IF NOT EXISTS danawarga_rls;'), s23.indexOf('GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA danawarga_rls'));
const db = new PGlite({ extensions: { pgcrypto } });
const satu = async (t, p) => Object.values((await db.query(t, p)).rows[0])[0];
await db.exec(`
  CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA danawarga_private; CREATE SCHEMA extensions; CREATE SCHEMA vault;
  CREATE EXTENSION pgcrypto SCHEMA extensions;
  CREATE TABLE vault.secrets(id uuid DEFAULT gen_random_uuid(), name text UNIQUE, secret text);
  CREATE VIEW vault.decrypted_secrets AS SELECT id, name, secret AS decrypted_secret FROM vault.secrets;
  CREATE FUNCTION vault.create_secret(a text, b text, c text) RETURNS uuid LANGUAGE sql AS 'INSERT INTO vault.secrets(secret,name) VALUES(a,b) RETURNING id';
  CREATE TABLE komunitas(id text PRIMARY KEY);
  CREATE TABLE settings(tenant_id text PRIMARY KEY, nama_komunitas text, custom_fields jsonb);
  CREATE TABLE accounts(id text PRIMARY KEY, username text, password text, nama text, no_hp text);
  CREATE TABLE warga(id text PRIMARY KEY, tenant_id text, nama text, account_id text, parent_id text, hp text, hp2 text, password text, alamat text, foto text, roles text[] DEFAULT '{warga}', status text, aktif boolean, is_sub_account boolean, custom_values jsonb, iuran jsonb);
  CREATE TABLE memberships(id text PRIMARY KEY, account_id text, tenant_id text, warga_id text, roles text[], status text, aktif boolean, joined_at timestamptz DEFAULT now());
  CREATE TABLE family_groups(id text, tenant_id text, admin_id text, anggota jsonb);
  CREATE TABLE funds(id text, tenant_id text, saldo numeric); CREATE TABLE transaksi(id text, tenant_id text, jumlah numeric);
  CREATE TABLE danawarga_private.komunitas_nonaktif(tenant_id text);
  INSERT INTO komunitas VALUES ('A'),('B'),('K');
  INSERT INTO settings VALUES ('A','RT Melati','[{"id":"cf_nik","label":"NIK","type":"number"},{"id":"cf_kk","label":"No KK","type":"text"},{"id":"cf_job","label":"Kerja","type":"select","options":"PNS, Buruh"},{"id":"cf_sin","label":"No SINOMAN","type":"text"}]'),('B','RT Lain','[{"id":"cf_x","label":"NIK","type":"text"}]'),('K','RT Kunci',NULL);
  INSERT INTO accounts SELECT a, a, 'pw', a FROM unnest(ARRAY['hadi','budi','sari','ben','baru','btt','luar','dua']) a;
  INSERT INTO warga(id,tenant_id,nama,account_id,hp,status,aktif,custom_values) VALUES
    ('whadi','A','Hadi','hadi','hadi','active',true,NULL),
    ('wbudi','A','Budi','budi','budi','active',true,'{"cf_nik":"3300000000001111","cf_kk":"3300000000000001","cf_job":"PNS","cf_sin":"S-9","tanggal_lahir":"1980-03-12","badges":["x"]}'),
    ('wsari','A','Sari','sari','sari','active',true,'{"cf_job":"Dokter"}'),('wben','A','Ben','ben','ben','active',true,'{}'),
    ('wkarto','A','Mbah Karto',NULL,NULL,'active',true,'{"tanpa_aplikasi":true}'),('wbaru','A','Baru','baru','baru','pending_join',false,'{}'),
    ('wbtt','B','Admin B','btt','btt','active',true,'{"cf_x":"3300000000009999"}'),('wdua','B','Dua','dua','dua','active',true,NULL),('wdua2','A','Dua','dua','dua','active',true,NULL);
  INSERT INTO memberships(id,account_id,tenant_id,warga_id,roles,status,aktif) VALUES ('m1','hadi','A','whadi','{warga,admin}','approved',true),('m2','budi','A','wbudi','{warga}','approved',true),
    ('m3','sari','A','wsari','{warga}','approved',true),('m4','ben','A','wben','{warga,bendahara}','approved',true),('m5','baru','A','wbaru','{warga}','pending_join',false),
    ('m6','btt','B','wbtt','{admin}','approved',true),('m7','dua','B','wdua','{warga}','approved',true),('m8','dua','A','wdua2','{warga}','approved',true);
  INSERT INTO funds VALUES ('KAS','A',500),('KAS','B',7); INSERT INTO transaksi VALUES ('t1','A',500);`);
await assert.rejects(db.exec(PASANG), /SQL 23, 46/); await db.exec('ROLLBACK');
await db.exec(`${HELPER}GRANT USAGE ON SCHEMA danawarga_rls TO anon, authenticated; GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA danawarga_rls TO anon, authenticated;`);
await db.exec(ambil(s23, 'CREATE OR REPLACE FUNCTION danawarga_private.fase_b_changed_cols', '$$;'));
await db.exec(s46.slice(s46.indexOf('CREATE TABLE IF NOT EXISTS danawarga_private.kunci_uang_saklar_tenant'), s46.indexOf('CREATE OR REPLACE FUNCTION danawarga_private.kunci_uang()')));
await db.exec('GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;');
const uangLain = async () => JSON.stringify([(await db.query('SELECT * FROM funds ORDER BY 2')).rows, (await db.query('SELECT * FROM transaksi')).rows, (await db.query("SELECT * FROM warga WHERE tenant_id<>'A' ORDER BY id")).rows, (await db.query("SELECT custom_fields FROM settings WHERE tenant_id<>'A' ORDER BY tenant_id")).rows]);
const awal = await uangLain();
for (let i = 0; i < 2; i += 1) assert.deepEqual(Object.values((await db.exec(PASANG)).at(-1).rows[0]), [3, 5, 6, true, 0]);
assert.equal(await satu('SELECT count(*)::int FROM vault.secrets'), 1, 'kunci tidak dibuat ulang');

const sebagai = async (akun, t, p) => {
  await db.query("SELECT set_config('request.jwt.claims', $1, false)", [JSON.stringify(akun ? { role: 'authenticated', app_metadata: { account_id: akun } } : { role: 'anon' })]);
  await db.exec(`SET ROLE ${akun ? 'authenticated' : 'anon'}`);
  try { return await satu(t, p); } finally { await db.exec('RESET ROLE'); await db.query("SELECT set_config('request.jwt.claims', '', false)"); }
};
const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const semua = (a, t = 'A') => sebagai(a, 'SELECT dw_data_warga_semua($1)', [t]);
const atur = (a, d, t = 'A') => sebagai(a, 'SELECT dw_data_warga_atur($1,$2)', [t, JSON.stringify(d)]);
const saya = (a, t = 'A') => sebagai(a, 'SELECT dw_data_warga_saya($1)', [t]);
const simpan = (a, n, versi, isi, x = {}) => sebagai(a, 'SELECT dw_data_warga_simpan($1,$2,$3,$4,$5)', [x.t || 'A', typeof n === 'number' ? id(n) : n, versi, x.warga ?? null, JSON.stringify(isi)]);
const hapus = (a, n) => sebagai(a, 'SELECT dw_data_warga_hapus($1,$2)', ['A', typeof n === 'number' ? id(n) : n]);
const kolom = [
  { id: 'kk', label: 'Nomor KK', jenis: 'teks', untuk: 'keluarga', aktif: true, bawaan: true }, { id: 'nik', label: 'NIK', jenis: 'teks', untuk: 'orang', aktif: true, bawaan: true },
  { id: 'lahir', label: 'Tanggal lahir', jenis: 'tanggal', untuk: 'orang', aktif: true, bawaan: true }, { id: 'agama', label: 'Agama', jenis: 'teks', untuk: 'orang', aktif: false, bawaan: true }];
const listrik = { id: 'x_pln', label: 'Daya listrik', jenis: 'pilihan', untuk: 'keluarga', pilihan: ['450', '900', ' 900 ', ''], aktif: true };

// ── Mati sejak awal ──
for (const a of [null]) await assert.rejects(semua(a), /permission denied/);
for (const a of ['budi', 'ben', 'btt', 'baru', 'luar']) assert.equal((await semua(a)).alasan, 'ditolak', a);
assert.equal((await saya('budi')).aktif, false);
assert.equal((await simpan('budi', 1, null, {})).alasan, 'mati');
assert.deepEqual((await semua('hadi')).kolom_lama, ['NIK', 'No KK', 'Kerja'], 'kolom SINOMAN tidak ikut');
for (const a of ['budi', 'ben', 'btt']) assert.equal((await atur(a, { aktif: true, setuju: true, kolom })).alasan, 'ditolak');
assert.equal((await atur('hadi', { aktif: true, kolom })).alasan, 'belum_setuju');
for (const k of [null, [{ ...kolom[0], id: 'X!' }], [kolom[0], kolom[0]], [{ ...listrik, pilihan: [] }], [{ ...kolom[0], label: ' ' }], [{ ...kolom[0], jenis: 'foto' }]]) assert.equal((await atur('hadi', { aktif: true, setuju: true, kolom: k })).alasan, 'tidak_sah');
assert.equal(await satu("SELECT custom_values->>'cf_nik' FROM warga WHERE id='wbudi'"), '3300000000001111', 'belum ada yang dipindah');

// ── Dinyalakan: data lama pindah utuh, yang lain tidak tersentuh ──
assert.deepEqual(await atur('hadi', { aktif: true, setuju: true, kolom }), { ok: true, dipindah: 4 });
assert.deepEqual(await satu("SELECT custom_values FROM warga WHERE id='wbudi'"), { cf_sin: 'S-9', tanggal_lahir: '1980-03-12', badges: ['x'] });
assert.deepEqual((await satu("SELECT custom_fields FROM settings WHERE tenant_id='A'")).map(x => x.id), ['cf_sin']);
assert.equal(await satu("SELECT data_warga_aktif FROM settings WHERE tenant_id='A'"), true);
let s = await semua('hadi');
const cari = nama => s.keluarga.find(k => k.isi.orang[0].nama === nama);
assert.deepEqual([cari('Budi').isi.k, cari('Budi').isi.orang[0].n], [{ kk: '3300000000000001' }, { nik: '3300000000001111', cf_job: 'PNS' }]);
assert.equal(cari('Sari').isi.orang[0].n.cf_job, 'Dokter', 'isi di luar pilihan pun tidak hilang');
assert.deepEqual(s.kolom.find(k => k.id === 'cf_job'), { id: 'cf_job', label: 'Kerja', jenis: 'pilihan', untuk: 'orang', pilihan: ['Buruh', 'PNS'], aktif: true, bawaan: false });
assert.deepEqual(s.admin, ['Hadi']);
assert.equal(await uangLain(), awal);

// ── Terenkripsi: isi tabel tidak memuat satu pun nilai asli ──
const mentah = async () => (await db.query("SELECT encode(isi,'escape') i FROM danawarga_private.data_warga_keluarga")).rows.map(r => r.i).join();
assert.ok(!/3300000000001111|Budi|PNS|orang/.test(await mentah()));
for (const t of ['setelan', 'keluarga', 'anggota']) await assert.rejects(sebagai('hadi', `SELECT count(*) FROM danawarga_private.data_warga_${t}`), /permission denied/);
await assert.rejects(sebagai('hadi', 'SELECT danawarga_private.data_warga_kunci()'), /permission denied/);

// ── Warga mengisi keluarganya sendiri ──
const orang = (n, nama, hubungan, x = {}) => ({ id: id(n), nama, hubungan, status: 'tetap', warga_id: null, n: {}, ...x });
let b = await saya('budi');
assert.deepEqual([b.warga_id, b.keluarga.isi.orang.length, b.baru], ['wbudi', 1, 4], 'data pindahan perlu dilengkapi');
assert.ok(!b.kolom.some(k => k.id === 'agama'), 'kolom mati tidak dikirim');
const isiBudi = { k: { kk: '3300 0000 0000 0001' }, orang: [{ ...b.keluarga.isi.orang[0], n: { ...b.keluarga.isi.orang[0].n, lahir: '1980-03-12' } }, orang(2, ' Dika ', 'anak', { n: { lahir: '2015-01-20', liar: 'x' } })] };
const ubah = f => { const x = structuredClone(isiBudi); f(x); return x; };
for (const [f, pesan] of [
  [x => { x.orang[1].nama = ' '; }, /nama/], [x => { x.orang[1].n.nik = '123'; }, /Dika: NIK harus 16/], [x => { x.orang[1].n.lahir = '2015-02-30'; }, /Tanggal lahir/],
  [x => { x.orang[1].n.lahir = '2099-01-01'; }, /Tanggal lahir/], [x => { x.orang[1].hubungan = 'kepala'; }, /satu kepala/], [x => { x.orang[0].hubungan = 'anak'; }, /satu kepala/],
  [x => { x.orang[1].id = x.orang[0].id; }, /belum benar/], [x => { x.orang[1].status = 'hilang'; }, /belum benar/], [x => { x.orang = []; }, /1 sampai 30/], [x => { x.orang[1].warga_id = 'wbudi'; }, /dua kali/],
  [x => { x.orang[0].n.cf_job = 'Astronot'; }, /Pilihan Kerja/]]) assert.match((await simpan('budi', b.keluarga.id, b.keluarga.versi, ubah(f))).pesan, pesan);
assert.equal((await simpan('budi', b.keluarga.id, b.keluarga.versi, ubah(x => { x.orang.shift(); x.orang[0].hubungan = 'kepala'; }))).alasan, 'pemilik');
assert.equal((await simpan('budi', b.keluarga.id, b.keluarga.versi, ubah(x => { x.orang[1].warga_id = 'wsari'; }))).alasan, 'sudah_ada');
assert.equal((await simpan('budi', b.keluarga.id, b.keluarga.versi, ubah(x => { x.orang[1].warga_id = 'wbtt'; }))).alasan, 'warga_hilang', 'warga komunitas lain tidak bisa ditautkan');
const h1 = await simpan('budi', b.keluarga.id, b.keluarga.versi, isiBudi);
assert.deepEqual(h1, { ok: true, id: b.keluarga.id, versi: b.keluarga.versi + 1 });
assert.deepEqual(await simpan('budi', b.keluarga.id, b.keluarga.versi, isiBudi), h1, 'kiriman ulang karena sinyal putus tidak dobel');
assert.equal((await simpan('budi', b.keluarga.id, b.keluarga.versi, ubah(x => { x.orang[1].nama = 'Lain'; }))).alasan, 'berubah');
b = await saya('budi');
assert.deepEqual([b.baru, b.keluarga.isi.k.kk, b.keluarga.isi.orang[1]], [0, '3300000000000001', { ...orang(2, 'Dika', 'anak'), n: { lahir: '2015-01-20' } }]);
// Orang lain tidak bisa membaca atau menimpa.
assert.ok((await saya('sari')).keluarga.isi.orang.every(o => o.nama === 'Sari'));
assert.equal((await saya('ben')).keluarga, null);
for (const a of ['ben', 'sari', 'dua']) { assert.equal((await simpan(a, b.keluarga.id, h1.versi, isiBudi)).alasan, 'ditolak', a); assert.equal((await hapus(a, b.keluarga.id)).alasan, 'ditolak', a); }
for (const a of ['btt', 'baru', 'luar']) { assert.equal((await saya(a)).alasan, 'ditolak', a); assert.equal((await simpan(a, 50, null, isiBudi)).alasan, 'ditolak', a); }

// ── Admin mengisi untuk warga tanpa aplikasi dan keluarga di luar daftar warga ──
assert.equal((await simpan('hadi', 10, null, { k: {}, orang: [orang(11, 'Mbah Karto', 'kepala', { warga_id: 'wkarto', n: { lahir: '1950-01-01' } })] }, { warga: 'wkarto' })).ok, true);
assert.equal((await simpan('hadi', 12, null, { k: {}, orang: [orang(13, 'Penghuni kos', 'kepala')] })).ok, true);
assert.equal((await simpan('hadi', 14, null, { k: {}, orang: [orang(15, 'Karto lagi', 'kepala', { warga_id: 'wkarto' })] }, { warga: 'wkarto' })).nama, 'Mbah Karto');
assert.equal((await simpan('ben', 16, null, { k: {}, orang: [orang(17, 'Ben', 'kepala', { warga_id: 'wbudi' })] }, { warga: 'wbudi' })).alasan, 'pemilik', 'warga tidak bisa mengisi atas nama orang lain');
s = await semua('hadi');
assert.equal(s.keluarga.length, 4);

// ── Istri punya akun: ditautkan, ikut melihat, dan bisa melepas diri ──
assert.equal((await hapus('hadi', cari('Sari').id)).ok, true);
const v2 = await simpan('budi', b.keluarga.id, h1.versi, ubah(x => { x.orang.push(orang(3, 'Sari', 'istri', { warga_id: 'wsari' })); }));
assert.equal(v2.ok, true);
assert.equal((await saya('sari')).keluarga.id, b.keluarga.id);
assert.deepEqual(await hapus('sari', b.keluarga.id), { ok: true, lepas: true });
assert.equal((await saya('sari')).keluarga, null);
assert.equal((await saya('budi')).keluarga.isi.orang[2].warga_id, null, 'data keluarga tetap ada');

// ── Kolom baru, dimatikan, dan dihapus ──
s = await semua('hadi');
const kol = f => s.kolom.map(k => ({ ...k, ...f(k) }));
assert.equal((await atur('hadi', { aktif: true, kolom: [...s.kolom, listrik] })).ok, true);
b = await saya('budi');
assert.deepEqual([b.baru, b.kolom.at(-1).pilihan], [1, ['450', '900']]);
const isi3 = structuredClone(b.keluarga.isi); isi3.k.x_pln = '900';
assert.equal((await simpan('budi', b.keluarga.id, b.keluarga.versi, isi3)).ok, true);
s = await semua('hadi');
assert.equal((await atur('hadi', { aktif: true, kolom: kol(k => (['nik', 'x_pln'].includes(k.id) ? { aktif: false, jenis: 'angka', untuk: 'orang' } : {})) })).ok, true);
b = await saya('budi');
assert.ok(!JSON.stringify(b).includes('3300000000001111') && !b.keluarga.isi.k.x_pln, 'kolom mati tidak terkirim');
assert.equal((await simpan('budi', b.keluarga.id, b.keluarga.versi, b.keluarga.isi)).ok, true);
s = await semua('hadi');
assert.equal(s.kolom.find(k => k.id === 'x_pln').untuk, 'keluarga', 'sasaran kolom tidak bisa berubah');
assert.equal((await atur('hadi', { aktif: true, kolom: kol(() => ({ aktif: true })).filter(k => k.id !== 'cf_job') })).ok, true);
s = await semua('hadi');
assert.deepEqual([cari('Budi').isi.k.x_pln, cari('Budi').isi.orang[0].n.nik, cari('Budi').isi.orang[0].n.cf_job], ['900', '3300000000001111', 'PNS'], 'isi kembali utuh saat kolom dinyalakan');
assert.equal((await atur('hadi', { aktif: true, kolom: s.kolom, hapus: ['cf_job', 'x_pln'] })).ok, true);
s = await semua('hadi');
assert.ok(!s.kolom.some(k => k.id === 'cf_job') && !JSON.stringify(s.keluarga).includes('PNS'));

// ── Peran dan akun dijaga: tidak ada yang bisa mengangkat diri jadi admin ──
const tulis = (a, t) => sebagai(a, `WITH x AS (${t} RETURNING 1) SELECT count(*)::int FROM x`);
for (const a of [null, 'luar', 'budi', 'btt']) {
  await assert.rejects(tulis(a, `INSERT INTO memberships(id,account_id,tenant_id,warga_id,roles,status,aktif) VALUES('jahat','${a || 'luar'}','A','whadi','{admin}','approved',true)`), /Belum tersimpan/, String(a));
  await assert.rejects(tulis(a, "UPDATE memberships SET roles='{admin}' WHERE id='m2'"), /Belum tersimpan/, String(a));
  await assert.rejects(tulis(a, "UPDATE accounts SET password='x' WHERE id='hadi'"), /Belum tersimpan/, String(a));
  if (a !== 'budi') await assert.rejects(tulis(a, `UPDATE warga SET account_id='${a || 'luar'}' WHERE id='wbudi'`), /Belum tersimpan/, String(a));
}
await assert.rejects(tulis('btt', "UPDATE accounts SET password='x' WHERE id='dua'"), /Belum tersimpan/, 'admin komunitas lain tidak bisa mengambil alih akun warga A');
assert.equal(await tulis('budi', "UPDATE accounts SET password='baru' WHERE id='budi'"), 1);
assert.equal(await tulis('hadi', "UPDATE accounts SET password='baru' WHERE id='budi'"), 1);
assert.equal(await tulis('hadi', "UPDATE memberships SET roles='{warga,bendahara}' WHERE id='m2'"), 1);
assert.equal(await tulis('budi', "UPDATE warga SET alamat='Blok A' WHERE id='wbudi'"), 1);
assert.equal(await tulis('hadi', "INSERT INTO warga(id,tenant_id,nama) VALUES('wtambah','A','Tambah')"), 1);
assert.equal(await tulis(null, "INSERT INTO accounts(id,username) VALUES('orangbaru','orangbaru')"), 1);
// Komunitas yang tidak menyalakan fitur tetap persis seperti sebelumnya, dan tabel uang tidak ikut dikunci.
assert.equal(await tulis(null, "UPDATE memberships SET roles='{warga}' WHERE id='m7'"), 1);
assert.equal(await tulis(null, "UPDATE warga SET alamat='x' WHERE id='wdua'"), 1); await db.exec("UPDATE warga SET alamat=NULL WHERE id='wdua'");
assert.equal(await tulis(null, "UPDATE funds SET saldo=saldo WHERE tenant_id='A'"), 1);

// ── Dimatikan: data tersimpan, tidak terbaca, dan penjaga tetap ada ──
assert.equal((await atur('hadi', { aktif: false, kolom: s.kolom })).ok, true);
assert.equal((await saya('budi')).aktif, false);
assert.deepEqual((await semua('hadi')).keluarga, []);
await assert.rejects(tulis('luar', "UPDATE memberships SET roles='{admin}' WHERE id='m2'"), /Belum tersimpan/);
assert.equal((await atur('hadi', { aktif: true, kolom: s.kolom })).alasan, 'belum_setuju');
// HP yang belum diperbarui tidak bisa menulis balik isian yang sudah dipindah; isian lainnya tetap tersimpan.
assert.equal(await tulis('budi', `UPDATE warga SET custom_values=custom_values||'{"cf_nik":"3300000000001111","cf_sin":"S-10"}' WHERE id='wbudi'`), 1);
assert.deepEqual(await satu("SELECT custom_values FROM warga WHERE id='wbudi'"), { cf_sin: 'S-10', tanggal_lahir: '1980-03-12', badges: ['x'] });
// Kolom lama yang dibuat selagi fitur mati ikut dipindah saat dinyalakan, tanpa menimpa isi baru.
await db.exec(`UPDATE settings SET custom_fields='[{"id":"cf_dua","label":"NIK"}]' WHERE tenant_id='A'; UPDATE warga SET custom_values=custom_values||'{"cf_dua":"3300000000007777"}' WHERE id IN ('wbudi','wben')`);
assert.equal((await atur('hadi', { aktif: true, setuju: true, kolom: s.kolom })).dipindah, 1);
s = await semua('hadi');
assert.deepEqual([cari('Budi').isi.orang[0].n.nik, cari('Ben').isi.orang[0].n.nik], ['3300000000001111', '3300000000007777']);
assert.equal(await satu("SELECT custom_values->>'cf_dua' FROM warga WHERE id='wbudi'"), '3300000000007777', 'yang berbeda tidak dibuang diam-diam');

await db.exec("INSERT INTO danawarga_private.komunitas_nonaktif VALUES('A')");
assert.equal((await semua('hadi')).alasan, 'ditolak'); await db.exec('DELETE FROM danawarga_private.komunitas_nonaktif');
assert.equal(await uangLain(), awal, 'saldo, transaksi, dan komunitas lain tidak berubah');
await db.exec(sql('supabase-data-warga-58-rollback.sql'));
assert.equal(await tulis(null, "UPDATE memberships SET roles=roles WHERE id='m2'"), 1);
await db.exec(PASANG);
await db.exec("UPDATE settings SET data_warga_aktif=true WHERE tenant_id='A'");
assert.equal((await semua('hadi')).keluarga.length, s.keluarga.length, 'pembatalan lalu pasang ulang tidak menghilangkan data');
console.log('test-data-warga-58: lulus');

// ── Hitungan di aplikasi: umur, statistik, saringan, dan Excel ──
{
  const D = await import('../src/lib/dataWarga.js');
  const { buatExcel } = await import('../src/lib/excelSederhana.js');
  const { hiddenTabIds } = await import('../src/lib/fiturKomunitas.js');
  const H = '2026-12-28';
  // RT/RW: admin langsung melihat, warga menunggu diatur; yang dimatikan sengaja tetap hilang.
  const rt = { jenis_komunitas: 'RT/RW' };
  assert.ok(!hiddenTabIds(rt, true).has('data_warga') && hiddenTabIds(rt).has('data_warga'));
  assert.ok(hiddenTabIds({ ...rt, data_warga_aktif: false }, true).has('data_warga') && hiddenTabIds({ jenis_komunitas: 'Masjid' }, true).has('data_warga'));
  assert.ok(hiddenTabIds({}).has('data_warga') && !hiddenTabIds({ data_warga_aktif: true }).has('data_warga'));
  assert.deepEqual(['2026-12-28', '2021-12-29', '2021-12-28', '1966-12-29', '1966-12-28', '2027-01-01', '', 'x'].map(l => D.umur(l, H)), [0, 4, 5, 59, 60, null, null, null]);
  assert.deepEqual(['2021-12-29', '2021-12-28', '2008-12-29', '2008-12-28', '1966-12-29', '1966-12-28', ''].map(l => D.kelompokUmur(l, H)), ['Balita', 'Anak dan remaja', 'Anak dan remaja', 'Dewasa', 'Dewasa', 'Lansia', '']);
  assert.ok(D.KOLOM_BAWAAN.every(k => /^[a-z0-9_]{2,40}$/.test(k.id)));
  const nyala = (...a) => D.gabungKolom(...a).filter(k => k.aktif).map(k => k.id);
  assert.deepEqual(nyala([]), ['alamat', 'pekerjaan'], 'hanya data umum yang langsung tercentang');
  assert.equal(D.gabungKolom([]).length, D.KOLOM_BAWAAN.length, 'yang lain tetap tersedia');
  assert.deepEqual(nyala([], ['No. KK', 'nik', 'Golongan darah']), ['kk', 'alamat', 'nik', 'pekerjaan'], 'isi NIK dan KK lama yang dipindah tidak boleh tersembunyi');
  assert.deepEqual(nyala([{ id: 'agama', aktif: true }], ['NIK']), ['agama'], 'pilihan admin yang sudah tersimpan tidak berubah');
  assert.equal(D.gabungKolom([{ id: 'nik', aktif: true }]).filter(k => k.aktif).length, 1, 'kolom bawaan baru tidak menyala sendiri');
  const kol = [...D.KOLOM_BAWAAN.map(k => ({ ...k, aktif: true })), { id: 'x_pln', label: 'Daya listrik', jenis: 'pilihan', untuk: 'keluarga', pilihan: ['450 VA', '900 VA'], aktif: true }, { id: 'x_motor', label: 'Motor', jenis: 'angka', untuk: 'keluarga', pilihan: [], aktif: true }];
  const org = (id2, nama, hubungan, lahir, kelamin, status = 'tetap', n = {}) => ({ id: id2, nama, hubungan, status, warga_id: null, n: { lahir, kelamin, ...n } });
  const kels = [
    { id: 'a', anggota: ['w1'], isi: { k: { x_pln: '450 VA', x_motor: '2' }, orang: [org('1', 'Budi', 'kepala', '1980-01-01', 'Laki-laki', 'tetap', { nik: '3300000000001111' }), org('2', 'Mbah', 'orang_tua', '1950-01-01', 'Perempuan'), org('3', 'Alm', 'lainnya', '1940-01-01', 'Laki-laki', 'meninggal')] } },
    { id: 'b', anggota: ['w2'], isi: { k: { x_pln: '450 VA' }, orang: [org('4', 'Sari', 'kepala', '1990-01-01', 'Perempuan', 'sementara')] } },
    { id: 'c', anggota: [], isi: { k: { x_pln: '900 VA' }, orang: [org('5', '=SUM(1)&<b>', 'kepala', '', '')] } },
    { id: 'd', anggota: [], isi: { k: {}, orang: [org('6', 'Pindah', 'kepala', '1990-01-01', 'Laki-laki', 'pindah')] } }];
  const st = D.statistik(kels, kol, H); const bag = i => st.bagian.find(b => b.id === i);
  assert.deepEqual([st.kk, st.jiwa, st.tetap, st.sementara], [3, 4, 3, 1]);
  assert.deepEqual([bag('_kelompok').isi, bag('_kelompok').kosong], [[{ nama: 'Dewasa', n: 2 }, { nama: 'Lansia', n: 1 }], 1]);
  assert.deepEqual([bag('x_pln').isi, bag('x_pln').total, bag('x_motor').jumlah, bag('x_motor').kosong], [[{ nama: '450 VA', n: 2 }, { nama: '900 VA', n: 1 }], 3, 2, 2]);
  for (const b of st.bagian.filter(x => x.jenis !== 'angka')) {
    for (const x of [...b.isi, ...(b.kosong ? [{ nama: D.KOSONG, n: b.kosong }] : [])]) {
      const c = D.saring(kels, kol, [{ kolom: b.id, nilai: x.nama }], H);
      assert.equal((b.satuan === 'KK' ? D.perKeluarga(c) : c).length, x.n, `angka statistik sama dengan daftar namanya: ${b.id} ${x.nama}`);
    }
  }
  const nama = s => D.saring(kels, kol, s, H).map(b => b.o.nama);
  assert.deepEqual(nama([{ kolom: 'x_pln', nilai: '450 VA' }, { kolom: '_kelompok', nilai: 'Lansia' }]), ['Mbah']);
  assert.equal(D.perKeluarga(D.saring(kels, kol, [{ kolom: 'x_pln', nilai: '450 VA' }, { kolom: '_kelompok', nilai: 'Lansia' }], H))[0].o.nama, 'Budi');
  assert.deepEqual([nama([{ kolom: '_umur', dari: '17', sampai: '40' }]), nama([{ kolom: '_nama', nilai: 'bud' }]), nama([{ kolom: '_status', nilai: 'Sudah pindah' }]), nama([{ kolom: 'hilang', nilai: 'x' }]).length], [['Sari'], ['Budi'], ['Pindah'], 4]);
  assert.deepEqual(D.belumMengisi([{ id: 'w1' }, { id: 'w3' }, { id: 'w4', is_sub_account: true }], kels).map(w => w.id), ['w3']);
  const isi0 = f => { const x = structuredClone(kels[0].isi); f(x); return D.cekIsian(x, kol, H); };
  assert.equal(isi0(() => {}), '');
  assert.match(isi0(x => { x.orang[1].n.nik = '12'; }), /Mbah: NIK harus 16/); assert.match(isi0(x => { x.k.x_motor = 'dua'; }), /Motor/); assert.match(isi0(x => { x.orang[0].hubungan = 'anak'; }), /kepala/);
  const pilihK = D.kolomLengkap(kol).filter(k => ['_nama', 'nik', '_umur', 'lahir'].includes(k.id));
  const tabel = D.barisExcel(D.daftarOrang(kels), pilihK, H);
  assert.deepEqual(tabel[1], [1, 'Budi', '3300000000001111', '01/01/1980', 46]);
  const berkas = Buffer.concat(buatExcel(tabel).map(b => Buffer.from(b)));
  assert.ok(berkas.includes('3300000000001111') && berkas.includes('=SUM(1)&amp;&lt;b&gt;') && !berkas.includes('<f>'));
  if (process.env.TULIS_XLSX) (await import('node:fs')).writeFileSync(process.env.TULIS_XLSX, berkas);
  assert.equal(D.samarkan('3300000000001111'), '••••••••••••1111');
}
console.log('hitungan Data Warga: lulus');
