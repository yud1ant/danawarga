// send-push hanya melayani pengirim yang dikenali server. Menjalankan index.ts yang asli dengan
// Supabase dan web-push tiruan (tanpa jaringan), lalu SQL 48 di PGlite.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { stripTypeScriptTypes } from 'node:module';
import { PGlite } from '@electric-sql/pglite';

let passed = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); passed++; };

const db = {
  memberships: [
    { account_id: 'a-admin', tenant_id: 'T1', warga_id: 'w-admin', roles: ['admin', 'warga'], aktif: true, status: 'approved' },
    { account_id: 'a-bend', tenant_id: 'T1', warga_id: 'w-bend', roles: ['bendahara'], aktif: true, status: 'approved' },
    { account_id: 'a-koor', tenant_id: 'T1', warga_id: 'w-koor', roles: ['koordinator', 'warga'], aktif: true, status: 'approved' },
    { account_id: 'a-warga', tenant_id: 'T1', warga_id: 'w-warga', roles: ['warga'], aktif: true, status: 'approved' },
    { account_id: 'a-mati', tenant_id: 'T1', warga_id: 'w-mati', roles: ['admin'], aktif: false, status: 'approved' },
    { account_id: 'a-tunggu', tenant_id: 'T1', warga_id: 'w-tunggu', roles: ['warga'], aktif: true, status: 'pending' },
    { account_id: 'a-lain', tenant_id: 'T2', warga_id: 'w-lain', roles: ['admin'], aktif: true, status: 'approved' },
  ],
  push_subscriptions: ['admin', 'warga'].map(r => ({ id: `s-${r}`, tenant_id: 'T1', user_id: `w-${r}`, role: r, aktif: true, endpoint: `e-${r}`, subscription: {} })),
};
let tulis = [];
let kirim = [];
const tabel = nama => {
  let rows = db[nama] || [];
  const q = {
    select: () => q,
    eq: (k, v) => { rows = rows.filter(r => r[k] === v); return q; },
    gt: (k, v) => { rows = rows.filter(r => r[k] > v); return q; },
    order: () => q,
    limit: () => q,
    in: (k, v) => { rows = rows.filter(r => v.includes(r[k])); return q; },
    insert: v => { tulis.push([nama, v]); rows = [{ id: 'b1' }]; return q; },
    upsert: v => { tulis.push([nama, v]); return q; },
    update: v => { tulis.push([nama, v]); return q; },
    single: async () => ({ data: rows[0], error: null }),
    then: (ok, no) => Promise.resolve({ data: rows, error: null }).then(ok, no),
  };
  return q;
};
globalThis.__tiruan = {
  createClient: () => ({
    from: tabel,
    auth: {
      // Kunci anon atau token karangan ditolak Supabase Auth; kartu asli memuat account_id.
      getUser: async t => (t.startsWith('kartu:')
        ? { data: { user: { app_metadata: { account_id: t.slice(6) } } }, error: null }
        : { data: { user: null }, error: { message: 'invalid JWT' } }),
    },
  }),
  webpush: { setVapidDetails() {}, sendNotification: async (_s, isi) => { kirim.push(JSON.parse(isi)); } },
};
let layani;
globalThis.Deno = { env: { get: k => `isi-${k}` }, serve: f => { layani = f; } };

const dir = mkdtempSync(join(tmpdir(), 'dw-push-'));
try {
  const kode = stripTypeScriptTypes(readFileSync(new URL('../supabase/functions/send-push/index.ts', import.meta.url), 'utf8'))
    .replace(/^import .*supabase-js.*$/m, 'const { createClient } = globalThis.__tiruan;')
    .replace(/^import webpush .*$/m, 'const { webpush } = globalThis.__tiruan;');
  assert.ok(!/^import /m.test(kode), 'semua impor sudah ditiru');
  writeFileSync(join(dir, 'fungsi.mjs'), kode);
  await import(pathToFileURL(join(dir, 'fungsi.mjs')).href);
} finally {
  rmSync(dir, { recursive: true, force: true });
}

