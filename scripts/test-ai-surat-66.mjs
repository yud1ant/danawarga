// Uji SQL 66 di PostgreSQL dalam memori, dan fungsi server surat-ai dengan penyedia AI tiruan. Tidak terhubung ke mana pun.
// Yang terpenting: kunci API tidak pernah keluar, hanya admin yang bisa membaca foto, dan jatah harian dijaga.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { PGlite } from '@electric-sql/pglite';

const baca = n => readFileSync(new URL(`../${n}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const PASANG = baca('supabase/sql/supabase-ai-surat-66-install.sql');
const db = new PGlite();
const satu = async (t, p) => Object.values((await db.query(t, p)).rows[0])[0];
await db.exec(`
  CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA danawarga_private; CREATE SCHEMA danawarga_rls; CREATE SCHEMA vault;
  CREATE TABLE vault.secrets(id uuid DEFAULT gen_random_uuid(), name text UNIQUE, secret text);
  CREATE VIEW vault.decrypted_secrets AS SELECT id, name, secret AS decrypted_secret FROM vault.secrets;
  CREATE FUNCTION vault.create_secret(a text, b text, c text) RETURNS uuid LANGUAGE sql AS 'INSERT INTO vault.secrets(secret,name) VALUES(a,b) RETURNING id';
  CREATE FUNCTION vault.update_secret(i uuid, a text) RETURNS void LANGUAGE sql AS 'UPDATE vault.secrets SET secret = a WHERE id = i';
  INSERT INTO vault.secrets(name, secret) VALUES ('dw_data_warga_v1', 'jangan-dihapus');
  CREATE FUNCTION danawarga_rls.dw_account_id() RETURNS text LANGUAGE sql AS $$ SELECT nullif(current_setting('uji.akun', true), '') $$;
  CREATE FUNCTION danawarga_private.data_warga_tolak(p text, a boolean) RETURNS text LANGUAGE sql AS $$ SELECT CASE WHEN current_setting('uji.akun', true) = 'admin' || p THEN NULL ELSE 'ditolak' END $$;
  CREATE FUNCTION danawarga_private.superadmin_from_token(p text) RETURNS text LANGUAGE sql AS $$ SELECT CASE WHEN p = 'sah' THEN 'bos' END $$;`);
await assert.rejects(db.exec(PASANG), /SQL 65 belum/); await db.exec('ROLLBACK');
await db.exec('CREATE TABLE danawarga_private.surat_setelan(id int); CREATE TABLE danawarga_private.superadmin_audit(superadmin text, aksi text, target text);');
for (let i = 0; i < 2; i += 1) assert.deepEqual(Object.values((await db.exec(PASANG)).at(-1).rows[0]), [2, 6, false, 0]);

// SQL 65 memberi hak ke semua fungsi dw_surat_ dan membatalkan semua surat_; fungsi pemegang kunci tidak boleh kena.
assert.equal(await satu("SELECT count(*)::int FROM pg_proc WHERE (proname LIKE 'dw\\_surat\\_%' OR proname LIKE 'surat\\_%')"), 0);

const jalan = async (peran, akun, t, p) => {
  await db.query("SELECT set_config('uji.akun', $1, false)", [akun]); await db.exec(`SET ROLE ${peran}`);
  try { return await satu(t, p); } finally { await db.exec('RESET ROLE'); }
};
const RAHASIA = 'kunci-rahasia-123';
const atur = (d, token = 'sah') => jalan('anon', '', 'SELECT dw_superadmin_ai_surat($1,$2)', [token, d && JSON.stringify(d)]);
const utama = { urutan: 'utama', alamat: 'https://ai.contoh.com/v1/openai/', model: 'model-a', berpikir: 'low', kunci: RAHASIA };
const mulai = (akun, t = 'A') => jalan('authenticated', akun, 'SELECT dw_ai_surat_mulai($1)', [t]);

// ── Superadmin: kunci bisa diisi, tidak pernah terbaca lagi ──
assert.equal((await atur(null, 'palsu')).unauthorized, true); assert.equal((await atur(utama, 'palsu')).unauthorized, true);
assert.deepEqual((await atur(null)).penyedia, {});
assert.equal((await mulai('adminA')).alasan, 'ai_mati');
for (const [x, pola] of [[{ alamat: 'http://ai.contoh.com/v1' }, /https/], [{ alamat: 'https://ai.contoh.com/v1?key=1' }, /https/], [{ alamat: 'https://127.0.0.1/v1' }, /https/], [{ alamat: 'https://a@b.com/v1' }, /https/],
  [{ model: '' }, /model/], [{ berpikir: 'keras' }, /berpikir/i], [{ kunci: '' }, /kunci/], [{ kunci: 'ada spasi 123' }, /Kunci/], [{ urutan: 'lain' }, /Penyedia/]]) assert.match((await atur({ ...utama, ...x })).error, pola, JSON.stringify(x));
const h = await atur(utama);
assert.deepEqual([h.ok, h.penyedia.utama.alamat, h.penyedia.utama.ada_kunci], [true, 'https://ai.contoh.com/v1/openai', true]);
assert.ok(!JSON.stringify([h, await atur(null)]).includes(RAHASIA), 'kunci tidak pernah dikirim balik');
assert.equal((await atur({ ...utama, kunci: '', model: 'model-b' })).penyedia.utama.model, 'model-b');
assert.match((await atur({ ...utama, kunci: '', alamat: 'https://jahat.contoh.net/v1' })).error, /server lain/);
assert.equal((await atur({ ...utama, urutan: 'cadangan', alamat: 'https://dua.contoh.com/v1/chat/completions', kunci: 'kunci-kedua-456', berpikir: '' })).penyedia.cadangan.alamat, 'https://dua.contoh.com/v1');
assert.ok(!JSON.stringify((await db.query('SELECT * FROM danawarga_private.superadmin_audit')).rows).includes(RAHASIA));

// ── Admin komunitas dan tiket ──
for (const a of ['', 'warga', 'adminB']) assert.equal((await mulai(a)).alasan, 'ditolak', a);
await assert.rejects(jalan('anon', '', "SELECT dw_ai_surat_mulai('A')"), /permission denied/);
for (const p of ['anon', 'authenticated']) {
  await assert.rejects(jalan(p, 'adminA', 'SELECT dw_ai_surat_ambil(gen_random_uuid())'), /permission denied/);
  await assert.rejects(jalan(p, 'adminA', 'SELECT danawarga_private.ai_surat_kunci($1)', ['utama']), /permission denied/);
  await assert.rejects(jalan(p, 'adminA', 'SELECT count(*) FROM danawarga_private.ai_surat'), /permission denied/);
}
const ambil = t => jalan('service_role', '', 'SELECT dw_ai_surat_ambil($1)', [t]);
const t1 = (await mulai('adminA')).tiket, p1 = await ambil(t1);
assert.deepEqual(p1.map(x => [x.urutan, x.kunci, x.berpikir]), [['utama', RAHASIA, 'low'], ['cadangan', 'kunci-kedua-456', '']]);
assert.deepEqual(await ambil(t1), [], 'tiket hanya sekali pakai');
const basi = (await mulai('adminA')).tiket; await db.query("UPDATE danawarga_private.ai_surat_catat SET dibuat_at = now() - interval '3 minutes' WHERE id = $1", [basi]);
assert.deepEqual(await ambil(basi), [], 'tiket basi ditolak');
assert.equal((await jalan('anon', '', "SELECT dw_superadmin_ai_surat_tes('palsu','utama')")).unauthorized, true);
const tes = (await jalan('anon', '', "SELECT dw_superadmin_ai_surat_tes('sah','cadangan')")).tiket;
assert.deepEqual((await ambil(tes)).map(x => x.urutan), ['cadangan']);
const info = () => jalan('authenticated', 'adminA', "SELECT dw_ai_surat_info('A')");
assert.deepEqual(await info(), { ok: true, siap: true, sisa: 18 });
for (let i = 0; i < 18; i += 1) assert.equal((await mulai('adminA')).ok, true);
assert.equal((await mulai('adminA')).alasan, 'ai_jatah'); assert.equal((await mulai('adminB', 'B')).ok, true, 'jatah komunitas lain tidak ikut habis');
await db.exec("UPDATE danawarga_private.ai_surat_catat SET dibuat_at = now() - interval '25 hours'"); assert.equal((await info()).sisa, 20);

// ── Fungsi server dengan penyedia tiruan ──
let layani; const dikirim = [], log = [];
const rpc = (peran, akun) => async (fn, isi) => {
  const k = Object.keys(isi);
  try { return { data: await jalan(peran, akun, `SELECT ${fn}(${k.map((x, i) => `${x} => $${i + 1}`).join(',')})`, Object.values(isi)), error: null }; } catch (e) { return { data: null, error: { message: e.message, code: e.code } }; }
};
let fetchTiruan;
const sumber = stripTypeScriptTypes(baca('supabase/functions/surat-ai/index.ts')).replace(/^import .*$/m, '');
new Function('createClient', 'Deno', 'fetch', 'console', sumber)(
  (_, kunci, o) => ({ rpc: kunci === 'server' ? rpc('service_role', '') : rpc('authenticated', (o.global.headers.Authorization.split(' ')[1] || '')) }),
  { env: { get: n => ({ SUPABASE_SERVICE_ROLE_KEY: 'server', SUPABASE_ANON_KEY: 'anon', SUPABASE_URL: 'x' })[n] }, serve: f => { layani = f; } },
  (...a) => fetchTiruan(...a), { warn: (...a) => log.push(a.join(' ')), error: (...a) => log.push(a.join(' ')) });
const FOTO = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(3000, 7)]).toString('base64');
const SURAT = { judul: 'SURAT', isi: [{ jenis: 'paragraf', teks: '{{nama}}' }] };
const jawab = (teks, status = 200) => new Response(status === 200 ? JSON.stringify({ choices: [{ message: { content: teks } }] }) : teks, { status });
const panggil = async (isi, akun = 'adminA') => (await layani(new Request('https://x.test', { method: 'POST', headers: { authorization: `Bearer ${akun}` }, body: JSON.stringify({ aksi: 'baca', tenant_id: 'A', foto: FOTO, ...isi }) }))).json();
fetchTiruan = async (url, o) => { dikirim.push({ url, o }); return jawab(`<think>{pikir}</think>\n\`\`\`json\n${JSON.stringify(SURAT)}\n\`\`\``); };
assert.deepEqual(await (await layani(new Request('https://x.test'))).json(), { siap: true });
assert.deepEqual(await panggil(), { ok: true, hasil: SURAT });
const kirim = JSON.parse(dikirim[0].o.body);
assert.deepEqual([dikirim[0].url, dikirim[0].o.headers.Authorization, dikirim[0].o.redirect, kirim.model, kirim.reasoning_effort, kirim.messages[0].content[0].image_url.url.slice(0, 27)],
  ['https://ai.contoh.com/v1/openai/chat/completions', `Bearer ${RAHASIA}`, 'error', 'model-b', 'low', 'data:image/jpeg;base64,/9j/']);
