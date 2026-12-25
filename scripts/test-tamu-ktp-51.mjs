// Uji SQL 51 (foto KTP tamu) + fungsi server tamu-ktp yang asli, di PostgreSQL dalam memori.
// Tidak pernah terhubung ke Supabase; penyimpanan foto ditiru.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { PGlite } from '@electric-sql/pglite';

const baca = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const sql = f => baca(`supabase/sql/${f}`);
const S50 = sql('supabase-tamu-menginap-50-install.sql'), S51 = sql('supabase-tamu-ktp-51-install.sql'), s23 = sql('supabase-keamanan-tahap2a-23-install.sql');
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
await assert.rejects(db.exec(S51), /SQL 50 belum/); await db.exec('ROLLBACK');
await db.exec(S50); await db.exec(S51);
const akhir = (await db.exec(S51)).at(-1).rows[0];
assert.deepEqual(Object.values(akhir).map(String), ['9', '1', '1', 'false', '0', 'false', '0'], 'hasil akhir SQL 51');

// ── Fungsi server asli dengan Supabase tiruan ──
const berkas = new Map(); let gagalSimpan = false, gagalHapus = false, layani;
const rpc = peran => async (nama, a) => {
  const k = Object.keys(a);
  await db.query("SELECT set_config('request.jwt.claims', $1, false)", [peran.akun ? JSON.stringify({ app_metadata: { account_id: peran.akun } }) : '']);
  await db.exec(`SET ROLE ${peran.role}`);
  try { return { data: await satu(`SELECT public.${nama}(${k.map((x, i) => `${x} => $${i + 1}`)})`, Object.values(a)), error: null }; }
  catch (e) { return { data: null, error: { code: e.code, message: e.message } }; } finally { await db.exec('RESET ROLE'); }
};
const createClient = (_url, kunci, opsi) => {
  const token = opsi.global?.headers.Authorization.slice(7) || '';
  const server = kunci === 'isi-SUPABASE_SERVICE_ROLE_KEY';
  return {
    rpc: rpc(server ? { role: 'service_role' } : token.startsWith('kartu:') ? { role: 'authenticated', akun: token.slice(6) } : { role: 'anon' }),
    storage: { from: b => {
      assert.ok(server, 'penyimpanan hanya disentuh server'); assert.equal(b, 'ktp-tamu');
      return {
        upload: async (p, isi, o) => { assert.deepEqual(o, { contentType: 'image/jpeg', upsert: false }); if (gagalSimpan) return { error: { message: 'x' } }; berkas.set(p, isi); await db.query("INSERT INTO storage.objects VALUES('ktp-tamu',$1)", [p]); return { error: null }; },
        download: async p => ({ data: berkas.has(p) ? new Blob([berkas.get(p)]) : null, error: null }),
        remove: async ps => { if (gagalHapus) return { error: { message: 'x' } }; for (const p of ps) { berkas.delete(p); await db.query('DELETE FROM storage.objects WHERE name=$1', [p]); } return { error: null }; },
      };
    } },
  };
};
const kodeFungsi = stripTypeScriptTypes(baca('supabase/functions/tamu-ktp/index.ts')).replace(/^import .*supabase-js.*$/m, '');
assert.ok(!/^import /m.test(kodeFungsi));
new Function('createClient', 'Deno', 'console', kodeFungsi)(createClient, { env: { get: k => `isi-${k}` }, serve: f => { layani = f; } }, { error() {} });
const panggil = async (akun, isi, header = {}) => {
  const r = await layani(new Request('http://x', { method: 'POST', headers: { ...(akun ? { authorization: `Bearer kartu:${akun}` } : {}), ...header }, body: JSON.stringify(isi) }));
  return r.headers.get('content-type') === 'application/json' ? { status: r.status, ...(await r.json()) } : { status: r.status, cache: r.headers.get('cache-control'), foto: Buffer.from(await r.arrayBuffer()) };
};
const jpeg = (n = 5000, isi = 7) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(n, isi)]);
const FOTO = jpeg().toString('base64');
const unggah = (akun, x = {}) => panggil(akun, { aksi: 'simpan', tenant_id: 'A', warga_id: 'w1', foto: FOTO, ...x });
const lihat = (akun, id, tenant = 'A') => panggil(akun, { aksi: 'lihat', tenant_id: tenant, id });
const kunci = await satu('SELECT kunci FROM danawarga_private.tamu_ktp_kunci');
const bersih = (k = kunci) => panggil(null, { aksi: 'bersih' }, { 'x-tamu-kunci': k });
assert.deepEqual(await (await layani(new Request('http://x'))).json(), { siap: true });

