// Uji SQL 72 (Saweran) di PostgreSQL dalam memori. Tidak pernah terhubung ke Supabase.
// Yang terpenting: hanya kas Titipan Saweran yang berubah, tidak ada uang tercatat dua kali, dan
// nama/nominal penyumbang tidak sampai ke anggota lain (juga tidak lewat tabel transaksi).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const sql = n => readFileSync(new URL(`../supabase/sql/${n}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const PASANG = sql('supabase-saweran-72-install.sql');
const LEPAS = sql('supabase-saweran-72-rollback.sql');
const s23 = sql('supabase-keamanan-tahap2a-23-install.sql');
const HELPER = s23.slice(s23.indexOf('CREATE SCHEMA IF NOT EXISTS danawarga_rls;'), s23.indexOf('GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA danawarga_rls'));
const db = new PGlite();
const satu = async (t, p) => Object.values((await db.query(t, p)).rows[0])[0];
const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

await db.exec(`
  CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA danawarga_private;
  CREATE TABLE komunitas(id text PRIMARY KEY);
  CREATE TABLE settings(tenant_id text PRIMARY KEY);
  CREATE TABLE loans(tenant_id text, id text, sisa numeric, status text, proporsi jsonb);
  CREATE TABLE payments(tenant_id text, keterangan text);
  CREATE TABLE withdrawals(tenant_id text);
  CREATE TABLE transfer_reports(id text PRIMARY KEY, tenant_id text, status text, total numeric, items jsonb, warga_id text, bukti text, bukti_url text, diproses_at timestamptz, read boolean);
  CREATE TABLE warga(id text, tenant_id text, nama text, account_id text, parent_id text, status text);
  CREATE TABLE memberships(account_id text, tenant_id text, warga_id text, roles text[], status text, aktif boolean, joined_at timestamptz DEFAULT now());
  CREATE TABLE funds(id text NOT NULL, tenant_id text NOT NULL, nama text NOT NULL, saldo numeric DEFAULT 0, is_arisan boolean DEFAULT false, arisan_id text,
    created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now(), tipe text DEFAULT 'REGULER', persen_cadangan numeric DEFAULT 0, bisa_dipinjam boolean DEFAULT true, PRIMARY KEY (tenant_id, id));
  CREATE TABLE transaksi(id text PRIMARY KEY, tenant_id text, tanggal date DEFAULT current_date, jenis_txn text, jenis text, dana text, jumlah numeric, keterangan text, warga_id text,
    jenis_simpanan text, bulan text, bukti text, metode text, metadata jsonb, idempotency_key text, created_by text, bukti_url text, arisan_id text, round_no integer,
    created_at timestamptz DEFAULT now(), UNIQUE (tenant_id, idempotency_key));
  CREATE TABLE danawarga_private.komunitas_nonaktif(tenant_id text);
  INSERT INTO komunitas VALUES ('mp5qe6rt1c1k'),('B');
  INSERT INTO warga SELECT 'w'||a, t, 'Nama '||a, a, NULL, 'active' FROM (VALUES ('adm','mp5qe6rt1c1k'),('ben','mp5qe6rt1c1k'),('sari','mp5qe6rt1c1k'),('dodi','mp5qe6rt1c1k'),('tono','mp5qe6rt1c1k'),('koor','mp5qe6rt1c1k'),('luar','B')) v(a,t);
  INSERT INTO memberships SELECT a, t, 'w'||a, r::text[], 'approved', true FROM (VALUES ('adm','mp5qe6rt1c1k','{warga,admin}'),('ben','mp5qe6rt1c1k','{warga,bendahara}'),('sari','mp5qe6rt1c1k','{warga}'),
    ('dodi','mp5qe6rt1c1k','{warga}'),('tono','mp5qe6rt1c1k','{warga}'),('koor','mp5qe6rt1c1k','{warga,koordinator}'),('luar','B','{warga,admin}')) v(a,t,r);
  INSERT INTO funds(id,tenant_id,nama,saldo,is_arisan) VALUES ('KAS','mp5qe6rt1c1k','Kas RT',234567,false),('SP','mp5qe6rt1c1k','SP',5000000,false),('FUND-1','mp5qe6rt1c1k','Arisan',90000,true),('KAS','B','Kas B',777,false);
  INSERT INTO transaksi(id,tenant_id,jenis_txn,jenis,dana,jumlah) VALUES ('lama','mp5qe6rt1c1k','IURAN','MASUK','KAS',234567);`);
