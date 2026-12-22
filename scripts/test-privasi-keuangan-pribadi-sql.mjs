// Tes SQL 30: catatan Keuangan Pribadi hanya untuk pemiliknya. PGlite, tanpa Supabase.
// Memakai fungsi identitas ASLI dari SQL 23 (bagian 1).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const source = file => readFileSync(new URL(`../supabase/sql/${file}`, import.meta.url), 'utf8');
const db = new PGlite();
let passed = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); passed++; };
const rows = async (sql) => (await db.query(sql)).rows;
const one = async (sql) => (await db.query(sql)).rows[0];
const fails = async (sql, msg) => {
  let error = null;
  try { await db.exec(sql); } catch (err) { error = err; }
  assert.ok(error, msg);
  passed++;
};

// Masuk sebagai peran tertentu. account = null → anon (HP tanpa kartu).
const as = async (account) => {
  await db.exec('RESET ROLE');
  if (account === null) {
    await db.exec(`SELECT set_config('request.jwt.claims', '', false); SET ROLE anon;`);
  } else {
    const claims = JSON.stringify({ app_metadata: { account_id: account } });
    await db.exec(`SELECT set_config('request.jwt.claims', '${claims}', false); SET ROLE authenticated;`);
  }
};
const admin = () => db.exec(`RESET ROLE; SELECT set_config('request.jwt.claims', '', false);`);

// ── Kondisi live sebelum SQL 30 ──
await db.exec(`
  CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
  CREATE SCHEMA danawarga_private;
  GRANT USAGE ON SCHEMA public TO anon, authenticated;
  CREATE TABLE warga(id text PRIMARY KEY, tenant_id text, account_id text, parent_id text);
  CREATE TABLE memberships(account_id text, tenant_id text, warga_id text, roles text[], aktif boolean, status text);
  CREATE TABLE personal_finance_setups(id text PRIMARY KEY, tenant_id text, owner_key text, warga_id text, note text);
  CREATE TABLE personal_finance_monthly_targets(id text PRIMARY KEY, tenant_id text, owner_key text, warga_id text, month text, target_expense numeric);
  CREATE TABLE personal_finance_transactions(id text PRIMARY KEY, tenant_id text, owner_key text, warga_id text, amount numeric, note text);
  ALTER TABLE personal_finance_setups ENABLE ROW LEVEL SECURITY;
  ALTER TABLE personal_finance_monthly_targets ENABLE ROW LEVEL SECURITY;
  ALTER TABLE personal_finance_transactions ENABLE ROW LEVEL SECURITY;
  CREATE POLICY "Allow All on setups" ON personal_finance_setups FOR ALL USING (true) WITH CHECK (true);
  CREATE POLICY "Allow All on targets" ON personal_finance_monthly_targets FOR ALL USING (true) WITH CHECK (true);
  CREATE POLICY "Allow All on transactions" ON personal_finance_transactions FOR ALL USING (true) WITH CHECK (true);
  GRANT SELECT, INSERT, UPDATE, DELETE ON personal_finance_setups, personal_finance_monthly_targets, personal_finance_transactions TO anon, authenticated;
  GRANT SELECT ON warga, memberships TO anon, authenticated;

  -- Budi (akun ACC1) di komunitas A; Sari (ACC2) di komunitas A; Budi juga punya sub-akun anak.
  INSERT INTO warga VALUES ('W1','A','ACC1',NULL), ('W2','A','ACC2',NULL), ('W3','A',NULL,'W1'), ('W9','B','ACC1',NULL);
  INSERT INTO memberships VALUES ('ACC1','A','W1','{warga}',true,'approved'), ('ACC2','A','W2','{warga}',true,'approved'), ('ACC1','B','W9','{warga}',true,'approved');
  INSERT INTO personal_finance_setups VALUES ('S1','A','0811','W1','gaji budi'), ('S2','A','0822','W2','gaji sari');
  INSERT INTO personal_finance_monthly_targets VALUES ('M1','A','0811','W1','2026-12',2000000), ('M2','A','0822','W2','2026-12',3000000);
  INSERT INTO personal_finance_transactions VALUES ('T1','A','0811','W1',50000,'makan budi'), ('T2','A','0822','W2',75000,'obat sari'), ('T3','A','0811','W3',10000,'jajan anak');
`);
// Fungsi identitas asli dari SQL 23 (bagian 1 saja).
const sql23 = source('supabase-keamanan-tahap2a-23-install.sql');
const bagian1 = sql23.slice(sql23.indexOf('CREATE SCHEMA IF NOT EXISTS danawarga_rls'), sql23.indexOf('-- ── 2.'));
await db.exec(bagian1);

// Celah sekarang: HP tanpa kartu membaca catatan semua orang.
await as(null);
eq(Number((await one('SELECT count(*) n FROM personal_finance_transactions')).n), 3, 'SEBELUM: anon membaca semua catatan (celah)');
await admin();

// ── Pasang SQL 30 (dua kali, harus aman) ──
await db.exec(source('supabase-privasi-keuangan-pribadi-30-install.sql'));
await db.exec(source('supabase-privasi-keuangan-pribadi-30-install.sql'));

