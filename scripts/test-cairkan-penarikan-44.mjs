// Tes SQL 44 (pencairan penarikan dalam satu langkah server) di PGlite.
// Tidak menghubungi Supabase dan tidak membaca kredensial apa pun.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const source = file => readFileSync(new URL(`../supabase/sql/${file}`, import.meta.url), 'utf8');
const db = new PGlite();
const JT = 1000000;
const GUARDED = 'mp5qe6rt1c1k';
const PLAIN = 'tplain000001';
let passed = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); passed++; };
const rejects = async (promise, re, msg) => { await assert.rejects(promise, re, msg); passed++; };
const one = async (sql, params = []) => (await db.query(sql, params)).rows[0];
const saldo = async (t, f = 'SP') => Number((await one('SELECT saldo FROM funds WHERE tenant_id=$1 AND id=$2', [t, f])).saldo);
const jumlahTxn = async t => Number((await one('SELECT count(*) c FROM transaksi WHERE tenant_id=$1', [t])).c);
const status = async id => (await one('SELECT status FROM withdrawals WHERE id=$1', [id])).status;
const panggil = async (fn, t, id, proof = 'bukti.jpg') => (await one(
  `SELECT public.${fn}($1,$2,'2026-12-23',$3,'{"id":"bdh","nama":"Bendahara"}') AS r`, [t, id, proof])).r;
const cairkan = (...a) => panggil('dw_cairkan_penarikan', ...a);
const tambah = (t, id, jumlah, { alokasi = null, plan = null, st = 'DISETUJUI', warga = 'A' } = {}) => db.query(
  `INSERT INTO withdrawals(id,tenant_id,warga_id,nama_penarik,jumlah,jenis_simpanan,status,tanggal,keterangan,allocation,talangan_plan)
   VALUES($1,$2,$3,$4,$5,'reguler',$6,'2026-12-20','Biaya sekolah',$7::jsonb,$8::jsonb)`,
  [id, t, warga, `Warga ${warga}`, jumlah, st, alokasi && JSON.stringify(alokasi), plan && JSON.stringify(plan)]);

await db.exec(`
  CREATE ROLE anon; CREATE ROLE authenticated;
  CREATE TABLE komunitas(id text PRIMARY KEY);
  INSERT INTO komunitas VALUES ('${GUARDED}'), ('${PLAIN}');
  CREATE TABLE funds(tenant_id text, id text, nama text, saldo numeric DEFAULT 0, is_arisan boolean DEFAULT false,
    arisan_id text, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now(), PRIMARY KEY(tenant_id,id));
  CREATE TABLE loans(id text PRIMARY KEY, tenant_id text, warga_id text, nama_peminjam text, jumlah numeric, sisa numeric,
    status text, proporsi jsonb, tujuan text, updated_at timestamptz DEFAULT now());
  CREATE TABLE payments(tenant_id text, keterangan text);
  CREATE TABLE transfer_reports(id text PRIMARY KEY, tenant_id text, status text, total numeric, items jsonb,
    warga_id text, bukti text, bukti_url text, diproses_at timestamptz, read boolean);
  CREATE TABLE withdrawals(id text PRIMARY KEY, tenant_id text, warga_id text, nama_penarik text, nama text, jumlah numeric,
    jenis_simpanan text, status text, tanggal date, keterangan text, allocation jsonb, tanggal_approve date,
    tanggal_dicairkan date, bukti_admin text, updated_at timestamptz DEFAULT now());
  CREATE TABLE transaksi(id text PRIMARY KEY, tenant_id text, tanggal date DEFAULT current_date, jenis_txn text, jenis text,
    dana text, jumlah numeric, keterangan text, warga_id text, jenis_simpanan text, bulan text, bukti text, metode text,
    metadata jsonb, idempotency_key text, created_by text, bukti_url text, arisan_id text, round_no integer, loan_id text,
    talangan jsonb, created_at timestamptz DEFAULT now(), UNIQUE(tenant_id,idempotency_key));
`);
// SP 6 jt (A 4 jt, B 2 jt), 1 jt sedang dipinjam dari SP: kas tersedia 5 jt.
for (const t of [GUARDED, PLAIN]) {
  await db.exec(`
    INSERT INTO funds(tenant_id,id,nama,saldo) VALUES ('${t}','SP','Simpan Pinjam',${6 * JT}), ('${t}','RT','Kas RT',${5 * JT});
    INSERT INTO transaksi(id,tenant_id,tanggal,jenis_txn,jenis,dana,jumlah,keterangan,warga_id,jenis_simpanan) VALUES
      ('${t}-s1','${t}','2026-01-01','SIMPANAN','MASUK','SP',${4 * JT},'Setoran','A','reguler'),
      ('${t}-s2','${t}','2026-01-01','SIMPANAN','MASUK','SP',${2 * JT},'Setoran','B','reguler'),
      ('${t}-p1','${t}','2026-02-01','PENGELUARAN','KELUAR','SP',${JT},'Pencairan Pinjaman: Modal (C)',NULL,NULL);
    INSERT INTO loans(id,tenant_id,warga_id,nama_peminjam,jumlah,sisa,status,proporsi,tujuan)
      VALUES ('${t}-c','${t}','C','Citra',${JT},${JT},'AKTIF','{"SP":1}','Modal');`);
}
await db.exec(source('supabase-financial-balance-guard-10-install.sql'));
await rejects(db.exec(source('supabase-cairkan-penarikan-44-install.sql')), /SQL 15/, 'Tanpa SQL 15 berhenti');
await db.exec('ROLLBACK').catch(() => {});
await db.exec(source('supabase-talangan-sp-15-install.sql'));
await db.exec(source('supabase-pengaman-status-19-install.sql'));

