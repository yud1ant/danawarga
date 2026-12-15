// Tes SQL Fase A keamanan password di PostgreSQL lokal (PGlite).
// Tidak pernah menghubungi Supabase dan tidak membaca kredensial apa pun.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

const source = file => readFileSync(new URL(file.endsWith('.sql') ? `../supabase/sql/${file}` : `../${file}`, import.meta.url), 'utf8');
const INSTALL = source('supabase-password-security-12-install.sql');
const FINALIZE = source('supabase-password-security-12-finalize.sql');
const ROLLBACK = source('supabase-password-security-12-rollback.sql');
const CHECK = source('supabase-password-security-12-check.sql');

const db = new PGlite({ extensions: { pgcrypto } });
const one = async (sql, params = []) => (await db.query(sql, params)).rows[0];
const rpc = async (fn, ...args) => {
  const ph = args.map((_, i) => `$${i + 1}`).join(',');
  return (await one(`SELECT public.${fn}(${ph}) AS r`, args)).r;
};
const login = (u, p) => rpc('dw_login', u, p);
let passed = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); passed++; };
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); passed++; };

await db.exec(`
  CREATE ROLE anon; CREATE ROLE authenticated;
  CREATE OR REPLACE FUNCTION public.update_updated_at_column() RETURNS trigger LANGUAGE plpgsql AS $$
  BEGIN NEW.updated_at = now(); RETURN NEW; END $$;
  CREATE TABLE public.accounts(id text PRIMARY KEY, username text NOT NULL UNIQUE,
    password text DEFAULT '123456', nama text DEFAULT '', no_hp text DEFAULT '',
    created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now());
  CREATE TABLE public.warga(id text PRIMARY KEY, tenant_id text, nama text NOT NULL, hp text NOT NULL,
    password text DEFAULT '123456', roles text[] DEFAULT '{warga}', aktif boolean DEFAULT true,
    status text DEFAULT 'approved', account_id text,
    created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now(), UNIQUE(tenant_id, hp));
  CREATE TABLE public.memberships(id text PRIMARY KEY, account_id text, tenant_id text, warga_id text,
    roles text[] DEFAULT '{warga}', status text DEFAULT 'approved', aktif boolean DEFAULT true);
  CREATE TABLE public.super_admin_auth(id text PRIMARY KEY, username text UNIQUE, password_hash text,
    aktif boolean DEFAULT true, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now());
  ALTER TABLE public.super_admin_auth ENABLE ROW LEVEL SECURITY;
  CREATE POLICY "Allow read for login" ON public.super_admin_auth FOR SELECT USING (true);
  GRANT USAGE ON SCHEMA public TO anon, authenticated;
  GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;
  CREATE TRIGGER update_accounts_updated_at BEFORE UPDATE ON public.accounts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
  CREATE TRIGGER update_warga_updated_at BEFORE UPDATE ON public.warga FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

  INSERT INTO public.accounts(id, username, password, updated_at) VALUES
    ('acc_alice', 'alice', '123456', '2026-01-01'),
    ('acc_bob', 'bob', 'rahasia1', '2026-01-01'),
    ('acc_admin', 'admin1', 'adminpw1', '2026-01-01'),
    ('acc_other_admin', 'admin2', 'adminpw2', '2026-01-01'),
    ('acc_spaced', 'spaced ', 'spasi123', '2026-01-01');
  INSERT INTO public.warga(id, tenant_id, nama, hp, password, roles, account_id, updated_at) VALUES
    ('w_alice', 'T1', 'Alice', 'alice', '123456', '{warga}', 'acc_alice', '2026-01-01'),
    ('w_bob', 'T1', 'Bob', 'bob', 'basi-lama', '{warga}', 'acc_bob', '2026-01-01'),
    ('w_admin', 'T1', 'Admin', 'admin1', 'adminpw1', '{admin}', 'acc_admin', '2026-01-01'),
    ('w_admin2', 'T2', 'Admin Dua', 'admin2', 'adminpw2', '{admin}', 'acc_other_admin', '2026-01-01'),
    ('w_legacy', 'T1', 'Lama', 'legacy1', 'lama123', '{warga}', NULL, '2026-01-01');
  INSERT INTO public.memberships(id, account_id, tenant_id, warga_id, roles) VALUES
    ('m1', 'acc_alice', 'T1', 'w_alice', '{warga}'),
    ('m2', 'acc_bob', 'T1', 'w_bob', '{warga}'),
    ('m3', 'acc_admin', 'T1', 'w_admin', '{admin}'),
    ('m4', 'acc_other_admin', 'T2', 'w_admin2', '{admin}');
  INSERT INTO public.super_admin_auth(id, username, password_hash) VALUES ('sa1', 'boss', 'superpw123');
`);

