// Tes SQL 16 (kunci pinjaman) di PGlite. Tidak menghubungi Supabase.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const sql = readFileSync(new URL('../supabase/sql/supabase-kunci-pinjaman-16-install.sql', import.meta.url), 'utf8');
const db = new PGlite();
const one = async (q, p = []) => (await db.query(q, p)).rows[0];
let passed = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); passed++; };
const fails = async (q, msg, role = '') => {
  let error = null;
  try {
    if (role) await db.exec(`SET ROLE ${role}`);
    await db.exec(q);
  } catch (e) { error = e; } finally { await db.exec('RESET ROLE'); }
  assert.ok(error, msg); passed++;
};

await db.exec(`
  CREATE ROLE anon; CREATE ROLE authenticated;
  GRANT USAGE ON SCHEMA public TO anon, authenticated;
  CREATE TABLE public.komunitas(id text PRIMARY KEY, nama text);
  CREATE TABLE public.settings(tenant_id text PRIMARY KEY, nama_komunitas text, pinjaman_min_saldo numeric DEFAULT 0);
  CREATE TABLE public.funds(id text PRIMARY KEY, tenant_id text, saldo numeric);
  CREATE TABLE public.loans(id text PRIMARY KEY, tenant_id text, sisa numeric);
  GRANT SELECT, INSERT, UPDATE ON public.settings TO anon, authenticated;
  INSERT INTO public.komunitas VALUES ('T1', 'RT Uji'), ('T2', 'RT Lain');
  INSERT INTO public.settings(tenant_id, nama_komunitas, pinjaman_min_saldo) VALUES ('T1', 'RT Uji', 50000), ('T2', 'RT Lain', 0);
  INSERT INTO public.funds VALUES ('F1', 'T1', 1000000);
  INSERT INTO public.loans VALUES ('L1', 'T1', 750000);
`);

await db.exec(sql);
await db.exec(sql); // aman dijalankan ulang

eq(await one(`SELECT tenant_id, kunci_pinjaman_telat, kunci_pinjaman_telat_batas, pinjaman_min_saldo::int FROM public.settings ORDER BY tenant_id LIMIT 1`),
  { tenant_id: 'T1', kunci_pinjaman_telat: false, kunci_pinjaman_telat_batas: 2, pinjaman_min_saldo: 50000 }, 'Pengaturan baru: bawaan mati, batas 2; kolom lama utuh');
eq((await one(`SELECT count(*)::int n FROM public.settings WHERE kunci_pinjaman_telat`)).n, 0, 'Semua komunitas bawaan mati');
await fails(`UPDATE public.settings SET kunci_pinjaman_telat_batas = 0 WHERE tenant_id = 'T1'`, 'Batas 0 ditolak');
await db.exec(`UPDATE public.settings SET kunci_pinjaman_telat = true, kunci_pinjaman_telat_batas = 3 WHERE tenant_id = 'T1'`);
eq(await one(`SELECT kunci_pinjaman_telat, kunci_pinjaman_telat_batas FROM public.settings WHERE tenant_id = 'T1'`),
  { kunci_pinjaman_telat: true, kunci_pinjaman_telat_batas: 3 }, 'Pengaturan bisa diubah');

// Catatan buka kunci: anon boleh tambah & baca, tidak boleh ubah/hapus.
await db.exec(`SET ROLE anon; INSERT INTO public.loan_unlocks(id, tenant_id, warga_id, tanggal, alasan, created_by, created_by_nama)
  VALUES ('U1', 'T1', 'W1', '2026-12-06', 'Sudah dinasihati', 'A1', 'Admin'); RESET ROLE;`);
await db.exec('SET ROLE anon');
eq(await one(`SELECT warga_id, tanggal::text AS tanggal, alasan FROM public.loan_unlocks`),
  { warga_id: 'W1', tanggal: '2026-12-06', alasan: 'Sudah dinasihati' }, 'Anon bisa membaca catatan buka kunci');
await db.exec('RESET ROLE');
await fails(`UPDATE public.loan_unlocks SET alasan = 'diubah'`, 'Catatan tidak bisa diubah', 'anon');
await fails(`DELETE FROM public.loan_unlocks`, 'Catatan tidak bisa dihapus', 'anon');
await fails(`INSERT INTO public.loan_unlocks(id, tenant_id, warga_id, alasan) VALUES ('U2', 'T1', 'W1', '  ')`, 'Alasan wajib diisi');
await fails(`INSERT INTO public.loan_unlocks(id, tenant_id, warga_id, alasan) VALUES ('U3', 'TX', 'W1', 'Komunitas salah')`, 'Komunitas harus ada');
await db.exec(`INSERT INTO public.loan_unlocks(id, tenant_id, warga_id, alasan) VALUES ('U4', 'T1', 'W2', 'Tanpa tanggal')`);
eq((await one(`SELECT tanggal = current_date AS hari_ini FROM public.loan_unlocks WHERE id = 'U4'`)).hari_ini, true, 'Tanggal bawaan hari ini');

// Data keuangan tidak tersentuh.
eq(await one(`SELECT (SELECT saldo::int FROM public.funds WHERE id = 'F1') saldo, (SELECT sisa::int FROM public.loans WHERE id = 'L1') sisa`),
  { saldo: 1000000, sisa: 750000 }, 'Saldo dan sisa pinjaman tidak berubah');
eq(/\b(update|delete)\s+(public\.)?(funds|transaksi|loans|payments|withdrawals)\b/i.test(sql), false, 'SQL tidak mengubah tabel keuangan');

console.log(`✓ test-kunci-pinjaman-sql: ${passed} cek lulus`);