dikirim.length = 0;
for (const a of ['warga', 'adminB', 'anon']) assert.equal((await panggil({}, a)).alasan, 'ditolak', a);
assert.match((await panggil({ foto: 'bukan foto' })).pesan, /Foto/); assert.match((await panggil({ foto: Buffer.alloc(3000, 1).toString('base64') })).pesan, /Foto/);
assert.equal((await panggil({ aksi: 'lain' })).ok, false); assert.equal(dikirim.length, 0, 'yang ditolak tidak pernah sampai ke AI');
// Utama gagal -> cadangan. Tanpa tingkat berpikir, isian itu tidak dikirim.
fetchTiruan = async (url, o) => { dikirim.push({ url, o }); return url.includes('ai.contoh') ? jawab(`salah ${RAHASIA}`, 500) : jawab(JSON.stringify(SURAT)); };
assert.equal((await panggil()).ok, true); assert.equal(dikirim.length, 2); assert.ok(!('reasoning_effort' in JSON.parse(dikirim[1].o.body)));
assert.equal(await satu("SELECT urutan FROM danawarga_private.ai_surat_catat WHERE status = 'berhasil' ORDER BY dibuat_at DESC LIMIT 1"), 'cadangan');
// Semua gagal, tes superadmin, bukan surat, dan jawaban rusak.
fetchTiruan = async () => jawab(`kunci ${RAHASIA} salah`, 401);
assert.deepEqual(await panggil(), { ok: false, alasan: 'ai_gagal' });
const gagal = await panggil({ aksi: 'tes', token: 'sah', urutan: 'utama' }, 'anon');
assert.match(gagal.pesan, /Kunci API ditolak/); assert.ok(!JSON.stringify(gagal).includes(RAHASIA)); assert.match(gagal.rinci, /\*\*\*/);
assert.equal((await panggil({ aksi: 'tes', token: 'palsu', urutan: 'utama' }, 'anon')).unauthorized, true);
fetchTiruan = async () => jawab('{"bukan_surat":true}'); assert.deepEqual((await panggil()).hasil, { bukan_surat: true });
fetchTiruan = async () => jawab('maaf, tidak bisa'); assert.equal((await panggil()).alasan, 'ai_gagal');
fetchTiruan = async () => { throw new TypeError('mati'); }; assert.match((await panggil({ aksi: 'tes', token: 'sah', urutan: 'utama' }, 'anon')).pesan, /tidak bisa dihubungi/);
assert.ok(!log.join().includes(RAHASIA), 'kunci tidak pernah masuk log');