await assert.rejects(db.exec(PASANG), /SQL 04, 23 atau 52/); await db.exec('ROLLBACK');
await db.exec(`${HELPER}GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA danawarga_rls TO anon, authenticated, service_role;`);
await db.exec(sql('supabase-financial-transaction-rpc-04-install.sql'));
await db.exec(sql('supabase-fund-transfer-rpc-08-install.sql'));
const T = 'mp5qe6rt1c1k';
const potret = async () => JSON.stringify([(await db.query("SELECT tenant_id,id,nama,saldo FROM funds WHERE id <> 'SAWERAN' ORDER BY 1,2")).rows, (await db.query("SELECT * FROM transaksi WHERE dana <> 'SAWERAN' ORDER BY id")).rows]);
const awal = await potret();
for (let i = 0; i < 2; i += 1) assert.deepEqual(Object.values((await db.exec(PASANG)).at(-1).rows[0]).map(Number), [2, 6, 0]);
assert.equal(await potret(), awal, 'memasang tidak mengubah apa pun');
assert.equal(await satu("SELECT count(*)::int FROM funds WHERE id = 'SAWERAN'"), 0, 'kas titipan belum dibuat sebelum ada uang');

const sebagai = async (akun, t, p) => {
  await db.query("SELECT set_config('request.jwt.claims', $1, false)", [akun ? JSON.stringify({ role: 'authenticated', app_metadata: { account_id: akun } }) : '']);
  await db.exec(`SET ROLE ${akun ? 'authenticated' : 'anon'}`);
  try { return await satu(t, p); } finally { await db.exec('RESET ROLE'); }
};
const daftar = (akun, t = T) => sebagai(akun, 'SELECT dw_saweran_daftar($1)', [t]);
const isi = { untuk: 'Pak Budi', keperluan: 'sakit', cerita: 'Dirawat di RS', target: '', batas: '' };
const simpan = (akun, n, d = {}, t = T) => sebagai(akun, 'SELECT dw_saweran_simpan($1,$2,$3)', [t, id(n), JSON.stringify({ ...isi, ...d })]);
const atur = (akun, aksi, n, teks = '', t = T) => sebagai(akun, 'SELECT dw_saweran_atur($1,$2,$3,$4)', [t, aksi, id(n), teks]);
const ikut = (akun, n, s, nominal, x = {}) => sebagai(akun, 'SELECT dw_saweran_ikut($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',
  [x.t || T, id(n), id(s), nominal, x.metode ?? 'transfer', x.bukti ?? 'foto', !!x.sembunyi, !!x.nama, x.nama || '', x.warga || null]);
const periksa = (akun, aksi, n, nominal = null, teks = '', t = T) => sebagai(akun, 'SELECT dw_saweran_periksa($1,$2,$3,$4,$5)', [t, aksi, id(n), nominal, teks]);
const serah = (akun, n, s, d, t = T) => sebagai(akun, 'SELECT dw_saweran_serah($1,$2,$3,$4)', [t, id(n), id(s), JSON.stringify(d)]);
const saldo = async (f, t = T) => Number(await satu('SELECT coalesce((SELECT saldo FROM funds WHERE tenant_id=$1 AND id=$2), 0)', [t, f]));
const alasan = async p => (await p).alasan;

