// Uji SQL 64 (kunci setelan komunitas) di PostgreSQL dalam memori. Tidak pernah terhubung ke Supabase.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const sql = name => readFileSync(new URL(`../supabase/sql/${name}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const INSTALL = sql('supabase-kunci-setelan-64-install.sql');
const ROLLBACK = sql('supabase-kunci-setelan-64-rollback.sql');
const db = new PGlite();
const q = async (t, p) => (await db.query(t, p)).rows;

await db.exec(`
  CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
  CREATE SCHEMA danawarga_private; CREATE SCHEMA danawarga_rls;
  CREATE TABLE memberships(id text PRIMARY KEY, account_id text, tenant_id text, roles text[], status text DEFAULT 'approved', aktif boolean DEFAULT true);
  CREATE TABLE settings(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id text UNIQUE NOT NULL, nama_komunitas text, qris_image text, rek_aktif boolean,
    rek_bank text, rek_nomor text, rek_nama text, jenis_iuran jsonb, jenis_pengeluaran jsonb, pengingat_tagihan jsonb, masjid jsonb, sp_aktif boolean, updated_at timestamptz DEFAULT now());
  CREATE TABLE danawarga_private.audit_log(id bigserial PRIMARY KEY, tabel text, operasi text, tenant_id text, row_id text, perubahan jsonb, peran_db text, account_id text, klien jsonb);
`);
await assert.rejects(db.exec(INSTALL), /SQL 23 belum/); await db.exec('ROLLBACK');

// Fungsi asli dari SQL 20 dan 23, bukan tiruan.
const S20 = sql('supabase-keamanan-tahap0-20-install.sql'); const S23 = sql('supabase-keamanan-tahap2a-23-install.sql');
const fungsi = (isi, nama) => { const m = isi.match(new RegExp(`CREATE OR REPLACE FUNCTION ${nama.replace('.', '\\.')}\\([\\s\\S]*?AS (\\$\\w*\\$)[\\s\\S]*?\\1[^;]*;`)); assert.ok(m, nama); return m[0]; };
await db.exec(fungsi(S20, 'danawarga_private.audit_capture'));
for (const f of ['danawarga_rls.dw_account_id', 'danawarga_rls.dw_roles', 'danawarga_rls.dw_has_role', 'danawarga_private.fase_b_changed_cols']) await db.exec(fungsi(S23, f));
// Tiruan pendaftaran & fungsi admin SECURITY DEFINER, seperti aslinya.
await db.exec(`
  CREATE FUNCTION dw_register_community(t text) RETURNS void LANGUAGE sql SECURITY DEFINER AS $$ INSERT INTO settings(tenant_id,nama_komunitas) VALUES(t,t) $$;
  CREATE FUNCTION dw_atur(t text) RETURNS void LANGUAGE sql SECURITY DEFINER AS $$ UPDATE settings SET sp_aktif = true WHERE tenant_id = t $$;
  GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role; GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
  INSERT INTO settings(tenant_id,nama_komunitas,qris_image,rek_nomor) VALUES('A','A','qrisA','111'),('B','B','qrisB','222');
  INSERT INTO memberships(id,account_id,tenant_id,roles,status,aktif) VALUES
    ('1','acc_admin','A','{admin,warga}','approved',true),('2','acc_bend','A','{bendahara,warga}','approved',true),('3','acc_koor','A','{koordinator}','approved',true),
    ('4','acc_budi','A','{warga}','approved',true),('5','acc_adminB','B','{admin}','approved',true),('6','acc_adminB','A','{warga}','approved',true),
    ('7','acc_mantan','A','{admin}','approved',false),('8','acc_calon','A','{admin}','pending',true),('9','acc_barengadmin','C','{admin}','approved',true);
`);
const isi = async () => JSON.stringify(await q('SELECT * FROM settings ORDER BY tenant_id'));

const lewatApi = async (acc, text, { path = '/settings', role, simpan = false } = {}) => {
  await db.exec('BEGIN');
  try {
    const claims = role ? { role } : acc ? { role: 'authenticated', app_metadata: { account_id: `acc_${acc}` } } : { role: 'anon' };
    await db.query("SELECT set_config('request.jwt.claims',$1,true), set_config('request.path',$2,true)", [JSON.stringify(claims), path]);
    await db.exec(`SET LOCAL ROLE ${role || (acc ? 'authenticated' : 'anon')}`);
    const r = await db.query(text);
    await db.exec(simpan ? 'COMMIT' : 'ROLLBACK');
    return { ok: true, n: r.affectedRows };
  } catch (e) { await db.exec('ROLLBACK'); return { ok: false, code: e.code, msg: e.message, hint: e.hint, detail: e.detail }; }
};
let cek = 0;
const boleh = async (acc, text, o) => { cek++; const r = await lewatApi(acc, text, o); assert.equal(r.ok, true, `${acc || 'tanpa kartu'} HARUS BOLEH: ${text}\n${r.msg}`); return r; };
const tolak = async (acc, text, alasan, o) => {
  cek++; const r = await lewatApi(acc, text, o);
  assert.equal(r.ok, false, `${acc || 'tanpa kartu'} HARUS DITOLAK: ${text}`);
  assert.equal(r.code, '42501', r.msg); assert.equal(r.hint, 'kunci_uang'); assert.match(r.detail, new RegExp(`tolak:${alasan}$`), text);
};
const QRIS = "UPDATE settings SET qris_image='palsu' WHERE tenant_id='A'";