const panggil = async (token, isi) => {
  tulis = []; kirim = [];
  const res = await layani(new Request('http://x', {
    method: 'POST',
    headers: token ? { authorization: `Bearer ${token}` } : {},
    body: JSON.stringify({ tenant_id: 'T1', title: 'Halo', body: 'Isi', ...isi }),
  }));
  const hasil = await res.json();
  return { terkirim: kirim.length, ok: hasil.ok === true, error: hasil.error || '', status: res.status };
};
const semua = { type: 'announcement', target_mode: 'all_warga', url: '/home' };
const ingatkan = { type: 'iuran_reminder', target_mode: 'user_ids', user_ids: ['w-warga'], url: '/iuran' };
const pengajuan = { type: 'approval_needed', target_mode: 'roles', roles: ['admin', 'bendahara'], url: '/transaksi' };
const ditolak = async (token, isi, pola, msg) => {
  const h = await panggil(token, isi);
  eq([h.ok, h.terkirim, tulis.length, pola.test(h.error), h.status], [false, 0, 0, true, 200], msg);
};

for (const [t, nama] of [['', 'tanpa token'], ['kunci-anon', 'kunci anon'], ['kartu:', 'kartu tanpa akun']]) {
  for (const isi of [semua, ingatkan, pengajuan]) await ditolak(t, isi, /konfirmasi password/, `${nama}: ${isi.type}`);
}
for (const isi of [semua, ingatkan, pengajuan]) {
  await ditolak('kartu:a-lain', isi, /bukan anggota/, `admin komunitas lain: ${isi.type}`);
  await ditolak('kartu:a-mati', isi, /bukan anggota/, `akses dicabut: ${isi.type}`);
  await ditolak('kartu:a-tunggu', isi, /bukan anggota/, `belum disetujui: ${isi.type}`);
}
await ditolak('kartu:a-warga', { ...semua, sender_role: 'admin', sender_id: 'w-admin' }, /peran Anda/, 'warga mengaku admin');
await ditolak('kartu:a-warga', ingatkan, /peran Anda/, 'warga mengirim ke warga lain');
await ditolak('kartu:a-warga', { ...pengajuan, roles: ['admin', 'warga'] }, /peran Anda/, 'warga menyasar semua warga lewat peran');
await ditolak('kartu:a-koor', semua, /peran Anda/, 'koordinator tidak mengirim ke semua warga');

for (const [t, isi, n, msg] of [
  ['kartu:a-admin', semua, 2, 'admin: pengumuman'], ['kartu:a-admin', { ...semua, type: 'polling' }, 2, 'admin: polling'],
  ['kartu:a-bend', semua, 2, 'bendahara: pengumuman'], ['kartu:a-koor', ingatkan, 1, 'koordinator: pengingat'],
  ['kartu:a-warga', pengajuan, 1, 'warga: pengajuan ke pengurus'],
]) {
  const h = await panggil(t, isi);
  eq([h.ok, h.terkirim], [true, n], msg);
}

await panggil('kartu:a-warga', { ...pengajuan, sender_id: 'w-admin', sender_role: 'admin' });
const catatan = tulis.find(([t]) => t === 'notification_broadcasts')[1];
eq([catatan.sender_id, catatan.sender_role], ['w-warga', 'warga'], 'pencatat memakai identitas asli');
for (const [url, harap] of [['https://jahat.example', '/'], ['//jahat.example', '/'], ['/\\jahat.example', '/'], [undefined, '/'], ['/transaksi', '/transaksi']]) {
  await panggil('kartu:a-admin', { ...pengajuan, url });
  eq(kirim[0].url, harap, `tujuan ${url}`);
}
eq((await panggil('kartu:a-admin', { tenant_id: '' })).status, 400, 'tenant kosong');

