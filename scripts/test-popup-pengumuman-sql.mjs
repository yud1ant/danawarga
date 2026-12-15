// Tes SQL pengingat ganti password + pengumuman global (file 14) di PGlite.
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
  CREATE TABLE public.komunitas(id text PRIMARY KEY, nama text, status text, created_at timestamptz DEFAULT now());
  CREATE TABLE public.settings(tenant_id text PRIMARY KEY, nama_komunitas text, nama_rt text, jenis_komunitas text);
  CREATE TABLE public.transaksi(id text PRIMARY KEY, tenant_id text, jumlah numeric, created_at timestamptz DEFAULT now());
  CREATE TABLE public.platform_donations(id text PRIMARY KEY, nominal numeric);
  GRANT USAGE ON SCHEMA public TO anon, authenticated;
  CREATE TRIGGER update_accounts_updated_at BEFORE UPDATE ON public.accounts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
  CREATE TRIGGER update_warga_updated_at BEFORE UPDATE ON public.warga FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

  INSERT INTO public.super_admin_auth VALUES ('sa1', 'boss', 'superpw123', true);
  INSERT INTO public.accounts(id, username, password) VALUES
    ('a1', 'admin1', '123456'), ('a2', 'warga1', '123456'), ('a3', 'kuat1', 'Rahasia#Kuat9'), ('a4', 'sudahganti', '123456');
  INSERT INTO public.komunitas(id, nama) VALUES ('T1', 'RT Uji');
  INSERT INTO public.warga(id, tenant_id, nama, hp, roles, account_id) VALUES
    ('w1', 'T1', 'Admin', 'admin1', '{admin}', 'a1'), ('w2', 'T1', 'Warga', 'warga1', '{warga}', 'a2'),
    ('w3', 'T1', 'Kuat', 'kuat1', '{warga}', 'a3'), ('w4', 'T1', 'Sudah', 'sudahganti', '{warga}', 'a4');
  INSERT INTO public.memberships VALUES ('m1', 'a1', 'T1', '{admin}', 'approved', true);
  INSERT INTO public.transaksi VALUES ('t1', 'T1', 1000, now());
