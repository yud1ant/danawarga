// Tes SQL 17 (setoran gabungan admin/bendahara) di PGlite.
// Tidak pernah menghubungi Supabase dan tidak membaca kredensial apa pun.
// Dijalankan di komunitas dengan balance guard (SQL 10) dan tanpa guard,
// bersama trigger talangan SP (SQL 15) yang sudah live.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const source = file => readFileSync(new URL(file.endsWith('.sql') ? `../supabase/sql/${file}` : `../${file}`, import.meta.url), 'utf8');
const db = new PGlite();
const GUARDED = 'mp5qe6rt1c1k';
const PLAIN = 'tplain000001';
let passed = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); passed++; };
const rejects = async (promise, re, msg) => { await assert.rejects(promise, re, msg); passed++; };

const one = async (sql, params = []) => (await db.query(sql, params)).rows[0];
const num = async (sql, params = []) => Number(Object.values(await one(sql, params))[0]);
const saldo = (tenant, fund) => num('SELECT saldo FROM funds WHERE tenant_id=$1 AND id=$2', [tenant, fund]);
const txnCount = tenant => num('SELECT count(*) FROM transaksi WHERE tenant_id=$1', [tenant]);
const payCount = tenant => num('SELECT count(*) FROM payments WHERE tenant_id=$1', [tenant]);
const allSaldo = async tenant => Object.fromEntries((await db.query(
  'SELECT id, saldo FROM funds WHERE tenant_id=$1 ORDER BY id', [tenant])).rows.map(r => [r.id, Number(r.saldo)]));
const post = async (tenant, batch, items, { warga = 'budi', method = 'cash', date = '2026-12-08' } = {}) => (await one(
  `SELECT public.post_admin_multi_payment($1,$2,$3,$4,$5,$6::jsonb,'bukti.jpg','{"id":"bendahara","nama":"Bendahara"}') AS r`,
  [tenant, batch, warga, date, method, JSON.stringify(items)])).r;
const iuran = (dana, bulan, nom = 20000) => ({ jenis: 'iuran', label: 'Kas RT', nominal: nom * bulan.length, meta: { dana, bulan, jenis_id: 'iuran_rt' } });

await db.exec(`
  CREATE ROLE anon; CREATE ROLE authenticated;
  CREATE TABLE komunitas(id text PRIMARY KEY);
  INSERT INTO komunitas VALUES ('${GUARDED}'), ('${PLAIN}');
  CREATE TABLE warga(id text PRIMARY KEY, tenant_id text, nama text);
  CREATE TABLE arisan(id text PRIMARY KEY, tenant_id text, nama text, nominal numeric, status text,
    participants jsonb, current_round integer, fund_id text, jenis_iuran_id text, round_started_at timestamptz);
  CREATE TABLE funds(tenant_id text, id text, nama text, saldo numeric DEFAULT 0,
    is_arisan boolean DEFAULT false, created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now(), PRIMARY KEY(tenant_id,id));
  CREATE TABLE loans(id text PRIMARY KEY, tenant_id text, warga_id text, nama_peminjam text,
    jumlah numeric, sisa numeric, status text, proporsi jsonb, tujuan text, admin_fee numeric,
    admin_fee_lunas boolean DEFAULT false, tgl_lunas date, updated_at timestamptz DEFAULT now());
  CREATE TABLE payments(id text PRIMARY KEY, tenant_id text, loan_id text, warga_id text, jumlah numeric,
    jumlah_bayar numeric, admin_fee_bayar numeric, total_bayar numeric, tanggal date, metode text,
    bukti text, bukti_url text, keterangan text, created_at timestamptz DEFAULT now());
  CREATE TABLE withdrawals(id text PRIMARY KEY, tenant_id text, warga_id text, nama_penarik text, nama text,
    jumlah numeric, jenis_simpanan text, status text, tanggal date, keterangan text, allocation jsonb,
    tanggal_approve date, tanggal_dicairkan date, bukti_admin text, updated_at timestamptz DEFAULT now());
  CREATE TABLE transaksi(id text PRIMARY KEY, tenant_id text, tanggal date DEFAULT current_date,
    jenis_txn text, jenis text, dana text, jumlah numeric, keterangan text, warga_id text,
    jenis_simpanan text, bulan text, bukti text, metode text, metadata jsonb, idempotency_key text,
    created_by text, bukti_url text, arisan_id text, round_no integer, loan_id text, talangan jsonb,
    created_at timestamptz DEFAULT now(), UNIQUE(tenant_id,idempotency_key));
`);

