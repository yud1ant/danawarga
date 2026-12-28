// Uji SQL 57 (Patungan Kurban) di PostgreSQL dalam memori. Tidak pernah terhubung ke Supabase.
// Yang terpenting: memesan slot tidak pernah menyentuh saldo atau transaksi, antar komunitas terpisah,
// dan nama peserta tidak bocor ke halaman publik.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { createServer } from 'vite';

const vite = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
try {
  const K = await vite.ssrLoadModule('/src/lib/kurban.js');
  const sql = n => readFileSync(new URL(`../supabase/sql/${n}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const PASANG = sql('supabase-patungan-kurban-57-install.sql');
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
  const [KUR, S1, S2, KB] = [id(1), id(11), id(12), id(13)];
  const isi = { judul: 'Kurban 1448 H', keterangan: 'Bismillah', fund_id: 'PB', batas: '', batas_lunas: '2099-05-01', wa: '628120000001', hewan: [
    { id: S1, jenis: 'sapi', nama: 'Sapi 1', slot: 7, harga: 21000000, operasional: 150000 },
    { id: S2, jenis: 'sapi', nama: 'Sapi 2', slot: 7, harga: 22000000, operasional: 150000 },
    { id: KB, jenis: 'kambing', nama: 'Kambing 1', slot: 1, harga: 3000000, operasional: 0 }] };
  const ubahHewan = (n, x) => ({ ...isi, hewan: isi.hewan.map((h, i) => (i === n ? { ...h, ...x } : h)) });
  assert.equal(K.cekFormKurban(isi), '');
  const simpan = (akun, t, d = isi, i = KUR) => sebagai(akun, 'SELECT dw_kurban_simpan($1,$2,$3)', [t, i, JSON.stringify(d)]);
  const daftar = (akun, t = 'M') => sebagai(akun, 'SELECT dw_kurban_daftar($1)', [t]);
  const ikut = (akun, n, hewan, atas, x = {}) => sebagai(akun, 'SELECT dw_kurban_ikut($1,$2,$3,$4,$5,$6,$7,$8)', [x.t || 'M', id(n), hewan, atas, !!x.nama, x.nama || '', x.hp || '', x.warga || null]);
  const atur = (akun, aksi, i, x = {}) => sebagai(akun, 'SELECT dw_kurban_atur($1,$2,$3,$4,$5)', [x.t || 'M', aksi, i, x.hewan || null, x.teks ?? null]);
  const lihat = kode => sebagai(null, 'SELECT dw_kurban_lihat($1)', [kode]);

  // ── Siapa yang boleh membuat, dan isian yang ditolak ──
  for (const a of [null, 'ben', 'jam', 'm2', 'rt']) assert.equal((await simpan(a, 'M')).alasan, 'ditolak', String(a));
  assert.equal((await simpan('rt', 'RT', { ...isi, fund_id: 'KAS' })).alasan, 'bukan_masjid');
  for (const fund_id of ['SP', 'FUND-1', 'KAS', '']) assert.equal((await simpan('adm', 'M', { ...isi, fund_id })).alasan, 'dana', fund_id);
  for (const rusak of [{ judul: ' ' }, { wa: '0812' }, { hewan: [] }, { batas: 'kapan' }, { hewan: [isi.hewan[0], isi.hewan[0]] }]) assert.equal((await simpan('adm', 'M', { ...isi, ...rusak })).alasan, 'tidak_sah', JSON.stringify(rusak));
  for (const x of [{ slot: 8 }, { slot: 0 }, { slot: null }, { harga: 0 }, { harga: 'x' }, { harga: 1.5 }, { operasional: -1 }, { nama: '' }, { jenis: 'unta' }, { harga_asli: -5 }]) {
    assert.equal((await simpan('adm', 'M', ubahHewan(0, x))).alasan, 'tidak_sah', JSON.stringify(x));
  }
  assert.equal((await simpan('adm', 'M', ubahHewan(2, { slot: 2 }))).alasan, 'tidak_sah', 'kambing hanya untuk satu orang');
  assert.match(K.cekFormKurban(ubahHewan(2, { slot: 2 })), /1 sampai 1/);
  assert.equal(await satu('SELECT count(*)::int FROM danawarga_private.kurban'), 0, 'yang ditolak tidak meninggalkan sisa');
  const { kode } = await simpan('adm', 'M');
  assert.match(kode, /^[0-9a-f]{20}$/);
  assert.equal((await simpan('adm', 'M')).kode, kode, 'kirim ulang tidak membuat dua');
  assert.equal((await simpan('m2', 'M2')).alasan, 'ditolak', 'masjid lain tidak bisa menimpa');
  assert.equal((await simpan('m2', 'M2', isi, id(2))).alasan, 'tidak_sah', 'masjid lain tidak bisa mengambil hewannya');

  // ── Harga per slot: server dan HP harus selalu sama ──
  let web = await lihat(kode);
  assert.deepEqual(web.hewan.map(h => h.per_slot), [3150000, 3293000, 3000000], '22 juta / 7 = 3.142.857 dibulatkan ke 3.143.000');
  assert.deepEqual(web.hewan.map(K.perSlot), web.hewan.map(h => h.per_slot));

  // ── Mengambil slot ──
  assert.equal((await ikut(null, 101, S1, 'A')).alasan, 'ditolak');
  assert.equal((await ikut('m2', 101, S1, 'A')).alasan, 'ditolak');
  assert.equal((await ikut('m2', 101, S1, 'A', { t: 'M2' })).alasan, 'hilang', 'hewan masjid lain');
  assert.equal((await ikut('jam', 101, S1, 'A', { nama: 'Palsu' })).alasan, 'ditolak');
  assert.equal((await ikut('jam', 101, S1, '  ')).alasan, 'tidak_sah');
  assert.equal((await ikut('jam', 101, S1, 'Fulan bin Fulan')).ok, true);
  assert.equal((await ikut('jam', 101, S1, 'Fulan bin Fulan')).ok, true, 'sinyal putus lalu dikirim ulang');
  assert.equal((await ikut('jamdua', 101, S1, 'X')).ok, false, 'nomor kiriman milik orang lain');
  for (let n = 102; n <= 106; n += 1) assert.equal((await ikut('ben', n, S1, `Atas ${n}`, { nama: `Pemesan ${n}`, hp: '0812999' })).ok, true);
  assert.equal((await ikut('jamdua', 107, S1, 'Ibu')).ok, true);
  assert.equal((await ikut('jamdua', 108, S1, 'Bapak')).alasan, 'penuh', 'orang kedelapan ditolak');
  assert.equal((await ikut('ben', 108, S1, 'B', { nama: 'B' })).alasan, 'penuh', 'pengurus juga tidak bisa melebihi tujuh');
  assert.equal((await ikut('ben', 108, S2, 'B', { nama: 'B', warga: 'wm2' })).alasan, 'tidak_sah', 'jamaah masjid lain');
  assert.equal((await ikut('jam', 109, KB, 'Kakek')).ok, true);
  assert.equal((await ikut('jamdua', 110, KB, 'Nenek')).alasan, 'penuh');

  // ── Yang terlihat ──
  const punya = async (akun, i) => (await daftar(akun)).kurban[0].peserta.find(p => p.id === id(i));
  const hewan = async i => (await daftar('adm')).kurban[0].hewan.find(h => h.id === i);
  const jam = (await daftar('jam')).kurban[0];
  assert.deepEqual(jam.peserta.map(p => [p.id, p.milikku, p.hp]), [[id(101), true, ''], [id(109), true, '']], 'jamaah hanya melihat miliknya');
  assert.equal((await daftar('ben')).kurban[0].peserta.length, 8);
  assert.equal((await punya('ben', 101)).hp, '08120003', 'nomor untuk pengingat');
  assert.equal((await daftar('m2')).alasan, 'ditolak');
  assert.deepEqual((await daftar('m2', 'M2')).kurban, []);
  web = await lihat(kode);
  assert.deepEqual([web.nama, web.tenant, web.ref, web.hewan.map(h => h.terisi)], ['Masjid Al-Ikhlas', 'M', 'wadm', [7, 0, 1]]);
  assert.ok(!/Fulan|Atas |Pemesan|Kakek|0812999|peserta|wjam/.test(JSON.stringify(web)), 'tanpa data peserta');
  for (const k of ['', null, 'x', '0'.repeat(20), `${kode}'`]) assert.deepEqual(await lihat(k), { ada: false });
  assert.equal(await potret(), awal, 'membuat kurban dan mengambil slot tidak mengubah saldo');

  // ── Cicilan hanya dibaca dari transaksi ──
  const item = K.itemKurban({ k: jam, p: jam.peserta[0], h: jam.hewan[0], dana: { nama: 'Kurban' }, nominal: 1000000 });
  assert.deepEqual([item.nominal, item.label, item.meta.fund_id, item.meta.kurban_peserta_id], [1000000, 'Kurban Sapi 1: Fulan bin Fulan', 'PB', id(101)]);
  await db.query("INSERT INTO transfer_reports VALUES ('r1','M','MENUNGGU_KONFIRMASI',$1),('r2','RT','MENUNGGU_KONFIRMASI',$1),('r3','M','DITOLAK',$1),('r4','M','MENUNGGU_KONFIRMASI','\"rusak\"')", [JSON.stringify([item])]);
  const uang = async i => K.uangPeserta(await punya('ben', i), (await daftar('ben')).kurban[0].hewan.find(h => h.id === (i === 109 ? KB : S1)));
  assert.deepEqual(await uang(101), { tagihan: 3150000, dibayar: 0, menunggu: 1000000, kurang: 2150000, lebih: 0 });
  assert.equal((await atur('jam', 'batal', id(101))).alasan, 'sudah_bayar', 'bukti masih diperiksa');
  await db.query("UPDATE transfer_reports SET status = 'DISETUJUI'");
  const catat = (t, tenant, p, jumlah, jenis = 'MASUK') => db.query('INSERT INTO transaksi VALUES ($1,$2,$3,$4,$5,$6)', [t, tenant, jenis, 'PB', jumlah, JSON.stringify({ kurban_peserta_id: p })]);
  await catat('x1', 'M', id(101), 1000000);
  await catat('x2', 'RT', id(101), 999999999);
  assert.deepEqual([(await uang(101)).dibayar, (await uang(101)).kurang], [1000000, 2150000], 'transaksi komunitas lain tidak dihitung');
  const jejak = async () => (await punya('ben', 101)).jejak;
  const j1 = await jejak();
  assert.equal((await punya('ben', 102)).jejak, 'awal');
  await catat('x3', 'M', id(101), 2150000);
  const j2 = await jejak();
  assert.ok(j1 !== 'awal' && j1 !== j2);
  assert.equal(K.statusPeserta(await punya('jam', 101), await hewan(S1)).teks, 'Lunas');
  await db.exec("DELETE FROM transaksi WHERE id = 'x3'");
  assert.equal((await uang(101)).kurang, 2150000, 'transaksi dihapus = kembali belum dibayar');
  await catat('x3', 'M', id(101), 2150000);

  // ── Harga asli: tagihan ikut berubah, saldo tidak ──
  const potretUang = await potret();
  assert.equal((await simpan('adm', 'M', ubahHewan(0, { harga_asli: 20300000 }))).ok, true);
  assert.deepEqual([(await uang(101)).tagihan, (await uang(101)).lebih], [3050000, 100000], 'sapi lebih murah: ada sisa');
  assert.equal(K.perSlot(await hewan(S1)), 3050000);
  assert.equal((await atur('jamdua', 'ikhlas', id(101))).alasan, 'ditolak', 'sisa uang orang lain');
  assert.equal((await atur('jam', 'ikhlas', id(101))).ok, true);
  assert.match(K.statusPeserta(await punya('jam', 101), await hewan(S1)).teks, /diikhlaskan/);
  assert.equal((await atur('ben', 'ikhlas_urung', id(101))).ok, true);
  await simpan('adm', 'M', ubahHewan(0, { harga_asli: 21700000 }));
  assert.equal((await uang(101)).kurang, 100000, 'sapi lebih mahal: ada kekurangan');
  assert.equal(await potret(), potretUang, 'harga asli dan ikhlas tidak menyentuh saldo');
  await simpan('adm', 'M', ubahHewan(0, { harga_asli: 0 }));
  assert.equal((await uang(101)).tagihan, 3150000, 'harga asli dikosongkan = kembali ke perkiraan');

  // ── Mundur: uang dikembalikan dulu, baru slotnya lepas ──
  assert.equal((await atur('ben', 'batal', id(101))).alasan, 'sudah_bayar');
  await catat('x4', 'M', id(101), 3150000, 'KELUAR');
  assert.equal((await uang(101)).dibayar, 0);
  assert.ok(!['awal', j1, j2].includes(await jejak()), 'bayar lagi setelah dikembalikan punya nomor kiriman baru');
  assert.equal((await atur('jamdua', 'batal', id(101))).alasan, 'ditolak', 'bukan miliknya');
  assert.equal((await atur('m2', 'batal', id(101), { t: 'M2' })).alasan, 'hilang');
  for (let i = 0; i < 2; i += 1) assert.equal((await atur('jam', 'batal', id(101))).ok, true);
  assert.equal((await hewan(S1)).terisi, 6);
  assert.equal((await atur('jam', 'nama', id(101), { teks: 'X' })).alasan, 'hilang');

  // ── Pindah dan ganti nama ──
  assert.equal((await atur('jamdua', 'pindah', id(107), { hewan: S2 })).alasan, 'ditolak');
  assert.equal((await atur('ben', 'pindah', id(107), { hewan: KB })).alasan, 'penuh');
  assert.equal((await atur('ben', 'pindah', id(107), { hewan: id(99) })).alasan, 'hilang');
  assert.equal((await atur('ben', 'pindah', id(107), { hewan: S2 })).ok, true);
  assert.deepEqual((await lihat(kode)).hewan.map(h => h.terisi), [5, 1, 1]);
  assert.equal((await atur('jamdua', 'nama', id(107), { teks: ' Ibu Siti ' })).ok, true);
  assert.equal((await punya('jamdua', 107)).atas_nama, 'Ibu Siti');
  for (const teks of ['', null, 'x'.repeat(101)]) assert.equal((await atur('jamdua', 'nama', id(107), { teks })).alasan, 'tidak_sah');

  // ── Ubah, tutup, batas ──
  assert.equal((await simpan('adm', 'M', { ...isi, fund_id: 'OP' })).alasan, 'dana_terkunci');
  assert.equal((await simpan('adm', 'M', ubahHewan(0, { slot: 4 }))).alasan, 'hewan_dipakai');
  assert.equal((await simpan('adm', 'M', { ...isi, hewan: isi.hewan.slice(0, 1) })).alasan, 'hewan_dipakai');
  assert.equal((await lihat(kode)).hewan.length, 3);
  assert.equal((await simpan('adm', 'M', ubahHewan(0, { slot: 5 }))).ok, true, 'slot boleh dikurangi sampai yang terisi');
  assert.equal((await hewan(S1)).per_slot, 4350000);
  await simpan('adm', 'M');
  assert.equal((await atur('ben', 'tutup', KUR)).alasan, 'ditolak');
  assert.equal((await atur('adm', 'hapus', KUR)).alasan, 'ada_peserta');
  assert.equal((await atur('adm', 'tutup', KUR)).ok, true);
  assert.equal((await lihat(kode)).tutup, true);
  assert.equal((await ikut('jamdua', 111, S1, 'Z')).alasan, 'tutup');
  assert.equal((await atur('adm', 'buka', KUR)).ok, true);
  await simpan('adm', 'M', { ...isi, batas: '2020-01-01' });
  assert.equal((await ikut('jamdua', 111, S1, 'Z')).alasan, 'tutup', 'lewat batas daftar');
  assert.equal((await ikut('ben', 111, S1, 'Susulan', { nama: 'Susulan' })).ok, true, 'pengurus masih bisa mencatat susulan');
  await simpan('adm', 'M');

  // ── Pendaftar baru dari link: slot baru didapat setelah disetujui, dan tidak pernah melebihi tujuh ──
  const niat = (u, n, h = S1) => sebagai(null, 'SELECT dw_kurban_niat($1,$2,$3,$4)', [kode, h, n, u]);
  await db.exec(`INSERT INTO warga SELECT 'w'||u, 'M', 'Pak '||u, u, NULL, u, '0813', 'pending_join' FROM unnest(ARRAY['baru','barudua','lama','tolak']) u;
    INSERT INTO memberships SELECT u, 'M', 'w'||u, '{warga}', 'pending_join', false, now() - CASE u WHEN 'lama' THEN interval '1 day' ELSE interval '0' END FROM unnest(ARRAY['baru','barudua','lama','tolak']) u;`);
  for (const [u, n] of [['baru', 1], ['baru', 1], ['barudua', 1], ['lama', 1], ['jam', 1], ['tidakada', 1], ['baru', 99]]) assert.deepEqual(await niat(u, n), { ok: true });
  assert.deepEqual(await niat('tolak', 1, S2), { ok: true });
  assert.equal(await satu("SELECT count(*)::int FROM danawarga_private.kurban_peserta WHERE sumber = 'daftar'"), 3, 'hanya pendaftar yang baru saja masuk, sekali');
  assert.equal(await satu("SELECT judul FROM admin_notifs LIMIT 1"), 'Pak baru mendaftar dan ingin ikut patungan kurban: Sapi 1, 1 slot');
  assert.equal((await hewan(S1)).terisi, 6, 'belum memegang slot sebelum disetujui');
  const calon = async w => (await daftar('adm')).kurban[0].peserta.find(p => p.warga_id === w);
  assert.equal(K.statusPeserta(await calon('wbaru'), await hewan(S1)).id, 'daftar');
  assert.equal((await atur('ben', 'pindah', (await calon('wbaru')).id, { hewan: S2 })).alasan, 'belum_anggota');
  await db.exec("UPDATE memberships SET status = 'approved', aktif = true WHERE account_id IN ('baru','barudua')");
  await daftar('adm');
  assert.equal((await hewan(S1)).terisi, 7, 'dua disetujui, tetapi slot tinggal satu');
  const dua = [await calon('wbaru'), await calon('wbarudua')];
  assert.deepEqual(dua.map(p => p.masuk).sort(), [false, true]);
  const menunggu = dua.find(p => !p.masuk);
  assert.match(K.statusPeserta(menunggu, await hewan(S1)).teks, /sudah penuh/);
  assert.equal((await atur('ben', 'pindah', menunggu.id, { hewan: S2 })).ok, true, 'dipindah ke sapi yang masih kosong');
  assert.equal((await hewan(S2)).terisi, 2);
  await db.exec("UPDATE memberships SET status = 'rejected', aktif = false WHERE account_id = 'tolak'");
  assert.equal(await calon('wtolak'), undefined, 'yang ditolak hilang dari daftar');

  // ── Yang ditolak tidak menghalangi hewan atau kurban dihapus ──
  for (const p of (await daftar('adm')).kurban[0].peserta.filter(p => p.hewan_id === S2)) assert.equal((await atur('ben', 'batal', p.id)).ok, true);
  assert.equal((await simpan('adm', 'M', { ...isi, hewan: [isi.hewan[0], isi.hewan[2]] })).ok, true);
  const penuh = (await daftar('adm')).kurban[0];
  const teksNama = K.teksDaftarNama(penuh, 'Masjid');
  assert.ok(teksNama.includes('*Sapi 1* (7 dari 7)') && teksNama.includes('1. Atas 102') && !/undefined/.test(teksNama));
  for (const p of penuh.peserta) await atur('ben', 'batal', p.id);
  assert.equal((await atur('ben', 'hapus', KUR)).alasan, 'ditolak');
  assert.equal((await atur('m2', 'hapus', KUR, { t: 'M2' })).alasan, 'hilang');

  // ── Tertutup rapat ──
  for (const t of ['kurban', 'kurban_hewan', 'kurban_peserta']) {
    for (const r of ['anon', 'authenticated']) { await db.exec(`SET ROLE ${r}`); await assert.rejects(db.query(`SELECT * FROM danawarga_private.${t}`)); await db.exec('RESET ROLE'); }
  }
  await db.exec("INSERT INTO danawarga_private.komunitas_nonaktif VALUES ('M')");
  assert.equal((await lihat(kode)).ada, false, 'komunitas dinonaktifkan');
  assert.equal((await daftar('adm')).ok, false);
  await db.exec("DELETE FROM danawarga_private.komunitas_nonaktif; DELETE FROM transaksi WHERE id LIKE 'x%'");
  assert.equal((await atur('adm', 'hapus', KUR)).ok, true);
  assert.equal(await satu('SELECT count(*)::int FROM danawarga_private.kurban_peserta'), 0);
  assert.equal(await potret(), awal, 'saldo, transaksi, dan pengaturan persis semula');
  for (let i = 0; i < 2; i += 1) await db.exec(sql('supabase-patungan-kurban-57-rollback.sql'));
  assert.equal(await satu("SELECT count(*)::int FROM pg_proc WHERE proname LIKE '%kurban%'"), 0);
  assert.equal(await potret(), awal);

  // ── Hitungan di HP ──
  for (let i = 0; i < 300; i += 1) {
    const h = { harga: 1 + Math.floor(Math.random() * 6e7), slot: 1 + (i % 7), operasional: (i % 4) * 50000 };
    const n = K.perSlot(h) - h.operasional;
    assert.ok(n * h.slot >= h.harga && n * h.slot - h.harga < 1000 * h.slot && n % 1000 === 0, 'cukup membeli hewannya, lebihnya di bawah seribu per slot');
  }
  const s = K.susunSlot({ hewan: [{ id: S1, slot: 7, terisi: 5, per_slot: 100 }] }, { [S1]: 9 });
  assert.deepEqual([s.slot, s.total], [2, 200], 'dibatasi sisa slot');
  const teks = K.teksBagikanKurban({ ...web, kode }, 'Masjid Al-Ikhlas');
  assert.ok(teks.includes(`https://danawarga.id/kurban/${kode}`) && teks.includes('Sapi 2 Rp') && !/undefined|NaN/.test(teks));
  console.log('test-kurban-57: lulus');
} finally { await vite.close(); }
