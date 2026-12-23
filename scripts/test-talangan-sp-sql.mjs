// Tes SQL talangan penarikan SP (file 15) di PGlite.
// Tidak pernah menghubungi Supabase dan tidak membaca kredensial apa pun.
// Menjalankan simulasi analisa (ANALISIS-TALANGAN-PENARIKAN-SP-2026-12-02.md §5)
// di komunitas dengan balance guard (SQL 10) dan tanpa balance guard.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const source = file => readFileSync(new URL(file.endsWith('.sql') ? `../supabase/sql/${file}` : `../${file}`, import.meta.url), 'utf8');
const db = new PGlite();
const JT = 1000000;
const GUARDED = 'mp5qe6rt1c1k';
const PLAIN = 'tplain000001';
let passed = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); passed++; };
const ok = (c, msg) => { assert.ok(c, msg); passed++; };
const rejects = async (promise, re, msg) => { await assert.rejects(promise, re, msg); passed++; };

const one = async (sql, params = []) => (await db.query(sql, params)).rows[0];
const num = async (sql, params = []) => Number(Object.values(await one(sql, params))[0]);
const saldo = (tenant, fund) => num('SELECT saldo FROM funds WHERE tenant_id=$1 AND id=$2', [tenant, fund]);
const txnCount = tenant => num('SELECT count(*) FROM transaksi WHERE tenant_id=$1', [tenant]);
const spLedger = tenant => num(`SELECT coalesce(sum(CASE WHEN jenis='KELUAR' THEN -jumlah ELSE jumlah END),0)
  FROM transaksi WHERE tenant_id=$1 AND dana='SP' AND jenis_txn<>'ANGSURAN'
  AND NOT (jenis_txn='PENGELUARAN' AND lower(keterangan) LIKE '%pencairan pinjaman%')`, [tenant]);
const wargaSaldo = (tenant, warga) => num(`SELECT coalesce(sum(CASE WHEN jenis_txn='SIMPANAN' AND jenis='MASUK' THEN jumlah
  WHEN jenis_txn='PENARIKAN' THEN -jumlah ELSE 0 END),0) FROM transaksi WHERE tenant_id=$1 AND dana='SP' AND warga_id=$2`, [tenant, warga]);
const outstanding = async tenant => Object.fromEntries((await db.query(
  `SELECT fund_id, sum(sisa)::numeric AS sisa FROM danawarga_private.talangan_sp_outstanding($1) GROUP BY fund_id ORDER BY fund_id`, [tenant],
)).rows.map(r => [r.fund_id, Number(r.sisa)]));
const cairkan = async (tenant, wdId, proof = 'bukti.jpg') => (await one(
  `SELECT public.dw_cairkan_penarikan_talangan($1,$2,'2026-12-02',$3,'{"id":"bendahara","nama":"Bendahara"}') AS r`,
  [tenant, wdId, proof])).r;
const lunasi = async (tenant, req, fund, amount) => (await one(
  `SELECT public.dw_lunasi_talangan_sp($1,$2,$3,$4,'2026-12-05','{"id":"admin"}') AS r`, [tenant, req, fund, amount])).r;
// Meniru aplikasi: angsuran dikirim lewat upsert (on conflict id), bisa terkirim ulang.
const angsuran = (tenant, id, fund, amount) => db.query(
  `INSERT INTO transaksi(id,tenant_id,tanggal,jenis_txn,jenis,dana,jumlah,keterangan,warga_id)
   VALUES($1,$2,'2026-12-03','ANGSURAN','MASUK',$3,$4,'Angsuran: Modal (Budi) - Cash','budi')
   ON CONFLICT(id) DO UPDATE SET jumlah=EXCLUDED.jumlah`, [id, tenant, fund, amount]);
const addWithdrawal = (tenant, id, warga, amount, plan, status = 'DISETUJUI') => db.query(
  `INSERT INTO withdrawals(id,tenant_id,warga_id,nama_penarik,jumlah,jenis_simpanan,status,tanggal,keterangan,talangan_plan)
   VALUES($1,$2,$3,$4,$5,'reguler',$6,'2026-12-01','Biaya sekolah',$7::jsonb)`,
  [id, tenant, warga, `Warga ${warga}`, amount, status, plan ? JSON.stringify(plan) : null]);