// ── Siapa pun anggota boleh mengusulkan; tampil sesudah disetujui ──
await assert.rejects(daftar(null), /permission denied/);
await db.exec('RESET ROLE');
assert.equal(await alasan(daftar('luar')), 'ditolak');
assert.equal(await alasan(simpan('luar', 1)), 'ditolak');
for (const rusak of [{ untuk: ' ' }, { untuk: 'x'.repeat(81) }, { keperluan: 'pesta' }, { target: 'x' }, { target: -5 }, { batas: '2027-13-01' }, { cerita: 'x'.repeat(501) }]) {
  assert.equal(await alasan(simpan('sari', 1, rusak)), 'tidak_sah', JSON.stringify(rusak));
}
assert.equal(await satu('SELECT count(*)::int FROM danawarga_private.saweran'), 0);
assert.deepEqual(await simpan('sari', 1), { ok: true, status: 'usulan' });
assert.deepEqual(await simpan('sari', 1, { cerita: 'Dirawat sejak Senin' }), { ok: true, status: 'usulan' }, 'kirim ulang tidak membuat dua');
assert.deepEqual((await daftar('dodi')).saweran, [], 'usulan belum terlihat anggota lain');
assert.equal((await daftar('sari')).saweran[0].milikku, true);
assert.equal((await daftar('ben')).saweran[0].pembuat, 'Nama sari');
assert.equal(await alasan(ikut('sari', 101, 1, 50000)), 'tutup', 'belum disetujui belum bisa menerima uang');
for (const a of ['sari', 'dodi', 'koor']) assert.equal(await alasan(atur(a, 'setujui', 1)), 'ditolak', a);
assert.equal(await alasan(simpan('dodi', 1, { untuk: 'Diubah orang' })), 'ditolak');
assert.equal(await alasan(atur('luar', 'setujui', 1, '', 'B')), 'hilang', 'komunitas lain');
await simpan('sari', 2); await simpan('sari', 3);
assert.equal(await alasan(simpan('sari', 4)), 'penuh', 'paling banyak tiga usulan menunggu');
await atur('ben', 'tolak', 2, 'Sudah ada');
assert.deepEqual((await daftar('sari')).saweran.filter(s => s.status === 'ditolak').map(s => s.alasan), ['Sudah ada']);
assert.equal((await atur('sari', 'hapus', 2)).ok, true);
assert.equal(await alasan(atur('dodi', 'hapus', 3)), 'ditolak');
assert.equal((await atur('sari', 'hapus', 3)).ok, true);
assert.equal((await atur('ben', 'setujui', 1)).ok, true);
assert.equal(await alasan(atur('ben', 'tolak', 1)), 'berubah');
assert.equal(await alasan(simpan('sari', 1, { untuk: 'Ganti' })), 'ditolak', 'sesudah tampil hanya pengurus yang mengubah');
assert.deepEqual(await simpan('adm', 5, { untuk: 'Bu Ani', keperluan: 'duka', target: '1000000' }), { ok: true, status: 'jalan' });

// ── Ikut saweran ──
assert.equal(await alasan(ikut('sari', 101, 1, 50000, { bukti: '' })), 'bukti');
assert.equal(await alasan(ikut('sari', 101, 1, 50000, { metode: 'cash' })), 'bukti', 'anggota tidak bisa mengaku menyerahkan tunai');
assert.equal(await alasan(ikut('sari', 101, 1, 50000, { nama: 'Orang lain' })), 'ditolak');
for (const n of [0, -1, 1.5, null]) assert.equal(await alasan(ikut('sari', 101, 1, n)), 'tidak_sah', String(n));
assert.equal(await alasan(ikut('luar', 101, 1, 5, { t: 'B' })), 'hilang');
for (let i = 0; i < 2; i += 1) assert.equal((await ikut('sari', 101, 1, 50000)).ok, true);
assert.equal(await alasan(ikut('dodi', 101, 1, 50000)), 'tidak_sah', 'nomor kiriman milik orang lain');
assert.equal((await ikut('dodi', 102, 1, 123456, { sembunyi: true })).ok, true);
assert.equal(await satu("SELECT count(*)::int FROM transaksi WHERE dana='SAWERAN'"), 0, 'belum diperiksa belum masuk kas');
for (const a of ['sari', 'dodi', 'koor', 'luar']) assert.equal(await alasan(periksa(a, 'terima', 101)), 'ditolak', a);
assert.equal(await alasan(periksa('dodi', 'batal', 101)), 'ditolak');
for (let i = 0; i < 3; i += 1) assert.equal((await periksa('ben', 'terima', 101)).ok, true, 'ketukan berulang');
assert.equal(await saldo('SAWERAN'), 50000, 'tidak pernah tercatat dua kali');
assert.equal(await alasan(periksa('ben', 'tolak', 101)), 'sudah_tercatat');
assert.equal(await alasan(periksa('sari', 'batal', 101)), 'sudah_tercatat');
assert.equal((await periksa('ben', 'tolak', 102, null, 'Belum masuk')).ok, true);
assert.equal((await periksa('ben', 'terima', 102, 123000)).ok, true, 'boleh diterima setelah ditolak, dengan angka yang benar');
assert.equal(await saldo('SAWERAN'), 173000);

