// Uji SQL 55 (infaq transfer jamaah ke dana pilihan) di PostgreSQL dalam memori. Tidak pernah terhubung ke Supabase.
// Yang terpenting: saldo naik tepat sekali di dana yang benar, dan komunitas selain Masjid tidak berubah.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { danaInfaq, judulInfaq, susunInfaqJamaah, labelMasjid } from '../src/lib/masjid.js';
import { isMultiPaymentRpcEligible, validateMultiPaymentReport } from '../src/lib/multiPayment.js';

const baca = f => readFileSync(new URL(`../supabase/sql/${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const g10 = baca('supabase-financial-balance-guard-10-install.sql');
const g42 = baca('supabase-pengaman-saldo-semua-42-install.sql');
const s34 = baca('supabase-bunga-pinjaman-34-install.sql');
const PASANG = baca('supabase-infaq-masjid-55-install.sql');
const LEPAS = baca('supabase-infaq-masjid-55-rollback.sql');
const fungsi = (src, nama) => src.match(new RegExp(`create or replace function ${nama.replace('.', '\\.')}\\([\\s\\S]*?as (\\$\\w*\\$)[\\s\\S]*?\\1[^;]*;`, 'i'))[0];

// Pilihan dana di aplikasi.
const masjid = { jenis_komunitas: 'Masjid', iuran_aktif: false };
const dompet = [['MSJ_OPERASIONAL', 'Operasional'], ['MSJ_PEMBANGUNAN', 'Pembangunan'], ['SP', 'Simpan Pinjam'], ['LL', 'Dana Lain-Lain'], ['DONASI', 'Donasi'], ['FUND-1', 'Arisan']].map(([id, nama]) => ({ id, nama, saldo: 5 }));
assert.deepEqual(danaInfaq({ funds: dompet, settings: masjid }).map(f => f.id), ['MSJ_OPERASIONAL', 'MSJ_PEMBANGUNAN']);
assert.deepEqual(danaInfaq({ funds: dompet.slice(2), settings: masjid }).map(f => f.id), ['LL'], 'belum ada dana sendiri');
assert.deepEqual(danaInfaq({ funds: dompet, settings: { jenis_komunitas: 'RT/RW' } }), []);
assert.deepEqual(danaInfaq({ funds: dompet, settings: { ...masjid, jenis_iuran: [{ fund_id: 'MSJ_OPERASIONAL' }] } }).map(f => f.id), ['MSJ_PEMBANGUNAN']);
assert.equal(labelMasjid('Donasi', masjid), 'Infaq');
assert.equal(labelMasjid('Donasi', { jenis_komunitas: 'RT/RW' }), 'Donasi');
assert.deepEqual([['MSJ_YATIM', 'Santunan Yatim'], ['X', 'Dana Zakat'], ['Y', 'Operasional'], ['LL', 'Dana Lain-Lain'], ['Z', 'Infaq Jumat']].map(([id, nama]) => judulInfaq({ id, nama })),
  ['Santunan Yatim', 'Zakat', 'Infaq Operasional', 'Infaq', 'Infaq Jumat']);
const tujuan = [...danaInfaq({ funds: dompet, settings: masjid }), { id: 'MSJ_ZAKAT', nama: 'Zakat' }];
const kosong = susunInfaqJamaah({ isian: { MSJ_ZAKAT: '0', MSJ_OPERASIONAL: '', LAIN: '9' }, dana: tujuan });
assert.deepEqual(kosong, { items: [], total: 0 }, 'yang kosong, nol, atau bukan dana masjid tidak ikut');
const laporan = susunInfaqJamaah({ isian: { MSJ_PEMBANGUNAN: '150000', MSJ_ZAKAT: 50000 }, dana: tujuan, keterangan: ' semen ' });
assert.equal(laporan.total, 200000);
assert.deepEqual(laporan.items.map(i => [i.label, i.nominal, i.meta.fund_id, i.meta.income_category.id]), [['Infaq Pembangunan - semen', 150000, 'MSJ_PEMBANGUNAN', 'DONASI'], ['Zakat - semen', 50000, 'MSJ_ZAKAT', 'ZAKAT']]);
assert.ok(isMultiPaymentRpcEligible(laporan) && validateMultiPaymentReport(laporan).valid);
const [item] = laporan.items;

const db = new PGlite();
const q = async (t, p) => (await db.query(t, p)).rows;
await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA danawarga_private;
  CREATE TABLE komunitas(id text PRIMARY KEY);
  CREATE TABLE settings(tenant_id text PRIMARY KEY, jenis_komunitas text);
  CREATE TABLE loans(tenant_id text, id text, warga_id text, sisa numeric, status text, proporsi jsonb, admin_fee_lunas boolean, bunga_total numeric, bunga_terbayar numeric, updated_at timestamptz);
  CREATE TABLE payments(id text, tenant_id text, loan_id text, warga_id text, jumlah numeric, tanggal date, metode text, bukti_url text, keterangan text, created_at timestamptz);
  CREATE TABLE withdrawals(tenant_id text);
  CREATE TABLE transfer_reports(id text PRIMARY KEY, tenant_id text, status text, total numeric, items jsonb, warga_id text, bukti text, bukti_url text, diproses_at timestamptz, read boolean);
  CREATE TABLE funds(tenant_id text, id text, nama text, saldo numeric DEFAULT 0, is_arisan boolean DEFAULT false, arisan_id text, balance_revision bigint DEFAULT 0, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now(), PRIMARY KEY(tenant_id,id));
  CREATE TABLE transaksi(id text PRIMARY KEY, tenant_id text, tanggal date, jenis_txn text, jenis text, dana text, jumlah numeric, keterangan text, warga_id text, jenis_simpanan text, bulan text, bukti text, metode text, metadata jsonb, idempotency_key text, created_by text, bukti_url text, arisan_id text, round_no integer, loan_id text, created_at timestamptz DEFAULT now(), UNIQUE(tenant_id,idempotency_key));
  CREATE TABLE danawarga_private.balance_guard_tenants(tenant_id text PRIMARY KEY, activated_at timestamptz DEFAULT now());
  CREATE TABLE danawarga_private.fund_balances(tenant_id text, fund_id text, balance numeric, revision bigint NOT NULL DEFAULT 0, PRIMARY KEY(tenant_id, fund_id));`);
for (const n of ['transaction_balance_effect', 'guard_fund_balance', 'post_transaction_balance', 'track_fund_lifecycle']) await db.exec(fungsi(g10, `danawarga_private.${n}`));
await db.exec(fungsi(g42, 'danawarga_private.guard_new_community'));
await db.exec(`CREATE TRIGGER a AFTER INSERT ON komunitas FOR EACH ROW EXECUTE FUNCTION danawarga_private.guard_new_community();
  CREATE TRIGGER b BEFORE INSERT OR UPDATE ON funds FOR EACH ROW EXECUTE FUNCTION danawarga_private.guard_fund_balance();
  CREATE TRIGGER c AFTER INSERT OR DELETE ON funds FOR EACH ROW EXECUTE FUNCTION danawarga_private.track_fund_lifecycle();
  CREATE TRIGGER d AFTER INSERT OR DELETE OR UPDATE ON transaksi FOR EACH ROW EXECUTE FUNCTION danawarga_private.post_transaction_balance();`);
// Fungsi di server tersimpan dengan CRLF; pakai bentuk yang sama supaya penggantinya diuji apa adanya.
await db.exec(fungsi(s34, 'public.finalize_multi_payment_report').replace(/\n/g, '\r\n'));
const isiFungsi = async () => (await q("SELECT prosrc, md5(prosrc) h FROM pg_proc WHERE proname='finalize_multi_payment_report'"))[0];
const asli = await isiFungsi();
if (process.argv.includes('--sidik')) console.log('sidik fungsi asli', asli.h);

await db.exec(`INSERT INTO komunitas VALUES('M'),('M2'),('RT');
  INSERT INTO settings VALUES('M','Masjid'),('M2','Masjid'),('RT','RT/RW');
  INSERT INTO funds(tenant_id,id,nama) VALUES('M','MSJ_OPERASIONAL','Operasional'),('M','MSJ_PEMBANGUNAN','Pembangunan'),('M','MSJ_ZAKAT','Zakat'),('M','SP','SP'),('M','FUND-1','Arisan'),
    ('M2','MSJ_KURBAN','Kurban'),('RT','KAS','Kas'),('RT','SP','SP'),('RT','DONASI','Donasi'),('RT','MSJ_PEMBANGUNAN','Jebakan');`);
let nomor = 0;
const kirim = async (tenant, items) => {
  const id = `R${nomor += 1}`;
  await q("INSERT INTO transfer_reports(id,tenant_id,status,total,items,warga_id,bukti) VALUES($1,$2,'MENUNGGU_KONFIRMASI',$3,$4,'w1','foto')", [id, tenant, items.reduce((s, i) => s + i.nominal, 0), JSON.stringify(items)]);
  return id;
};
const setujui = (tenant, id) => q("SELECT finalize_multi_payment_report($1,$2,'2026-12-28','{\"id\":\"b\"}') h", [tenant, id]);
const saldo = async () => Object.fromEntries((await q('SELECT tenant_id||\'/\'||id k, saldo::int s FROM funds ORDER BY 1')).map(r => [r.k, r.s]));
const catatan = tenant => q('SELECT dana, jenis_txn, jenis, jumlah::int, keterangan, warga_id, idempotency_key, metadata - \'kontribusi\' m FROM transaksi WHERE tenant_id=$1 ORDER BY idempotency_key', [tenant]);

// Sebelum SQL 55 infaq gagal disetujui (tidak ada dompet Donasi); tidak ada yang tercatat.
const r1 = await kirim('M', laporan.items);
await assert.rejects(setujui('M', r1), /Dompet Donasi tidak ditemukan/);
const campur = [{ jenis: 'iuran', label: 'Kas', nominal: 20000, meta: { dana: 'KAS', bulan: ['2026-10', '2026-11'] } }, { jenis: 'simpanan', label: 'Nabung', nominal: 30000, meta: {} }, { jenis: 'donasi', label: 'Sosial', nominal: 1100, meta: { fund_id: 'MSJ_PEMBANGUNAN' } }];
const rA = await kirim('RT', campur);
await db.exec('BEGIN'); await setujui('RT', rA);
const rtLama = JSON.stringify([await catatan('RT'), await saldo()]); await db.exec('ROLLBACK');

const s0 = await saldo();
const hasil = (await db.exec(PASANG)).at(-1).rows[0];
assert.deepEqual(Object.values(hasil), [true, 1]);
assert.deepEqual(await saldo(), s0, 'memasang SQL tidak mengubah saldo');
const terpasang = (await isiFungsi()).prosrc;
await db.exec(PASANG);
assert.equal((await isiFungsi()).prosrc, terpasang, 'aman dijalankan ulang');

// Komunitas lain: hasil persis sama, walau ada yang menyisipkan fund_id.
await setujui('RT', rA);
assert.equal(JSON.stringify([await catatan('RT'), await saldo()]), rtLama, 'RT tidak berubah');
assert.equal((await saldo())['RT/DONASI'], 1100);

// Masjid: masuk ke dana pilihan, sekali saja.
const h = (await setujui('M', r1))[0].h;
assert.equal(h.transaction_count, 2);
const sM = await saldo();
assert.deepEqual([sM['M/MSJ_PEMBANGUNAN'], sM['M/MSJ_ZAKAT'], sM['M/MSJ_OPERASIONAL']], [150000, 50000, 0]);
const [t] = await catatan('M');
assert.deepEqual([t.dana, t.jenis_txn, t.jenis, t.jumlah, t.keterangan, t.warga_id, t.m.income_category.id], ['MSJ_PEMBANGUNAN', 'LAIN_LAIN', 'MASUK', 150000, `Infaq Pembangunan - semen [TR:${r1}]`, 'w1', 'DONASI']);
assert.equal((await setujui('M', r1))[0].h.duplicate, true);
assert.equal((await saldo())['M/MSJ_PEMBANGUNAN'], 150000, 'menekan setuju dua kali tidak menggandakan');

// Dana terlarang, dana masjid lain, dan dana yang tidak ada ditolak tanpa mengubah apa pun.
const s1 = await saldo();
for (const fund_id of ['SP', 'FUND-1', 'MSJ_KURBAN', 'TIDAK_ADA']) {
  await assert.rejects(setujui('M', await kirim('M', [{ ...item, meta: { fund_id } }])), /tidak valid|tidak ditemukan/);
}
assert.deepEqual(await saldo(), s1);

await db.exec(LEPAS);
assert.equal((await isiFungsi()).h, asli.h, 'pembatalan mengembalikan fungsi persis semula');
assert.deepEqual(await saldo(), s1);
await db.close();
console.log('Uji infaq masjid SQL 55 lulus.');