for (const t of [GUARDED, PLAIN]) {
  await db.exec(`
    INSERT INTO warga VALUES ('${t === GUARDED ? 'budi' : 'budi-p'}','${t}','Budi'), ('${t}-sri','${t}','Sri');
    INSERT INTO funds(tenant_id,id,nama,saldo) VALUES
      ('${t}','SP','Simpan Pinjam',1000000), ('${t}','RT','Kas RT',500000), ('${t}','SOS','Kas Sosial',300000),
      ('${t}','LL','Lain-Lain',0), ('${t}','JASA_ADMIN','Jasa Admin',0),
      ('${t}','FUND-${t}-A1','Arisan PKK',0), ('${t}','FUND-${t}-A2','Arisan Lama',0);
    INSERT INTO arisan VALUES
      ('${t}-A1','${t}','Arisan PKK',50000,'ACTIVE',
        '[{"warga_id":"${t === GUARDED ? 'budi' : 'budi-p'}","status":"ACCEPTED","slots":2},{"warga_id":"${t}-sri","status":"INVITED"}]',
        3,NULL,'ars','2026-10-01T00:00:00Z'),
      ('${t}-A2','${t}','Arisan Lama',20000,'CLOSED',
        '[{"warga_id":"${t === GUARDED ? 'budi' : 'budi-p'}","status":"ACCEPTED"}]',1,'FUND-${t}-A2','ars2',NULL);
    INSERT INTO transaksi(id,tenant_id,tanggal,jenis_txn,jenis,dana,jumlah,keterangan,warga_id,jenis_simpanan,bulan) VALUES
      ('${t}-s0','${t}','2026-01-01','SIMPANAN','MASUK','SP',1000000,'Setoran awal','x','reguler',NULL),
      ('${t}-i0','${t}','2026-01-05','IURAN','MASUK','RT',20000,'Iuran Jan','${t === GUARDED ? 'budi' : 'budi-p'}','reguler','2027-01');
    INSERT INTO loans(id,tenant_id,warga_id,nama_peminjam,jumlah,sisa,status,proporsi,tujuan,admin_fee) VALUES
      ('${t}-L1','${t}','${t === GUARDED ? 'budi' : 'budi-p'}','Budi',1000000,600000,'AKTIF','{"SP":1}','Modal',50000),
      ('${t}-L2','${t}','${t === GUARDED ? 'budi' : 'budi-p'}','Budi',300000,300000,'TERLAMBAT','{"SP":2,"SOS":1}','Sekolah',0),
      ('${t}-LX','${t}','${t}-sri','Sri',200000,200000,'AKTIF','{"SP":1}','Usaha',0);
  `);
}
// Saldo awal komunitas guard harus sama dengan buku besar sebelum guard dipasang.
await db.exec(source('supabase-financial-balance-guard-10-install.sql'));
await db.exec(source('supabase-talangan-sp-15-install.sql'));

const fundsBefore = (await db.query('SELECT tenant_id,id,saldo FROM funds ORDER BY tenant_id,id')).rows;
const txnsBefore = (await db.query('SELECT * FROM transaksi ORDER BY id')).rows;
await db.exec(source('supabase-admin-multi-payment-17-install.sql'));
await db.exec(source('supabase-admin-multi-payment-17-install.sql'));
// SQL 19 (pengaman data lama) ikut terpasang: RPC harus tetap jalan normal.
await db.exec(source('supabase-pengaman-status-19-install.sql'));
eq((await db.query('SELECT tenant_id,id,saldo FROM funds ORDER BY tenant_id,id')).rows, fundsBefore, 'Pasang (dua kali) tidak mengubah saldo');
eq((await db.query('SELECT * FROM transaksi ORDER BY id')).rows, txnsBefore, 'Pasang tidak mengubah transaksi');
eq((await one(`SELECT has_function_privilege('anon', 'public.post_admin_multi_payment(text,text,text,date,text,jsonb,text,jsonb)', 'EXECUTE') AS v`)).v, true, 'anon boleh memanggil RPC');

