// Uji SQL 56 (Lelang Amal) di PostgreSQL dalam memori. Tidak pernah terhubung ke Supabase.
// Yang terpenting: kesanggupan tidak pernah menyentuh saldo atau transaksi, antar komunitas terpisah,
// dan nama peserta tidak bocor ke halaman publik.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { createServer } from 'vite';

const vite = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
try {
  const L = await vite.ssrLoadModule('/src/lib/lelang.js');
  const sql = n => readFileSync(new URL(`../supabase/sql/${n}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const PASANG = sql('supabase-lelang-amal-56-install.sql');
  const s23 = sql('supabase-keamanan-tahap2a-23-install.sql');
  const HELPER = s23.slice(s23.indexOf('CREATE SCHEMA IF NOT EXISTS danawarga_rls;'), s23.indexOf('GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA danawarga_rls'));
  const db = new PGlite();
  const satu = async (t, p) => Object.values((await db.query(t, p)).rows[0])[0];
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA danawarga_private;
    CREATE TABLE settings(tenant_id text PRIMARY KEY, nama_komunitas text, jenis_komunitas text, sebutan_anggota text);
    CREATE TABLE warga(id text, tenant_id text, nama text, account_id text, parent_id text, hp text, hp2 text, status text);
    CREATE TABLE memberships(account_id text, tenant_id text, warga_id text, roles text[], status text, aktif boolean, joined_at timestamptz DEFAULT now());
    CREATE TABLE funds(id text, tenant_id text, nama text, saldo numeric, PRIMARY KEY (tenant_id, id));
    CREATE TABLE transaksi(id text, tenant_id text, jenis text, dana text, jumlah numeric, metadata jsonb);
    CREATE TABLE transfer_reports(id text, tenant_id text, status text, items jsonb);
    CREATE TABLE admin_notifs(id text, judul text, waktu timestamptz, tenant_id text);
    CREATE TABLE danawarga_private.komunitas_nonaktif(tenant_id text);
    INSERT INTO settings VALUES ('M','Masjid Al-Ikhlas','Masjid','Jamaah'),('M2','Masjid Kedua','Masjid',NULL),('RT','RT Uji','RT/RW',NULL);
    INSERT INTO warga SELECT 'w'||a, t, 'Nama '||a, a, NULL, a, '0812000'||length(a), 'active' FROM (VALUES ('adm','M'),('ben','M'),('jam','M'),('jamdua','M'),('m2','M2'),('rt','RT')) v(a,t);
    INSERT INTO memberships VALUES ('adm','M','wadm','{warga,admin}','approved',true),('ben','M','wben','{warga,bendahara}','approved',true),('jam','M','wjam','{warga}','approved',true),
      ('jamdua','M','wjamdua','{warga}','approved',true),('m2','M2','wm2','{admin}','approved',true),('rt','RT','wrt','{admin}','approved',true);
    INSERT INTO funds VALUES ('PB','M','Pembangunan',500000),('OP','M','Operasional',0),('SP','M','SP',0),('FUND-1','M','Arisan',0),('PB','M2','Pembangunan',7),('KAS','RT','Kas',900);
    INSERT INTO transaksi VALUES ('t0','M','MASUK','PB',500000,'{}'),('t1','RT','MASUK','KAS',900,NULL);`);
  await assert.rejects(db.exec(PASANG), /SQL 23 atau 52/); await db.exec('ROLLBACK');
  await db.exec(`${HELPER}GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA danawarga_rls TO anon, authenticated, service_role;`);
  const potret = async () => JSON.stringify([(await db.query('SELECT * FROM funds ORDER BY 2,1')).rows, (await db.query('SELECT * FROM transaksi ORDER BY id')).rows, (await db.query('SELECT * FROM settings ORDER BY 1')).rows]);
  const awal = await potret();
  for (let i = 0; i < 2; i += 1) assert.deepEqual(Object.values((await db.exec(PASANG)).at(-1).rows[0]).map(Number), [3, 6, 0]);

  const sebagai = async (akun, t, p) => {
    await db.query("SELECT set_config('request.jwt.claims', $1, false)", [akun ? JSON.stringify({ role: 'authenticated', app_metadata: { account_id: akun } }) : '']);
    await db.exec(`SET ROLE ${akun ? 'authenticated' : 'anon'}`);
    try { return await satu(t, p); } finally { await db.exec('RESET ROLE'); }
  };
  const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const [LEL, SEMEN, TANAH] = [id(1), id(11), id(12)];
  const isi = { judul: 'Cor lantai 2', keterangan: 'Bismillah', fund_id: 'PB', batas: '', wa: '628120000001',
    barang: [{ id: SEMEN, nama: 'Semen', satuan: 'sak', jumlah: 200, harga: 75000 }, { id: TANAH, nama: 'Wakaf tanah', satuan: 'meter', jumlah: 5, harga: 1500000 }] };
  assert.equal(L.cekFormLelang(isi), '');
  const simpan = (akun, t, d = isi, i = LEL) => sebagai(akun, 'SELECT dw_lelang_simpan($1,$2,$3)', [t, i, JSON.stringify(d)]);
  const daftar = async (akun, t = 'M') => sebagai(akun, 'SELECT dw_lelang_daftar($1)', [t]);
  const ikut = (akun, n, barang, jumlah, x = {}) => sebagai(akun, 'SELECT dw_lelang_ikut($1,$2,$3,$4,$5,$6,$7,$8)', [x.t || 'M', id(n), barang, jumlah, !!x.nama, x.nama || '', x.hp || '', x.warga || null]);
  const atur = (akun, aksi, i, t = 'M') => sebagai(akun, 'SELECT dw_lelang_atur($1,$2,$3)', [t, aksi, i]);
  const lihat = kode => sebagai(null, 'SELECT dw_lelang_lihat($1)', [kode]);

  // ── Siapa yang boleh membuat ──
  for (const a of [null, 'ben', 'jam', 'm2', 'rt']) assert.equal((await simpan(a, 'M')).alasan, 'ditolak', String(a));
  assert.equal((await simpan('rt', 'RT', { ...isi, fund_id: 'KAS' })).alasan, 'bukan_masjid');
  for (const fund_id of ['SP', 'FUND-1', 'KAS', '']) assert.equal((await simpan('adm', 'M', { ...isi, fund_id })).alasan, 'dana', fund_id);
  for (const rusak of [{ judul: ' ' }, { wa: '0812' }, { barang: [] }, { barang: [{ ...isi.barang[0], jumlah: 0 }] }, { barang: [{ ...isi.barang[0], harga: 'x' }] }, { barang: [{ ...isi.barang[0], nama: null }] }, { barang: [isi.barang[0], isi.barang[0]] }, { batas: 'kapan' }]) {
    assert.equal((await simpan('adm', 'M', { ...isi, ...rusak })).alasan, 'tidak_sah', JSON.stringify(rusak));
  }
  assert.equal(await satu('SELECT count(*)::int FROM danawarga_private.lelang'), 0, 'yang ditolak tidak meninggalkan sisa');
  const { kode } = await simpan('adm', 'M');
  assert.match(kode, /^[0-9a-f]{20}$/);
  assert.equal((await simpan('adm', 'M')).kode, kode, 'kirim ulang tidak membuat dua lelang');
  assert.equal((await simpan('m2', 'M2')).alasan, 'ditolak', 'masjid lain tidak bisa menimpa');
  assert.equal((await simpan('m2', 'M2', isi, id(2))).alasan, 'tidak_sah', 'masjid lain tidak bisa mengambil barangnya');

  // ── Menyanggupi ──
  assert.equal((await ikut(null, 101, SEMEN, 1)).alasan, 'ditolak');
  assert.equal((await ikut('m2', 101, SEMEN, 1)).alasan, 'ditolak');
  assert.equal((await ikut('m2', 101, SEMEN, 1, { t: 'M2' })).alasan, 'hilang', 'barang masjid lain');
  assert.equal((await ikut('jam', 101, SEMEN, 1, { nama: 'Palsu' })).alasan, 'ditolak', 'jamaah tidak bisa mencatat atas nama orang lain');
  assert.equal((await ikut('jam', 101, SEMEN, 10)).ok, true);
  assert.equal((await ikut('jam', 101, SEMEN, 10)).ok, true, 'sinyal putus lalu dikirim ulang');
  assert.equal((await ikut('jamdua', 101, SEMEN, 10)).ok, false, 'nomor kiriman milik orang lain');
  assert.equal((await ikut('ben', 102, SEMEN, 120, { nama: 'Hamba Allah' })).ok, true);
  assert.deepEqual(await ikut('jamdua', 103, SEMEN, 71), { ok: false, alasan: 'sisa', sisa: 70 });
  assert.equal((await ikut('jamdua', 103, TANAH, 2)).ok, true);
  for (const n of [0, -5, null]) assert.equal((await ikut('jam', 104, SEMEN, n)).ok, false);
  assert.equal((await ikut('ben', 104, SEMEN, 1, { nama: 'X', warga: 'wm2' })).alasan, 'tidak_sah', 'jamaah masjid lain');

  // ── Yang terlihat ──
  const jam = (await daftar('jam')).lelang[0];
  assert.deepEqual(jam.ikut.map(i => [i.id, i.milikku, i.hp]), [[id(101), true, '']], 'jamaah hanya melihat miliknya');
  const ben = (await daftar('ben')).lelang[0];
  assert.equal(ben.ikut.length, 3);
  assert.equal(ben.ikut.find(i => i.id === id(101)).hp, '08120003', 'nomor untuk pengingat');
  assert.equal((await daftar('m2')).alasan, 'ditolak');
  assert.deepEqual((await daftar('m2', 'M2')).lelang, []);
  let web = await lihat(kode);
  assert.deepEqual([web.nama, web.tenant, web.ref, web.barang[0].disanggupi, web.barang[0].diterima, web.uang], ['Masjid Al-Ikhlas', 'M', 'wadm', 130, 0, 0]);
  assert.ok(!/Nama |Hamba|0812000\d"|ikut|wjam/.test(JSON.stringify(web)), 'tanpa data peserta');
  for (const k of ['', null, 'x', '0'.repeat(20), `${kode}'`]) assert.deepEqual(await lihat(k), { ada: false });
  assert.equal(await potret(), awal, 'membuat lelang dan menyanggupi tidak mengubah saldo');

  // ── Pembayaran hanya dibaca dari transaksi ──
  const jamI = jam.ikut[0];
  const item = L.itemLelang({ l: jam, i: jamI, barang: jam.barang[0], dana: { nama: 'Pembangunan' } });
  assert.deepEqual([item.nominal, item.label, item.meta.fund_id, item.meta.lelang_ikut_id], [750000, 'Lelang Amal: Semen 10 sak', 'PB', id(101)]);
  await db.query("INSERT INTO transfer_reports VALUES ('r1','M','MENUNGGU_KONFIRMASI',$1),('r2','RT','MENUNGGU_KONFIRMASI',$1),('r3','M','DITOLAK',$1),('r4','M','MENUNGGU_KONFIRMASI','\"rusak\"')", [JSON.stringify([item])]);
  let i101 = (await daftar('jam')).lelang[0].ikut[0];
  assert.deepEqual([i101.menunggu, i101.dibayar, L.kurangBayar(i101), L.statusIkut(i101).id], [750000, 0, 0, 'tunggu'], 'tidak bisa dibayar dua kali');
  assert.equal((await atur('jam', 'batal', id(101))).alasan, 'sudah_bayar');
  await db.query("UPDATE transfer_reports SET status = 'DISETUJUI'");
  const bayar = (t, tenant, ikutId, jumlah, jenis = 'MASUK') => db.query('INSERT INTO transaksi VALUES ($1,$2,$3,$4,$5,$6)', [t, tenant, jenis, 'PB', jumlah, JSON.stringify({ lelang_ikut_id: ikutId })]);
  await bayar('x1', 'M', id(101), 500000);
  await bayar('x2', 'RT', id(101), 999999999);
  i101 = (await daftar('jam')).lelang[0].ikut[0];
  assert.deepEqual([i101.dibayar, L.kurangBayar(i101)], [500000, 250000], 'transaksi komunitas lain tidak dihitung');
  assert.equal((await lihat(kode)).barang[0].diterima, 6, 'hanya satuan yang lunas penuh');
  await bayar('x3', 'M', id(101), 250000);
  i101 = (await daftar('jam')).lelang[0].ikut[0];
  assert.equal(L.statusIkut(i101).id, 'lunas');
  await db.exec("DELETE FROM transaksi WHERE id = 'x3'");
  assert.equal(L.kurangBayar((await daftar('jam')).lelang[0].ikut[0]), 250000, 'transaksi dihapus = kembali belum dibayar');

  // ── Barang, batal, ubah, tutup ──
  assert.equal((await atur('jam', 'barang', id(101))).alasan, 'ditolak');
  assert.equal((await atur('ben', 'barang', id(101))).alasan, 'sudah_bayar', 'yang sudah dibayar uang tidak dihitung dua kali');
  assert.equal((await atur('ben', 'barang', id(102))).ok, true);
  web = await lihat(kode);
  assert.deepEqual([web.barang[0].diterima, web.uang], [126, 500000], 'barang diterima tanpa menambah uang');
  assert.deepEqual([L.ringkasLelang(web).terima, L.ringkasLelang(web).sanggup], [126 * 75000, 130 * 75000 + 2 * 1500000]);
  assert.equal((await atur('ben', 'batal', id(102))).alasan, 'sudah_bayar');
  assert.equal((await atur('ben', 'barang_urung', id(102))).ok, true);
  assert.equal((await atur('jam', 'batal', id(103))).alasan, 'ditolak', 'bukan miliknya');
  assert.equal((await atur('m2', 'batal', id(103), 'M2')).alasan, 'hilang');
  assert.equal((await atur('jamdua', 'batal', id(103))).ok, true);
  assert.equal((await simpan('adm', 'M', { ...isi, fund_id: 'OP' })).alasan, 'dana_terkunci');
  assert.equal((await simpan('adm', 'M', { ...isi, barang: [{ ...isi.barang[0], jumlah: 129 }] })).alasan, 'barang_dipakai');
  assert.equal((await simpan('adm', 'M', { ...isi, barang: [isi.barang[1]] })).alasan, 'barang_dipakai');
  assert.equal((await lihat(kode)).barang.length, 2);
  assert.equal((await simpan('adm', 'M', { ...isi, judul: 'Cor', barang: [{ ...isi.barang[0], harga: 80000, jumlah: 130 }] })).ok, true);
  web = await lihat(kode);
  assert.deepEqual([web.judul, web.barang.length, web.barang[0].harga], ['Cor', 1, 80000]);
  assert.equal(L.nilaiIkut((await daftar('jam')).lelang[0].ikut[0]), 750000, 'harga saat menyanggupi tidak ikut berubah');
  assert.equal((await atur('ben', 'tutup', LEL)).alasan, 'ditolak');
  assert.equal((await atur('adm', 'hapus', LEL)).alasan, 'ada_peserta');
  assert.equal((await atur('adm', 'tutup', LEL)).ok, true);
  assert.equal((await lihat(kode)).tutup, true);
  assert.equal((await ikut('jamdua', 105, SEMEN, 1)).alasan, 'tutup');
  assert.equal((await atur('adm', 'buka', LEL)).ok, true);
  await simpan('adm', 'M', { ...isi, batas: '2020-01-01' });
  assert.equal((await ikut('jamdua', 105, SEMEN, 1)).alasan, 'tutup', 'lewat batas waktu');
  assert.equal((await ikut('ben', 105, SEMEN, 1, { nama: 'Susulan' })).ok, true, 'pengurus masih bisa mencatat susulan');
  await simpan('adm', 'M');

  // ── Pendaftar baru dari link ──
  const niat = (u, n, b = SEMEN) => sebagai(null, 'SELECT dw_lelang_niat($1,$2,$3,$4)', [kode, b, n, u]);
  const total = async () => (await lihat(kode)).barang[0].disanggupi;
  const sebelum = await total();
  await db.exec(`INSERT INTO warga VALUES ('wbaru','M','Pak Baru','baru',NULL,'baru','0813','pending_join'),('wlama','M','Pak Lama','lama',NULL,'lama','0814','pending_join');
    INSERT INTO memberships VALUES ('baru','M','wbaru','{warga}','pending_join',false,now()),('lama','M','wlama','{warga}','pending_join',false,now() - interval '1 day');`);
  for (const [u, n] of [['baru', 3], ['baru', 3], ['lama', 3], ['jam', 3], ['tidakada', 3], ['baru', 9999]]) assert.deepEqual(await niat(u, n), { ok: true });
  assert.equal(await satu("SELECT count(*)::int FROM danawarga_private.lelang_ikut WHERE sumber = 'daftar'"), 1, 'hanya pendaftar yang baru saja masuk, sekali');
  assert.equal(await satu("SELECT string_agg(judul, '|') FROM admin_notifs"), 'Pak Baru mendaftar dan ingin ikut Lelang Amal: Semen 3 sak');
  assert.equal(await total(), sebelum, 'belum dihitung sebelum disetujui');
  const calon = async () => (await daftar('adm')).lelang[0].ikut.find(i => i.warga_id === 'wbaru');
  assert.equal(L.statusIkut(await calon()).id, 'daftar');
  await db.exec("UPDATE memberships SET status = 'approved', aktif = true WHERE account_id = 'baru'");
  assert.equal(await total(), sebelum + 3, 'dihitung setelah disetujui');
  assert.equal((await daftar('baru')).lelang[0].ikut[0].milikku, true);
  await db.exec("UPDATE memberships SET status = 'rejected', aktif = false WHERE account_id = 'baru'");
  assert.equal(await calon(), undefined, 'yang ditolak hilang dari daftar');
  assert.equal(await total(), sebelum);

  // ── Tertutup rapat ──
  for (const t of ['lelang', 'lelang_barang', 'lelang_ikut']) {
    for (const r of ['anon', 'authenticated']) { await db.exec(`SET ROLE ${r}`); await assert.rejects(db.query(`SELECT * FROM danawarga_private.${t}`)); await db.exec('RESET ROLE'); }
  }
  await db.exec("INSERT INTO danawarga_private.komunitas_nonaktif VALUES ('M')");
  assert.equal((await lihat(kode)).ada, false, 'komunitas dinonaktifkan');
  await db.exec("DELETE FROM danawarga_private.komunitas_nonaktif; DELETE FROM transaksi WHERE id LIKE 'x%'");
  assert.equal(await potret(), awal, 'saldo, transaksi, dan pengaturan persis semula');
  for (let i = 0; i < 2; i += 1) await db.exec(sql('supabase-lelang-amal-56-rollback.sql'));
  assert.equal(await satu("SELECT count(*)::int FROM pg_proc WHERE proname LIKE '%lelang%'"), 0);
  assert.equal(await potret(), awal);

  // ── Pilihan di alamat link dan teks WA ──
  const pilih = { [SEMEN]: 10, [TANAH]: 0 };
  assert.deepEqual(L.bacaPilihan(L.tulisPilihan(pilih)), { [SEMEN]: 10 });
  assert.deepEqual(L.bacaPilihan(`x:1,${SEMEN}:-3,${SEMEN}:1e9,<script>:2,${TANAH}`), {});
  const s = L.susunPilihan({ barang: [{ id: SEMEN, nama: 'Semen', satuan: 'sak', jumlah: 200, disanggupi: 195, harga: 75000 }] }, { [SEMEN]: 10 });
  assert.deepEqual([s.baris[0].ambil, s.total], [5, 375000], 'dibatasi sisa kebutuhan');
  const teks = L.teksBagikan({ ...web, kode }, 'Masjid Al-Ikhlas');
  assert.ok(teks.includes(`https://danawarga.id/lelang/${kode}`) && !/undefined|NaN/.test(teks));
  assert.equal(L.ringkasLelang({ barang: [{ jumlah: 1000, disanggupi: 999, diterima: 0, harga: 1 }] }).persenSanggup, 99);
  console.log('test-lelang-56: lulus');
} finally { await vite.close(); }
