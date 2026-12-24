// Uji SQL 49 (link bukti publik) di PostgreSQL dalam memori. Tidak pernah terhubung ke Supabase.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const sql = name => readFileSync(new URL(`../supabase/sql/${name}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const INSTALL = sql('supabase-link-bukti-49-install.sql');
const s23 = sql('supabase-keamanan-tahap2a-23-install.sql');
const HELPER = s23.slice(s23.indexOf('CREATE SCHEMA IF NOT EXISTS danawarga_rls;'), s23.indexOf('GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA danawarga_rls'));

const db = new PGlite();
const satu = async (t, p) => Object.values((await db.query(t, p)).rows[0])[0];
await db.exec(`
  CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA danawarga_private;
  CREATE TABLE komunitas(id text PRIMARY KEY, nama text);
  CREATE TABLE settings(tenant_id text PRIMARY KEY, nama_komunitas text);
  CREATE TABLE warga(id text, tenant_id text, nama text, account_id text, parent_id text);
  CREATE TABLE memberships(account_id text, tenant_id text, warga_id text, roles text[], status text, aktif boolean);
  CREATE TABLE funds(id text, tenant_id text, nama text, saldo numeric, is_arisan boolean);
  CREATE TABLE transfer_reports(id text, tenant_id text, warga_id text, status text);
  CREATE TABLE transaksi(id text, tenant_id text, tanggal date, jenis_txn text, jenis text, dana text, jumlah numeric, keterangan text,
    warga_id text, metode text, jenis_simpanan text, bulan text, metadata jsonb, idempotency_key text);
  INSERT INTO komunitas VALUES('A','RT A'),('B','RT B');
  INSERT INTO settings VALUES('A','RT 01 Melati'),('B',NULL);
  INSERT INTO warga VALUES('w1','A','Sukarti, Se.','ac1',NULL),('w2','A','Budi Santoso','ac2',NULL),('w9','B','Orang Lain','ac9',NULL),('wb','A','Bendahara','acb',NULL),('wk','A','Koord','ack',NULL);
  INSERT INTO memberships VALUES('ac1','A','w1','{warga}','approved',true),('ac2','A','w2','{warga}','approved',true),('ac9','B','w9','{admin}','approved',true),
    ('acb','A','wb','{warga,bendahara}','approved',true),('ack','A','wk','{warga,koordinator}','approved',true);
  INSERT INTO funds VALUES('KAS','A','Kas RT',5000000,false),('FUND-x','A','Arisan Ibu',0,true),('SP','A','Simpan Pinjam',900000,false),('KAS','B','Kas B',10,false);
  INSERT INTO transfer_reports VALUES('mrep1abc','A','w1','DIPROSES'),('mrep2','A','w1','MENUNGGU_KONFIRMASI');
  INSERT INTO transaksi VALUES
    ('t1','A','2026-12-24','ANGSURAN','MASUK','SP',500000,'Angsuran: Berobat (Sukarti, Se.) - Cash [AMP:AMP-3456b6e0aa]','w1','cash','reguler',NULL,'{"source_admin_batch":"AMP-3456b6e0aa"}','AMP:x:1'),
    ('t2','A','2026-12-24','LAIN_LAIN','MASUK','SP',10000,'Pendapatan Jasa Admin: Berobat (Sukarti, Se.) - Cash','w1','cash','reguler',NULL,'{"source_admin_batch":"AMP-3456b6e0aa"}','AMP:x:2'),
    ('t3','A','2026-12-20','IURAN','MASUK','KAS',20000,'Iuran Sampah - Budi Santoso [TR:mrep1abc]','w2',NULL,'reguler','2026-12',NULL,'M:1'),
    ('t4','A','2026-12-20','IURAN','MASUK','KAS',20000,'Iuran Sampah [TR:mrep1abc]','w1',NULL,'reguler','2026-11',NULL,'M:2'),
    ('t5','A','2026-12-20','IURAN','MASUK','FUND-x',50000,'Setoran Arisan','w1',NULL,'reguler','2026-12','{"source_report_id":"mrep1abc"}','M:3'),
    ('t6','A','2026-12-20','PENGELUARAN','KELUAR','KAS',777,'x [TR:mrep1abc]','w1',NULL,'reguler',NULL,NULL,'M:4'),
    ('t7','B','2026-12-20','IURAN','MASUK','KAS',99,'x [TR:mrep1abc]','w9',NULL,'reguler','2026-12',NULL,'M:5');
`);
await assert.rejects(db.exec(INSTALL), /SQL 23 belum/); await db.exec('ROLLBACK');
await db.exec(HELPER + 'GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA danawarga_rls TO anon, authenticated, service_role;');
const potret = async () => JSON.stringify([(await db.query('SELECT * FROM transaksi ORDER BY id')).rows, (await db.query('SELECT * FROM funds ORDER BY tenant_id, id')).rows]);
const awal = await potret();
await db.exec(INSTALL);

const sebagai = async (akun, t, p) => {
  await db.query("SELECT set_config('request.jwt.claims', $1, false)", [akun ? JSON.stringify({ role: 'authenticated', app_metadata: { account_id: akun } }) : '']);
  await db.exec(`SET ROLE ${akun ? 'authenticated' : 'anon'}`);
  try { return await satu(t, p); } finally { await db.exec('RESET ROLE'); }
};
const buat = (akun, tenant, sumber, ref, warga = null) => sebagai(akun, 'SELECT dw_bukti_buat($1,$2,$3,$4)', [tenant, sumber, ref, warga]);
const lihat = kode => sebagai(null, 'SELECT dw_bukti_lihat($1)', [kode]);
const AMP = 'AMP-3456b6e0aa';