// ── SQL 68: 10 foto per komunitas, hanya yang berhasil ──
{
  const P68 = baca('supabase/sql/supabase-ai-surat-68-install.sql'), jatah = async (x = 'A') => (await db.query('SELECT danawarga_private.ai_surat_jatah($1) n', [x])).rows[0].n;
  const mundur = lama => db.exec(`UPDATE danawarga_private.ai_surat_catat SET dibuat_at = now() - interval '${lama}'`);
  for (let i = 0; i < 2; i += 1) assert.deepEqual(Object.values((await db.exec(P68)).at(-1).rows[0]), [10, 1, false]);
  assert.equal(await jatah(), 10, 'bacaan lama tidak dihitung');
  await mundur('2 days');
  fetchTiruan = async () => jawab('maaf'); for (let i = 0; i < 3; i += 1) assert.equal((await panggil()).ok, false);
  assert.equal(await jatah(), 10, 'yang gagal tidak mengurangi jatah');
  fetchTiruan = async () => jawab('{"bukan_surat":true}');
  for (let i = 0; i < 9; i += 1) assert.equal((await panggil()).ok, true);
  assert.deepEqual(await info(), { ok: true, siap: true, sisa: 1, jatah: 1, jatah_awal: 10 });
  assert.equal((await mulai('adminA')).ok, true); assert.equal((await mulai('adminA')).alasan, 'ai_habis', 'yang sedang berjalan ikut dihitung');
  await db.exec("DELETE FROM danawarga_private.ai_surat_catat WHERE status = 'mulai'");
  assert.equal((await panggil()).ok, true); assert.equal((await panggil()).alasan, 'ai_habis');
  // Tidak kembali besok, dan tidak ikut terhapus sesudah 90 hari.
  await mundur('200 days'); assert.equal((await mulai('adminB', 'B')).ok, true);
  await db.query("UPDATE danawarga_private.ai_surat_catat SET status = 'diambil' WHERE status = 'mulai'");
  await db.query("SELECT dw_ai_surat_selesai(id, 'utama', false, 1) FROM danawarga_private.ai_surat_catat WHERE status = 'diambil'");
  assert.equal(await jatah(), 0); assert.equal((await db.query("SELECT count(*)::int n FROM danawarga_private.ai_surat_catat WHERE dibuat_at < now() - interval '90 days'")).rows[0].n, 10);
  await db.exec(P68); assert.equal(await jatah(), 0, 'dijalankan ulang tidak mengembalikan jatah');
  assert.equal(await jatah('B'), 10);
  await db.exec("UPDATE danawarga_private.ai_surat_catat SET hitung = false WHERE tenant_id = 'A'"); assert.equal((await info()).sisa, 10);
  // Pagar harian untuk percobaan yang gagal terus.
  await db.exec("INSERT INTO danawarga_private.ai_surat_catat(tenant_id, status) SELECT 'A', 'gagal' FROM generate_series(1, 20)");
  assert.deepEqual([(await info()).sisa, (await info()).jatah, (await mulai('adminA')).alasan], [0, 10, 'ai_jatah']);
  assert.equal((await mulai('wargaA')).ok, false);
  await db.exec(baca('supabase/sql/supabase-ai-surat-68-rollback.sql')); await db.exec(PASANG);
  assert.equal('jatah' in (await info()), false);
}

// ── Hapus penyedia dan rollback: kunci Data Warga tetap ──
assert.equal((await atur({ urutan: 'cadangan', hapus: true })).penyedia.cadangan, undefined);
await db.exec(baca('supabase/sql/supabase-ai-surat-66-rollback.sql'));
assert.deepEqual((await db.query('SELECT name FROM vault.secrets')).rows, [{ name: 'dw_data_warga_v1' }]);
console.log('SQL 66, 68, dan fungsi surat-ai: semua lolos');
