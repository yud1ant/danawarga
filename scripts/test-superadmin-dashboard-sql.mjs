// Tes SQL dashboard superadmin (file 13) di PostgreSQL lokal (PGlite).
// Tidak pernah menghubungi Supabase dan tidak membaca kredensial apa pun.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

const source = file => readFileSync(new URL(file.endsWith('.sql') ? `../supabase/sql/${file}` : `../${file}`, import.meta.url), 'utf8');
const db = new PGlite({ extensions: { pgcrypto } });
const one = async (sql, params = []) => (await db.query(sql, params)).rows[0];
const rpc = async (fn, ...args) => (await one(`SELECT public.${fn}(${args.map((_, i) => `$${i + 1}`).join(',')}) AS r`, args)).r;
let passed = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); passed++; };
const ok = (c, msg) => { assert.ok(c, msg); passed++; };

await db.exec(`
  CREATE ROLE anon; CREATE ROLE authenticated;
  CREATE OR REPLACE FUNCTION public.update_updated_at_column() RETURNS trigger LANGUAGE plpgsql AS $$
  BEGIN NEW.updated_at = now(); RETURN NEW; END $$;
  CREATE TABLE public.accounts(id text PRIMARY KEY, username text NOT NULL UNIQUE, password text DEFAULT '123456',
    created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now());
  CREATE TABLE public.warga(id text PRIMARY KEY, tenant_id text, nama text NOT NULL, hp text NOT NULL, hp2 text,
    password text DEFAULT '123456', roles text[] DEFAULT '{warga}', aktif boolean DEFAULT true,
    status text DEFAULT 'approved', account_id text, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now());
  CREATE TABLE public.memberships(id text PRIMARY KEY, account_id text, tenant_id text, roles text[], status text, aktif boolean);
  CREATE TABLE public.super_admin_auth(id text PRIMARY KEY, username text UNIQUE, password_hash text, aktif boolean DEFAULT true);
  ALTER TABLE public.super_admin_auth ENABLE ROW LEVEL SECURITY;
  CREATE TABLE public.komunitas(id text PRIMARY KEY, nama text, status text, admin_pass text DEFAULT 'rahasia-lama',
    created_at timestamptz DEFAULT now());
  CREATE TABLE public.settings(tenant_id text PRIMARY KEY, nama_komunitas text, nama_rt text, jenis_komunitas text);
  CREATE TABLE public.transaksi(id text PRIMARY KEY, tenant_id text, jumlah numeric, created_at timestamptz DEFAULT now());
  CREATE TABLE public.platform_donations(id text PRIMARY KEY, nominal numeric);
  CREATE TRIGGER update_accounts_updated_at BEFORE UPDATE ON public.accounts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
  CREATE TRIGGER update_warga_updated_at BEFORE UPDATE ON public.warga FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

  INSERT INTO public.super_admin_auth VALUES ('sa1', 'boss', 'superpw123', true);
  INSERT INTO public.accounts(id, username, password) VALUES ('a1', 'adminA', 'pwA12345'), ('a2', 'wargaA', '123456');
  INSERT INTO public.komunitas(id, nama, status, created_at) VALUES
    ('T1', 'kode-lama', 'active', '2026-05-01'), ('T2', 'Komunitas Dua', NULL, '2026-06-01'), ('T3', 'Kosong', 'suspended', '2026-07-01');
  INSERT INTO public.settings VALUES ('T1', 'RT 08 Uji', 'RT 08', 'rt');
  INSERT INTO public.warga(id, tenant_id, nama, hp, hp2, roles, aktif, status, password) VALUES
    ('w1', 'T1', 'Pak Admin', 'adminA', '0811', '{admin}', true, 'approved', 'pwA12345'),
    ('w2', 'T1', 'Bu Warga', 'wargaA', '0812', '{warga}', true, 'approved', '123456'),
    ('w3', 'T1', 'Calon', 'calon', '', '{warga}', false, 'pending_join', '123456'),
    ('w4', 'T2', 'Admin Dua', 'adm2', '0813', '{admin}', true, 'approved', 'x');
  INSERT INTO public.transaksi VALUES ('t1', 'T1', 1000, now() - interval '2 days'), ('t2', 'T1', 2000, now() - interval '60 days'),
    ('t3', 'T2', 500, now() - interval '90 days');
  INSERT INTO public.platform_donations VALUES ('d1', 25000);
`);
await db.exec(source('supabase-password-security-12-install.sql'));
await db.exec(source('supabase-superadmin-dashboard-13-install.sql'));
await db.exec(source('supabase-superadmin-dashboard-13-install.sql')); // idempoten

