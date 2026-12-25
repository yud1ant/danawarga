// Tes pengingat iuran & cicilan: aturan, fungsi server (tanpa jaringan), dan SQL 45 di PGlite.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { PGlite } from '@electric-sql/pglite';
import { adaIuranBelumBayar, kartuPengingat, normalisasiPengingat, notifikasiHariIni } from '../src/lib/pengingatTagihan.js';
import { jalankanPengingat, waktuWib } from '../supabase/functions/pengingat-tagihan/inti.js';

let passed = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); passed++; };

// ── Pengaturan ──
const KOLOM_LOANS = readFileSync(new URL('../supabase/functions/pengingat-tagihan/inti.js', import.meta.url), 'utf8').match(/ambil\('loans', '([^']+)'/)[1].split(',');
eq(normalisasiPengingat(null), { iuran: false, tanggal: [5], cicilan: false }, 'Bawaan mati');
eq(normalisasiPengingat({ iuran: true, tanggal: [20, '5', 5, 31, 0, 12] }).tanggal, [5, 12], 'Tanggal unik, 1-28, maksimal dua');

// ── Iuran ──
const settings = {
  tenant_id: 'T', nama_komunitas: 'Griya', iuran_aktif: true, sp_aktif: true, iuran_mulai: '2026-01',
  jenis_iuran: [{ id: 'j1', nama: 'Kas', fund_id: 'KAS', nominal_default: 50000 }],
  pengingat_tagihan: { iuran: true, tanggal: [5, 20], cicilan: true },
};
const w = (id, x = {}) => ({ id, nama: id, aktif: true, iuran: {}, ...x });
const bayar = (id, bulan, dana = 'KAS') => ({ id: `t${id}${bulan}`, jenis_txn: 'IURAN', dana, warga_id: id, bulan });
const dasar = { settings, wargaList: [w('A'), w('B')], txns: [bayar('B', '2026-12')], month: '2026-12', today: '2026-12-05' };
const belum = x => adaIuranBelumBayar({ ...dasar, ...x });
eq(belum({ wargaId: 'A' }), true, 'Wajib & belum bayar');
eq(belum({ wargaId: 'B' }), false, 'Sudah bayar bulan ini');
eq(belum({ wargaId: 'A', txns: [bayar('A', '2026-12')] }), false, 'Tunggakan bulan lama tidak memicu pengingat bulanan');
eq(belum({ wargaId: 'A', wargaList: [w('A', { iuran: { j1: { aktif: false } } })] }), false, 'Iuran dimatikan untuk warga ini');
eq(belum({ wargaId: 'A', wargaList: [w('A', { aktif: false })] }), false, 'Warga nonaktif');
eq(belum({ wargaId: 'A', wargaList: [w('A', { iuran: { _mulai: '2027-01' } })] }), false, 'Belum mulai ditagih');
eq(belum({ wargaId: 'A', settings: { ...settings, jenis_iuran: [{ id: 'j1', fund_id: 'KAS', nominal_default: 0 }] } }), false, 'Nominal nol bukan kewajiban');
eq(belum({ wargaId: 'X' }), false, 'Bukan warga komunitas');

const lapor = (status, meta, warga = 'A') => [{ id: 'r', warga_id: warga, status, items: [{ jenis: 'iuran', meta }] }];
eq(belum({ wargaId: 'A', transferReports: lapor('MENUNGGU_KONFIRMASI', { dana: 'KAS', bulan: ['2026-12'] }) }), false, 'Bukti menunggu konfirmasi');
eq(belum({ wargaId: 'A', transferReports: lapor('MENUNGGU_KONFIRMASI', { dana: 'KAS', bulan: ['2026-11'] }) }), true, 'Bukti untuk bulan lain');
eq(belum({ wargaId: 'A', transferReports: lapor('DITOLAK', { dana: 'KAS', bulan: ['2026-12'] }) }), true, 'Bukti ditolak');
eq(belum({ wargaId: 'A', transferReports: lapor('MENUNGGU_KONFIRMASI', { dana: 'KAS', bulan: ['2026-12'], target_warga_id: 'A' }, 'B') }), false, 'Dibayarkan orang lain');
eq(belum({ wargaId: 'A', transferReports: [{ id: 'r', warga_id: 'A', status: 'Menunggu Konfirmasi' }] }), false, 'Laporan lama tanpa rincian');

