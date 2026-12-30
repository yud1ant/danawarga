// Uji SQL 53 (kolom masjid & link Laporan Jumat publik) di PostgreSQL dalam memori. Tidak pernah terhubung ke Supabase.
// Yang terpenting: angka di halaman publik harus sama persis dengan Laporan Jumat di aplikasi.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { createServer } from 'vite';

const vite = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
try {
  const J = await vite.ssrLoadModule('/src/lib/laporan/laporanJumat.js');
  const { filterFinanceFunds } = await vite.ssrLoadModule('/src/utils.js');
  const { samakanKategori } = await vite.ssrLoadModule('/src/lib/linkLaporanJumat.js');
  const sql = name => readFileSync(new URL(`../supabase/sql/${name}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const INSTALL = sql('supabase-masjid-53-install.sql');
  const s23 = sql('supabase-keamanan-tahap2a-23-install.sql');
  const HELPER = s23.slice(s23.indexOf('CREATE SCHEMA IF NOT EXISTS danawarga_rls;'), s23.indexOf('GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA danawarga_rls'));
  const db = new PGlite();
  const satu = async (t, p) => Object.values((await db.query(t, p)).rows[0])[0];
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA danawarga_private;
    CREATE TABLE settings(tenant_id text PRIMARY KEY, nama_komunitas text, jenis_komunitas text, jenis_iuran jsonb);
    CREATE TABLE warga(id text, tenant_id text, nama text, account_id text, parent_id text);
    CREATE TABLE memberships(account_id text, tenant_id text, warga_id text, roles text[], status text, aktif boolean);
    CREATE TABLE arisan(id text, tenant_id text, fund_id text);
    CREATE TABLE funds(id text, tenant_id text, nama text, saldo numeric, is_arisan boolean, created_at timestamptz DEFAULT now(), PRIMARY KEY (tenant_id, id));
    CREATE TABLE transaksi(id text, tenant_id text, tanggal date, jenis_txn text, jenis text, dana text, jumlah numeric, keterangan text,
      warga_id text, kategori text, metadata jsonb, created_at timestamptz);
    INSERT INTO warga SELECT 'w'||a, t, 'Orang '||a, a, NULL FROM (VALUES ('adm','M'),('ben','M'),('jam','M'),('rt','RT'),('m2','M2')) v(a,t);
    INSERT INTO memberships VALUES ('adm','M','wadm','{warga,admin}','approved',true),('ben','M','wben','{warga,bendahara}','approved',true),
      ('jam','M','wjam','{warga}','approved',true),('rt','RT','wrt','{admin}','approved',true),('m2','M2','wm2','{admin}','approved',true);`);
  const iuran = [{ nama: 'Iuran Listrik', fund_id: 'IUR' }, { nama: 'Arisan Ibu', fund_id: 'ARX', arisan_id: 'a9' }];
  for (const [t, nama, jenis] of [['M', 'Masjid Al-Ikhlas', 'Masjid'], ['M2', 'Masjid Kedua', 'Masjid'], ['RT', 'RT Uji', 'RT/RW']]) {
    await db.query('INSERT INTO settings VALUES ($1,$2,$3,$4)', [t, nama, jenis, JSON.stringify(t === 'M' ? iuran : [])]);
  }

  // Data acak dengan benih tetap: semua jenis transaksi & dompet yang aturannya khusus.
  let benih = 7;
  const acak = n => { benih = (benih * 1103515245 + 12345) % 2147483648; return Math.floor(benih / 65536) % n; };
  const pilih = a => a[acak(a.length)];
  const DOMPET = [['OP', 'Operasional'], ['PB', 'Pembangunan'], ['YT', 'Santunan Yatim'], ['IUR', 'Dompet Iuran'], ['BUNGA', 'Bunga'], ['SP', 'Simpan Pinjam'],
    ['ARX', 'Kas X'], ['FUND-a1', 'Arisan A'], ['KSA', 'Kas B'], ['ISA', 'Kas C', true], ['ARS', 'Arsip - Lama'], ['DUP', ' operasional '], ['KSG', 'Kosong']];
  const TERISI = DOMPET.map(d => d[0]).filter(i => !['DUP', 'KSG'].includes(i));
  const arisans = [{ id: 'a1' }, { id: 'a2', fund_id: 'KSA' }];
  await db.exec("INSERT INTO arisan VALUES ('a1','M',NULL),('a2','M','KSA')");
  const txns = [];
  for (let i = 0; i < 2500; i += 1) {
    const dana = pilih(TERISI);
    const jenis = pilih(['MASUK', 'MASUK', 'KELUAR']);
    const jt = jenis === 'MASUK' ? pilih(['LAIN_LAIN', 'LAIN_LAIN', 'IURAN', 'SIMPANAN', 'ANGSURAN', 'SALDO_AWAL', 'PENYESUAIAN_REKONSILIASI', 'TRANSFER_ANTAR_DANA'])
      : pilih(['PENGELUARAN', 'PENGELUARAN', 'PENGELUARAN', 'PENARIKAN', 'PINJAMAN', 'TRANSFER_ANTAR_DANA', 'PENYESUAIAN_REKONSILIASI']);
    const metadata = jt === 'TRANSFER_ANTAR_DANA' ? { fund_transfer: { counterpart_fund_id: pilih(TERISI) } }
      : jt === 'LAIN_LAIN' ? pilih([null, { income_category: { name: pilih(['Infaq Jumat', 'Kotak Amal', 'Donatur Tetap']) } }])
        : jt === 'PENGELUARAN' ? pilih([null, {}, { expense_category: { name: pilih(['Honor', 'Listrik & Air']) } }]) : null;
    txns.push({ id: `t${i}`, dana, jenis, jenis_txn: jt, jumlah: (1 + acak(900)) * 500, metadata, kategori: pilih([null, null, '', 'Konsumsi']),
      tanggal: J.geserHari('2026-09-25', acak(95)), keterangan: pilih(['RAHASIA-Budi', 'Pencairan Pinjaman: RAHASIA', null]), warga_id: pilih(['wjam', null]) });
  }
  const saldo = Object.fromEntries(DOMPET.map(([id], n) => [id, ['DUP', 'KSG'].includes(id) ? 0 : 1000000 + (n * 12345)]));
  txns.forEach(t => { saldo[t.dana] += (t.jenis === 'MASUK' ? 1 : -1) * t.jumlah; });
  const funds = DOMPET.map(([id, nama, is_arisan]) => ({ id, nama, saldo: saldo[id], is_arisan: !!is_arisan }));
  const isiTxn = (t, list) => db.query(`INSERT INTO transaksi SELECT x.id, $1, x.tanggal, x.jenis_txn, x.jenis, x.dana, x.jumlah, x.keterangan, x.warga_id, x.kategori, x.metadata, now()
    FROM jsonb_to_recordset($2::jsonb) AS x(id text, tanggal date, jenis_txn text, jenis text, dana text, jumlah numeric, keterangan text, warga_id text, kategori text, metadata jsonb)`, [t, JSON.stringify(list)]);
  const isiDana = (t, list) => db.query('INSERT INTO funds SELECT x.id, $1, x.nama, x.saldo, x.is_arisan FROM jsonb_to_recordset($2::jsonb) AS x(id text, nama text, saldo numeric, is_arisan boolean)', [t, JSON.stringify(list)]);
  await isiDana('M', funds); await isiTxn('M', txns);
  // Komunitas lain memakai ID dompet yang sama, dengan angka yang jauh berbeda.
  for (const t of ['M2', 'RT']) { await isiDana(t, [{ id: 'OP', nama: 'Milik lain', saldo: 77777777, is_arisan: false }]); await isiTxn(t, [{ id: `x${t}`, tanggal: '2026-12-20', jenis_txn: 'LAIN_LAIN', jenis: 'MASUK', dana: 'OP', jumlah: 77777777 }]); }

  await assert.rejects(db.exec(INSTALL), /SQL 23 belum/); await db.exec('ROLLBACK');
  await db.exec(`${HELPER}GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA danawarga_rls TO anon, authenticated, service_role;`);
  const potret = async () => JSON.stringify([(await db.query('SELECT * FROM transaksi ORDER BY tenant_id, id')).rows, (await db.query('SELECT * FROM funds ORDER BY tenant_id, id')).rows, (await db.query('SELECT tenant_id, nama_komunitas, jenis_komunitas, jenis_iuran FROM settings ORDER BY 1')).rows]);
  const awal = await potret();
  for (let i = 0; i < 2; i += 1) assert.deepEqual(Object.values((await db.exec(INSTALL)).at(-1).rows[0]).map(Number), [1, 2, 0, 0]);

  const sebagai = async (akun, t, p) => {
    await db.query("SELECT set_config('request.jwt.claims', $1, false)", [akun ? JSON.stringify({ role: 'authenticated', app_metadata: { account_id: akun } }) : '']);
    await db.exec(`SET ROLE ${akun ? 'authenticated' : 'anon'}`);
    try { return await satu(t, p); } finally { await db.exec('RESET ROLE'); }
  };
  const link = (akun, t, jumat) => sebagai(akun, 'SELECT dw_laporan_jumat_link($1,$2)', [t, jumat]);
  const lihat = kode => sebagai(null, 'SELECT dw_laporan_jumat_lihat($1)', [kode]);

  // ── Siapa yang boleh ──
  for (const a of [null, 'jam', 'rt', 'm2']) assert.equal((await link(a, 'M', '2026-12-25')).ok, false, String(a));
  assert.equal(await satu('SELECT count(*)::int FROM danawarga_private.laporan_jumat_link'), 0);
  const { kode } = await link('ben', 'M', '2026-12-25');
  assert.match(kode, /^[0-9a-f]{20}$/);
  assert.equal((await link('adm', 'M', '2026-12-25')).kode, kode, 'satu Jumat satu link');
  assert.equal((await link('jam', 'M', '2026-12-25')).kode, kode, 'jamaah boleh meneruskan link yang sudah ada');
  assert.equal((await link('rt', 'M', '2026-12-25')).ok, false, 'pengurus komunitas lain tetap ditolak');
  assert.equal((await link('rt', 'RT', '2026-12-25')).alasan, 'mati', 'bukan masjid');
  for (const j of ['2026-12-24', '2019-12-27', '2099-12-25', null]) assert.equal((await link('adm', 'M', j)).alasan, 'tidak_sah', String(j));
  for (const k of ['', null, 'x', '0'.repeat(20), `${kode}0`, kode.toUpperCase() + "'"]) assert.deepEqual(await lihat(k), { ada: false });
  await db.exec('SET ROLE anon');
  await assert.rejects(db.query('SELECT * FROM danawarga_private.laporan_jumat_link'));
  await db.exec('RESET ROLE');

  // ── Angka sama persis dengan aplikasi, pekan demi pekan ──
  const settings = { jenis_iuran: iuran, sp_aktif: true };
  const dompetApp = filterFinanceFunds(funds, settings, txns, arisans, []);
  const urut = list => [...list].sort((a, b) => (a.nama < b.nama ? -1 : 1));
  let berisi = 0;
  for (let jumat = '2026-09-25'; jumat <= '2027-01-01'; jumat = J.geserHari(jumat, 7)) {
    const app = J.computeLaporanJumat({ txns, financeFunds: dompetApp, funds, jenisIuran: iuran, arisans, jumat });
    // Batas "paling jauh 7 hari ke depan" memakai jam server, jadi link uji ditulis langsung.
    const k = `${jumat.replaceAll('-', '')}abcdefabcdef`;
    await db.query('INSERT INTO danawarga_private.laporan_jumat_link(kode, tenant_id, jumat) VALUES ($1,$2,$3) ON CONFLICT (tenant_id, jumat) DO UPDATE SET kode = $1', [k, 'M', jumat]);
    const web = samakanKategori(await lihat(k)); // sama seperti yang dilakukan halaman publiknya
    for (const key of ['jumat', 'dari', 'sampai', 'awal', 'masuk', 'keluar', 'akhir', 'adaPindah']) assert.equal(web[key], app[key], `${jumat} ${key}`);
    assert.deepEqual(urut(web.masukPer), urut(app.masukPer), jumat);
    assert.deepEqual(urut(web.keluarPer), urut(app.keluarPer), jumat);
    assert.deepEqual(urut(web.dana), urut(app.dana.map(({ id, nama, awal: a, masuk, keluar, akhir }) => ({ id, nama, awal: a, masuk, keluar, akhir }))), jumat);
    assert.ok(!/RAHASIA|Budi|Orang|wjam|77777777/.test(JSON.stringify(web)), 'tanpa nama, keterangan, atau data komunitas lain');
    berisi += web.masukPer.length;
  }
  assert.ok(berisi > 60, 'pembandingnya tidak kosong');
  assert.equal((await lihat('20261225abcdefabcdef')).nama, 'Masjid Al-Ikhlas');

  // ── Saklar, ganti jenis, komunitas lain ──
  await db.exec(`UPDATE settings SET masjid = '{"jabatan_ketua":"Ketua DKM"}' WHERE tenant_id = 'M'`);
  assert.equal((await lihat('20261225abcdefabcdef')).ada, true, 'isi lain tidak mematikan link');
  await db.exec(`UPDATE settings SET masjid = '{"link_laporan":false}' WHERE tenant_id = 'M'`);
  assert.equal((await lihat('20261225abcdefabcdef')).ada, false);
  assert.equal((await link('adm', 'M', '2026-12-25')).alasan, 'mati');
  await db.exec(`UPDATE settings SET masjid = NULL, jenis_komunitas = 'RT/RW' WHERE tenant_id = 'M'`);
  assert.equal((await lihat('20261225abcdefabcdef')).ada, false, 'bukan masjid lagi');
  await db.exec(`UPDATE settings SET jenis_komunitas = 'Masjid' WHERE tenant_id = 'M'`);
  const { kode: k2 } = await link('m2', 'M2', '2026-12-25');
  const dua = await lihat(k2);
  assert.deepEqual([dua.nama, dua.akhir, dua.dana.length], ['Masjid Kedua', 77777777, 1]);

  assert.equal(await potret(), awal, 'saldo, transaksi, dan pengaturan tidak berubah');
  await db.exec(sql('supabase-masjid-53-rollback.sql'));
  await db.exec(sql('supabase-masjid-53-rollback.sql'));
  assert.equal(await potret(), awal);
  assert.equal(await satu("SELECT count(*)::int FROM pg_proc WHERE proname LIKE '%laporan_jumat%'"), 0);
  console.log('test-laporan-jumat-53: lulus');
} finally { await vite.close(); }
