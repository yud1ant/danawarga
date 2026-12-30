// Uji SQL 65 (Surat Warga) di PostgreSQL dalam memori. Tidak pernah terhubung ke Supabase.
// `node scripts/test-surat-65.mjs 67` menjalankan semua tes yang sama dengan SQL 67 terpasang, lalu tes tambahannya.
// Yang terpenting: isian terenkripsi, warga hanya melihat suratnya sendiri, nomor tidak kembar, dan uang tidak tersentuh.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

const sql = n => readFileSync(new URL(`../supabase/sql/${n}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const SQL58 = sql('supabase-data-warga-58-install.sql');
const PASANG = sql('supabase-surat-65-install.sql');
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
await db.exec(`${HELPER}GRANT USAGE ON SCHEMA danawarga_rls TO anon, authenticated; GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA danawarga_rls TO anon, authenticated;`);
await db.exec(ambil(s23, 'CREATE OR REPLACE FUNCTION danawarga_private.fase_b_changed_cols', '$$;'));
await db.exec(s46.slice(s46.indexOf('CREATE TABLE IF NOT EXISTS danawarga_private.kunci_uang_saklar_tenant'), s46.indexOf('CREATE OR REPLACE FUNCTION danawarga_private.kunci_uang()')));
await db.exec('GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;');
await assert.rejects(db.exec(PASANG), /SQL 58 belum/); await db.exec('ROLLBACK');
await db.exec(SQL58);
const uang = async () => JSON.stringify([(await db.query('SELECT * FROM funds ORDER BY 2')).rows, (await db.query('SELECT * FROM transaksi')).rows]);
const uangAwal = await uang();
for (let i = 0; i < 2; i += 1) assert.deepEqual(Object.values((await db.exec(PASANG)).at(-1).rows[0]), [2, 6, true, 0]);
const LANJUT = process.argv.includes('67'), PASANG67 = sql('supabase-surat-67-install.sql');
if (LANJUT) for (let i = 0; i < 2; i += 1) assert.deepEqual(Object.values((await db.exec(PASANG67)).at(-1).rows[0]), [9, 2, false]);

const sebagai = async (akun, t, p) => {
  await db.query("SELECT set_config('request.jwt.claims', $1, false)", [JSON.stringify(akun ? { role: 'authenticated', app_metadata: { account_id: akun } } : { role: 'anon' })]);
  await db.exec(`SET ROLE ${akun ? 'authenticated' : 'anon'}`);
  try { return await satu(t, p); } finally { await db.exec('RESET ROLE'); await db.query("SELECT set_config('request.jwt.claims', '', false)"); }
};
const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const J = JSON.stringify;
const semua = (a, t = 'A') => sebagai(a, 'SELECT dw_surat_semua($1)', [t]);
const atur = (a, d, v = null, t = 'A') => sebagai(a, 'SELECT dw_surat_atur($1,$2,$3)', [t, J(d), v]);
const saya = (a, t = 'A') => sebagai(a, 'SELECT dw_surat_saya($1)', [t]);
const ajukan = (a, n, nilai, x = {}) => sebagai(a, 'SELECT dw_surat_ajukan($1,$2,$3,$4,$5)', [x.t || 'A', id(n), x.jenis || 'pengantar', x.warga ?? null, J(nilai)]);
const buka = (a, n, t = 'A') => sebagai(a, 'SELECT dw_surat_buka($1,$2)', [t, id(n)]);
const ubah = (a, n, v, aksi, d = {}, t = 'A') => sebagai(a, 'SELECT dw_surat_ubah($1,$2,$3,$4,$5)', [t, id(n), v, aksi, J(d)]);
const ORANG_LUAR = ['btt', 'baru', 'luar'];

const kop = (x = {}, nomor = {}) => ({ rt: '05', rw: '02', kelurahan: 'Sukamaju', kecamatan: 'Cipta', kota: 'Kota Surabaya', ketua_rt: 'Hadi', ketua_rw: '', logo: 'data:image/jpeg;base64,QUJD', baris: [{ teks: 'RT {{rt}}', tebal: true }], nomor: { awal: 48, per: 'semua', ulang: 'tahun', ...nomor }, ...x });
const templ = (idT, x = {}) => ({ id: idT, asal: idT, aktif: true, nama: `Surat ${idT}`, judul: 'SURAT', nomor: 'No {{nomor_urut}}', isi: [{ id: 'a', jenis: 'paragraf', teks: '{{nama}} {{nik}} untuk {{keperluan}} di RT {{rt}}' }], ttd: [], catatan: '', kolom: [], ...x });
const daftar = [templ('pengantar'), templ('usaha'), templ('mati', { aktif: false })];
const data = { aktif: true, kop: kop(), daftar };
const nilai = { nama: 'Budi Santoso', nik: '3300 0000 0000 1111', keperluan: 'SKCK rahasia' };

// ── Sebelum diatur, dan siapa yang boleh mengatur ──
await assert.rejects(semua(null), /permission denied/);
for (const a of ['budi', 'ben', ...ORANG_LUAR]) { assert.equal((await semua(a)).alasan, 'ditolak', a); assert.equal((await atur(a, data)).alasan, 'ditolak', a); }
assert.equal((await semua('hadi')).ada, false);
assert.deepEqual([(await saya('budi')).aktif, (await ajukan('budi', 1, nilai)).alasan], [false, 'mati']);
for (const [d, ket] of [[{}, 'kosong'], [{ ...data, kop: kop({ rt: ' ' }) }, 'rt'], [{ ...data, kop: kop({ logo: 'https://jahat.example/x.jpg' }) }, 'logo'], [{ ...data, kop: kop({}, { awal: 0 }) }, 'awal'],
  [{ ...data, daftar: [templ('usaha'), templ('usaha')] }, 'kembar'], [{ ...data, daftar: [templ('usaha', { nama: ' ' })] }, 'nama'], [{ ...data, daftar: [templ('usaha', { isi: 'x' })] }, 'isi']]) assert.equal((await atur('hadi', d)).alasan, 'tidak_sah', ket);
assert.deepEqual(await atur('hadi', data), { ok: true, versi: 1 });
assert.deepEqual(await atur('hadi', data), { ok: true, versi: 1 }, 'kiriman ulang tidak dobel');
assert.equal((await atur('hadi', { ...data, aktif: false }, 7)).alasan, 'berubah');
assert.equal(await satu("SELECT surat_aktif FROM settings WHERE tenant_id='A'"), true);
assert.equal((await semua('hadi')).berikut, 48);

// ── Warga mengajukan ──
let w = await saya('budi');
assert.deepEqual([w.aktif, w.warga_id, w.daftar.map(t => t.id)], [true, 'wbudi', ['pengantar', 'usaha']], 'jenis yang mati tidak dikirim');
assert.equal((await ajukan('budi', 1, nilai, { jenis: 'mati' })).alasan, 'jenis_hilang');
assert.match((await ajukan('budi', 1, { ...nilai, nik: '12' })).pesan, /NIK harus 16/);
assert.match((await ajukan('budi', 1, { ...nilai, keperluan: ' ' })).pesan, /kosong/);
assert.match((await ajukan('budi', 1, { ...nilai, nama: 'x'.repeat(501) })).pesan, /panjang/);
for (const a of ORANG_LUAR) { assert.equal((await ajukan(a, 1, nilai)).alasan, 'ditolak', a); assert.equal((await saya(a)).alasan, 'ditolak', a); }
assert.equal((await ajukan('budi', 1, { ...nilai, rt: '99', nomor_urut: '1', liar: 'x' }, { warga: 'wsari' })).ok, true);
assert.equal((await ajukan('budi', 1, nilai)).ok, true, 'terkirim dua kali tetap satu');
assert.equal(await satu('SELECT count(*)::int FROM danawarga_private.surat_permohonan'), 1);
let b = await buka('budi', 1);
assert.deepEqual(b.surat.nilai, { nama: 'Budi Santoso', nik: '3300000000001111', keperluan: 'SKCK rahasia' }, 'hanya isian yang dipakai template; identitas RT tidak bisa dipalsukan');
assert.deepEqual([b.surat.warga_id, b.surat.status, b.berikut], ['wbudi', 'menunggu', null], 'warga biasa tidak bisa mengatasnamakan orang lain');
assert.ok(!/3300000000001111|Budi Santoso|rahasia|pengantar/.test(await satu("SELECT string_agg(encode(isi,'escape'),'') FROM danawarga_private.surat_permohonan")), 'terenkripsi');
for (const t of ['setelan', 'permohonan']) await assert.rejects(sebagai('hadi', `SELECT count(*) FROM danawarga_private.surat_${t}`), /permission denied/);

// Orang lain tidak bisa membuka atau mengubah.
assert.equal((await saya('sari')).permohonan.length, 0);
for (const a of ['sari', 'ben', 'dua']) { assert.equal((await buka(a, 1)).alasan, 'hilang', a); assert.equal((await ubah(a, 1, 1, 'batal')).alasan, 'hilang', a); }
for (const a of ORANG_LUAR) { assert.equal((await buka(a, 1)).alasan, 'ditolak'); assert.equal((await ubah(a, 1, 1, 'setujui')).alasan, 'ditolak'); }
assert.equal((await buka('btt', 1, 'B')).alasan, 'hilang', 'admin komunitas lain');
for (const aksi of ['setujui', 'tolak', 'siap', 'belum_siap', 'ngawur']) assert.equal((await ubah('budi', 1, 1, aksi, { nomor: 1, alasan: 'xxx', versi_setelan: 1 })).alasan, 'ditolak', aksi);

// ── Admin memeriksa: template terbaru dipakai sampai disetujui ──
assert.equal((await ubah('budi', 1, 1, 'isian', { nilai: { ...nilai, keperluan: 'Nikah' } })).ok, true);
assert.equal((await ubah('hadi', 1, 1, 'isian', { nilai })).alasan, 'berubah');
assert.equal((await atur('hadi', { ...data, daftar: [templ('pengantar', { judul: 'JUDUL BARU' }), ...daftar.slice(1)] }, 1)).versi, 2);
b = await buka('hadi', 1);
assert.deepEqual([b.surat.template.judul, b.surat.nilai.keperluan, b.berikut, b.versi_setelan, b.surat.kop.logo.length > 0], ['JUDUL BARU', 'Nikah', 48, 2, true]);
assert.equal((await ubah('hadi', 1, 2, 'siap')).alasan, 'berubah', 'belum disetujui');
assert.equal((await ubah('hadi', 1, 2, 'setujui', { nomor: 48, versi_setelan: 1 })).alasan, 'berubah', 'template berubah sejak dilihat');
assert.match((await ubah('hadi', 1, 2, 'setujui', { nomor: 0, versi_setelan: 2 })).pesan, /Nomor/);
assert.deepEqual(await ubah('hadi', 1, 2, 'setujui', { nomor: 48, versi_setelan: 2 }), { ok: true, nomor: 48 });
assert.deepEqual(await ubah('hadi', 1, 2, 'setujui', { nomor: 48, versi_setelan: 2 }), { ok: true, nomor: 48 }, 'tekan dua kali');
assert.equal((await ubah('budi', 1, 3, 'batal')).alasan, 'berubah', 'yang sudah disetujui tidak bisa dibatalkan warga');
assert.equal((await ubah('budi', 1, 3, 'isian', { nilai })).alasan, 'berubah');
// Setelah disetujui, perubahan kop dan template tidak mengubah surat lama.
await atur('hadi', { ...data, kop: kop({ ketua_rt: 'Ketua Baru' }), daftar: [templ('usaha')] }, 2);
b = await buka('budi', 1);
assert.deepEqual([b.surat.template.judul, b.surat.kop.ketua_rt, b.surat.status, b.surat.nomor, /^\d{4}-\d\d-\d\d$/.test(b.surat.tanggal), b.surat.diputus_oleh], ['JUDUL BARU', 'Hadi', 'disetujui', 48, true, 'Hadi']);
assert.equal((await ubah('hadi', 1, 3, 'siap')).ok, true);
assert.ok((await saya('budi')).permohonan[0].siap_at);
assert.equal((await ubah('hadi', 1, 4, 'belum_siap')).ok, true);
assert.equal((await ubah('hadi', 1, 5, 'siap')).ok, true);

// ── Nomor: berurutan, tidak kembar, per jenis, dan kembali ke 1 di tahun baru ──
await atur('hadi', data, 3);
const setuju = async (n, nomor) => { const x = await buka('hadi', n); return ubah('hadi', n, x.surat.versi, 'setujui', { nomor: nomor ?? x.berikut, versi_setelan: x.versi_setelan }); };
for (const n of [2, 3, 4]) await ajukan('budi', n, nilai, { jenis: n === 4 ? 'usaha' : 'pengantar' });
assert.equal((await setuju(2, 48)).alasan, 'nomor_dipakai');
assert.deepEqual([(await setuju(2)).nomor, (await setuju(3, 60)).nomor, (await setuju(4)).nomor], [49, 60, 61]);
assert.equal((await atur('hadi', { ...data, kop: kop({}, { per: 'jenis', awal: 1 }) }, 4)).ok, true);
await ajukan('budi', 5, nilai, { jenis: 'usaha' });
assert.equal((await buka('hadi', 5)).berikut, 62);
await db.exec("UPDATE danawarga_private.surat_permohonan SET tahun = tahun - 1; UPDATE danawarga_private.surat_setelan SET awal_tahun = awal_tahun - 1, kop = jsonb_set(kop, '{nomor,awal}', '48')");
assert.equal((await buka('hadi', 5)).berikut, 1, 'tahun baru mulai dari 1');
await db.exec("UPDATE danawarga_private.surat_setelan SET kop = jsonb_set(kop, '{nomor,ulang}', '\"tidak\"')");
assert.equal((await buka('hadi', 5)).berikut, 62, 'tidak pernah kembali ke 1');

// ── Tolak, batal, dan dibuatkan admin ──
assert.match((await ubah('hadi', 5, 1, 'tolak', { alasan: ' ' })).pesan, /alasan/);
assert.equal((await ubah('hadi', 5, 1, 'tolak', { alasan: 'Data belum lengkap' })).ok, true);
assert.equal((await saya('budi')).permohonan.find(p => p.id === id(5)).alasan, 'Data belum lengkap');
await ajukan('budi', 6, nilai); assert.equal((await ubah('budi', 6, 1, 'batal')).ok, true);
assert.equal((await ubah('hadi', 6, 2, 'setujui', { nomor: 90 })).alasan, 'berubah');
assert.equal((await ajukan('hadi', 7, { nama: 'Mbah Karto' }, { warga: 'wkarto' })).ok, true, 'admin boleh belum lengkap');
assert.equal((await ajukan('hadi', 8, nilai, { warga: 'wbtt' })).alasan, 'warga_hilang');
assert.equal((await ajukan('hadi', 9, nilai)).ok, true, 'orang di luar daftar warga');
for (let n = 20; n < 30; n += 1) assert.equal((await ajukan('sari', n, nilai)).ok, true);
assert.equal((await ajukan('sari', 30, nilai)).alasan, 'terlalu_banyak');
assert.equal((await semua('hadi')).permohonan.length, 18);

// ── Penjaga peran ikut berlaku; komunitas yang belum memakai Surat tidak berubah ──
await assert.rejects(sebagai('budi', "UPDATE memberships SET roles='{admin}' WHERE id='m2' RETURNING 1"), /tidak punya izin/);
await sebagai('dua', "UPDATE memberships SET roles=roles WHERE id='m7' RETURNING 1");
await sebagai('dua', "UPDATE memberships SET roles='{warga,bendahara}' WHERE id='m7' RETURNING 1");

// ── Dimatikan, komunitas nonaktif, rollback ──
const v = (await semua('hadi')).versi;
assert.equal((await atur('hadi', { ...data, aktif: false }, v)).ok, true);
w = await saya('budi');
assert.deepEqual([w.aktif, w.daftar.length, w.permohonan.length > 0, (await ajukan('budi', 40, nilai)).alasan], [false, 0, true, 'mati']);
await db.exec("INSERT INTO danawarga_private.komunitas_nonaktif VALUES ('A')");
assert.deepEqual([(await semua('hadi')).alasan, (await buka('budi', 1)).alasan], ['ditolak', 'ditolak']);
await db.exec('DELETE FROM danawarga_private.komunitas_nonaktif');
assert.equal(Object.values((await db.exec(sql('supabase-surat-65-rollback.sql'))).at(-1).rows[0])[0], 0);
assert.equal(await satu('SELECT count(*)::int FROM danawarga_private.surat_permohonan'), 18, 'surat dipertahankan');
await db.exec(PASANG);
assert.equal((await buka('budi', 1)).surat.nomor, 48);
if (LANJUT) {
  await db.exec(PASANG67);
  const petugas = (a, w, t = 'A') => sebagai(a, 'SELECT dw_surat_petugas($1,$2)', [t, w]), lencana = (a, t = 'A') => sebagai(a, 'SELECT dw_surat_lencana($1)', [t]), buku = (a, th = null, t = 'A') => sebagai(a, 'SELECT dw_surat_buku($1,$2)', [t, th]);
  await db.exec("DELETE FROM danawarga_private.surat_permohonan; UPDATE danawarga_private.surat_setelan SET kop = jsonb_set(kop, '{nomor}', '{\"awal\":1,\"per\":\"semua\",\"ulang\":\"tahun\"}'), awal_tahun = extract(year FROM now())");
  let vs = (await semua('hadi')).versi;
  const kopW = x => ({ ...data, kop: kop(x, { awal: 1 }) });
  for (const x of [{ wakil_nama: 5 }, { wakil_nama: 'x'.repeat(101) }, { atas_nama: 'ya' }, { atas_nama: true }, { atas_nama: true, wakil_nama: ' ' }]) assert.equal((await atur('hadi', kopW(x), vs)).alasan, 'tidak_sah', J(x));
  assert.equal((await atur('hadi', kopW({ wakil_nama: 'Sari Contoh', wakil_jabatan: 'Sekretaris', atas_nama: false }), vs)).ok, true); vs += 1;

  // ── Sekretaris: ditunjuk admin, hanya untuk surat ──
  await ajukan('budi', 50, nilai);
  for (const a of ['sari', 'ben', 'budi']) { assert.equal((await semua(a)).alasan, 'ditolak'); assert.equal((await petugas(a, ['wsari'])).alasan, 'ditolak', a); assert.equal((await buku(a)).alasan, 'ditolak'); }
  for (const a of ORANG_LUAR) for (const f of [petugas(a, ['wsari']), buku(a), lencana(a)]) assert.equal((await f).alasan, 'ditolak', a);
  for (const w of [['wkarto'], ['wbaru'], ['wbtt'], ['tidakada']]) assert.match((await petugas('hadi', w)).pesan, /akun aktif/, w[0]);
  assert.match((await petugas('hadi', ['a', 'b', 'c', 'd', 'e', 'f'])).pesan, /5/);
  assert.deepEqual((await petugas('hadi', ['wsari', 'wsari'])).petugas, ['wsari']);
  let q = await semua('sari');
  assert.deepEqual([q.ok, q.admin, q.permohonan.length, (await semua('hadi')).admin, (await saya('sari')).petugas, (await saya('budi')).petugas], [true, false, 1, true, true, false]);
  assert.equal((await atur('sari', kopW({ ketua_rt: 'Sari' }), vs)).alasan, 'ditolak', 'sekretaris tidak mengubah kop');
  assert.equal((await petugas('sari', ['wsari', 'wben'])).alasan, 'ditolak', 'sekretaris tidak menunjuk orang lain');
  assert.equal(await sebagai('sari', "SELECT dw_data_warga_semua('A') ->> 'alasan'"), 'ditolak', 'Data Warga tetap tertutup');
  await assert.rejects(sebagai('ben', "UPDATE memberships SET warga_id='wsari' WHERE id='m4' RETURNING 1"), /tidak punya izin/);
  await assert.rejects(sebagai('ben', "UPDATE accounts SET password='x' WHERE id='sari' RETURNING 1"), /tidak punya izin/);
  assert.equal((await saya('sari', 'B')).alasan, 'ditolak');

  // ── Minta perbaikan ──
  assert.deepEqual(await lencana('sari'), { ok: true, kelola: true, periksa: 1, perbaikan: 0, kabar: [] });
  assert.equal((await ubah('budi', 50, 1, 'perbaikan', { kolom: ['nik'] })).alasan, 'ditolak');
  for (const k of [undefined, [], 'nik', [5], ['a b'], ['x'.repeat(61)]]) assert.match((await ubah('sari', 50, 1, 'perbaikan', { kolom: k })).pesan, /Pilih/, J(k));
  assert.match((await ubah('sari', 50, 1, 'perbaikan', { kolom: ['nik'], catatan: 'x'.repeat(301) })).pesan, /panjang/);
  for (let i = 0; i < 2; i += 1) assert.equal((await ubah('sari', 50, 1, 'perbaikan', { kolom: ['nik'], catatan: ' Salah angka ' })).ok, true);
  let p = (await saya('budi')).permohonan[0];
  assert.deepEqual([p.status, p.perbaikan, (await lencana('sari')).periksa, (await lencana('budi')).perbaikan, (await lencana('ben')).perbaikan], ['menunggu', { kolom: ['nik'], catatan: 'Salah angka' }, 0, 1, 0]);
  assert.equal((await ubah('budi', 50, 2, 'isian', { nilai })).ok, true);
  p = (await saya('budi')).permohonan[0];
  assert.deepEqual([p.perbaikan, (await lencana('hadi')).periksa, (await lencana('budi')).perbaikan, (await lencana('budi')).periksa], [null, 1, 0, 0]);
  assert.equal((await ubah('sari', 50, 2, 'perbaikan', { kolom: ['nik'] })).alasan, 'berubah', 'perbaikan lama tidak dianggap berhasil setelah warga membetulkan');
  await ajukan('sari', 51, { nama: 'Orang Luar' });
  assert.match((await ubah('sari', 51, 1, 'perbaikan', { kolom: ['nik'] })).pesan, /tidak memakai aplikasi/);
  // Warga tanpa aplikasi: sekretaris yang mengisi sampai selesai.
  assert.equal((await ajukan('sari', 53, { nama: 'Mbah Karto' }, { warga: 'wkarto' })).ok, true);
  assert.match((await ubah('sari', 53, 1, 'perbaikan', { kolom: ['nik'] })).pesan, /tidak memakai aplikasi/);
  assert.equal((await ubah('sari', 53, 1, 'isian', { nilai: { ...nilai, nama: 'Mbah Karto' } })).ok, true);
  assert.deepEqual([(await buka('sari', 53)).surat.warga_id, (await buka('sari', 53)).surat.nilai.nik], ['wkarto', '3300000000001111']);
  assert.equal((await ubah('sari', 53, 2, 'tolak', { alasan: 'Selesai dites' })).ok, true);

  // ── Disetujui sekretaris, atas nama ketua ──
  assert.equal((await ubah('sari', 50, 3, 'setujui', { nomor: 1, versi_setelan: vs, atas_nama: true })).ok, true);
  b = await buka('budi', 50);
  assert.deepEqual([b.surat.kop.atas_nama, b.surat.kop.wakil_nama, b.surat.diputus_oleh, b.surat.nomor], [true, 'Sari Contoh', 'Sari', 1]);
  assert.equal((await ubah('sari', 51, 1, 'setujui', { nomor: 2, versi_setelan: vs })).ok, true);
  assert.equal((await buka('hadi', 51)).surat.kop.atas_nama, false, 'tanpa pilihan mengikuti pengaturan');
  assert.equal((await atur('hadi', kopW({}), vs)).ok, true); vs += 1;
  await ajukan('budi', 52, nilai);
  assert.match((await ubah('sari', 52, 1, 'setujui', { nomor: 3, versi_setelan: vs, atas_nama: true })).pesan, /mewakili/);
  assert.equal((await buka('budi', 50)).surat.kop.wakil_nama, 'Sari Contoh', 'surat lama tidak berubah');

  // ── Jadwal ambil ──
  for (const [d, pola] of [[{ tanggal: '2026-02-31' }, /Tanggal/], [{ tanggal: 'besok' }, /Tanggal/], [{ jam: 'x'.repeat(41) }, /panjang/], [{ tempat: 'x'.repeat(121) }, /panjang/]]) assert.match((await ubah('sari', 50, 4, 'siap', d)).pesan, pola);
  assert.equal((await ubah('sari', 50, 4, 'jadwal', { jam: '19.00' })).alasan, 'berubah', 'belum siap');
  assert.equal((await ubah('sari', 50, 4, 'siap', { tanggal: '2027-01-02', jam: '19.00-21.00', tempat: ' Rumah Pak RT ' })).ok, true);
  assert.deepEqual((await saya('budi')).permohonan.find(x => x.id === id(50)).jadwal, { tanggal: '2027-01-02', jam: '19.00-21.00', tempat: 'Rumah Pak RT' });
  assert.equal((await lencana('budi')).kabar.length, 1); assert.equal((await lencana('ben')).kabar.length, 0);
  assert.equal((await ubah('budi', 50, 5, 'jadwal', {})).alasan, 'ditolak');
  assert.equal((await ubah('sari', 50, 5, 'jadwal', { jam: '08.00' })).ok, true);
  assert.equal((await ubah('sari', 50, 5, 'jadwal', { jam: '09.00' })).alasan, 'berubah');
  assert.deepEqual((await buka('budi', 50)).surat.jadwal, { jam: '08.00' });
  assert.equal((await ubah('sari', 50, 6, 'jadwal', {})).ok, true); assert.equal((await buka('budi', 50)).surat.jadwal, null);
  assert.ok(!/19.00|Rumah Pak/.test(await satu("SELECT string_agg(encode(isi,'escape'),'') FROM danawarga_private.surat_permohonan")));

  // ── Buku surat: hanya yang bernomor, termasuk yang dibatalkan, tanpa NIK ──
  assert.equal((await ubah('hadi', 51, 2, 'tolak', { alasan: 'Salah orang' })).ok, true);
  const bk = await buku('sari'), th = new Date().getFullYear();
  assert.deepEqual([bk.tahun, bk.pilihan_tahun, bk.daftar.map(x => [x.nomor, x.status, x.nama])], [th, [th], [[1, 'siap', 'Budi Santoso'], [2, 'ditolak', 'Orang Luar']]]);
  assert.deepEqual([bk.daftar[0].pola, bk.daftar[0].kop.rt, 'nilai' in bk.daftar[0], J(bk).includes('3300000000001111')], ['No {{nomor_urut}}', '05', false, false]);
  assert.deepEqual([(await buku('hadi', th - 1)).daftar, (await buku('btt', null, 'B')).daftar], [[], []]);

  // Dicabut, langsung tidak bisa lagi.
  assert.equal((await petugas('hadi', [])).ok, true);
  assert.deepEqual([(await semua('sari')).alasan, (await buka('sari', 52)).alasan, (await ubah('sari', 52, 1, 'setujui', { nomor: 3, versi_setelan: vs })).alasan], ['ditolak', 'hilang', 'hilang']);
  await petugas('hadi', ['wsari']);
  assert.equal(Object.values((await db.exec(sql('supabase-surat-67-rollback.sql'))).at(-1).rows[0])[0], 6);
  await db.exec(PASANG); assert.equal((await semua('sari')).alasan, 'ditolak'); assert.equal((await semua('hadi')).permohonan.length, 4);
}
await db.exec("DELETE FROM komunitas WHERE id='K'");
assert.equal(await uang(), uangAwal, 'uang tidak tersentuh');
console.log(`SQL 65${LANJUT ? ' + 67' : ''} Surat Warga: semua lolos`);