const arisans = [{ id: 'AR', fund_id: 'FUND-AR', status: 'ACTIVE', round_started_at: '2026-10-01', participants: [{ warga_id: 'A', status: 'ACCEPTED' }, { warga_id: 'B', status: 'INVITED' }] }];
const sArisan = { ...settings, jenis_iuran: [{ id: 'ja', fund_id: 'FUND-AR', arisan_id: 'AR', nominal_default: 1000 }] };
eq([belum({ wargaId: 'A', settings: sArisan, arisans }), belum({ wargaId: 'B', settings: sArisan, arisans, txns: [] })], [true, false], 'Iuran arisan hanya untuk peserta');

const familyGroups = [{ id: 'F', admin_id: 'A', anggota: [{ id: 'A' }, { id: 'B' }] }];
const sKel = { ...settings, jenis_iuran: [{ ...settings.jenis_iuran[0], berlaku_kk: false, berlaku_anggota: true }] };
eq(belum({ wargaId: 'A', familyGroups, settings: sKel, txns: [] }), true, 'Kepala keluarga diingatkan untuk anggotanya');
eq(belum({ wargaId: 'B', familyGroups, txns: [] }), false, 'Anggota tidak wajib iuran KK');

// ── Kartu di aplikasi ──
const kunci = x => kartuPengingat({ ...dasar, wargaId: 'A', ...x }).map(k => k.kunci);
eq(kunci({ today: '2026-12-04' }), [], 'Sebelum tanggal pengingat: tidak ada kartu');
eq([kunci({}), kunci({ today: '2026-12-19' }), kunci({ today: '2026-12-31' })],
  [['iuran:2026-12:5'], ['iuran:2026-12:5'], ['iuran:2026-12:20']], 'Kunci berganti di tanggal kedua');
eq(kunci({ settings: { ...settings, iuran_aktif: false } }), [], 'Fitur iuran mati');
eq(kunci({ settings: { ...settings, pengingat_tagihan: null } }), [], 'Belum diatur = mati');
assert.ok(!/Rp|\d{4,}\.\d/.test(kartuPengingat({ ...dasar, wargaId: 'A' })[0].isi)); passed++;

// ── Cicilan: cair 12 Sep, 4x, jatuh tempo tiap tanggal 12 ──
const loan = { id: 'L', warga_id: 'A', status: 'AKTIF', jumlah: 400000, sisa: 200000, tanggal: '2026-09-10', tanggal_dicairkan: '2026-09-12', jenis_pelunasan: 'angsur', jumlah_cicilan: 4 };
const payments = [{ id: 'p1', loan_id: 'L', tanggal: '2026-10-12', jumlah: 100000 }, { id: 'p2', loan_id: 'L', tanggal: '2026-11-12', jumlah: 100000 }];
const lunasIuran = { ...dasar, wargaId: 'A', txns: [bayar('A', '2026-12'), bayar('A', '2027-01')], loans: [loan], payments };
const notif = x => notifikasiHariIni({ ...lunasIuran, ...x }).map(n => n.jenis);
eq(['2026-12-08', '2026-12-09', '2026-12-10', '2026-12-12', '2026-12-13'].map(today => notif({ today }).length), [0, 1, 0, 1, 0], 'Notifikasi hanya H-3 dan hari H');
eq(['2026-12-08', '2026-12-09', '2026-12-15', '2026-12-16'].map(today => kartuPengingat({ ...lunasIuran, today }).length), [0, 1, 1, 0], 'Kartu H-3 sampai masa tenggang');
eq(notif({ today: '2026-12-12', payments: [...payments, { id: 'p3', loan_id: 'L', tanggal: '2026-12-01', jumlah: 100000 }], loans: [{ ...loan, sisa: 100000 }] }), [], 'Cicilan bulan itu sudah dibayar');
eq(notif({ today: '2026-12-12', transferReports: [{ id: 'r', warga_id: 'A', status: 'MENUNGGU_KONFIRMASI', items: [{ jenis: 'angsuran', meta: { loan_id: 'L' } }] }] }), [], 'Bukti cicilan menunggu konfirmasi');
// Sekaligus 2 minggu: diingatkan menurut target pelunasan, bukan sebulan setelah cair.
const singkat = { ...loan, id: 'S', jumlah: 300000, sisa: 300000, tanggal: '2026-12-01', tanggal_dicairkan: '2026-12-01', tgl_lunas: '2026-12-15', jenis_pelunasan: 'sekaligus', jumlah_cicilan: 1 };
eq(['2026-12-11', '2026-12-12', '2026-12-13', '2026-12-15', '2027-01-01'].map(today => notif({ today, loans: [singkat], payments: [] }).length), [0, 1, 0, 1, 0], 'Sekaligus: H-3 dan hari H target');
eq(KOLOM_LOANS.includes('tgl_lunas'), true, 'Fungsi server ikut mengambil target pelunasan');
eq(notif({ today: '2026-12-12', loans: [{ ...loan, status: 'LUNAS', sisa: 0 }] }), [], 'Pinjaman lunas');
eq(notif({ today: '2026-12-12', wargaId: 'B' }), [], 'Pinjaman orang lain');
eq(notif({ today: '2026-12-12', settings: { ...settings, sp_aktif: false } }), [], 'Simpan pinjam mati');
eq(notifikasiHariIni({ ...dasar, wargaId: 'A' }).map(n => [n.jenis, n.url]), [['iuran', '/iuran']], 'Notifikasi iuran di tanggalnya');
eq(notifikasiHariIni({ ...dasar, wargaId: 'A', today: '2026-12-06' }), [], 'Bukan tanggalnya');