// ── Siapa melihat apa ──
let s = (await daftar('tono')).saweran.find(x => x.id === id(1));
assert.deepEqual([s.terkumpul, s.penyumbang, s.tanpa_nama, s.nama, s.ikut, s.pembuat_id], [173000, 2, 1, [], [], null], 'dua penyumbang: nama belum tampil');
assert.equal((await ikut('ben', 103, 1, 20000, { nama: 'Nama tono', warga: 'wtono', metode: 'cash', bukti: '' })).ok, true);
assert.equal(await alasan(ikut('ben', 104, 1, 1, { nama: 'X', warga: 'wluar', metode: 'cash' })), 'tidak_sah');
assert.equal(await alasan(ikut('ben', 104, 1, 1, { nama: 'X', metode: '' })), 'tidak_sah', 'tunai atau transfer wajib dipilih');
assert.equal(await saldo('SAWERAN'), 193000, 'yang ditolak tidak menyisakan uang');
s = (await daftar('sari')).saweran.find(x => x.id === id(1));
assert.deepEqual([s.terkumpul, s.penyumbang, s.nama], [193000, 3, ['Nama sari', 'Nama tono']], 'yang minta disembunyikan tidak disebut');
assert.deepEqual(s.ikut.map(i => [i.nama, i.nominal]), [['Nama sari', 50000]], 'hanya sumbangannya sendiri');
assert.ok(!/123000|123456|dodi|20000/.test(JSON.stringify(s)), 'nominal dan nama tersembunyi tidak terkirim');
assert.deepEqual((await daftar('tono')).saweran.find(x => x.id === id(1)).ikut.map(i => i.nominal), [20000], 'titipan tunainya juga terlihat olehnya');
assert.equal((await daftar('ben')).saweran.find(x => x.id === id(1)).ikut.length, 3);
const txn = JSON.stringify((await db.query("SELECT * FROM transaksi WHERE dana='SAWERAN'")).rows);
assert.ok(!/sari|dodi|tono/.test(txn), 'transaksi di kas tanpa nama penyumbang');
for (const t of ['saweran', 'saweran_ikut']) await assert.rejects(sebagai('sari', `SELECT count(*) FROM danawarga_private.${t}`), /permission denied/);
await db.exec('RESET ROLE');
await assert.rejects(sebagai('sari', `SELECT danawarga_private.saweran_catat('${id(101)}')`), /permission denied/);
await db.exec('RESET ROLE');

// ── Transaksi dihapus dari daftar transaksi: kembali belum tercatat, lalu bisa diterima lagi ──
await db.query("DELETE FROM transaksi WHERE metadata->>'saweran_ikut_id' = $1", [id(103)]);
await db.query("UPDATE funds SET saldo = saldo - 20000 WHERE id='SAWERAN'");
assert.equal((await daftar('ben')).saweran.find(x => x.id === id(1)).ikut.find(i => i.id === id(103)).keadaan, 'menunggu');
assert.equal((await periksa('adm', 'terima', 103)).ok, true);
assert.equal(await saldo('SAWERAN'), 193000);