const hari = await satu('SELECT danawarga_private.tamu_hari_ini()::text');
const plus = n => new Date(Date.parse(hari) + n * 864e5).toISOString().slice(0, 10);
const isi = (x = {}) => ({ nama: 'Rudi', tamu_lain: [], anak: 0, asal: 'Solo', hubungan: 'Teman', datang: hari, pulang: plus(2), ...x });
const f = async (akun, nama, a) => { const h = await rpc(akun ? { role: 'authenticated', akun } : { role: 'anon' })(nama, a); if (h.error) throw new Error(h.error.message); return h.data; };
const simpan = (akun, w, x, id = null) => f(akun, 'dw_tamu_simpan', { p_tenant_id: 'A', p_warga_id: w, p_isi: x, p_id: id });
const kirim = (kode, x) => f(null, 'dw_tamu_isi', { p_kode: kode, p_isi: { setuju: true, ...x } });
const link = async () => (await f('ac1', 'dw_tamu_link', { p_tenant_id: 'A', p_warga_id: 'w1' })).kode;
const baris = async (akun, id) => (await f(akun, 'dw_tamu_daftar', { p_tenant_id: 'A' })).daftar.find(x => x.id === id);

// Pilihan mati: semuanya seperti sebelumnya, foto ditolak.
await db.exec("UPDATE settings SET tamu_aktif = true");
assert.equal((await simpan('ac1', 'w1', isi())).ok, true); assert.equal((await unggah('ac1')).ok, false); assert.equal(berkas.size, 0);
const kLama = await link(); assert.equal((await f(null, 'dw_tamu_form', { p_kode: kLama })).wajib_ktp, false); assert.equal((await kirim(kLama, isi())).ok, true);
await db.exec("UPDATE settings SET tamu_wajib_ktp = true WHERE tenant_id = 'A'");

// Hak mengunggah.
for (const [akun, x] of [[null, {}], ['ac2', {}], ['acb', {}], ['ac9', {}], ['ac9', { tenant_id: 'B', warga_id: 'w9' }], [null, { kode: '0'.repeat(20) }], [null, { kode: "' or 1=1" }]]) assert.equal((await unggah(akun, x)).ok, false, `${akun} ${JSON.stringify(x)}`);
for (const foto of [undefined, '', '%%%', Buffer.alloc(5000, 1).toString('base64'), jpeg(10).toString('base64'), jpeg(1024 * 1024).toString('base64')]) assert.equal((await unggah('ac1', { foto })).ok, false);
assert.equal(berkas.size, 0); assert.equal(await satu('SELECT count(*)::int FROM danawarga_private.tamu_ktp'), 0);

// Warga: wajib, tiket hanya milik pengunggahnya dan sekali pakai.
assert.match((await simpan('ac1', 'w1', isi())).galat, /wajib dilampirkan/);
const t1 = await unggah('ac1'); assert.equal(t1.ok, true); assert.equal(t1.path, undefined);
const punyaOrang = await unggah('ac2', { warga_id: 'w2' });
assert.equal((await simpan('ac1', 'w1', isi({ ktp: punyaOrang.tiket }))).ktp_ulang, true);
for (const ktp of ['x', '00000000-0000-0000-0000-000000000000']) assert.equal((await simpan('ac1', 'w1', isi({ ktp }))).ok, false);
const a = await simpan('ac1', 'w1', isi({ ktp: t1.tiket })); assert.equal(a.ok, true);
assert.equal((await simpan('ac1', 'w1', isi({ ktp: t1.tiket }))).ok, false, 'tiket sekali pakai');
assert.equal((await simpan('ac1', 'w1', isi({ pulang: plus(3) }), a.id)).ok, true, 'ubah tidak perlu foto lagi');
assert.equal((await simpan('aca', 'w1', isi())).ok, true, 'pengurus boleh tanpa foto');

// Izin tanpa berkas (unggahan gagal) tidak dianggap punya foto.
gagalSimpan = true; assert.equal((await unggah('ac1')).status, 500); gagalSimpan = false;
const kosong = await f('ac1', 'dw_tamu_ktp_minta', { p_tenant_id: 'A', p_warga_id: 'w1' }); assert.equal((await simpan('ac1', 'w1', isi({ ktp: kosong.tiket }))).ok, false);

// Melihat: hanya admin dan koordinator wilayahnya, tercatat, tidak di-cache.
for (const akun of [null, 'ac1', 'ac2', 'acb', 'ac9']) assert.equal((await lihat(akun, a.id)).ok, false, `lihat ${akun}`);
assert.equal((await lihat('ac9', a.id, 'B')).ok, false); assert.equal((await lihat('aca', "x'")).ok, false);
assert.equal(await satu('SELECT count(*)::int FROM danawarga_private.tamu_ktp_log'), 0);
for (const akun of ['aca', 'ack']) { const h = await lihat(akun, a.id); assert.ok(h.foto.equals(jpeg())); assert.equal(h.cache, 'no-store'); }
assert.deepEqual((await baris('aca', a.id)).ktp_dilihat.map(x => x.oleh), ['Pak Koor', 'Bu Admin']);
const milikTuan = await baris('ac1', a.id); assert.deepEqual([milikTuan.ktp, milikTuan.ktp_dilihat], [true, null]);