// Sebelum dipasang: celahnya memang ada.
await boleh(null, QRIS);
const sebelum = await isi();
await db.exec(INSTALL); await db.exec(INSTALL);
assert.equal(await isi(), sebelum, 'pemasangan tidak boleh mengubah isi setelan');

// QRIS & rekening
await tolak(null, QRIS, 'tanpa_kartu');
for (const u of ['bend', 'koor', 'budi', 'adminB', 'mantan', 'calon', 'orangluar']) {
  await tolak(u, QRIS, 'bukan_admin');
  for (const k of ["rek_nomor='9'", "rek_nama='x'", "rek_bank='x'", 'rek_aktif=false']) await tolak(u, `UPDATE settings SET ${k} WHERE tenant_id='A'`, 'bukan_admin');
}
assert.equal((await boleh('admin', QRIS)).n, 1);
await tolak('admin', "UPDATE settings SET rek_nomor='9' WHERE tenant_id='B'", 'bukan_admin');
await tolak('admin', "UPDATE settings SET qris_image='x'", 'bukan_admin'); // semua komunitas sekaligus
await tolak('admin', "UPDATE settings SET tenant_id='Z' WHERE tenant_id='A'", 'pindah_komunitas');

// Bendahara: hanya empat setelan, dan tidak boleh menyelipkan yang lain.
for (const k of ['jenis_iuran', 'jenis_pengeluaran', 'pengingat_tagihan', 'masjid']) {
  await boleh('bend', `UPDATE settings SET ${k}='{"a":1}', updated_at=now() WHERE tenant_id='A'`);
  for (const u of ['koor', 'budi', 'adminB']) await tolak(u, `UPDATE settings SET ${k}='{"a":1}' WHERE tenant_id='A'`, 'bukan_admin');
}
await tolak('bend', "UPDATE settings SET masjid='{}', rek_nomor='9' WHERE tenant_id='A'", 'bukan_admin');
await tolak('bend', "UPDATE settings SET sp_aktif=true WHERE tenant_id='A'", 'bukan_admin');

// Upsert utuh (jalur cadangan aplikasi)
const upsert = (t, v) => `INSERT INTO settings(tenant_id,nama_komunitas,qris_image,rek_nomor) VALUES('${t}','${t}','${v}','111') ON CONFLICT (tenant_id) DO UPDATE SET qris_image=excluded.qris_image`;
await boleh('admin', upsert('A', 'baru'));
await boleh('budi', upsert('A', 'qrisA')); // isi sama: tidak ada yang berubah
await tolak('budi', upsert('A', 'palsu'), 'bukan_admin');
await tolak(null, upsert('A', 'palsu'), 'tanpa_kartu');
await tolak(null, upsert('C', 'palsu'), 'tanpa_kartu'); // komunitas yang belum punya baris setelan
await tolak('budi', upsert('C', 'palsu'), 'bukan_admin');
await boleh('barengadmin', upsert('C', 'sah'));

// Jalur sah lain
await boleh(null, "SELECT dw_register_community('BARU')", { path: '/rpc/dw_register_community' });
await boleh('budi', "SELECT dw_register_community('BARU')", { path: '/rpc/dw_register_community' });
await tolak(null, QRIS, 'tanpa_kartu', { path: '/rpc/dw_register_community' }); // jalur daftar tidak bisa mengubah yang sudah ada
await boleh('admin', "SELECT dw_atur('A')", { path: '/rpc/dw_atur' });
await tolak('budi', "SELECT dw_atur('A')", 'bukan_admin', { path: '/rpc/dw_atur' });
await boleh(null, QRIS, { role: 'service_role' });
await db.exec("UPDATE settings SET nama_komunitas='A' WHERE tenant_id='A'"); // SQL Editor/cron

// Audit: hanya perubahan QRIS/rekening, dengan pelakunya.
await db.exec('DELETE FROM danawarga_private.audit_log');
await boleh('admin', "UPDATE settings SET sp_aktif=true WHERE tenant_id='A'", { simpan: true });
assert.equal((await q('SELECT 1 FROM danawarga_private.audit_log')).length, 0);
await boleh('admin', "UPDATE settings SET rek_nomor='333' WHERE tenant_id='A'", { simpan: true });
const [a] = await q('SELECT * FROM danawarga_private.audit_log');
assert.equal(a.account_id, 'acc_admin'); assert.equal(a.tenant_id, 'A'); assert.deepEqual(a.perubahan, { rek_nomor: { lama: '111', baru: '333' } });

// Pembatalan
const akhir = await isi();
await db.exec(ROLLBACK); await db.exec(ROLLBACK);
assert.equal(await isi(), akhir); await boleh(null, QRIS);
console.log(`SQL 64 OK: ${cek} pemeriksaan izin lulus.`);
