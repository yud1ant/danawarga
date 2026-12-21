// Tes SQL 28: warga tidak bisa ditimpa/dipindah dari komunitas lain. PGlite, tanpa Supabase.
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
const upsertWarga = (id, tenant, nama, status) => `
  INSERT INTO warga(id, tenant_id, nama, status) VALUES ('${id}', ${tenant === null ? 'NULL' : `'${tenant}'`}, '${nama}', '${status}')
  ON CONFLICT (id) DO UPDATE SET tenant_id = EXCLUDED.tenant_id, nama = EXCLUDED.nama, status = EXCLUDED.status`;

await db.exec(`
  CREATE ROLE anon; CREATE ROLE authenticated;
  CREATE SCHEMA danawarga_private;
  CREATE TABLE warga(id text PRIMARY KEY, tenant_id text, nama text, status text);
`);

// Kondisi live sekarang: kunci gaya SQL 21 (diam-diam). Isi tetap tertimpa → ini celahnya.
await db.exec(`
  CREATE FUNCTION danawarga_private.lock_warga_tenant() RETURNS trigger LANGUAGE plpgsql AS $$
  BEGIN NEW.tenant_id := OLD.tenant_id; RETURN NEW; END $$;
  CREATE TRIGGER aa_lock_warga_tenant BEFORE UPDATE OF tenant_id ON warga
    FOR EACH ROW EXECUTE FUNCTION danawarga_private.lock_warga_tenant();
  INSERT INTO warga VALUES ('W1','A','Budi','approved');
`);
await db.exec(upsertWarga('W1', 'B', 'Orang Lain', 'pending_join'));
let r = await one(`SELECT tenant_id, nama, status FROM warga WHERE id='W1'`);
eq([r.tenant_id, r.nama], ['A', 'Orang Lain'], 'SQL 21: komunitas tetap tapi nama tertimpa (celah yang ditambal)');
await db.exec(`UPDATE warga SET nama='Budi', status='approved' WHERE id='W1'`);

// Pasang SQL 28 (dua kali, harus aman).
await db.exec(source('supabase-kunci-warga-28-install.sql'));
await db.exec(source('supabase-kunci-warga-28-install.sql'));

await rejects(upsertWarga('W1', 'B', 'Orang Lain', 'pending_join'), 'upsert warga lintas komunitas ditolak');
r = await one(`SELECT tenant_id, nama, status FROM warga WHERE id='W1'`);
eq([r.tenant_id, r.nama, r.status], ['A', 'Budi', 'approved'], 'isi warga utuh');
await rejects(`UPDATE warga SET tenant_id='B' WHERE id='W1'`, 'update tenant_id langsung ditolak');

// Jalur biasa tetap jalan.
await db.exec(upsertWarga('W1', 'A', 'Budi Santoso', 'approved'));
eq((await one(`SELECT nama FROM warga WHERE id='W1'`)).nama, 'Budi Santoso', 'upsert komunitas sendiri boleh');
await db.exec(`UPDATE warga SET status='pending_join' WHERE id='W1'`);
eq((await one(`SELECT status FROM warga WHERE id='W1'`)).status, 'pending_join', 'update kolom lain boleh');
// Bergabung ke komunitas lain = baris baru, id baru.
await db.exec(upsertWarga('W2', 'B', 'Budi Santoso', 'pending_join'));
eq(Number((await one(`SELECT count(*) n FROM warga`)).n), 2, 'baris baru di komunitas lain boleh');
// tenant_id kosong boleh diisi.
await db.exec(`INSERT INTO warga VALUES ('W3', NULL, 'Tanpa Komunitas', 'approved'); UPDATE warga SET tenant_id='A' WHERE id='W3'`);
eq((await one(`SELECT tenant_id FROM warga WHERE id='W3'`)).tenant_id, 'A', 'NULL boleh diisi');

// Cek: mode tolak.
let check = await one(source('supabase-kunci-warga-28-check.sql'));
eq([check.terpasang, check.mode], [true, 'tolak'], 'file cek: tolak');

// Rollback kembali ke gaya SQL 21.
await db.exec(source('supabase-kunci-warga-28-rollback.sql'));
check = await one(source('supabase-kunci-warga-28-check.sql'));
eq([check.terpasang, check.mode], [true, 'diam-diam (SQL 21)'], 'rollback kembali ke SQL 21');
await db.exec(upsertWarga('W1', 'B', 'X', 'approved'));
eq((await one(`SELECT tenant_id FROM warga WHERE id='W1'`)).tenant_id, 'A', 'setelah rollback komunitas tetap dijaga diam-diam');

console.log(`[test-kunci-warga-sql] lolos ${passed} cek, gagal=0`);