// Login
const login = await rpc('dw_superadmin_login', 'boss', 'superpw123');
eq(login.ok, true, 'login superadmin');
ok(typeof login.token === 'string' && login.token.length === 64, 'login memberi token 64 hex');
eq((await rpc('dw_superadmin_login', 'boss', 'salah')).ok, false, 'password salah ditolak');
eq((await rpc('dw_superadmin_login', 'boss', 'salah')).token, undefined, 'tanpa token jika gagal');
eq(Number((await one(`SELECT count(*) c FROM danawarga_private.superadmin_sessions WHERE token_hash = $1`, [login.token])).c), 0, 'token tidak disimpan mentah');

// Overview
const ov = await rpc('dw_superadmin_overview', login.token);
eq(ov.ok, true, 'overview dengan token sah');
eq(ov.summary.komunitas, 3, '3 komunitas');
eq(ov.summary.komunitas_aktif, 2, 'status NULL dianggap aktif, suspended tidak');
eq(ov.summary.komunitas_aktif_30, 1, '1 komunitas bertransaksi 30 hari');
eq(ov.summary.komunitas_tanpa_warga, 1, '1 komunitas tanpa warga');
eq(ov.summary.warga_total, 4, 'total warga');
eq(ov.summary.warga_aktif, 3, 'warga aktif (pending tidak dihitung)');
eq(ov.summary.transaksi_total, 3, 'total transaksi');
eq(ov.summary.akun, 2, 'jumlah akun');
eq(Number(ov.summary.donasi_total), 25000, 'total donasi');
const t1 = ov.tenants.find(t => t.id === 'T1');
eq(t1.nama, 'RT 08 Uji', 'nama dari settings didahulukan');
eq(t1.admin_nama, 'Pak Admin', 'nama admin');
eq(t1.admin_no_hp, '0811', 'no HP admin');
eq(t1.warga_total, 3, 'warga per komunitas');
eq(t1.txn_total, 2, 'transaksi per komunitas');
eq(t1.txn_30_hari, 1, 'transaksi 30 hari per komunitas');
eq(ov.tenants.find(t => t.id === 'T2').nama, 'Komunitas Dua', 'nama dari komunitas jika settings kosong');
eq(ov.tenants.find(t => t.id === 'T3').status, 'suspended', 'status asli');
eq(ov.tenants[0].id, 'T3', 'urut dari yang terbaru');
const text = JSON.stringify(ov);
ok(!/password|admin_pass|rahasia-lama|pwA12345|123456/.test(text), 'tidak ada password di hasil');

// Penolakan
eq((await rpc('dw_superadmin_overview', 'x'.repeat(64))).ok, false, 'token palsu ditolak');
eq((await rpc('dw_superadmin_overview', '')).unauthorized, true, 'token kosong ditolak');
eq((await rpc('dw_superadmin_overview', null)).ok, false, 'token null ditolak');
const login2 = await rpc('dw_superadmin_login', 'boss', 'superpw123');
await db.exec(`UPDATE danawarga_private.superadmin_sessions SET expires_at = now() - interval '1 second'
                WHERE token_hash = danawarga_private.token_hash('${login2.token}')`);
eq((await rpc('dw_superadmin_overview', login2.token)).ok, false, 'token kedaluwarsa ditolak');
eq((await rpc('dw_superadmin_overview', login.token)).ok, true, 'token lain tetap jalan');
await db.exec(`UPDATE public.super_admin_auth SET aktif = false`);
eq((await rpc('dw_superadmin_overview', login.token)).ok, false, 'superadmin nonaktif ditolak');
await db.exec(`UPDATE public.super_admin_auth SET aktif = true`);
eq((await rpc('dw_superadmin_logout', login.token)).ok, true, 'logout');
eq((await rpc('dw_superadmin_overview', login.token)).ok, false, 'token setelah logout ditolak');

// Akses publik
const login3 = await rpc('dw_superadmin_login', 'boss', 'superpw123');
await db.exec('SET ROLE anon');
await assert.rejects(db.query('SELECT * FROM danawarga_private.superadmin_sessions'), /permission denied/); passed++;
eq((await rpc('dw_superadmin_overview', login3.token)).ok, true, 'anon bisa memanggil overview dengan token');
await db.exec('RESET ROLE');

// Tidak mengubah data
eq(Number((await one('SELECT count(*) c FROM public.transaksi')).c), 3, 'transaksi tidak berubah');

console.log(`Tes SQL dashboard superadmin: ${passed} pemeriksaan lulus.`);
await db.close();
