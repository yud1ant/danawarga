// Tes SQL 19: pengaman dari HP yang mengirim data lama. PGlite, tanpa Supabase.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const source = file => readFileSync(new URL(file.endsWith('.sql') ? `../supabase/sql/${file}` : `../${file}`, import.meta.url), 'utf8');
const db = new PGlite();
let passed = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); passed++; };
const one = async (sql, params = []) => (await db.query(sql, params)).rows[0];

await db.exec(`
  CREATE ROLE anon; CREATE ROLE authenticated;
  CREATE TABLE loans(id text PRIMARY KEY, tenant_id text, warga_id text, jumlah numeric, sisa numeric, status text,
    admin_fee numeric, admin_fee_lunas boolean DEFAULT false, proporsi jsonb, tujuan text, alasan_tolak text,
    tanggal_disetujui date, updated_at timestamptz DEFAULT now());
  CREATE TABLE withdrawals(id text PRIMARY KEY, tenant_id text, warga_id text, jumlah numeric, jenis_simpanan text,
    status text, allocation jsonb, tanggal_approve date, tanggal_dicairkan date, bukti_admin text, talangan_plan jsonb,
    keterangan text, alasan_tolak text, updated_at timestamptz DEFAULT now());
`);
await db.exec(source('supabase-pengaman-status-19-install.sql'));
// Dipasang dua kali harus aman.
await db.exec(source('supabase-pengaman-status-19-install.sql'));

const loan = id => one('SELECT jumlah, sisa, status, admin_fee_lunas, proporsi, tujuan, alasan_tolak FROM loans WHERE id=$1', [id]);
const wd = id => one('SELECT jumlah, status, allocation, bukti_admin, tanggal_dicairkan, keterangan FROM withdrawals WHERE id=$1', [id]);
const n = v => Number(v);

// Kasus 11 Des: pinjaman LUNAS ditimpa kiriman HP lama (AKTIF, sisa 500rb).
await db.exec(`INSERT INTO loans VALUES ('L1','t','w',2000000,0,'LUNAS',20000,true,'{"SP":1}','Modal',null,null,now())`);
await db.exec(`INSERT INTO loans(id,tenant_id,warga_id,jumlah,sisa,status,admin_fee,admin_fee_lunas,proporsi,tujuan)
  VALUES ('L1','t','w',2000000,500000,'AKTIF',20000,false,'{"SP":1}','Modal lama')
  ON CONFLICT (id) DO UPDATE SET sisa=EXCLUDED.sisa, status=EXCLUDED.status, admin_fee_lunas=EXCLUDED.admin_fee_lunas, tujuan=EXCLUDED.tujuan`);
let r = await loan('L1');
eq([n(r.sisa), r.status, r.admin_fee_lunas], [0, 'LUNAS', true], 'LUNAS tidak bisa dihidupkan lagi oleh upsert HP lama');
eq(r.tujuan, 'Modal lama', 'kolom biasa tetap boleh berubah');

// Pinjaman AKTIF: sisa hanya turun; pokok & proporsi tetap.
await db.exec(`INSERT INTO loans VALUES ('L2','t','w',1000000,600000,'AKTIF',10000,false,'{"SP":1}','X',null,null,now())`);
await db.exec(`UPDATE loans SET sisa=900000, jumlah=5000000, proporsi='{"RT":1}' WHERE id='L2'`);
r = await loan('L2');
eq([n(r.jumlah), n(r.sisa), r.proporsi], [1000000, 600000, { SP: 1 }], 'sisa naik/pokok/proporsi diabaikan');
// Pembayaran sah (seperti RPC 09/17): sisa turun, lunas, admin lunas.
await db.exec(`UPDATE loans SET sisa=greatest(0, sisa-600000), status='LUNAS', admin_fee_lunas=true WHERE id='L2'`);
r = await loan('L2');
eq([n(r.sisa), r.status, r.admin_fee_lunas], [0, 'LUNAS', true], 'pembayaran sah tetap jalan');
// AKTIF <-> TERLAMBAT tetap boleh.
await db.exec(`INSERT INTO loans VALUES ('L3','t','w',300000,300000,'AKTIF',0,false,'{"SP":1}','X',null,null,now())`);
await db.exec(`UPDATE loans SET status='TERLAMBAT' WHERE id='L3'`);
eq((await loan('L3')).status, 'TERLAMBAT');
await db.exec(`UPDATE loans SET status='AKTIF', sisa=200000 WHERE id='L3'`);
r = await loan('L3');
eq([r.status, n(r.sisa)], ['AKTIF', 200000]);
// Sisa NULL dari kiriman rusak diabaikan.
await db.exec(`UPDATE loans SET sisa=NULL WHERE id='L3'`);
eq(n((await loan('L3')).sisa), 200000, 'sisa null diabaikan');

