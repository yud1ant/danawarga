// Uji SQL 70 (link bukti pencairan arisan) di PostgreSQL dalam memori. Tidak pernah terhubung ke Supabase.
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
const INSTALL70 = sql('supabase-bukti-arisan-70-install.sql');
await db.exec(HELPER + 'GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA danawarga_rls TO anon, authenticated, service_role;');
await assert.rejects(db.exec(INSTALL70), /SQL 49 belum/); await db.exec('ROLLBACK');
await db.exec(INSTALL);
await db.exec(`INSERT INTO transaksi VALUES
  ('cair-0001abcd','A','2026-12-31','PENGELUARAN','KELUAR','FUND-x',200000,'Pencairan Arisan Ibu - Pemenang: Sukarti','w1','transfer','reguler',NULL,'{"arisan":{"arisan_id":"x","payout_to":"w1"}}',NULL),
  ('keluar-biasa','A','2026-12-31','PENGELUARAN','KELUAR','KAS',5000,'Beli sapu','w1','cash','reguler',NULL,'{}',NULL),
  ('cair-salah','A','2026-12-31','PENGELUARAN','KELUAR','FUND-x',9,'x','w2','cash','reguler',NULL,'{"arisan":{"payout_to":"w1"}}',NULL)`);
const potret = async () => JSON.stringify([(await db.query('SELECT * FROM transaksi ORDER BY id')).rows, (await db.query('SELECT * FROM funds ORDER BY tenant_id, id')).rows]);
const awal = await potret();

const sebagai = async (akun, t, p) => {
  await db.query("SELECT set_config('request.jwt.claims', $1, false)", [akun ? JSON.stringify({ role: 'authenticated', app_metadata: { account_id: akun } }) : '']);
  await db.exec(`SET ROLE ${akun ? 'authenticated' : 'anon'}`);
  try { return await satu(t, p); } finally { await db.exec('RESET ROLE'); }
};
const buat = (akun, tenant, sumber, ref, warga = null) => sebagai(akun, 'SELECT dw_bukti_buat($1,$2,$3,$4)', [tenant, sumber, ref, warga]);
const lihat = kode => sebagai(null, 'SELECT dw_bukti_lihat($1)', [kode]);
const AMP = 'AMP-3456b6e0aa'; const CAIR = 'cair-0001abcd';

// Sebelum SQL 70: ditolak dengan rapi, jadi aplikasi memakai teks tanpa link.
assert.deepEqual(await buat('acb', 'A', 'ARISAN', CAIR), { ok: false, alasan: 'tidak_sah' });
const amp = await buat('acb', 'A', 'AMP', AMP, 'w1'); const tr = await buat('ac1', 'A', 'TR', 'mrep1abc');
const lama = [await lihat(amp.kode), await lihat(tr.kode)];
await db.exec(INSTALL70); await db.exec(INSTALL70);

// Link setoran lama tetap sama, hanya bertambah arahnya.
assert.deepEqual([await lihat(amp.kode), await lihat(tr.kode)], lama.map(x => ({ ...x, arah: 'masuk' })));
assert.deepEqual(await buat('acb', 'A', 'AMP', AMP, 'w1'), amp);

// Yang boleh: admin/bendahara dan pemenangnya sendiri.
for (const a of [null, 'ac9', 'ac2', 'ack']) assert.equal((await buat(a, 'A', 'ARISAN', CAIR)).alasan, 'ditolak', String(a));
const cair = await buat('acb', 'A', 'ARISAN', CAIR, 'w2');
assert.match(cair.kode, /^[0-9a-f]{20}$/); assert.equal(cair.warga_id, 'w1', 'penerima dari transaksinya, bukan kiriman aplikasi');
assert.deepEqual(await buat('ac1', 'A', 'ARISAN', CAIR), cair);
const isi = await lihat(cair.kode);
assert.deepEqual(isi, { ada: true, arah: 'keluar', komunitas: 'RT 01 Melati', warga: 'Suk*** S.', tanggal: '2026-12-31', metode: 'transfer', kode: 'AR-0001abcd', total: 200000,
  item: [{ jenis: 'Pencairan arisan', nama: 'Arisan Ibu', bulan: [], jumlah: 200000 }] });
assert.doesNotMatch(JSON.stringify(isi), /Sukarti|w1/);

// Pengeluaran biasa, penerima tidak cocok, komunitas lain, dan setoran tidak bisa dijadikan bukti pencairan.
for (const ref of ['keluar-biasa', 'cair-salah', 't1', 'tidakada']) assert.equal((await buat('acb', 'A', 'ARISAN', ref)).alasan, 'belum_tercatat', ref);
assert.equal((await buat('ac9', 'B', 'ARISAN', CAIR)).alasan, 'belum_tercatat');
assert.equal((await buat('acb', 'A', 'XX', CAIR)).alasan, 'tidak_sah');
await db.exec("UPDATE settings SET bukti_link_aktif = false WHERE tenant_id = 'A'"); assert.deepEqual(await lihat(cair.kode), { ada: false });
await db.exec("UPDATE settings SET bukti_link_aktif = NULL WHERE tenant_id = 'A'");
assert.equal(await potret(), awal, 'transaksi dan saldo tidak berubah');

// Pembatalan: kembali persis seperti SQL 49.
await db.exec(sql('supabase-bukti-arisan-70-rollback.sql'));
assert.deepEqual(await lihat(cair.kode), { ada: false });
assert.deepEqual([await lihat(amp.kode), await lihat(tr.kode)], lama);
assert.equal((await buat('acb', 'A', 'ARISAN', CAIR)).alasan, 'tidak_sah');
await db.exec(INSTALL70); assert.equal((await buat('acb', 'A', 'ARISAN', CAIR)).ok, true);
await db.exec("DELETE FROM transaksi WHERE id = 'cair-0001abcd'");
assert.equal(await potret(), JSON.stringify([JSON.parse(awal)[0].filter(x => x.id !== CAIR), JSON.parse(awal)[1]]));
console.log('OK bukti arisan SQL 70');