await db.exec(`
  CREATE ROLE anon; CREATE ROLE authenticated;
  CREATE TABLE komunitas(id text PRIMARY KEY);
  INSERT INTO komunitas VALUES ('${GUARDED}'), ('${PLAIN}');
  CREATE TABLE funds(tenant_id text, id text, nama text, saldo numeric DEFAULT 0,
    is_arisan boolean DEFAULT false, arisan_id text, created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now(), PRIMARY KEY(tenant_id,id));
  CREATE TABLE loans(id text PRIMARY KEY, tenant_id text, warga_id text, nama_peminjam text,
    jumlah numeric, sisa numeric, status text, proporsi jsonb, tujuan text, updated_at timestamptz DEFAULT now());
  CREATE TABLE payments(tenant_id text, keterangan text);
  CREATE TABLE transfer_reports(id text PRIMARY KEY, tenant_id text, status text, total numeric,
    items jsonb, warga_id text, bukti text, bukti_url text, diproses_at timestamptz, read boolean);
  CREATE TABLE withdrawals(id text PRIMARY KEY, tenant_id text, warga_id text, nama_penarik text, nama text,
    jumlah numeric, jenis_simpanan text, status text, tanggal date, keterangan text, allocation jsonb,
    tanggal_approve date, tanggal_dicairkan date, bukti_admin text, updated_at timestamptz DEFAULT now());
  CREATE TABLE transaksi(id text PRIMARY KEY, tenant_id text, tanggal date DEFAULT current_date,
    jenis_txn text, jenis text, dana text, jumlah numeric, keterangan text, warga_id text,
    jenis_simpanan text, bulan text, bukti text, metode text, metadata jsonb, idempotency_key text,
    created_by text, bukti_url text, arisan_id text, round_no integer, loan_id text, talangan jsonb,
    created_at timestamptz DEFAULT now(), UNIQUE(tenant_id,idempotency_key));
`);

// Kondisi awal analisa §5, sama untuk kedua komunitas.
for (const t of [GUARDED, PLAIN]) {
  await db.exec(`
    INSERT INTO funds(tenant_id,id,nama,saldo,is_arisan) VALUES
      ('${t}','SP','Simpan Pinjam',${6 * JT},false), ('${t}','RT','Kas RT',${5 * JT},false),
      ('${t}','SOS','Kas Sosial',${3 * JT},false), ('${t}','FUND-ARS','Arisan PKK',${2 * JT},true),
      ('${t}','KEG','Kas Kegiatan',${2 * JT},false);
    INSERT INTO transaksi(id,tenant_id,tanggal,jenis_txn,jenis,dana,jumlah,keterangan,warga_id,jenis_simpanan) VALUES
      ('${t}-s1','${t}','2026-01-01','SIMPANAN','MASUK','SP',${5 * JT},'Setoran','wargaA','reguler'),
      ('${t}-s2','${t}','2026-01-01','SIMPANAN','MASUK','SP',${1 * JT},'Setoran','wargaB','reguler'),
      ('${t}-p1','${t}','2026-02-01','PENGELUARAN','KELUAR','SP',${4 * JT},'Pencairan Pinjaman: Modal (Budi)',NULL,NULL);
    INSERT INTO loans(id,tenant_id,warga_id,nama_peminjam,jumlah,sisa,status,proporsi,tujuan)
      VALUES ('${t}-budi','${t}','budi','Budi',${4 * JT},${4 * JT},'AKTIF','{"SP":1}','Modal');
  `);
}

await db.exec(source('supabase-financial-balance-guard-10-install.sql'));
await db.exec(`UPDATE funds SET bisa_dipinjam=false WHERE id='KEG'`);

const fundsBefore = (await db.query('SELECT tenant_id,id,saldo FROM funds ORDER BY tenant_id,id')).rows;
const txnsBefore = (await db.query('SELECT * FROM transaksi ORDER BY id')).rows;
await db.exec(source('supabase-talangan-sp-15-install.sql'));
await db.exec(source('supabase-talangan-sp-15-install.sql'));
// SQL 19 (pengaman data lama) ikut terpasang: RPC harus tetap jalan normal.
await db.exec(source('supabase-pengaman-status-19-install.sql'));
// SQL 44 mengganti fungsi talangan (cek total per warga): semua perilaku lama harus tetap sama.
await db.exec(source('supabase-cairkan-penarikan-44-install.sql'));
eq((await db.query('SELECT tenant_id,id,saldo FROM funds ORDER BY tenant_id,id')).rows, fundsBefore, 'Pasang (dua kali) tidak mengubah saldo');
eq((await db.query('SELECT * FROM transaksi ORDER BY id')).rows, txnsBefore, 'Pasang tidak mengubah transaksi');

