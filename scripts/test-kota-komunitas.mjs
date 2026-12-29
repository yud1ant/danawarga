// Tes daftar kabupaten/kota, pencarian, pencocokan isian lama, dan SQL 63 (PostgreSQL lokal, tidak menghubungi Supabase).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { PILIHAN_KOTA, bacaKota, rekapKota } from '../src/lib/kotaIndonesia.js';
import { tanpaJenis } from '../src/lib/namaKota.js';

const baca = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

// Daftar lengkap dan tidak ada nama kembar.
assert.equal(PILIHAN_KOTA.length, 514);
assert.equal(new Set(PILIHAN_KOTA.map(o => o.id)).size, 514);
assert.equal(new Set(PILIHAN_KOTA.map(o => o.sub)).size, 38);
assert.equal(PILIHAN_KOTA.filter(o => o.id.startsWith('Kota ')).length, 98);
assert.ok(PILIHAN_KOTA.every(o => /^(Kota|Kabupaten) \S/.test(o.id) && o.id === o.id.trim() && !/\s{2}/.test(o.id)));

// Pencarian memakai aturan yang sama dengan CustomSelect.
assert.match(baca('src/components/CustomSelect.jsx'), /term\.split\(\/\[\\s\.,\]\+\/\)\.every\(kata => opt\.cari\.includes\(kata\)\)/);
const cari = t => PILIHAN_KOTA.filter(o => t.toLowerCase().split(/[\s.,]+/).every(k => o.cari.includes(k))).map(o => o.id);
assert.deepEqual(cari('sidoarjo'), ['Kabupaten Sidoarjo']);
assert.deepEqual(cari('kab. sleman'), ['Kabupaten Sleman']);
assert.deepEqual(cari('Solo').filter(k => k === 'Kota Surakarta'), ['Kota Surakarta']);
assert.ok(cari('jogja').includes('Kota Yogyakarta'));
assert.deepEqual(cari('bandung').slice(0, 2), ['Kota Bandung', 'Kabupaten Bandung']);
assert.equal(cari('jawa timur').length, 38);
assert.equal(cari('').length, 514);

// Isian lama yang meragukan tidak ditebak.
assert.deepEqual(bacaKota('Sleman'), { kota: 'Kabupaten Sleman', provinsi: 'Daerah Istimewa Yogyakarta' });
assert.deepEqual(bacaKota(' surabaya '), { kota: 'Kota Surabaya', provinsi: 'Jawa Timur' });
assert.deepEqual(bacaKota('BEKASI'), { kota: 'Bekasi', provinsi: 'Jawa Barat' });
assert.deepEqual(bacaKota('Kota Bandung'), { kota: 'Kota Bandung', provinsi: 'Jawa Barat' });
assert.deepEqual(bacaKota('Citeureup / Bogor'), { kota: 'Citeureup / Bogor', provinsi: '' });
assert.deepEqual(bacaKota(null), { kota: '', provinsi: '' });
const r = rekapKota([{ kota: 'Surabaya' }, { kota: 'Kota Surabaya' }, { kota: 'Jabodetabek' }, { kota: null }]);
assert.deepEqual(r.kota[0], { nama: 'Kota Surabaya', provinsi: 'Jawa Timur', jumlah: 2 });
assert.equal(r.kosong, 1);
assert.equal(r.provinsi.reduce((a, p) => a + p.jumlah, 0), 3);

// Tanda tangan laporan tetap "Surabaya".
for (const [a, b] of [['Kota Surabaya', 'Surabaya'], ['Kabupaten Sleman', 'Sleman'], ['Surabaya', 'Surabaya'], ['Kabupaten Kotabaru', 'Kotabaru'], ['', ''], [undefined, '']]) assert.equal(tanpaJenis(a), b);
assert.match(baca('src/lib/laporan/pdfLaporan.js'), /tanpaJenis\(settings\?\.kota_komunitas\) \|\| 'Kota'/);

// Wajib di pendaftaran; ajakan di Home hanya untuk mode admin.
const daftar = baca('src/pages/RegisterPage.jsx');
assert.equal((daftar.match(/if \(!form\.kota_komunitas\)/g) || []).length, 2);
assert.match(daftar, /kota_komunitas: form\.kota_komunitas/);
assert.match(baca('src/pages/HomePage.jsx'), /\{isAdminMode && !modeWarga && perluKota && /);

// SQL 63: hanya menambah "kota"; hasil lain sama persis, dan pembatalannya mengembalikan semula.
const db = new PGlite();
const isi = f => baca(`supabase/sql/${f}`);
await db.exec(`
  CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA danawarga_private;
  CREATE FUNCTION danawarga_private.superadmin_from_token(p_token text) RETURNS text LANGUAGE sql AS $$ SELECT CASE WHEN p_token = 'sah' THEN 'boss' END $$;
  CREATE TABLE public.accounts(id text); CREATE TABLE public.platform_donations(nominal numeric);
  CREATE TABLE public.warga(tenant_id text, nama text, hp text, hp2 text, roles text[], aktif boolean, status text, created_at timestamptz);
  CREATE TABLE public.komunitas(id text, nama text, status text, created_at timestamptz);
  CREATE TABLE public.settings(tenant_id text, nama_komunitas text, nama_rt text, jenis_komunitas text, kota_komunitas text);
  CREATE TABLE public.transaksi(tenant_id text, created_at timestamptz);
  INSERT INTO public.komunitas VALUES ('T1', 'Satu', 'active', '2026-05-01'), ('T2', 'Dua', NULL, '2026-06-01');
  INSERT INTO public.settings VALUES ('T1', 'Satu', '', 'RT/RW', ' Kota Surabaya '), ('T2', 'Dua', '', '', '');
`);
const lihat = async t => (await db.query('SELECT public.dw_superadmin_overview($1) r', [t])).rows[0].r;
await db.exec(isi('supabase-kota-superadmin-63-rollback.sql'));
const { generated_at: _a, ...sebelum } = await lihat('sah');
assert.ok(!('kota' in sebelum.tenants[0]));
await db.exec(isi('supabase-kota-superadmin-63-install.sql'));
await db.exec(isi('supabase-kota-superadmin-63-install.sql')); // aman diulang
const { generated_at: _b, ...sesudah } = await lihat('sah');
assert.equal(sesudah.tenants.find(t => t.id === 'T1').kota, 'Kota Surabaya');
assert.equal(sesudah.tenants.find(t => t.id === 'T2').kota, null);
assert.deepEqual({ ...sesudah, tenants: sesudah.tenants.map(({ kota: _k, ...t }) => t) }, sebelum);
assert.equal((await lihat('palsu')).unauthorized, true);
await db.exec(isi('supabase-kota-superadmin-63-rollback.sql'));
assert.deepEqual((await lihat('sah')).tenants, sebelum.tenants);
await db.close();

console.log('OK: kabupaten/kota komunitas & SQL 63');