`);
await db.exec(source('supabase-password-security-12-install.sql'));
await db.exec(source('supabase-superadmin-dashboard-13-install.sql'));
// Seperti di live: satu akun sudah ganti password sebelum file 14, lalu finalize.
eq((await rpc('dw_change_password', 'sudahganti', '123456', 'GantiSendiri77')).ok, true, 'ganti password versi file 12');
await db.exec(source('supabase-password-security-12-finalize.sql'));
await db.exec(source('supabase-popup-pengumuman-14-install.sql'));
await db.exec(source('supabase-popup-pengumuman-14-install.sql')); // idempoten

// ── Penandaan "sudah ganti" dari data lama ──
ok((await one(`SELECT password_changed_at FROM danawarga_private.credentials WHERE username='sudahganti'`)).password_changed_at !== null, 'akun yang sudah ganti ditandai');
eq((await one(`SELECT password_changed_at FROM danawarga_private.credentials WHERE username='warga1'`)).password_changed_at, null, 'akun 123456 belum ditandai');

// ── Saklar mati: tidak ada pengingat ──
let r = await rpc('dw_login', 'warga1', '123456');
eq([r.ok, r.pengingat_aktif, r.perlu_ganti_password], [true, false, false], 'saklar mati: tidak diingatkan');

// ── Saklar hanya lewat token ──
eq((await rpc('dw_superadmin_set_password_reminder', 'x'.repeat(64), true)).unauthorized, true, 'saklar tanpa token ditolak');
const sa = await rpc('dw_superadmin_login', 'boss', 'superpw123');
eq((await rpc('dw_superadmin_set_password_reminder', sa.token, true)).ok, true, 'superadmin menyalakan saklar');
eq((await rpc('dw_platform_info')).pengingat_password, true, 'info platform: saklar aktif');

// ── Status saat login ──
r = await rpc('dw_login', 'warga1', '123456');
eq([r.perlu_ganti_password, r.alasan], [true, 'default'], '123456 → default');
r = await rpc('dw_login', 'kuat1', 'Rahasia#Kuat9');
eq([r.perlu_ganti_password, r.alasan], [true, 'belum_diganti'], 'password kuat tapi belum pernah ganti');
r = await rpc('dw_login', 'sudahganti', 'GantiSendiri77');
eq([r.perlu_ganti_password, r.alasan], [false, null], 'sudah ganti → tidak diingatkan');
r = await rpc('dw_login', 'warga1', 'salah');
eq([r.ok, r.perlu_ganti_password, r.alasan], [false, undefined, undefined], 'password salah tidak membocorkan status');

// ── Tolak password lemah ──
for (const weak of ['123456', '12345678', 'warga1', 'aaaaaa', 'qwerty', 'admin123', '12345']) {
  eq((await rpc('dw_change_password', 'warga1', '123456', weak)).ok, false, `tolak password lemah: ${weak}`);
}
eq((await rpc('dw_change_password', 'kuat1', 'Rahasia#Kuat9', 'Rahasia#Kuat9')).error, 'Password baru harus berbeda dari password lama.', 'tolak password sama');
eq((await rpc('dw_change_password', 'warga1', '123456', 'Mawar Merah 21')).ok, true, 'ganti ke password kuat');
r = await rpc('dw_login', 'warga1', 'Mawar Merah 21');
eq([r.perlu_ganti_password, r.alasan], [false, null], 'setelah ganti tidak diingatkan');

// ── Reset oleh admin ──
eq((await rpc('dw_admin_set_password', 'admin1', '123456', 'T1', 'kuat1', '123456')).ok, false, 'admin tidak bisa reset ke 123456');
eq((await rpc('dw_admin_set_password', 'admin1', '123456', 'T1', 'warga1', 'Sementara88')).ok, true, 'admin reset dengan password kuat');
r = await rpc('dw_login', 'warga1', 'Sementara88');
eq([r.perlu_ganti_password, r.alasan], [true, 'belum_diganti'], 'setelah reset admin, warga diingatkan ganti sendiri');

// ── Pengumuman global ──
eq((await rpc('dw_platform_info')).pengumuman, [], 'belum ada pengumuman');
eq((await rpc('dw_superadmin_announce', 'x'.repeat(64), 'J', 'P', 'info', 'all')).unauthorized, true, 'kirim tanpa token ditolak');
eq((await rpc('dw_superadmin_announce', sa.token, 'J', 'P', 'info', 'semua')).ok, false, 'target tidak dikenal ditolak');
eq((await rpc('dw_superadmin_announce', sa.token, '  ', 'P', 'info', 'all')).ok, false, 'judul kosong ditolak');
const a1 = await rpc('dw_superadmin_announce', sa.token, 'Ganti password', 'Mohon ganti password Anda.', 'warning', 'all');
ok(a1.ok && a1.id.startsWith('global_'), 'pengumuman terkirim');
const a2 = await rpc('dw_superadmin_announce', sa.token, 'Khusus admin', 'Info pengurus.', 'info', 'admin_only');
let info = await rpc('dw_platform_info');
eq(info.pengumuman.map(p => p.id), [a2.id, a1.id], 'info platform berisi pengumuman terbaru dulu');
eq(info.pengumuman[1].target, 'all', 'target tersimpan');
eq((await rpc('dw_superadmin_withdraw_announcement', sa.token, a1.id)).ok, true, 'tarik kembali');
eq((await rpc('dw_superadmin_withdraw_announcement', sa.token, a1.id)).ok, false, 'tidak bisa tarik dua kali');
info = await rpc('dw_platform_info');
eq(info.pengumuman.map(p => p.id), [a2.id], 'pengumuman yang ditarik hilang');
const list = await rpc('dw_superadmin_announcements', sa.token);
eq(list.pengumuman.length, 2, 'riwayat superadmin tetap mencatat keduanya');
eq(list.pengumuman.find(p => p.id === a1.id).aktif, false, 'riwayat menandai yang ditarik');
eq((await rpc('dw_superadmin_announcements', 'x'.repeat(64))).unauthorized, true, 'riwayat tanpa token ditolak');

// ── Akses publik ──
await db.exec('SET ROLE anon');
await assert.rejects(db.query('SELECT * FROM danawarga_private.platform_announcements'), /permission denied/); passed++;
eq((await rpc('dw_platform_info')).ok, true, 'anon bisa membaca info platform');
eq((await rpc('dw_login', 'admin1', '123456')).alasan, 'default', 'anon login tetap jalan');
await db.exec('RESET ROLE');

eq(Number((await one('SELECT count(*) c FROM public.transaksi')).c), 1, 'transaksi tidak berubah');

// ── Aturan password lemah di browser (daftar/gabung) sama dengan di server ──
const { passwordWeakness } = await import('../src/lib/passwordAuth.js');
const samples = [
  ['123456', 'budi'], ['12345678', 'budi'], ['budi', 'budi'], ['BUDI', 'budi'], ['aaaaaa', 'x'], ['Qwerty', 'x'],
  ['12345', 'x'], ['  abc  ', 'x'], ['Mawar Merah 21', 'budi'], ['081234567890', 'budi'], ['Bismillah', 'x'],
  ['rahasia9', 'budi'], ['111111', 'x'], ['Admin123', 'x'], ['danawarga', 'x'], ['Danawarga2026', 'x'],
];
for (const [pw, user] of samples) {
  const sql = (await one('SELECT danawarga_private.password_weakness($1, $2) AS w', [pw, user])).w;
  eq(passwordWeakness(pw, user), sql, `browser = server untuk "${pw}"`);
}
console.log(`Tes SQL pengingat & pengumuman: ${passed} pemeriksaan lulus.`);
await db.close();