// Hak akses: fungsi privat tidak bisa dipanggil langsung oleh browser.
for (const fn of ['danawarga_private.talangan_sp_outstanding(text)', 'danawarga_private.talangan_sp_repay(text,numeric,text,text,date,jsonb,text)', 'danawarga_private.talangan_post_pair(text,text,date,text,text,numeric,text,jsonb,jsonb)']) {
  eq((await one(`SELECT has_function_privilege('anon', $1, 'EXECUTE') AS v`, [fn])).v, false, `anon tidak boleh ${fn}`);
}
eq((await one(`SELECT has_function_privilege('anon', 'public.dw_cairkan_penarikan_talangan(text,text,date,text,jsonb)', 'EXECUTE') AS v`)).v, true);
eq((await one(`SELECT has_function_privilege('anon', 'public.dw_lunasi_talangan_sp(text,text,text,numeric,date,jsonb)', 'EXECUTE') AS v`)).v, true);

for (const t of [GUARDED, PLAIN]) {
  const label = t === GUARDED ? '[guard]' : '[biasa]';
  const plan = [{ fund_id: 'RT', jumlah: 2 * JT }, { fund_id: 'SOS', jumlah: 1 * JT }];

  // ── Penolakan: tidak ada transaksi yang tersimpan sedikit pun ──
  const countStart = await txnCount(t);
  await addWithdrawal(t, `${t}-bad-arisan`, 'wargaA', 5 * JT, [{ fund_id: 'RT', jumlah: 2 * JT }, { fund_id: 'FUND-ARS', jumlah: 1 * JT }]);
  await rejects(cairkan(t, `${t}-bad-arisan`), /tidak boleh dipakai untuk talangan/, `${label} dompet arisan ditolak`);
  await addWithdrawal(t, `${t}-bad-nolend`, 'wargaA', 5 * JT, [{ fund_id: 'RT', jumlah: 2 * JT }, { fund_id: 'KEG', jumlah: 1 * JT }]);
  await rejects(cairkan(t, `${t}-bad-nolend`), /tidak boleh dipakai untuk talangan/, `${label} dompet tidak bisa dipinjam ditolak`);
  await addWithdrawal(t, `${t}-bad-sp`, 'wargaA', 5 * JT, [{ fund_id: 'SP', jumlah: 3 * JT }]);
  await rejects(cairkan(t, `${t}-bad-sp`), /tidak boleh dipakai untuk talangan/, `${label} SP tidak bisa menalangi dirinya`);
  await addWithdrawal(t, `${t}-bad-cash`, 'wargaA', 5 * JT, [{ fund_id: 'SOS', jumlah: 3 * JT + 1 }]);
  await rejects(cairkan(t, `${t}-bad-cash`), /Kas dompet Kas Sosial tidak cukup/, `${label} talangan melebihi kas dompet ditolak`);
  await addWithdrawal(t, `${t}-bad-dup`, 'wargaA', 5 * JT, [{ fund_id: 'RT', jumlah: 1 * JT }, { fund_id: 'RT', jumlah: 2 * JT }]);
  await rejects(cairkan(t, `${t}-bad-dup`), /tidak boleh dobel/, `${label} dompet dobel ditolak`);
  await addWithdrawal(t, `${t}-bad-short`, 'wargaA', 5 * JT, [{ fund_id: 'RT', jumlah: 2 * JT }]);
  await rejects(cairkan(t, `${t}-bad-short`), /belum cukup/, `${label} SP + talangan kurang ditolak`);
  await addWithdrawal(t, `${t}-bad-over`, 'wargaB', 1 * JT, [{ fund_id: 'RT', jumlah: 2 * JT }]);
  await rejects(cairkan(t, `${t}-bad-over`), /melebihi nominal penarikan/, `${label} talangan > penarikan ditolak`);
  await addWithdrawal(t, `${t}-bad-saldo`, 'wargaB', 3 * JT, [{ fund_id: 'RT', jumlah: 1 * JT }]);
  await rejects(cairkan(t, `${t}-bad-saldo`), /Saldo simpanan .* tidak cukup/, `${label} saldo tabungan warga kurang ditolak`);
  await addWithdrawal(t, `${t}-bad-pending`, 'wargaA', 5 * JT, plan, 'PENDING');
  await rejects(cairkan(t, `${t}-bad-pending`), /belum disetujui/, `${label} penarikan belum disetujui ditolak`);
  await addWithdrawal(t, `${t}-bad-noplan`, 'wargaA', 1 * JT, null);
  await rejects(cairkan(t, `${t}-bad-noplan`), /tidak memakai talangan/, `${label} tanpa rencana talangan ditolak`);
  await addWithdrawal(t, `${t}-wd`, 'wargaA', 5 * JT, plan);
  await rejects(cairkan(t, `${t}-wd`, ''), /bukti/, `${label} tanpa bukti ditolak`);
  eq(await txnCount(t), countStart, `${label} semua penolakan tidak menyimpan transaksi`);
  eq([await saldo(t, 'SP'), await saldo(t, 'RT'), await saldo(t, 'SOS')], [6 * JT, 5 * JT, 3 * JT], `${label} saldo utuh setelah penolakan`);
  await db.query(`DELETE FROM withdrawals WHERE id LIKE $1`, [`${t}-bad-%`]);

  // ── Pencairan 5 jt: SP 2 jt + RT 2 jt + Sosial 1 jt ──
  const res = await cairkan(t, `${t}-wd`);
  eq(res.duplicate, false, `${label} pencairan pertama`);
  eq(res.transactions.length, 5, `${label} 2 pasang transfer + 1 penarikan`);
  eq(res.withdrawal.status, 'APPROVED', `${label} status penarikan selesai`);
  ok(res.withdrawal.talangan_plan.every(p => p.dicairkan === true), `${label} rencana ditandai dicairkan`);
  eq([await saldo(t, 'SP'), await saldo(t, 'RT'), await saldo(t, 'SOS')], [4 * JT, 3 * JT, 2 * JT], `${label} saldo setelah cair`);
  eq(await spLedger(t), 4 * JT, `${label} saldo buku SP dari ledger`);
  eq(await wargaSaldo(t, 'wargaA'), 0, `${label} tabungan warga A habis`);
  eq(await wargaSaldo(t, 'wargaB'), 1 * JT, `${label} tabungan warga B tidak tersentuh`);
  eq(await outstanding(t), { RT: 2 * JT, SOS: 1 * JT }, `${label} sisa talangan`);
  const penarikan = res.transactions.find(x => x.jenis_txn === 'PENARIKAN');
  eq([penarikan.dana, penarikan.warga_id, Number(penarikan.jumlah), penarikan.bukti], ['SP', 'wargaA', 5 * JT, 'bukti.jpg'], `${label} baris penarikan`);
  ok(res.transactions.filter(x => x.jenis_txn === 'TRANSFER_ANTAR_DANA').every(x => !x.warga_id), `${label} transfer tidak punya warga_id`);

  const again = await cairkan(t, `${t}-wd`);
  eq([again.duplicate, again.transactions.length], [true, 5], `${label} cair ulang = hasil lama`);
  eq(await txnCount(t), countStart + 5, `${label} cair ulang tidak menambah transaksi`);

  // ── Angsuran Budi 1,5 jt: semua ke Kas RT ──
  await angsuran(t, `${t}-a1`, 'SP', 1.5 * JT);
  await db.query(`UPDATE loans SET sisa=$2 WHERE id=$1`, [`${t}-budi`, 2.5 * JT]);
  eq(await outstanding(t), { RT: 0.5 * JT, SOS: 1 * JT }, `${label} angsuran 1 melunasi RT dulu`);
  eq([await saldo(t, 'SP'), await saldo(t, 'RT'), await saldo(t, 'SOS')], [2.5 * JT, 4.5 * JT, 2 * JT], `${label} saldo setelah angsuran 1`);
  await angsuran(t, `${t}-a1`, 'SP', 1.5 * JT);
  eq(await txnCount(t), countStart + 5 + 1 + 2, `${label} angsuran terkirim ulang tidak membayar dobel`);

  // ── Angsuran 1,5 jt: RT 0,5 jt lalu Sosial 1 jt ──
  await angsuran(t, `${t}-a2`, 'SP', 1.5 * JT);
  await db.query(`UPDATE loans SET sisa=$2 WHERE id=$1`, [`${t}-budi`, 1 * JT]);
  eq(await outstanding(t), {}, `${label} talangan lunas`);
  eq([await saldo(t, 'SP'), await saldo(t, 'RT'), await saldo(t, 'SOS')], [1 * JT, 5 * JT, 3 * JT], `${label} RT dan Sosial utuh kembali`);

  // ── Angsuran 1 jt: tidak ada talangan lagi ──
  const beforeA3 = await txnCount(t);
  await angsuran(t, `${t}-a3`, 'SP', 1 * JT);
  await db.query(`UPDATE loans SET sisa=0, status='LUNAS' WHERE id=$1`, [`${t}-budi`]);
  eq(await txnCount(t), beforeA3 + 1, `${label} angsuran tanpa talangan tidak membuat transfer`);
  eq(await spLedger(t), 1 * JT, `${label} saldo buku SP akhir = 6 jt - 5 jt`);
  eq(await saldo(t, 'SP'), 1 * JT, `${label} saldo SP tersimpan akhir`);

  // ── Angsuran bagian dompet lain (pinjaman multi-dompet) tidak memicu pengembalian ──
  await addWithdrawal(t, `${t}-wd2`, 'wargaB', 1 * JT, [{ fund_id: 'RT', jumlah: 0.5 * JT }]);
  const wd2 = await cairkan(t, `${t}-wd2`);
  eq(wd2.transactions.length, 3, `${label} penarikan kedua: SP 0,5 jt + RT 0,5 jt`);
  eq(await outstanding(t), { RT: 0.5 * JT }, `${label} talangan baru`);
  const beforeRtPart = await txnCount(t);
  await angsuran(t, `${t}-a-rt`, 'RT', 250000);
  eq(await txnCount(t), beforeRtPart + 1, `${label} angsuran bagian RT tidak memicu pengembalian`);

  // ── Pelunasan manual ──
  // Kas SP 0,5 jt dipinjam warga lain, lalu ada setoran 0,3 jt: kas SP = 0,3 jt.
  await db.exec(`INSERT INTO loans(id,tenant_id,warga_id,nama_peminjam,jumlah,sisa,status,proporsi,tujuan)
    VALUES ('${t}-cici','${t}','cici','Cici',500000,500000,'AKTIF','{"SP":1}','Usaha')`);
  await db.exec(`INSERT INTO transaksi(id,tenant_id,jenis_txn,jenis,dana,jumlah,keterangan,warga_id,jenis_simpanan)
    VALUES ('${t}-s3','${t}','SIMPANAN','MASUK','SP',300000,'Setoran','wargaC','reguler')`);
  await rejects(lunasi(t, 'req-0', 'RT', 0.6 * JT), /melebihi sisa talangan/, `${label} manual > sisa ditolak`);
  await rejects(lunasi(t, 'req-0', 'SOS', 100000), /Tidak ada talangan/, `${label} manual ke dompet tanpa talangan ditolak`);
  await rejects(lunasi(t, 'req-0', 'RT', 0.4 * JT), /Kas SP tidak cukup/, `${label} manual > kas SP ditolak`);
  const manual = await lunasi(t, 'req-1', 'RT', 300000);
  eq([manual.duplicate, manual.transactions.length], [false, 2], `${label} pelunasan manual`);
  ok(manual.transactions.every(x => x.metadata.talangan_sp.mode === 'MANUAL'), `${label} ditandai manual`);
  eq(await outstanding(t), { RT: 200000 }, `${label} sisa setelah manual`);
  eq((await lunasi(t, 'req-1', 'RT', 300000)).duplicate, true, `${label} permintaan sama tidak dobel`);
  eq(await outstanding(t), { RT: 200000 }, `${label} sisa tetap setelah kirim ulang`);

  // ── Pengembalian gagal tidak pernah menggagalkan angsuran ──
  await db.exec(`ALTER TABLE funds DISABLE TRIGGER USER`);
  await db.query(`UPDATE funds SET id='RT-ARSIP' WHERE tenant_id=$1 AND id='RT'`, [t]);
  const beforeBroken = await txnCount(t);
  await angsuran(t, `${t}-a-broken`, 'SP', 100000);
  eq(await txnCount(t), beforeBroken + 1, `${label} angsuran tetap tersimpan walau pengembalian gagal`);
  await db.query(`UPDATE funds SET id='RT' WHERE tenant_id=$1 AND id='RT-ARSIP'`, [t]);
  await db.exec(`ALTER TABLE funds ENABLE TRIGGER USER`);
  eq(await outstanding(t), { RT: 200000 }, `${label} sisa talangan tidak berubah`);
}