// Lewat link: wajib, dan foto link lain ditolak.
const k1 = await link(), k2 = await link();
assert.equal((await f(null, 'dw_tamu_form', { p_kode: k1 })).wajib_ktp, true); assert.match((await kirim(k1, isi())).galat, /wajib/);
const u2 = await unggah(null, { kode: k2 }); assert.equal((await kirim(k1, isi({ ktp: u2.tiket }))).ok, false);
const u1 = await unggah(null, { kode: k1 }); assert.equal((await kirim(k1, isi({ nama: 'Lewat Link', ktp: u1.tiket }))).ok, true);
assert.equal((await unggah(null, { kode: k1 })).ok, false, 'link sudah diisi');
for (let i = 0; i < 5; i++) assert.equal((await unggah(null, { kode: k2 })).ok, true); assert.equal((await unggah(null, { kode: k2 })).ok, false, 'batas per link');

// Bersih: kunci salah ditolak; foto aktif dan foto baru tidak tersentuh; yang diganti, ditolak, dan dihapus hilang.
assert.equal((await bersih('salah')).status, 403); await assert.rejects(f('aca', 'dw_tamu_ktp_bersih', { p_kunci: kunci }), /permission denied/);
const jumlah = berkas.size; assert.equal((await bersih()).dihapus, 0); assert.equal(berkas.size, jumlah);
await db.exec('SELECT danawarga_private.tamu_ktp_panggil()'); assert.equal(await satu('SELECT count(*)::int FROM net.kirim'), 0, 'tidak memanggil bila tidak ada yang usang');
const ganti = await unggah('ac1'); assert.equal((await simpan('ac1', 'w1', isi({ ktp: ganti.tiket }), a.id)).ok, true);
await db.exec('SELECT danawarga_private.tamu_ktp_panggil()'); assert.equal(await satu("SELECT headers->>'x-tamu-kunci' FROM net.kirim"), kunci);
gagalHapus = true; assert.equal((await bersih()).status, 500); assert.equal(berkas.size, jumlah + 1); gagalHapus = false;
assert.equal((await bersih()).dihapus, 1); assert.ok(!berkas.has(`${t1.tiket}.jpg`) && berkas.has(`${ganti.tiket}.jpg`));
const dariLink = (await f('aca', 'dw_tamu_daftar', { p_tenant_id: 'A' })).daftar.find(x => x.nama === 'Lewat Link');
await f('aca', 'dw_tamu_aksi', { p_tenant_id: 'A', p_id: dariLink.id, p_aksi: 'tolak' }); assert.equal((await bersih()).dihapus, 1); assert.equal((await baris('aca', dariLink.id)).ktp, false);
await db.query('UPDATE danawarga_private.tamu SET datang=$2, pulang=$2 WHERE id=$1', [a.id, plus(-7)]); assert.equal((await bersih()).dihapus, 0, '7 hari masih ada');
await db.query('UPDATE danawarga_private.tamu SET datang=$2, pulang=$2 WHERE id=$1', [a.id, plus(-8)]); assert.equal((await bersih()).dihapus, 1);
const c = await simpan('ac1', 'w1', isi({ ktp: (await unggah('ac1')).tiket })); await f('aca', 'dw_tamu_aksi', { p_tenant_id: 'A', p_id: c.id, p_aksi: 'hapus' }); assert.equal((await bersih()).dihapus, 1);
await db.exec("UPDATE danawarga_private.tamu_ktp SET dibuat_at = now() - interval '25 hours'"); await bersih();
assert.deepEqual([berkas.size, await satu('SELECT count(*)::int FROM danawarga_private.tamu_ktp'), await satu('SELECT count(*)::int FROM storage.objects')], [0, 0, 0], 'tidak ada sisa foto');

// Tabel dan bucket tertutup; saldo tetap; rollback mengembalikan perilaku SQL 50.
for (const t of ['danawarga_private.tamu_ktp', 'danawarga_private.tamu_ktp_kunci', 'danawarga_private.tamu_ktp_log']) assert.equal(await satu("SELECT has_table_privilege('authenticated',$1,'SELECT')", [t]), false);
assert.deepEqual([await satu('SELECT sum(jumlah)::int FROM transaksi'), await satu('SELECT sum(saldo)::int FROM funds')], [1, 5]);
await db.exec(sql('supabase-tamu-ktp-51-rollback.sql')); await db.exec(S50);
assert.equal((await simpan('ac1', 'w1', isi())).ok, true); assert.equal(await satu("SELECT count(*)::int FROM pg_proc WHERE proname LIKE 'dw\\_tamu\\_%'"), 6);
console.log('OK: SQL 51 dan fungsi server foto KTP tamu');