for (const t of [GUARDED, PLAIN]) {
  const label = t === GUARDED ? '[guard]' : '[biasa]';
  const warga = t === GUARDED ? 'budi' : 'budi-p';
  const opt = { warga };
  const startTx = await txnCount(t);
  const startSaldo = await allSaldo(t);

  // ── Penolakan: tidak ada yang tersimpan ──
  await rejects(post(t, 'b-bad1', [iuran('RT', ['2027-02'])], { warga: 'tidak-ada' }), /Warga tidak ditemukan/, `${label} warga asing ditolak`);
  await rejects(post(t, 'b-bad2', [{ jenis: 'arisan', nominal: 1000, meta: {} }], opt), /tidak valid/, `${label} jenis arisan ditolak`);
  await rejects(post(t, 'b-bad3', [{ jenis: 'simpanan', nominal: 0, meta: {} }], opt), /tidak valid/, `${label} nominal nol ditolak`);
  await rejects(post(t, 'b-bad4', [iuran('RT', ['2027-01'])], opt), /sudah pernah tercatat/, `${label} iuran bulan lunas ditolak`);
  await rejects(post(t, 'b-bad5', [iuran('RT', ['2027-13'])], opt), /Bulan iuran tidak valid/, `${label} bulan salah ditolak`);
  await rejects(post(t, 'b-bad6', [iuran('RT', ['2027-02', '2027-02'])], opt), /dobel/, `${label} bulan dobel ditolak`);
  await rejects(post(t, 'b-bad7', [{ ...iuran('RT', ['2027-02']), meta: { dana: 'RT', bulan: ['2027-02'], arisan_id: 'A1' } }], opt), /Arisan tidak ditemukan/, `${label} arisan asing ditolak`);
  await rejects(post(t, 'b-bad8', [{ jenis: 'angsuran', nominal: 600001, meta: { loan_id: `${t}-L1` } }], opt), /sudah berubah/, `${label} angsuran > sisa ditolak`);
  await rejects(post(t, 'b-bad9', [{ jenis: 'angsuran', nominal: 1000, meta: { loan_id: `${t}-LX` } }], opt), /bukan milik warga/, `${label} pinjaman warga lain ditolak`);
  await rejects(post(t, 'b-bad10', [{ jenis: 'biaya_admin', nominal: 50000, meta: { loan_id: `${t}-L1` } }], opt), /pasangan angsuran/, `${label} biaya admin tanpa angsuran ditolak`);
  await rejects(post(t, 'b-bad11', [iuran('RT', ['2027-02'])], { ...opt, method: 'qris' }), /Metode/, `${label} metode asing ditolak`);
  await rejects(post(t, 'b-bad12', [{ jenis: 'simpanan_goal', nominal: 1000, meta: {} }], opt), /Kantong/, `${label} kantong tanpa id ditolak`);
  // Atomik: item pertama sah, item kedua gagal -> item pertama juga batal.
  await rejects(post(t, 'b-bad13', [{ jenis: 'simpanan', label: 'Tabungan', nominal: 50000, meta: {} }, iuran('RT', ['2027-01'])], opt), /sudah pernah tercatat/, `${label} gagal sebagian ditolak`);
  eq(await txnCount(t), startTx, `${label} semua penolakan tidak menyimpan transaksi`);
  eq(await payCount(t), 0, `${label} tidak ada payments dari penolakan`);
  eq(await allSaldo(t), startSaldo, `${label} saldo utuh setelah penolakan`);

  // ── Setoran gabungan sukses ──
  const items = [
    iuran('RT', ['2027-02', '2027-03']),
    { jenis: 'simpanan', label: 'Setoran Tabungan Pribadi', nominal: 50000, meta: {} },
    { jenis: 'tabungan_keluarga', label: 'Setoran Kas Keluarga', nominal: 10000, meta: {} },
    { jenis: 'simpanan_goal', label: 'Kantong Lebaran', nominal: 5000, meta: { goal_id: 'goal_1' } },
    { jenis: 'angsuran', label: 'Angsuran', nominal: 300000, meta: { loan_id: `${t}-L2` } },
    { jenis: 'lain_lain', label: 'Sumbangan 17an', nominal: 15000, meta: { donasi: true } },
  ];
  const res = await post(t, 'b-ok1', items, opt);
  eq([res.success, res.duplicate, res.transaction_count, Number(res.total)], [true, false, 8, 420000], `${label} 2 iuran + 3 simpanan + 2 alokasi angsuran + 1 lain-lain`);
  const after = await allSaldo(t);
  eq(after.RT - startSaldo.RT, 40000, `${label} Kas RT +40rb`);
  eq(after.SP - startSaldo.SP, 65000, `${label} SP +65rb (angsuran tidak menambah saldo)`);
  eq(after.SOS - startSaldo.SOS, 0, `${label} Kas Sosial tetap (angsuran tidak menambah saldo)`);
  eq(after.LL - startSaldo.LL, 15000, `${label} Lain-Lain +15rb`);
  const l2 = await one('SELECT sisa, status FROM loans WHERE id=$1', [`${t}-L2`]);
  eq([Number(l2.sisa), l2.status], [0, 'LUNAS'], `${label} pinjaman L2 lunas`);
  const alloc = (await db.query(`SELECT dana, jumlah::numeric FROM transaksi WHERE tenant_id=$1 AND jenis_txn='ANGSURAN' AND loan_id=$2 ORDER BY dana`, [t, `${t}-L2`])).rows;
  eq(alloc.map(r => [r.dana, Number(r.jumlah)]), [['SOS', 100000], ['SP', 200000]], `${label} angsuran dibagi sesuai proporsi`);
  const pay = await one('SELECT jumlah, jumlah_bayar, admin_fee_bayar, total_bayar, metode FROM payments WHERE tenant_id=$1 AND loan_id=$2', [t, `${t}-L2`]);
  eq([Number(pay.jumlah), Number(pay.jumlah_bayar), Number(pay.admin_fee_bayar), Number(pay.total_bayar), pay.metode], [300000, 300000, 0, 300000, 'cash'], `${label} payments lengkap & metode cash`);
  const iuranRows = (await db.query(`SELECT bulan, jumlah::numeric, metode, keterangan FROM transaksi WHERE tenant_id=$1 AND jenis_txn='IURAN' AND metadata->>'source_admin_batch'='b-ok1' ORDER BY bulan`, [t])).rows;
  eq(iuranRows.map(r => [r.bulan, Number(r.jumlah), r.metode]), [['2027-02', 20000, 'cash'], ['2027-03', 20000, 'cash']], `${label} iuran per bulan`);
  eq(iuranRows[0].keterangan, 'Iuran Kas RT Feb 2027 - Cash [AMP:b-ok1]', `${label} keterangan iuran rapi`);
  const sp = (await db.query(`SELECT jenis_simpanan FROM transaksi WHERE tenant_id=$1 AND jenis_txn='SIMPANAN' AND metadata->>'source_admin_batch'='b-ok1' ORDER BY jenis_simpanan`, [t])).rows.map(r => r.jenis_simpanan);
  eq(sp, ['goal_1', 'keluarga', 'reguler'], `${label} jenis simpanan benar`);
  eq((await one(`SELECT metadata->'kontribusi'->>'jenis' AS j FROM transaksi WHERE tenant_id=$1 AND dana='LL' AND metadata->>'source_admin_batch'='b-ok1'`, [t])).j, 'DONASI', `${label} lain-lain ditandai donasi`);

  // ── Arisan ──
  const ars = (bulan, nom = 100000, extra = {}) => ({ jenis: 'iuran', label: 'Arisan PKK - 2 slot', nominal: nom * bulan.length,
    meta: { dana: `FUND-${t}-A1`, bulan, jenis_id: 'ars', arisan_id: `${t}-A1`, ...extra } });
  const txArs = await txnCount(t);
  await rejects(post(t, 'b-ars-bad1', [ars(['2027-01'], 50000)], opt), /harus 100000/, `${label} nominal arisan harus nominal x slot`);
  await rejects(post(t, 'b-ars-bad2', [ars(['2026-09'])], opt), /sebelum putaran/, `${label} bulan sebelum putaran ditolak`);
  await rejects(post(t, 'b-ars-bad3', [ars(['2027-01'])], { warga: `${t}-sri` }), /bukan peserta aktif/, `${label} peserta belum terima undangan ditolak`);
  await rejects(post(t, 'b-ars-bad4', [{ ...iuran(`FUND-${t}-A2`, ['2027-01']), meta: { dana: `FUND-${t}-A2`, bulan: ['2027-01'], arisan_id: `${t}-A2` } }], opt), /sudah ditutup/, `${label} arisan tutup ditolak`);
  await rejects(post(t, 'b-ars-bad5', [iuran(`FUND-${t}-A1`, ['2027-01'], 100000)], opt), /milik arisan/, `${label} dompet arisan tanpa data arisan ditolak`);
  await rejects(post(t, 'b-ars-bad6', [ars(['2027-01'], 100000, { dana: 'RT' })], opt), /tidak cocok/, `${label} dompet arisan salah ditolak`);
  eq(await txnCount(t), txArs, `${label} penolakan arisan tidak menyimpan apa pun`);
  const arsSaldo = await saldo(t, `FUND-${t}-A1`);
  const resArs = await post(t, 'b-ars-ok', [ars(['2026-12', '2027-01'])], opt);
  eq(resArs.transaction_count, 2, `${label} setoran arisan 2 bulan`);
  eq((await saldo(t, `FUND-${t}-A1`)) - arsSaldo, 200000, `${label} dompet arisan +200rb`);
  const arsRow = await one(`SELECT arisan_id, round_no, jumlah, metadata->'arisan'->>'slots' AS slots FROM transaksi WHERE tenant_id=$1 AND metadata->>'source_admin_batch'='b-ars-ok' AND bulan='2027-01'`, [t]);
  eq([arsRow.arisan_id, arsRow.round_no, Number(arsRow.jumlah), arsRow.slots], [`${t}-A1`, 3, 100000, '2'], `${label} transaksi arisan bertanda arisan/putaran/slot`);
  await rejects(post(t, 'b-ars-dup', [ars(['2027-01'])], opt), /sudah pernah tercatat/, `${label} setoran arisan bulan sama tidak bisa dobel`);

  // ── Kirim ulang batch yang sama: tidak dobel ──
  const txAfter = await txnCount(t);
  const saldoBeforeDup = await allSaldo(t);
  const dup = await post(t, 'b-ok1', items, opt);
  eq([dup.success, dup.duplicate], [true, true], `${label} kirim ulang terdeteksi duplikat`);
  eq(await txnCount(t), txAfter, `${label} kirim ulang tidak menambah transaksi`);
  eq(await allSaldo(t), saldoBeforeDup, `${label} kirim ulang tidak mengubah saldo`);
  // Batch baru dengan bulan yang sama tetap ditolak.
  await rejects(post(t, 'b-ok1b', [iuran('RT', ['2027-02'])], opt), /sudah pernah tercatat/, `${label} bulan yang baru dibayar tidak bisa dobel`);

  // ── Pelunasan + biaya admin, metode transfer ──
  const res2 = await post(t, 'b-ok2', [
    { jenis: 'angsuran', label: 'Angsuran', nominal: 600000, meta: { loan_id: `${t}-L1` } },
    { jenis: 'biaya_admin', label: 'Biaya admin', nominal: 50000, meta: { loan_id: `${t}-L1` } },
  ], { ...opt, method: 'transfer' });
  eq(res2.transaction_count, 2, `${label} pelunasan: angsuran + jasa admin`);
  const l1 = await one('SELECT sisa, status, admin_fee_lunas FROM loans WHERE id=$1', [`${t}-L1`]);
  eq([Number(l1.sisa), l1.status, l1.admin_fee_lunas], [0, 'LUNAS', true], `${label} L1 lunas + biaya admin lunas`);
  eq((await saldo(t, 'JASA_ADMIN')) - startSaldo.JASA_ADMIN, 50000, `${label} Jasa Admin +50rb`);
  eq((await saldo(t, 'SP')) - after.SP, 0, `${label} pelunasan tidak menambah saldo SP`);
  const pay2 = await one('SELECT admin_fee_bayar, total_bayar, metode FROM payments WHERE tenant_id=$1 AND loan_id=$2', [t, `${t}-L1`]);
  eq([Number(pay2.admin_fee_bayar), Number(pay2.total_bayar), pay2.metode], [50000, 650000, 'transfer'], `${label} payments pelunasan`);
  await rejects(post(t, 'b-bad14', [{ jenis: 'angsuran', nominal: 1, meta: { loan_id: `${t}-L1` } }], opt), /sudah berubah/, `${label} pinjaman lunas tidak bisa diangsur lagi`);

  // ── Saldo guard = buku besar ──
  if (t === GUARDED) {
    const ledger = await num(`SELECT balance FROM danawarga_private.fund_balances WHERE tenant_id=$1 AND fund_id='RT'`, [t]);
    eq(ledger, await saldo(t, 'RT'), `${label} saldo RT = buku besar guard`);
  }
}

console.log(`✓ test-admin-multi-payment-sql: ${passed} cek lulus`);
