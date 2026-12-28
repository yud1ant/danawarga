// Uji SQL 61 (Kocokan Arisan Live) di PostgreSQL dalam memori. Tidak pernah terhubung ke Supabase.
// Yang terpenting: saldo, transaksi, dan tabel arisan tidak tersentuh, dan pemenang tidak bocor sebelum botol berputar.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { createServer } from 'vite';

const vite = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
try {
  const sql = n => readFileSync(new URL(`../supabase/sql/${n}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const PASANG = sql('supabase-arisan-live-61-install.sql');
  const s23 = sql('supabase-keamanan-tahap2a-23-install.sql');
  const HELPER = s23.slice(s23.indexOf('CREATE SCHEMA IF NOT EXISTS danawarga_rls;'), s23.indexOf('GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA danawarga_rls'));
  const db = new PGlite();
  const satu = async (t, p) => Object.values((await db.query(t, p)).rows[0])[0];
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA danawarga_private;
    CREATE TABLE warga(id text, tenant_id text, account_id text, parent_id text);
    CREATE TABLE memberships(account_id text, tenant_id text, warga_id text, roles text[], status text, aktif boolean);
    CREATE TABLE funds(id text, tenant_id text, saldo numeric);
    CREATE TABLE transaksi(id text, tenant_id text, jumlah numeric);
    CREATE TABLE arisan(id text, tenant_id text, history jsonb);
    CREATE TABLE danawarga_private.komunitas_nonaktif(tenant_id text);
    INSERT INTO memberships VALUES ('adm','A','a1','{warga,admin}','approved',true),('ben','A','a2','{bendahara}','approved',true),
      ('wrg','A','a3','{warga}','approved',true),('tunggu','A','a4','{admin}','pending',true),('lain','B','b1','{admin}','approved',true);
    INSERT INTO funds VALUES ('FUND-X','A',250000); INSERT INTO transaksi VALUES ('t','A',250000);
    INSERT INTO arisan VALUES ('X','A','[]'),('Y','B','[]');`);
  await assert.rejects(db.exec(PASANG), /SQL 23 atau 52/); await db.exec('ROLLBACK');
  await db.exec(`${HELPER}GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA danawarga_rls TO anon, authenticated, service_role;`);
  const potret = async () => JSON.stringify([(await db.query('SELECT * FROM funds')).rows, (await db.query('SELECT * FROM transaksi')).rows, (await db.query('SELECT * FROM arisan ORDER BY id')).rows]);
  const awal = await potret();
  for (let i = 0; i < 2; i += 1) assert.deepEqual(Object.values((await db.exec(PASANG)).at(-1).rows[0]).map(Number), [2, 2, 0]);

  const sebagai = async (akun, t, p) => {
    await db.query("SELECT set_config('request.jwt.claims', $1, false)", [akun ? JSON.stringify({ role: 'authenticated', app_metadata: { account_id: akun } }) : '']);
    await db.exec(`SET ROLE ${akun ? 'authenticated' : 'anon'}`);
    try { return await satu(t, p); } finally { await db.exec('RESET ROLE'); }
  };
  const [S1, S2, S3] = [1, 2, 3].map(n => `00000000-0000-4000-8000-00000000000${n}`);
  const peserta = [{ id: 'T1', warga_id: 'a1', name: 'Ani' }, { id: 'T2', warga_id: 'a3', name: 'Sri' }];
  const atur = (akun, aksi, data = {}, { sesi = S1, a = 'X', t = 'A' } = {}) => sebagai(akun, 'SELECT dw_arisan_live_atur($1,$2,$3,$4,$5)', [t, a, sesi, aksi, JSON.stringify(data)]);
  const lihat = async (akun, t = 'A') => sebagai(akun, 'SELECT dw_arisan_live_lihat($1)', [t]);
  const mundurkan = detik => db.query('UPDATE danawarga_private.arisan_live SET mulai_at = mulai_at - make_interval(secs => $1)', [detik]);

  // ── Izin ──
  for (const a of [null, 'wrg', 'tunggu', 'lain']) assert.equal((await atur(a, 'buka', { peserta })).alasan, 'ditolak', String(a));
  assert.equal((await atur('lain', 'buka', { peserta }, { t: 'B' })).alasan, 'hilang', 'arisan komunitas lain');
  assert.equal((await lihat('lain')).alasan, 'ditolak');
  assert.equal((await lihat(null)).ok, false);
  await assert.rejects(sebagai('adm', 'SELECT count(*) FROM danawarga_private.arisan_live'), /permission denied/);
  for (const p of [[], 'x', null, [1], [{ name: 'tanpa id' }]]) assert.equal((await atur('adm', 'buka', { peserta: p })).alasan, 'tidak_sah', JSON.stringify(p));
  assert.deepEqual((await lihat('wrg')).live, []);

  // ── Buka, putar, sah ──
  assert.equal((await atur('adm', 'putar', { peserta, tiket: 'T2' })).alasan, 'berakhir', 'ruang belum dibuka');
  assert.equal((await atur('adm', 'buka', { judul: 'Desember 2026', peserta })).live.status, 'siap');
  assert.equal((await lihat('wrg')).live[0].judul, 'Desember 2026');
  assert.equal((await atur('adm', 'pantau')).live.penonton, 1);
  assert.equal((await atur('ben', 'buka', { peserta }, { sesi: S2 })).alasan, 'dipakai', 'pengurus lain sedang mengocok');
  assert.equal((await atur('ben', 'putar', { peserta, tiket: 'T1' }, { sesi: S2 })).alasan, 'berakhir');
  assert.equal((await atur('adm', 'putar', { peserta, tiket: 'T9' })).alasan, 'tidak_sah', 'tiket di luar peserta');
  assert.equal((await atur('adm', 'sah')).alasan, 'tidak_sah', 'belum diputar');
  const p = (await atur('adm', 'putar', { peserta, tiket: 'T2' })).live;
  assert.ok(p.mulai_ms > 9000 && p.mulai_ms <= 10000, String(p.mulai_ms));
  const sebelum = await lihat('wrg');
  assert.equal(sebelum.live[0].tiket, null);
  assert.ok(!JSON.stringify(sebelum).includes('"tiket":"'), 'pemenang tidak bocor saat hitung mundur');
  assert.equal((await atur('adm', 'sah')).alasan, 'tidak_sah');
  assert.equal((await atur('adm', 'putar', { peserta, tiket: 'T1' })).alasan, 'berjalan');
  await mundurkan(12);
  assert.equal((await lihat('wrg')).live[0].tiket, 'T2');
  assert.equal((await atur('adm', 'putar', { peserta, tiket: 'T1' })).alasan, 'berjalan', 'botol masih berputar');
  assert.equal((await atur('adm', 'ulang')).live.status, 'ulang');
  assert.equal((await atur('adm', 'putar', { peserta, tiket: 'T1' })).live.putaran, 2);
  await mundurkan(20);
  assert.equal((await atur('adm', 'putar', { peserta, tiket: 'T2' })).live.putaran, 3, 'kabar "ulang" hilang di jalan tidak mengunci ruang');
  await mundurkan(20);
  assert.equal((await atur('adm', 'sah')).live.status, 'sah');
  await atur('adm', 'tutup');
  assert.equal((await lihat('wrg')).live[0].tiket, 'T2', 'hasil sah tetap terlihat sebentar');

  // ── Ditinggal, diganti, ditutup ──
  assert.equal((await atur('ben', 'buka', { peserta }, { sesi: S2 })).ok, true, 'sesudah sah boleh dibuka pengurus lain');
  await db.exec("UPDATE danawarga_private.arisan_live SET aktif_at = now() - interval '2 minutes'");
  assert.deepEqual((await lihat('wrg')).live, [], 'layar pengurus tertutup lama');
  assert.equal((await atur('adm', 'buka', { peserta }, { sesi: S3 })).ok, true);
  assert.equal((await atur('ben', 'tutup', {}, { sesi: S2 })).alasan, 'berakhir', 'sesi lama tidak menutup yang baru');
  assert.equal((await atur('adm', 'tutup', {}, { sesi: S3 })).ok, true);
  assert.deepEqual((await lihat('wrg')).live, []);
  await db.exec("INSERT INTO danawarga_private.komunitas_nonaktif VALUES ('A')");
  assert.equal((await atur('adm', 'buka', { peserta })).alasan, 'ditolak');
  assert.equal(await potret(), awal, 'saldo, transaksi, dan arisan tidak berubah');

  await db.exec(sql('supabase-arisan-live-61-rollback.sql'));
  assert.equal(await satu("SELECT count(*)::int FROM pg_proc WHERE proname LIKE '%arisan\\_live%'"), 0);
  assert.equal(await potret(), awal);

  // ── Waktu dan tahap di HP ──
  const L = await vite.ssrLoadModule('/src/lib/arisanLive.js');
  const l = L.terapkanWaktu({ status: 'putar', mulai_ms: 10000, peserta, tiket: null }, 1000, 1400);
  assert.equal(l.mulaiPada, 11200, 'separuh waktu tempuh sinyal diperhitungkan');
  assert.deepEqual([11199, 11200, 18199, 18200].map(k => L.tahapLive(l, k)), ['mundur', 'putar', 'putar', 'tunggu']);
  assert.equal(L.jedaLive([], 0), 10000);
  assert.equal(L.jedaLive([l], 10200), 1150, 'bertanya lagi tepat setelah botol mulai');
  assert.equal(L.jedaLive([l], 11300), 300);
  assert.equal(L.pemenangLive({ ...l, tiket: 'T2' }).name, 'Sri');
  assert.equal(L.pemenangLive(l), null);
  // ── Beberapa grup tayang bersamaan ──
  const grup = (arisan_id, status, mulaiPada = null) => ({ arisan_id, sesi: arisan_id, putaran: 1, status, mulaiPada });
  const pilih = (d, o) => L.pilihLive(d, ['A', 'B'], 50000, o)?.arisan_id;
  const [sahA, putarB] = [grup('A', 'sah', 1000), grup('B', 'putar', 49000)];
  assert.equal(pilih([sahA, putarB], { ditonton: ['A-1'] }), 'B', 'hasil sah grup A tidak menutupi botol grup B');
  assert.equal(pilih([sahA]), undefined, 'hasil sah tidak muncul untuk yang tidak menonton');
  assert.equal(pilih([sahA, grup('B', 'siap')], { ditonton: ['A-1'] }), 'A', 'pengumuman yang ditonton tidak hilang karena grup lain baru dibuka');
  assert.equal(pilih([sahA, grup('B', 'siap')], { ditonton: ['A-1'], ditutup: ['A-1'] }), 'B');
  assert.equal(pilih([grup('A', 'putar', 55000), putarB], { ditonton: ['B-1'] }), 'B', 'tidak berpindah di tengah putaran');
  assert.equal(pilih([grup('A', 'putar', 1000), putarB], { ditonton: ['A-1'] }), 'B', 'yang berputar sebelum yang menunggu pengesahan');
  assert.equal(pilih([grup('A', 'putar', 49000), grup('B', 'siap')], { ditutup: ['A-1'] }), 'B');
  assert.equal(pilih([grup('C', 'putar', 49000)]), undefined, 'grup yang tidak diikuti');
  assert.deepEqual(['dipakai', 'berakhir', 'gagal', 'belum_siap'].map(alasan => L.kocokanDipegangLain({ ok: false, alasan })), [true, true, false, false]);
  console.log('test-arisan-live-61: lulus');
} finally { await vite.close(); }