const potret = async () => JSON.stringify([
  (await db.query('SELECT * FROM funds ORDER BY tenant_id,id')).rows,
  (await db.query('SELECT * FROM transaksi ORDER BY id')).rows]);
const awal = await potret();
await db.exec(source('supabase-cairkan-penarikan-44-install.sql'));
await db.exec(source('supabase-cairkan-penarikan-44-install.sql'));
eq(await potret(), awal, 'Pasang dua kali: saldo & transaksi sama persis');

for (const t of [GUARDED, PLAIN]) {
  const l = t === GUARDED ? '[guard]' : '[biasa]';
  const n0 = await jumlahTxn(t);
  // ── Penolakan ──
  await tambah(t, `${t}-dobel`, 5 * JT, { alokasi: [{ warga_id: 'A', nama: 'A', jumlah: 3 * JT }, { warga_id: 'A', nama: 'A', jumlah: 2 * JT }] });
  await rejects(cairkan(t, `${t}-dobel`), /Saldo simpanan A tidak cukup/, `${l} satu warga dua baris dicek dari totalnya`);
  await tambah(t, `${t}-beda`, 2 * JT, { alokasi: [{ warga_id: 'A', nama: 'A', jumlah: 3 * JT }] });
  await rejects(cairkan(t, `${t}-beda`), /tidak sama dengan nominal/, `${l} rincian beda nominal`);
  await tambah(t, `${t}-kas`, 6 * JT, { alokasi: [{ warga_id: 'A', nama: 'A', jumlah: 4 * JT }, { warga_id: 'B', nama: 'B', jumlah: 2 * JT }] });
  await rejects(cairkan(t, `${t}-kas`), /Kas SP tidak cukup/, `${l} uang yang dipinjam tidak bisa ditarik`);
  await tambah(t, `${t}-pend`, JT, { st: 'PENDING' });
  await rejects(cairkan(t, `${t}-pend`), /belum disetujui/, `${l} belum disetujui`);
  await tambah(t, `${t}-lama`, JT, { st: 'APPROVED' });
  await rejects(cairkan(t, `${t}-lama`), /sudah diproses/, `${l} sudah dicairkan aplikasi lama`);
  await tambah(t, `${t}-plan`, JT, { plan: [{ fund_id: 'RT', jumlah: JT }] });
  await rejects(cairkan(t, `${t}-plan`), /memakai talangan/, `${l} yang memakai talangan ditolak`);
  await tambah(t, `${t}-tdobel`, 5 * JT, { plan: [{ fund_id: 'RT', jumlah: JT }], alokasi: [{ warga_id: 'A', nama: 'A', jumlah: 3 * JT }, { warga_id: 'A', nama: 'A', jumlah: 2 * JT }] });
  await rejects(panggil('dw_cairkan_penarikan_talangan', t, `${t}-tdobel`), /Saldo simpanan A tidak cukup/, `${l} talangan juga dicek dari total`);
  await tambah(t, `${t}-ok`, 3 * JT, { alokasi: [{ warga_id: 'A', nama: 'A', jumlah: 2 * JT }, { warga_id: 'B', nama: 'B', jumlah: JT, jenis_simpanan: 'keluarga' }] });
  await rejects(cairkan(t, `${t}-ok`, ' '), /bukti/, `${l} tanpa bukti`);
  await rejects(cairkan(t === GUARDED ? PLAIN : GUARDED, `${t}-ok`), /tidak ditemukan/, `${l} komunitas lain`);
  eq([await jumlahTxn(t), await saldo(t), await saldo(t, 'RT')], [n0, 6 * JT, 5 * JT], `${l} penolakan tidak menyimpan apa pun`);

  // ── Gagal di tengah: transaksi kedua ditolak database, semuanya batal ──
  await db.exec(`CREATE FUNCTION gagal() RETURNS trigger LANGUAGE plpgsql AS $x$ BEGIN
    IF NEW.idempotency_key LIKE '%-ok:2' THEN RAISE EXCEPTION 'putus di tengah'; END IF; RETURN NEW; END $x$;
    CREATE TRIGGER gagal BEFORE INSERT ON transaksi FOR EACH ROW EXECUTE FUNCTION gagal();`);
  await rejects(cairkan(t, `${t}-ok`), /putus di tengah/, `${l} gagal di tengah`);
  eq([await jumlahTxn(t), await saldo(t), await status(`${t}-ok`)], [n0, 6 * JT, 'DISETUJUI'], `${l} gagal di tengah = tidak ada yang berubah`);
  await db.exec('DROP TRIGGER gagal ON transaksi; DROP FUNCTION gagal();');

  // ── Berhasil, lalu kirim ulang ──
  const r = await cairkan(t, `${t}-ok`);
  eq([r.success, r.duplicate, r.withdrawal.status, r.transactions.length], [true, false, 'APPROVED', 2], `${l} berhasil`);
  eq(r.transactions.map(x => [x.jenis_txn, x.jenis, x.dana, Number(x.jumlah), x.warga_id, x.jenis_simpanan, x.keterangan, x.bukti, x.created_by]), [
    ['PENARIKAN', 'KELUAR', 'SP', 2 * JT, 'A', 'reguler', 'Penarikan Simpanan: Biaya sekolah (A)', 'bukti.jpg', 'bdh'],
    ['PENARIKAN', 'KELUAR', 'SP', JT, 'B', 'keluarga', 'Penarikan Simpanan: Biaya sekolah (B)', 'bukti.jpg', 'bdh'],
  ], `${l} catatan sama dengan aplikasi lama`);
  eq([await saldo(t), await saldo(t, 'RT')], [3 * JT, 5 * JT], `${l} saldo SP turun tepat sekali`);
  const ulang = await cairkan(t, `${t}-ok`);
  eq([ulang.duplicate, ulang.transactions.length, await jumlahTxn(t), await saldo(t)], [true, 2, n0 + 2, 3 * JT], `${l} kirim ulang tidak dobel`);

  // ── Tanpa rincian ──
  await tambah(t, `${t}-satu`, 2 * JT);
  await cairkan(t, `${t}-satu`);
  eq(await saldo(t), JT, `${l} satu warga tanpa rincian`);
}

const akhir = await potret();
await db.exec(source('supabase-cairkan-penarikan-44-rollback.sql'));
eq((await one(`SELECT count(*)::int c FROM pg_proc WHERE proname='dw_cairkan_penarikan'`)).c, 0, 'Rollback menghapus fungsi baru');
await db.exec(source('supabase-cairkan-penarikan-44-install.sql'));
eq(await potret(), akhir, 'Rollback lalu pasang lagi: data tetap');
console.log(`OK: ${passed} cek SQL 44 (pencairan penarikan) lulus.`);