// Yang tidak berhak: tanpa kartu, komunitas lain, warga lain, koordinator.
for (const a of [null, 'ac9', 'ac2', 'ack']) assert.equal((await buat(a, 'A', 'AMP', AMP)).ok, false, String(a));
for (const a of [null, 'ac9', 'ac2']) assert.equal((await buat(a, 'A', 'TR', 'mrep1abc')).ok, false, String(a));
assert.equal(await satu('SELECT count(*)::int FROM danawarga_private.bukti_link'), 0);

// Belum disetujui / tidak ada / sumber ngawur.
assert.equal((await buat('ac1', 'A', 'TR', 'mrep2')).alasan, 'belum_tercatat');
assert.equal((await buat('acb', 'A', 'AMP', 'AMP-tidakada')).alasan, 'belum_tercatat');
for (const [s, r] of [['XX', AMP], [null, AMP], ['AMP', ''], ['TR', null]]) assert.equal((await buat('acb', 'A', s, r)).alasan, 'tidak_sah');

// Setoran admin: kode acak, sama bila diminta lagi; pemiliknya juga boleh.
const amp = await buat('acb', 'A', 'AMP', AMP, 'w1');
assert.match(amp.kode, /^[0-9a-f]{20}$/); assert.equal(amp.warga_id, 'w1');
assert.deepEqual(await buat('acb', 'A', 'AMP', AMP, 'w2'), amp);
assert.deepEqual(await buat('ac1', 'A', 'AMP', AMP), amp);
assert.equal((await buat('ac2', 'A', 'AMP', AMP)).alasan, 'ditolak');
const isi = await lihat(amp.kode);
assert.deepEqual(isi, { ada: true, komunitas: 'RT 01 Melati', warga: 'Suk*** S.', tanggal: '2026-12-24', metode: 'cash', kode: 'AMP-3456b6e0', total: 510000,
  item: [{ jenis: 'Angsuran pinjaman', nama: '', bulan: [], jumlah: 500000 }, { jenis: 'Biaya admin pinjaman', nama: '', bulan: [], jumlah: 10000 }] });

// Transfer warga: bulan digabung, pengeluaran dan komunitas lain tidak ikut terhitung.
const tr = await buat('ac1', 'A', 'TR', 'mrep1abc');
assert.equal(tr.warga_id, 'w1');
const isiTr = await lihat(tr.kode);
assert.equal(isiTr.total, 90000); assert.equal(isiTr.metode, 'transfer'); assert.equal(isiTr.warga, 'Suk*** S.'); assert.equal(isiTr.kode, 'TR-mrep1abc');
assert.deepEqual(isiTr.item, [{ jenis: 'Iuran', nama: 'Kas RT', bulan: ['2026-11', '2026-12'], jumlah: 40000 }, { jenis: 'Arisan', nama: 'Arisan Ibu', bulan: ['2026-12'], jumlah: 50000 }]);
// Tidak ada nama lengkap, keperluan pinjaman, atau saldo yang bocor.
assert.doesNotMatch(JSON.stringify([isi, isiTr]), /Sukarti|Budi|Berobat|Santoso|5000000|900000|w1|w2/);
// Ref yang sama di komunitas lain: bukti terpisah.
const trB = await buat('ac9', 'B', 'TR', 'mrep1abc');
assert.notEqual(trB.kode, tr.kode); assert.equal((await lihat(trB.kode)).total, 99); assert.equal((await lihat(trB.kode)).komunitas, 'RT B');

// Kode salah, nama tersamar, tabel tertutup.
for (const k of [null, '', 'x', AMP, '0'.repeat(20), "' OR 1=1 --", amp.kode.slice(0, 19), amp.kode.toUpperCase() + 'A']) assert.deepEqual(await lihat(k), { ada: false }, String(k));
for (const [n, h] of [['Adi', 'A***'], ['Siti', 'Si***'], ['Al', 'A***'], ['', 'Warga'], [null, 'Warga'], ['Budi Santoso Jaya', 'Bu*** S.'], ['  Sukarti, Se.', 'Suk*** S.']]) assert.equal(await satu('SELECT danawarga_private.nama_samar($1)', [n]), h, String(n));
await assert.rejects(sebagai('acb', 'SELECT count(*) FROM danawarga_private.bukti_link'), /permission denied/);
await assert.rejects(sebagai('acb', "SELECT danawarga_private.bukti_baris('A','AMP','x')"), /permission denied/);

// Saklar komunitas: link mati, lalu hidup lagi dengan kode yang sama.
await db.exec("UPDATE settings SET bukti_link_aktif = false WHERE tenant_id = 'A'");
assert.deepEqual(await lihat(amp.kode), { ada: false }); assert.equal((await buat('acb', 'A', 'AMP', AMP)).alasan, 'mati');
assert.equal((await lihat(trB.kode)).ada, true);
await db.exec("UPDATE settings SET bukti_link_aktif = true WHERE tenant_id = 'A'");
assert.equal((await lihat(amp.kode)).ada, true);

// Tidak ada transaksi/saldo yang berubah; jalan ulang aman.
await db.exec(INSTALL);
assert.equal(await potret(), awal);
assert.deepEqual(await buat('acb', 'A', 'AMP', AMP), amp);

// Transaksi dikoreksi atau dihapus: bukti mengikuti.
await db.exec("DELETE FROM transaksi WHERE id = 't2'"); assert.equal((await lihat(amp.kode)).total, 500000);
await db.exec("DELETE FROM transaksi WHERE id = 't1'"); assert.deepEqual(await lihat(amp.kode), { ada: false });

await db.exec(sql('supabase-link-bukti-49-rollback.sql'));
assert.equal(await satu("SELECT to_regclass('danawarga_private.bukti_link')"), null);
console.log('OK link bukti SQL 49');
