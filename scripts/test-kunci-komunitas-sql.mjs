// Tes SQL 27: baris data tidak bisa dipindah ke komunitas lain. PGlite, tanpa Supabase.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const source = file => readFileSync(new URL(`../supabase/sql/${file}`, import.meta.url), 'utf8');
const db = new PGlite();
let passed = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); passed++; };
const one = async (sql, params = []) => (await db.query(sql, params)).rows[0];
const rejects = async (sql, msg) => {
  let error = null;
  try { await db.exec(sql); } catch (err) { error = err; }
  assert.ok(error, msg);
  assert.match(String(error.message), /komunitas lain/, msg);
  passed++;
};

await db.exec(`
  CREATE ROLE anon; CREATE ROLE authenticated;
  CREATE TABLE transaksi(id text PRIMARY KEY, tenant_id text, jumlah numeric, dana text);
  CREATE TABLE loans(id text PRIMARY KEY, tenant_id text, sisa numeric);
  CREATE TABLE settings(id text PRIMARY KEY, tenant_id text UNIQUE, nama text);
  -- Pencatat saldo sederhana: meniru trigger AFTER yang menghitung saldo dari transaksi.
  CREATE TABLE saldo(tenant_id text PRIMARY KEY, total numeric DEFAULT 0);
  CREATE FUNCTION hitung_saldo() RETURNS trigger LANGUAGE plpgsql AS $$
  BEGIN
    DELETE FROM saldo;
    INSERT INTO saldo SELECT tenant_id, sum(jumlah) FROM transaksi WHERE tenant_id IS NOT NULL GROUP BY tenant_id;
    RETURN NULL;
  END $$;
  CREATE TRIGGER zz_saldo AFTER INSERT OR UPDATE OR DELETE ON transaksi FOR EACH STATEMENT EXECUTE FUNCTION hitung_saldo();
`);
// Tabel lain di daftar tidak ada di sini: harus dilewati tanpa error.
await db.exec(source('supabase-kunci-komunitas-27-install.sql'));
await db.exec(source('supabase-kunci-komunitas-27-install.sql'));
eq(Number((await one(`SELECT count(*) n FROM pg_trigger WHERE tgname='aa_lock_row_tenant'`)).n), 3, 'terpasang di 3 tabel yang ada, dua kali pasang tetap 3');

await db.exec(`INSERT INTO transaksi VALUES ('T1','A',100000,'KAS'), ('T2','B',50000,'KAS')`);
const saldoA = async () => Number((await one(`SELECT total FROM saldo WHERE tenant_id='A'`)).total);
eq(await saldoA(), 100000);

// Upsert dari komunitas B dengan id milik A: ditolak, isi & saldo A tetap.
await rejects(`INSERT INTO transaksi VALUES ('T1','B',999,'LAIN')
  ON CONFLICT (id) DO UPDATE SET tenant_id=EXCLUDED.tenant_id, jumlah=EXCLUDED.jumlah, dana=EXCLUDED.dana`,
  'upsert lintas komunitas ditolak');
let r = await one(`SELECT tenant_id, jumlah, dana FROM transaksi WHERE id='T1'`);
eq([r.tenant_id, Number(r.jumlah), r.dana], ['A', 100000, 'KAS'], 'baris A utuh');
eq(await saldoA(), 100000, 'saldo A tidak berubah');

// UPDATE langsung tenant_id juga ditolak.
await rejects(`UPDATE loans SET tenant_id='B' WHERE id='L1'; INSERT INTO loans VALUES ('L1','A',500); UPDATE loans SET tenant_id='B' WHERE id='L1'`,
  'update tenant_id ditolak');
eq((await one(`SELECT tenant_id FROM loans WHERE id='L1'`))?.tenant_id ?? null, null, 'transaksi gagal di-rollback utuh');
await db.exec(`INSERT INTO loans VALUES ('L1','A',500)`);
await rejects(`UPDATE loans SET tenant_id='B' WHERE id='L1'`, 'update tenant_id loans ditolak');

// Jalur biasa tetap jalan: upsert dari komunitas yang sama, kirim tenant_id yang sama.
await db.exec(`INSERT INTO transaksi VALUES ('T1','A',120000,'KAS')
  ON CONFLICT (id) DO UPDATE SET tenant_id=EXCLUDED.tenant_id, jumlah=EXCLUDED.jumlah`);
eq(await saldoA(), 120000, 'upsert komunitas sendiri tetap boleh');
await db.exec(`UPDATE loans SET sisa=0 WHERE id='L1'`);
eq(Number((await one(`SELECT sisa FROM loans WHERE id='L1'`)).sisa), 0, 'update kolom lain tetap boleh');

// tenant_id NULL boleh diisi (jalur perbaikan data).
await db.exec(`INSERT INTO transaksi VALUES ('T3',NULL,1,'KAS'); UPDATE transaksi SET tenant_id='A' WHERE id='T3'`);
eq((await one(`SELECT tenant_id FROM transaksi WHERE id='T3'`)).tenant_id, 'A', 'NULL boleh diisi');

// settings (upsert per tenant) tetap jalan.
await db.exec(`INSERT INTO settings VALUES ('S1','A','RT 1') ON CONFLICT (tenant_id) DO UPDATE SET nama=EXCLUDED.nama`);
await db.exec(`INSERT INTO settings VALUES ('S1','A','RT 01') ON CONFLICT (tenant_id) DO UPDATE SET nama=EXCLUDED.nama`);
eq((await one(`SELECT nama FROM settings WHERE tenant_id='A'`)).nama, 'RT 01');

// Hapus tetap boleh (kunci hanya untuk UPDATE tenant_id).
await db.exec(`DELETE FROM transaksi WHERE id='T3'`);
eq((await one(`SELECT count(*) n FROM transaksi WHERE id='T3'`)).n, 0);

// Rollback melepas kunci.
await db.exec(source('supabase-kunci-komunitas-27-rollback.sql'));
eq(Number((await one(`SELECT count(*) n FROM pg_trigger WHERE tgname='aa_lock_row_tenant'`)).n), 0, 'rollback melepas semua trigger');

// Cek hanya membaca dan menampilkan status.
await db.exec(source('supabase-kunci-komunitas-27-install.sql'));
const check = (await db.query(source('supabase-kunci-komunitas-27-check.sql'))).rows;
eq(check.map(x => [x.tabel, x.terpasang]), [['loans', true], ['settings', true], ['transaksi', true]], 'file cek');

console.log(`[test-kunci-komunitas-sql] lolos ${passed} cek, gagal=0`);