// Komunitas terpisah tidak saling memengaruhi.
eq(await outstanding(GUARDED), { RT: 200000 }, 'Talangan komunitas guard');
eq(await outstanding(PLAIN), { RT: 200000 }, 'Talangan komunitas biasa');
const plainBefore = await saldo(PLAIN, 'RT');
await angsuran(GUARDED, 'cross', 'SP', 200000);
eq(await outstanding(GUARDED), {}, 'Angsuran komunitas guard melunasi talangannya sendiri');
eq(await saldo(PLAIN, 'RT'), plainBefore, 'Komunitas lain tidak tersentuh');
eq(await outstanding(PLAIN), { RT: 200000 }, 'Talangan komunitas lain tetap');

// ── Talangan penuh: kas SP 0, dan kas SP minus (buku SP < piutang, data lama) ──
// Penarikan 5 jt seluruhnya ditalangi Kas RT. Saldo SP tidak boleh berubah.
for (const [t, pinjam, label] of [['tzero0000001', 5 * JT, '[kas SP 0]'], ['tminus000001', 6 * JT, '[kas SP minus]']]) {
  await db.exec(`
    INSERT INTO komunitas VALUES ('${t}');
    INSERT INTO funds(tenant_id,id,nama,saldo) VALUES ('${t}','SP','Simpan Pinjam',${5 * JT - pinjam}), ('${t}','RT','Kas RT',${8 * JT});
    INSERT INTO transaksi(id,tenant_id,tanggal,jenis_txn,jenis,dana,jumlah,keterangan,warga_id,jenis_simpanan) VALUES
      ('${t}-s1','${t}','2026-01-01','SIMPANAN','MASUK','SP',${5 * JT},'Setoran','wargaA','reguler'),
      ('${t}-p1','${t}','2026-02-01','PENGELUARAN','KELUAR','SP',${pinjam},'Pencairan Pinjaman: Modal (Budi)',NULL,NULL);
    INSERT INTO loans(id,tenant_id,warga_id,nama_peminjam,jumlah,sisa,status,proporsi,tujuan)
      VALUES ('${t}-budi','${t}','budi','Budi',${pinjam},${pinjam},'AKTIF','{"SP":1}','Modal');
  `);
  const spBefore = await saldo(t, 'SP');

  await addWithdrawal(t, `${t}-kurang`, 'wargaA', 5 * JT, [{ fund_id: 'RT', jumlah: 4 * JT }]);
  const countKurang = await txnCount(t);
  await rejects(cairkan(t, `${t}-kurang`), /Kas SP ditambah talangan belum cukup/, `${label} talangan kurang tetap ditolak`);
  eq(await txnCount(t), countKurang, `${label} penolakan tidak mencatat apa pun`);
  await db.query(`UPDATE withdrawals SET status='DITOLAK' WHERE id=$1`, [`${t}-kurang`]);

  await addWithdrawal(t, `${t}-wd`, 'wargaA', 5 * JT, [{ fund_id: 'RT', jumlah: 5 * JT }]);
  const res = await cairkan(t, `${t}-wd`);
  eq(res.transactions.length, 3, `${label} talangan RT 5 jt + penarikan 5 jt`);
  eq(await saldo(t, 'SP'), spBefore, `${label} saldo SP tidak berubah`);
  eq(await saldo(t, 'RT'), 3 * JT, `${label} Kas RT berkurang 5 jt`);
  eq(await wargaSaldo(t, 'wargaA'), 0, `${label} tabungan warga habis ditarik`);
  eq(await outstanding(t), { RT: 5 * JT }, `${label} SP berutang 5 jt ke RT`);

  await angsuran(t, `${t}-a1`, 'SP', 1 * JT);
  eq(await outstanding(t), { RT: 4 * JT }, `${label} angsuran 1 jt kembali ke RT`);
  eq(await saldo(t, 'RT'), 4 * JT, `${label} Kas RT naik 1 jt dari angsuran`);
}

console.log(`✓ test-talangan-sp-sql: ${passed} cek lulus`);