// Sebelum cair: edit, setujui, tolak tetap bebas.
await db.exec(`INSERT INTO loans VALUES ('L4','t','w',500000,500000,'PENDING',0,false,null,'X',null,null,now())`);
await db.exec(`UPDATE loans SET jumlah=700000, sisa=700000 WHERE id='L4'`);
await db.exec(`UPDATE loans SET status='DISETUJUI', proporsi='{"SP":1}', admin_fee=7000 WHERE id='L4'`);
r = await loan('L4');
eq([n(r.jumlah), n(r.sisa), r.status, r.proporsi], [700000, 700000, 'DISETUJUI', { SP: 1 }], 'pengajuan bebas diubah');
await db.exec(`UPDATE loans SET status='AKTIF' WHERE id='L4'`);
eq((await loan('L4')).status, 'AKTIF', 'pencairan sah');
// Ditolak bersifat final.
await db.exec(`INSERT INTO loans VALUES ('L5','t','w',500000,500000,'DITOLAK',0,false,null,'X','Dana kurang',null,now())`);
await db.exec(`UPDATE loans SET status='PENDING' WHERE id='L5'`);
eq((await loan('L5')).status, 'DITOLAK', 'pinjaman ditolak tidak bisa dibuka lagi');

// Penarikan: APPROVED final (mencegah cair dua kali), DITOLAK final.
await db.exec(`INSERT INTO withdrawals VALUES ('W1','t','w',300000,'reguler','APPROVED','[]','2026-12-01','2026-12-02','bukti.jpg',null,'Lama',null,now())`);
await db.exec(`INSERT INTO withdrawals(id,tenant_id,warga_id,jumlah,jenis_simpanan,status,allocation,bukti_admin,tanggal_dicairkan,keterangan)
  VALUES ('W1','t','w',900000,'reguler','DISETUJUI','[{"x":1}]',null,null,'Baru')
  ON CONFLICT (id) DO UPDATE SET jumlah=EXCLUDED.jumlah, status=EXCLUDED.status, allocation=EXCLUDED.allocation,
    bukti_admin=EXCLUDED.bukti_admin, tanggal_dicairkan=EXCLUDED.tanggal_dicairkan, keterangan=EXCLUDED.keterangan`);
let w = await wd('W1');
eq([n(w.jumlah), w.status, w.allocation, w.bukti_admin, w.keterangan], [300000, 'APPROVED', [], 'bukti.jpg', 'Baru'], 'penarikan cair tidak bisa mundur');
await db.exec(`INSERT INTO withdrawals(id,tenant_id,warga_id,jumlah,status) VALUES ('W2','t','w',100000,'PENDING')`);
await db.exec(`UPDATE withdrawals SET status='DISETUJUI' WHERE id='W2'`);
await db.exec(`UPDATE withdrawals SET status='APPROVED', bukti_admin='b.jpg' WHERE id='W2'`);
eq((await wd('W2')).status, 'APPROVED', 'alur sah PENDING -> DISETUJUI -> APPROVED');
await db.exec(`INSERT INTO withdrawals(id,tenant_id,warga_id,jumlah,status) VALUES ('W3','t','w',100000,'DITOLAK')`);
await db.exec(`UPDATE withdrawals SET status='PENDING' WHERE id='W3'`);
eq((await wd('W3')).status, 'DITOLAK', 'penarikan ditolak final');

// Koreksi resmi lewat SQL tetap bisa.
await db.exec(`BEGIN; SET LOCAL danawarga.koreksi_status = 'on'; UPDATE loans SET status='AKTIF', sisa=500000 WHERE id='L1'; COMMIT;`);
r = await loan('L1');
eq([r.status, n(r.sisa)], ['AKTIF', 500000], 'koreksi dengan izin berhasil');
await db.exec(`UPDATE loans SET status='LUNAS', sisa=0 WHERE id='L1'`);
await db.exec(`UPDATE loans SET status='AKTIF' WHERE id='L1'`);
eq((await loan('L1')).status, 'LUNAS', 'izin koreksi hanya berlaku di transaksinya');

// Versi minimal aplikasi: bisa dibaca anon, tidak bisa diubah anon.
eq((await one('SELECT min_build FROM app_min_version WHERE id=1')).min_build, '');
await db.exec(`SET ROLE anon`);
eq((await one('SELECT count(*)::int c FROM app_min_version')).c, 1, 'anon bisa membaca');
await assert.rejects(db.exec(`UPDATE app_min_version SET min_build='x'`), /permission denied/); passed++;
await db.exec(`RESET ROLE`);

console.log(`✓ test-pengaman-status-sql: ${passed} cek lulus`);