// ── Fungsi server ──
eq([waktuWib(new Date('2026-12-04T18:30:00Z')), waktuWib(new Date('2026-12-05T01:00:00Z'))],
  [{ today: '2026-12-05', jam: 1 }, { today: '2026-12-05', jam: 8 }], 'Tanggal memakai WIB');
const tabel = {
  settings: [settings, { ...settings, tenant_id: 'MATI', pengingat_tagihan: { iuran: false } }, { ...settings, tenant_id: 'RUSAK' }],
  push_subscriptions: [
    { id: 's1', tenant_id: 'T', user_id: 'A', aktif: true, subscription: 'hpA1' }, { id: 's2', tenant_id: 'T', user_id: 'A', aktif: true, subscription: 'hpA2' },
    { id: 's3', tenant_id: 'T', user_id: 'B', aktif: true, subscription: 'hpB' }, { id: 's4', tenant_id: 'T', user_id: 'C', aktif: false, subscription: 'hpC' },
    { id: 's5', tenant_id: 'T', user_id: 'P', aktif: true, subscription: 'hpP' }, { id: 's6', tenant_id: 'RUSAK', user_id: 'A', aktif: true, subscription: 'x' },
    { id: 's7', tenant_id: 'MATI', user_id: 'A', aktif: true, subscription: 'x' },
  ],
  warga: [w('A'), w('B'), w('C'), w('P', { status: 'pending_join' })].map(x => ({ ...x, tenant_id: 'T' })),
  transaksi: [{ ...bayar('B', '2026-12'), tenant_id: 'T' }],
  transfer_reports: [], family_groups: [], arisan: [], loans: [], payments: [],
};
const siapkan = () => {
  const log = new Set(); const kirimLog = []; const mati = [];
  const db = {
    async ambil(t, _k, filter) {
      if (t === 'warga' && filter[0][2] === 'RUSAK') throw new Error('gangguan');
      return tabel[t].filter(r => filter.every(([op, k, v]) => (op === 'eq' ? r[k] === v : op === 'in' ? v.includes(r[k]) : r[k] !== v)));
    },
    async klaim(baris) {
      return baris.filter(b => { const k = JSON.stringify(b); if (log.has(k)) return false; log.add(k); return true; });
    },
    async matikan(id) { mati.push(id); },
  };
  const kirim = async (sub, isi) => { kirimLog.push([sub, isi]); return sub === 'hpA2' ? { ok: false, status: 410 } : { ok: true }; };
  return { db, kirim, kirimLog, mati, log };
};
{
  const s = siapkan();
  const asli = console.error; console.error = () => {};
  const uji = await jalankanPengingat({ ...s, today: '2026-12-05', uji: true });
  eq([uji.calon, uji.terkirim, s.kirimLog.length, s.log.size], [1, 0, 0, 0], 'Mode uji tidak mengirim & tidak mencatat');
  const r = await jalankanPengingat({ ...s, today: '2026-12-05' });
  eq(s.kirimLog.map(k => k[0]), ['hpA1', 'hpA2'], 'Hanya warga yang belum bayar, ke semua HP-nya');
  eq([r.komunitas, r.calon, r.terkirim, r.gagal, r.galat], [1, 1, 1, 1, 1], 'Komunitas bermasalah tidak menghentikan yang lain');
  eq(s.mati, ['s2'], 'Langganan yang sudah hilang dimatikan');
  eq([s.kirimLog[0][1].title, s.kirimLog[0][1].type, /Desember 2026/.test(s.kirimLog[0][1].body)], ['Pengingat iuran · Griya', 'pengingat_iuran', true], 'Isi notifikasi');
  await jalankanPengingat({ ...s, today: '2026-12-05' });
  eq(s.kirimLog.length, 2, 'Panggilan ulang di hari yang sama tidak mengirim dua kali');
  await jalankanPengingat({ ...s, today: '2026-12-20' });
  eq(s.kirimLog.length, 4, 'Tanggal kedua mengirim lagi');
  await jalankanPengingat({ ...s, today: '2026-12-21' });
  eq(s.kirimLog.length, 4, 'Bukan tanggalnya: tidak mengirim');
  console.error = asli;
}
execFileSync(process.execPath, ['scripts/build-pengingat-function.mjs', '--cek'], { stdio: 'pipe' }); passed++;