// HP tanpa kartu: tidak punya hak sama sekali.
await as(null);
await fails('SELECT * FROM personal_finance_transactions', 'anon tidak bisa membaca');
await fails(`INSERT INTO personal_finance_transactions VALUES ('X','A','0811','W1',1,'x')`, 'anon tidak bisa menulis');
await fails(`DELETE FROM personal_finance_transactions`, 'anon tidak bisa menghapus');

// Budi (ACC1): hanya miliknya (termasuk sub-akun anak W3), tidak melihat milik Sari.
await as('ACC1');
eq((await rows('SELECT id FROM personal_finance_transactions ORDER BY id')).map(r => r.id), ['T1', 'T3'], 'Budi melihat catatan sendiri + sub-akun');
eq((await rows('SELECT id FROM personal_finance_setups')).map(r => r.id), ['S1'], 'Budi melihat setup sendiri');
eq((await rows('SELECT id FROM personal_finance_monthly_targets')).map(r => r.id), ['M1'], 'Budi melihat target sendiri');

// Budi tidak bisa menimpa / menghapus milik Sari.
await db.exec(`UPDATE personal_finance_transactions SET note='diubah' WHERE id='T2'`);
await db.exec(`DELETE FROM personal_finance_transactions WHERE id='T2'`);
await fails(`INSERT INTO personal_finance_transactions VALUES ('T2','A','0822','W2',1,'timpa') ON CONFLICT (id) DO UPDATE SET note = EXCLUDED.note`, 'upsert ke id milik Sari ditolak');
await fails(`INSERT INTO personal_finance_transactions VALUES ('T9','A','0811','W2',1,'atas nama sari')`, 'menulis atas nama warga lain ditolak');
await fails(`UPDATE personal_finance_transactions SET warga_id='W2' WHERE id='T1'`, 'memindahkan catatan ke warga lain ditolak');
await fails(`INSERT INTO personal_finance_transactions VALUES ('T8','B','0811','W1',1,'tenant salah')`, 'warga_id dari komunitas lain ditolak');

// Budi bisa mencatat, mengubah, menghapus miliknya sendiri (jalur aplikasi: upsert by id).
await db.exec(`INSERT INTO personal_finance_transactions VALUES ('T4','A','0811','W1',20000,'parkir') ON CONFLICT (id) DO UPDATE SET note = EXCLUDED.note`);
await db.exec(`INSERT INTO personal_finance_transactions VALUES ('T4','A','0811','W1',20000,'parkir motor') ON CONFLICT (id) DO UPDATE SET note = EXCLUDED.note`);
await db.exec(`DELETE FROM personal_finance_transactions WHERE id='T1'`);
await db.exec(`INSERT INTO personal_finance_setups VALUES ('S1','A','0811','W1','gaji naik') ON CONFLICT (id) DO UPDATE SET note = EXCLUDED.note`);
await db.exec(`INSERT INTO personal_finance_transactions VALUES ('T5','B','0811','W9',5000,'komunitas B')`);
eq((await rows('SELECT id, note FROM personal_finance_transactions ORDER BY id')).map(r => `${r.id}:${r.note}`),
  ['T3:jajan anak', 'T4:parkir motor', 'T5:komunitas B'], 'Budi mengelola catatannya sendiri di kedua komunitas');

// Sari: catatannya utuh, tidak melihat milik Budi.
await as('ACC2');
eq((await rows('SELECT id, note FROM personal_finance_transactions')).map(r => `${r.id}:${r.note}`), ['T2:obat sari'], 'catatan Sari utuh & hanya miliknya');
eq((await rows('SELECT note FROM personal_finance_setups')).map(r => r.note), ['gaji sari'], 'setup Sari utuh');

// Kartu tanpa akun yang cocok: tidak melihat apa pun.
await as('ACC_ASING');
eq(Number((await one('SELECT count(*) n FROM personal_finance_transactions')).n), 0, 'akun asing tidak melihat apa pun');

// Cek file.
await admin();
let check = await one(source('supabase-privasi-keuangan-pribadi-30-check.sql'));
eq([check.terkunci, Number(check.policy_terbuka), Number(check.policy_pemilik), Number(check.anon_punya_hak)], [true, 0, 3, 0], 'file cek: terkunci');
eq([Number(check.baris_setup), Number(check.baris_target)], [2, 2], 'SQL 30 tidak menghapus baris');

// Rollback: kembali seperti semula.
await db.exec(source('supabase-privasi-keuangan-pribadi-30-rollback.sql'));
check = await one(source('supabase-privasi-keuangan-pribadi-30-check.sql'));
eq([check.terkunci, Number(check.policy_terbuka), Number(check.policy_pemilik), Number(check.anon_punya_hak)], [false, 3, 0, 3], 'rollback: kembali terbuka');
await as(null);
eq(Number((await one('SELECT count(*) n FROM personal_finance_transactions')).n), 4, 'rollback: anon membaca lagi (perilaku lama)');

console.log(`[test-privasi-keuangan-pribadi-sql] lolos ${passed} cek, gagal=0`);