// ── Pendaftar baru: boleh tanpa kartu, tetapi isinya disusun server dan hanya sekali ──
const menit = n => new Date(Date.now() - n * 60000).toISOString();
const ketuk = (isi = {}) => panggil('', { type: 'pendaftar_baru', title: 'TIPUAN', body: 'klik http://jahat', url: '//jahat', target_mode: 'all_warga', ...isi });
eq([(await ketuk()).terkirim, tulis.length], [0, 0], 'tidak ada pendaftar: diam');
db.warga = [{ id: 'p1', tenant_id: 'T1', nama: 'Budi' }, { id: 'p2', tenant_id: 'T1', nama: 'Ani' }];
db.notification_broadcasts = [];
db.memberships.push({ account_id: 'p1', tenant_id: 'T1', warga_id: 'p1', roles: ['warga'], aktif: false, status: 'pending_join', joined_at: menit(1) });
eq((await ketuk()).terkirim, 1, 'hanya HP admin');
eq([kirim[0].title, kirim[0].body, kirim[0].url], ['Ada pendaftar baru', 'Budi ingin bergabung. Ketuk untuk memeriksa.', '/warga?buka=persetujuan'], 'kalimat dari server');
eq((await ketuk({ tenant_id: 'T2' })).terkirim, 0, 'komunitas lain tidak kena');
db.notification_broadcasts = [{ tenant_id: 'T1', type: 'pendaftar_baru', created_at: menit(0.5) }];
eq([(await ketuk()).terkirim, tulis.length], [0, 0], 'sudah dikabarkan: tidak diulang');
db.memberships.push({ account_id: 'p2', tenant_id: 'T1', warga_id: 'p2', roles: ['warga'], aktif: false, status: 'pending_join', joined_at: menit(0.1) });
await ketuk(); eq(kirim[0].body, 'Budi ingin bergabung. Ketuk untuk memeriksa.'.replace('Budi', 'Ani'), 'hanya yang belum dikabarkan');
db.notification_broadcasts = [];
await ketuk(); eq(kirim[0].body, '2 orang ingin bergabung. Ketuk untuk memeriksa.', 'dua sekaligus');
db.memberships.forEach(m => { if (m.joined_at) m.joined_at = menit(30); });
eq((await ketuk()).terkirim, 0, 'pendaftaran lama tidak memicu');

// ── SQL 48 ──
const sql = readFileSync(new URL('../supabase/sql/supabase-akses-warga-nonaktif-48-install.sql', import.meta.url), 'utf8');
const pg = new PGlite();
await pg.exec(`CREATE TABLE public.warga(id text primary key, tenant_id text, aktif boolean);
CREATE TABLE public.memberships(id text primary key, tenant_id text, warga_id text, roles text[], status text, aktif boolean);
INSERT INTO warga VALUES ('a','T',true),('b','T',false),('c','T',false),('d','T',false),('e','T2',null);
INSERT INTO memberships VALUES ('a','T','a','{admin}','approved',true),('b','T','b','{warga}','approved',true),('c','T','c','{warga}','pending',true),
 ('d','T','d','{warga}',null,null),('e','T2','e','{warga}','approved',true),('silang','T2','b','{warga}','approved',true);`);
const isi = async () => (await pg.query('SELECT id, aktif FROM memberships ORDER BY id')).rows.map(r => `${r.id}:${r.aktif}`).join(' ');
const harap = 'a:true b:false c:true d:false e:true silang:true';
for (const ke of [1, 2]) {
  const hasil = await pg.exec(sql);
  eq([await isi(), Number(hasil.at(-1).rows[0].jumlah)], [harap, 0], `SQL 48 dijalankan ke-${ke}`);
}
await pg.exec("UPDATE memberships SET aktif = true WHERE id = 'b'; UPDATE warga SET aktif = false WHERE id = 'a'");
await assert.rejects(pg.exec(sql), /admin\/bendahara/); passed++;
await pg.exec('ROLLBACK');
eq(await isi(), harap.replace('b:false', 'b:true'), 'Ada pengurus nonaktif: tidak ada yang berubah');

console.log(`✓ test-send-push-pengirim: ${passed} cek lulus`);