// ── SQL 45 ──
const baca = f => readFileSync(new URL(`../supabase/sql/supabase-pengingat-tagihan-45-${f}.sql`, import.meta.url), 'utf8').replace(/^CREATE EXTENSION.*$/gm, '');
const pg = new PGlite();
await pg.exec(`
  CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
  CREATE SCHEMA danawarga_private; GRANT USAGE ON SCHEMA danawarga_private TO anon;
  CREATE SCHEMA cron; CREATE SCHEMA net;
  CREATE TABLE cron.job(jobid serial, jobname text UNIQUE, schedule text, command text, active boolean DEFAULT true);
  CREATE FUNCTION cron.schedule(n text, s text, c text) RETURNS int LANGUAGE sql AS
    'INSERT INTO cron.job(jobname,schedule,command) VALUES(n,s,c) ON CONFLICT(jobname) DO UPDATE SET schedule=s, command=c RETURNING jobid';
  CREATE FUNCTION cron.unschedule(i int) RETURNS boolean LANGUAGE sql AS 'DELETE FROM cron.job WHERE jobid=i RETURNING true';
  CREATE TABLE net.panggilan(url text, headers jsonb, body jsonb);
  CREATE FUNCTION net.http_post(url text, body jsonb DEFAULT '{}', params jsonb DEFAULT '{}', headers jsonb DEFAULT '{}', timeout_milliseconds int DEFAULT 5000)
    RETURNS bigint LANGUAGE sql AS 'INSERT INTO net.panggilan VALUES(url,headers,body) RETURNING 1::bigint';
  CREATE TABLE settings(tenant_id text PRIMARY KEY); INSERT INTO settings VALUES('T');
  CREATE TABLE funds(id text, saldo numeric); INSERT INTO funds VALUES('KAS',123456);
`);
const satu = async (q, p = []) => (await pg.query(q, p)).rows[0];
const cek = async () => (await pg.exec(baca('install'))).at(-1).rows[0];
const harap = { kolom_harus_1: 1, jadwal_harus_1: 1, kunci_harus_1: 1, tertutup_harus_true: true, komunitas_menyala_harus_0: 0, total_saldo_semua_dana: '123456' };
eq(await cek(), harap, 'SQL 45 terpasang');
const { kunci: rahasia } = await satu('SELECT kunci FROM danawarga_private.pengingat_kunci');
eq(await cek(), harap, 'SQL 45 aman dijalankan ulang');
eq((await satu('SELECT kunci FROM danawarga_private.pengingat_kunci')).kunci, rahasia, 'Kunci tidak berubah saat dijalankan ulang');
const baris = JSON.stringify([{ tenant_id: 'T', user_id: 'A', jenis: 'iuran', kunci: '2026-12-05' }]);
const klaim = async (k, b) => (await satu('SELECT dw_pengingat_klaim($1,$2::jsonb) r', [k, b])).r;
eq([await klaim('salah', baris), await klaim(rahasia, '[]')], [null, []], 'Kunci salah ditolak');
eq([await klaim(rahasia, baris), await klaim(rahasia, baris)], [[{ user_id: 'A', jenis: 'iuran' }], []], 'Klaim kedua kosong');
await pg.exec('SET ROLE anon');
for (const q of ["SELECT dw_pengingat_klaim('x','[]')", 'SELECT * FROM danawarga_private.pengingat_kunci', 'SELECT * FROM danawarga_private.pengingat_log', 'SELECT danawarga_private.pengingat_panggil(true)']) {
  await assert.rejects(pg.query(q), /permission denied/); passed++;
}
await pg.exec('RESET ROLE');
await pg.exec((await satu('SELECT command FROM cron.job')).command);
const p = await satu('SELECT * FROM net.panggilan');
eq([p.headers['x-pengingat-kunci'], p.body, p.url.endsWith('/functions/v1/pengingat-tagihan')], [rahasia, { uji: false }, true], 'Penjadwal memanggil fungsi server dengan kunci');
eq((await pg.exec(baca('rollback'))).at(-1).rows[0], { jadwal_harus_0: 0 }, 'Rollback');
eq(await cek(), harap, 'Bisa dipasang lagi sesudah rollback');
await pg.close();
console.log(`pengingat tagihan: ${passed} pemeriksaan lulus`);