// ── A1 install ──────────────────────────────────────────────
await db.exec(INSTALL);
eq(Number((await one('SELECT count(*) c FROM danawarga_private.credentials')).c), 6, '5 akun + 1 warga lama punya hash');
ok((await one(`SELECT count(*) c FROM danawarga_private.credentials WHERE password_hash LIKE '$2a$08$%'`)).c > 0, 'hash migrasi cost 8');
ok(!(await one(`SELECT password_hash FROM public.super_admin_auth`)).password_hash.includes('superpw123'), 'password superadmin di-hash');
eq(Number((await one(`SELECT count(*) c FROM pg_policies WHERE tablename='super_admin_auth'`)).c), 0, 'policy baca superadmin dihapus');
eq((await one(`SELECT password FROM public.accounts WHERE id='acc_alice'`)).password, '123456', 'masa transisi: kolom lama belum dikosongkan');

// ── Login ───────────────────────────────────────────────────
eq((await login('alice', '123456')).ok, true, 'login benar');
eq((await login('alice', 'salah')).ok, false, 'password salah ditolak');
eq((await login('tidakada', '123456')).error, 'Username atau password salah.', 'pesan sama untuk username tidak ada');
eq((await login(' bob ', 'rahasia1')).ok, true, 'username dengan spasi di ujung tetap bisa');
eq((await login('spaced', 'spasi123')).ok, true, 'username tersimpan dengan spasi');
eq((await login('legacy1', 'lama123')).ok, true, 'warga lama tanpa akun tetap bisa login');
ok((await one(`SELECT password_hash h FROM danawarga_private.credentials WHERE username='alice'`)).h.startsWith('$2a$10$'), 'hash naik ke cost 10 setelah login');

// ── Batas percobaan ─────────────────────────────────────────
for (let i = 0; i < 5; i++) await login('bob', 'salah');
const locked = await login('bob', 'rahasia1');
eq(locked.ok, false, 'terkunci setelah 5x salah walau password benar');
ok(/Terlalu banyak/.test(locked.error), 'pesan terkunci');
await db.exec(`UPDATE danawarga_private.login_attempts SET locked_until = now() - interval '1 second'`);
eq((await login('bob', 'rahasia1')).ok, true, 'bisa login lagi setelah masa kunci habis');
await login('alice', 'salah'); await login('alice', '123456');
eq((await one(`SELECT count(*) c FROM danawarga_private.login_attempts WHERE key='u:alice'`)).c, 0, 'login berhasil menghapus hitungan salah');

// ── Ganti password ──────────────────────────────────────────
eq((await rpc('dw_change_password', 'alice', 'salah', 'baru1234')).error, 'Password lama salah.', 'wajib password lama');
eq((await rpc('dw_change_password', 'alice', '123456', '123')).ok, false, 'minimal 6 karakter');
eq((await rpc('dw_change_password', 'alice', '123456', 'baru1234')).ok, true, 'ganti password berhasil');
eq((await login('alice', 'baru1234')).ok, true, 'password baru berlaku');
eq((await login('alice', '123456')).ok, false, 'password lama tidak berlaku');

// ── Admin atur ulang password ───────────────────────────────
const reset = (adminU, adminP, tenant, target, pw) => rpc('dw_admin_set_password', adminU, adminP, tenant, target, pw);
eq((await reset('bob', 'rahasia1', 'T1', 'alice', 'reset123')).ok, false, 'warga biasa tidak bisa reset');
eq((await reset('admin1', 'salahpw', 'T1', 'alice', 'reset123')).error, 'Password admin salah.', 'password admin harus benar');
eq((await reset('admin2', 'adminpw2', 'T1', 'alice', 'reset123')).ok, false, 'admin komunitas lain ditolak');
eq((await reset('admin1', 'adminpw1', 'T1', 'admin2', 'reset123')).ok, false, 'target di luar komunitas ditolak');
eq((await reset('admin1', 'adminpw1', 'T1', 'alice', 'reset123')).ok, true, 'admin reset berhasil');
eq((await login('alice', 'reset123')).ok, true, 'password hasil reset berlaku');
eq((await reset('admin1', 'adminpw1', 'T1', 'legacy1', 'legacy99')).ok, true, 'reset warga lama');
eq((await login('legacy1', 'legacy99')).ok, true, 'warga lama login dengan password reset');