// ── Menyerahkan, sisa, selesai ──
const beri = { nominal: 150000, tanggal: '2026-12-31', metode: 'cash', penerima: 'Bu Budi' };
assert.equal(await alasan(serah('sari', 201, 1, beri)), 'ditolak');
assert.deepEqual(await serah('ben', 201, 1, { ...beri, nominal: 193001 }), { ok: false, alasan: 'kurang', sisa: 193000 });
assert.equal(await alasan(serah('ben', 201, 5, { ...beri, nominal: 1 })), 'kurang', 'uang saweran lain tidak bisa terpakai');
for (const r of [{ metode: '' }, { penerima: '' }, { nominal: 0 }, { nominal: 'x' }, { tanggal: '2999-01-01' }, { tanggal: 'kemarin' }]) assert.equal(await alasan(serah('ben', 201, 1, { ...beri, ...r })), 'tidak_sah', JSON.stringify(r));
for (let i = 0; i < 2; i += 1) assert.equal((await serah('ben', 201, 1, beri)).ok, true);
assert.equal(await saldo('SAWERAN'), 43000, 'kirim ulang tidak menyerahkan dua kali');
assert.equal(await alasan(atur('ben', 'selesai', 1)), 'masih_ada_uang');
assert.equal((await atur('ben', 'tutup', 1)).ok, true);
assert.equal(await alasan(ikut('dodi', 105, 1, 7000)), 'tutup');
assert.equal((await ikut('ben', 106, 1, 7000, { nama: 'Nama dodi', metode: 'cash', bukti: '' })).ok, true, 'titipan susulan masih bisa dicatat pengurus');
assert.equal(await alasan(serah('ben', 202, 1, { ke_kas: 'SP' })), 'kas');
for (const k of ['FUND-1', 'SAWERAN', 'TIDAKADA']) assert.equal(await alasan(serah('ben', 202, 1, { ke_kas: k })), 'kas', k);
assert.equal(await potret(), awal, 'sampai di sini kas lain tidak berubah sama sekali');
for (let i = 0; i < 2; i += 1) assert.equal((await serah('ben', 202, 1, { ke_kas: 'KAS' })).ok, true);
assert.deepEqual([await saldo('SAWERAN'), await saldo('KAS')], [0, 234567 + 50000], 'hanya sisa yang pindah, sekali');
s = (await daftar('tono')).saweran.find(x => x.id === id(1));
assert.deepEqual([s.terkumpul, s.sisa, s.serah.map(x => [x.nominal, x.pindah])], [200000, 0, [[150000, false], [50000, true]]]);
assert.equal((await atur('ben', 'selesai', 1)).ok, true);
assert.equal(await alasan(ikut('ben', 107, 1, 1000, { nama: 'X', metode: 'cash' })), 'tutup');
assert.equal(await alasan(serah('ben', 203, 1, beri)), 'tutup');
assert.equal(await alasan(atur('adm', 'hapus', 1)), 'ada_sumbangan');
assert.equal((await atur('adm', 'buka', 1)).ok, true);

// ── Batas waktu, yang masih diperiksa, komunitas ditutup ──
await simpan('adm', 5, { untuk: 'Bu Ani', keperluan: 'duka', batas: '2020-01-01' });
assert.equal(await alasan(ikut('sari', 108, 5, 1000)), 'tutup');
await simpan('adm', 5, { untuk: 'Bu Ani', keperluan: 'duka' });
assert.equal((await ikut('sari', 108, 5, 1000)).ok, true);
assert.equal(await alasan(atur('adm', 'selesai', 5)), 'masih_diperiksa');
assert.equal((await periksa('sari', 'batal', 108)).ok, true);
assert.equal((await atur('adm', 'selesai', 5)).ok, true);
assert.deepEqual((await daftar('luar', 'B')).saweran, [], 'komunitas lain kosong');
await db.exec("INSERT INTO danawarga_private.komunitas_nonaktif VALUES ('B')");
assert.equal(await alasan(simpan('luar', 9, {}, 'B')), 'nonaktif');

assert.deepEqual([await saldo('SP'), await saldo('FUND-1'), await saldo('KAS', 'B')], [5000000, 90000, 777]);
await assert.rejects(db.exec(LEPAS), /Sudah ada sumbangan/); await db.exec('ROLLBACK');
await db.exec('DELETE FROM danawarga_private.saweran');
await db.exec(LEPAS);
assert.equal(await satu("SELECT count(*)::int FROM pg_proc WHERE proname LIKE '%saweran%'"), 0);

// ── Dengan penjaga saldo (SQL 10/42) menyala, hasilnya tetap sekali dan pas ──
await db.exec(sql('supabase-financial-balance-guard-10-install.sql'));
await db.exec(PASANG);
await simpan('adm', 20); const a0 = await saldo('SAWERAN');
await ikut('sari', 301, 20, 40000); await periksa('ben', 'terima', 301);
assert.equal(await saldo('SAWERAN') - a0, 40000);
await serah('ben', 302, 20, { ...beri, nominal: 15000 }); await serah('ben', 303, 20, { ke_kas: 'KAS' });
assert.deepEqual([await saldo('SAWERAN') - a0, await saldo('KAS')], [0, 284567 + 25000]);
console.log('SQL 72 saweran: lulus (saldo lain tetap, tidak dobel, nominal tidak bocor)');
await db.close();