// ── Trigger masa transisi ───────────────────────────────────
await db.exec(`INSERT INTO public.accounts(id, username, password) VALUES ('acc_new', 'baru', 'pwbaru1')`);
eq((await login('baru', 'pwbaru1')).ok, true, 'akun baru (dari aplikasi) otomatis punya hash');
await db.exec(`INSERT INTO public.warga(id, tenant_id, nama, hp, password) VALUES ('w_x', 'T2', 'Alice di T2', 'alice', 'cacheLama')`);
eq((await login('alice', 'cacheLama')).ok, false, 'warga.password dari cache lama tidak menimpa hash');
eq((await login('alice', 'reset123')).ok, true, 'hash tetap yang benar');
await db.exec(`UPDATE public.warga SET password = 'basiLagi' WHERE id = 'w_bob'`);
eq((await login('bob', 'rahasia1')).ok, true, 'sync warga tidak mengubah hash');
await db.exec(`UPDATE public.accounts SET password = 'dariHPlama' WHERE id = 'acc_bob'`);
eq((await login('bob', 'dariHPlama')).ok, true, 'masa transisi: ganti password dari versi lama diikuti');
await db.exec(`UPDATE public.accounts SET username = 'bob2' WHERE id = 'acc_bob'`);
eq((await login('bob2', 'dariHPlama')).ok, true, 'ganti username: hash ikut pindah');
eq((await login('bob', 'dariHPlama')).ok, false, 'username lama tidak bisa dipakai');

// ── Superadmin ──────────────────────────────────────────────
eq((await rpc('dw_superadmin_login', 'boss', 'superpw123')).ok, true, 'superadmin login dengan password yang sama');
eq((await rpc('dw_superadmin_login', 'boss', 'salah')).ok, false, 'superadmin password salah');
const hashNow = (await one(`SELECT password_hash FROM public.super_admin_auth`)).password_hash;
await db.exec(`UPDATE public.super_admin_auth SET password_hash = '${hashNow.replace('$2a$', '$2b$')}'`);
eq((await rpc('dw_superadmin_login', 'boss', 'superpw123')).ok, true, 'hash $2b$ (bcryptjs) tetap dikenali');

// ── Akses publik (anon) ─────────────────────────────────────
await db.exec('SET ROLE anon');
await assert.rejects(db.query('SELECT * FROM danawarga_private.credentials'), /permission denied/); passed++;
await assert.rejects(db.query('SELECT * FROM public.super_admin_auth'), /permission denied/); passed++;
eq((await login('alice', 'reset123')).ok, true, 'anon tetap bisa login lewat RPC');
await db.exec('RESET ROLE');

// ── Idempoten ───────────────────────────────────────────────
const before = (await db.query('SELECT username, password_hash FROM danawarga_private.credentials ORDER BY 1')).rows;
await db.exec(INSTALL);
eq((await db.query('SELECT username, password_hash FROM danawarga_private.credentials ORDER BY 1')).rows, before, 'install ulang tidak mengubah hash');

// ── A3 finalize ─────────────────────────────────────────────
const updatedBefore = (await db.query(`SELECT id, updated_at FROM public.warga ORDER BY id`)).rows;
await db.exec(FINALIZE);
eq(Number((await one(`SELECT count(*) c FROM public.accounts WHERE password IS NOT NULL`)).c), 0, 'accounts.password kosong');
eq(Number((await one(`SELECT count(*) c FROM public.warga WHERE password IS NOT NULL`)).c), 0, 'warga.password kosong');
eq((await db.query(`SELECT id, updated_at FROM public.warga ORDER BY id`)).rows, updatedBefore, 'updated_at warga tidak berubah');
eq((await login('alice', 'reset123')).ok, true, 'login tetap jalan setelah finalize');
await db.exec(`UPDATE public.warga SET password = 'tulisUlang' WHERE id = 'w_alice'`);
eq((await one(`SELECT password FROM public.warga WHERE id='w_alice'`)).password, null, 'versi lama tidak bisa menulis ulang password');
await db.exec(`UPDATE public.accounts SET password = 'ambilAlih' WHERE id = 'acc_alice'`);
eq((await login('alice', 'ambilAlih')).ok, false, 'setelah finalize, kolom lama tidak bisa mengganti password');
await db.exec(`INSERT INTO public.accounts(id, username, password) VALUES ('acc_new2', 'baru2', 'pwbaru2')`);
eq((await login('baru2', 'pwbaru2')).ok, true, 'akun baru setelah finalize tetap punya hash');
eq((await one(`SELECT password FROM public.accounts WHERE id='acc_new2'`)).password, null, 'tanpa teks biasa');
const check = await one(CHECK);
eq(Number(check.akun_tanpa_hash), 0, 'cek: semua akun punya hash');
eq(check.sudah_finalize, true, 'cek: status finalize');

// ── Rollback ────────────────────────────────────────────────
await db.exec(ROLLBACK);
eq((await one(`SELECT password FROM public.accounts WHERE id='acc_admin'`)).password, 'adminpw1', 'rollback mengembalikan password dari backup');
eq((await one(`SELECT strip_plaintext s FROM danawarga_private.password_settings`)).s, false, 'rollback mematikan saklar');

console.log(`Tes SQL keamanan password: ${passed} pemeriksaan lulus.`);
await db.close();
