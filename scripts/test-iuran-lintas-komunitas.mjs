// Tes iuran & tabungan lintas komunitas (src/lib/iuranLintasKomunitas.js). Tanpa jaringan:
// supabase palsu yang hanya mencatat query (memastikan semuanya SELECT).
import assert from 'node:assert/strict';
import {
  myMembershipPairs, buildLintasEntries, otherCommunityOnly, loadLintasKomunitas, readLintasCache,
} from '../src/lib/iuranLintasKomunitas.js';
import { communityEntries } from '../src/lib/keuanganPribadi.js';

let passed = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); passed++; };

// localStorage tiruan
const store = new Map();
globalThis.localStorage = {
  getItem: k => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: k => store.delete(k),
};

// ---- pasangan membership ----
const memberships = [
  { tenant_id: 'RT', warga_id: 'w-rt', aktif: true, status: 'approved' },
  { tenant_id: 'ARS', warga_id: 'w-ars', aktif: null, status: null },
  { tenant_id: 'ARS', warga_id: 'w-ars', aktif: true, status: 'approved' }, // dobel
  { tenant_id: 'OFF', warga_id: 'w-off', aktif: false, status: 'approved' },
  { tenant_id: 'PND', warga_id: 'w-pnd', aktif: true, status: 'pending_join' },
  { tenant_id: 'TLK', warga_id: 'w-tlk', aktif: true, status: 'Ditolak' },
  { tenant_id: 'NOW', warga_id: null, aktif: true },
];
eq(myMembershipPairs(memberships), [
  { tenantId: 'RT', wargaId: 'w-rt' },
  { tenantId: 'ARS', wargaId: 'w-ars' },
], 'hanya membership aktif & disetujui, tanpa dobel');

// ---- baris → entri ----
const rows = [
  { id: 't1', tenant_id: 'RT', warga_id: 'w-rt', tanggal: '2026-12-05', jumlah: 50000, jenis: 'MASUK', jenis_txn: 'IURAN', dana: 'KAS', bulan: '2026-12' },
  { id: 't2', tenant_id: 'ARS', warga_id: 'w-ars', tanggal: '2026-12-06', jumlah: 100000, jenis: 'MASUK', jenis_txn: 'IURAN', dana: 'ARS1', bulan: '2026-12' },
  { id: 't3', tenant_id: 'ARS', warga_id: 'w-ars', tanggal: '2026-12-07', jumlah: 200000, jenis: 'MASUK', jenis_txn: 'SIMPANAN', dana: 'SP' },
  { id: 't4', tenant_id: 'ARS', warga_id: 'w-ars', tanggal: '2026-12-08', jumlah: 90000, jenis: 'KELUAR', jenis_txn: 'SIMPANAN', dana: 'SP' }, // penarikan
  { id: 't5', tenant_id: 'ARS', warga_id: 'w-rt', tanggal: '2026-12-08', jumlah: 70000, jenis: 'MASUK', jenis_txn: 'IURAN', dana: 'ARS1' }, // warga RT di tenant ARS: silang
  { id: 't6', tenant_id: 'RT', warga_id: 'w-ars', tanggal: '2026-12-08', jumlah: 80000, jenis: 'MASUK', jenis_txn: 'IURAN', dana: 'KAS' }, // silang
  { id: 't7', tenant_id: 'ARS', warga_id: 'w-ars', tanggal: '2026-12-09', jumlah: 0, jenis: 'MASUK', jenis_txn: 'IURAN', dana: 'ARS1' }, // nol
];
const settingsRows = [
  { tenant_id: 'RT', nama_komunitas: 'RT 05', jenis_iuran: [{ fund_id: 'KAS', nama: 'Kas' }] },
  { tenant_id: 'ARS', nama_komunitas: '', nama_rt: 'Arisan Ibu', jenis_iuran: [{ fund_id: 'ARS1', nama: 'Arisan' }] },
];
const pairs = myMembershipPairs(memberships);
const all = buildLintasEntries({ pairs, rows, settingsRows });
eq(all.map(e => e.id).sort(), ['auto_t1', 'auto_t2', 'auto_t3'], 'hanya baris milik pasangan tenant+warga yang benar');
const t2 = all.find(e => e.id === 'auto_t2');
eq(t2.komunitas, 'Arisan Ibu', 'nama komunitas (fallback nama_rt)');
eq(t2.tenantId, 'ARS', 'tenantId terbawa');
eq(t2.note, 'Iuran Arisan · Des 2026', 'catatan iuran');
eq(t2.type, 'expense', 'dihitung keluar');
const t3 = all.find(e => e.id === 'auto_t3');
eq([t3.kind, t3.category, t3.amount], ['tabungan', 'Tabunganku', 200000], 'setoran tabungan');
eq(all.find(e => e.id === 'auto_t1').komunitas, 'RT 05', 'nama_komunitas dipakai');

// Komunitas aktif disaring (sudah dari store, tidak dobel)
eq(otherCommunityOnly(all, 'RT').map(e => e.id).sort(), ['auto_t2', 'auto_t3'], 'komunitas aktif tidak ikut');
eq(otherCommunityOnly(all, 'ARS').map(e => e.id), ['auto_t1'], 'pindah komunitas: yang lain tampil');
eq(otherCommunityOnly([{ id: 'x' }], 'RT'), [], 'entri tanpa tenant dibuang');

// communityEntries lama tetap sama tanpa komunitas
const lama = communityEntries({ txns: [rows[0]], wargaId: 'w-rt', jenisIuran: [{ fund_id: 'KAS', nama: 'Kas' }] });
eq(Object.prototype.hasOwnProperty.call(lama[0], 'komunitas'), false, 'perilaku lama tanpa label');
eq(Object.prototype.hasOwnProperty.call(lama[0], 'tenantId'), false, 'perilaku lama tanpa tenant');

// ---- loader dengan supabase palsu ----
const makeFake = (data, { fail } = {}) => {
  const log = [];
  return {
    log,
    from(table) {
      const q = { table, ops: [] };
      log.push(q);
      const chain = {
        select(cols) { q.ops.push(['select', cols]); return chain; },
        eq(c, v) { q.ops.push(['eq', c, v]); return chain; },
        in(c, v) { q.ops.push(['in', c, v]); return chain; },
        order(c, o) { q.ops.push(['order', c, o]); return chain; },
        limit(n) { q.ops.push(['limit', n]); return chain; },
        then(res, rej) {
          if (fail === table) return Promise.resolve({ data: null, error: new Error('ditolak') }).then(res, rej);
          return Promise.resolve({ data: data[table] || [], error: null }).then(res, rej);
        },
      };
      return chain;
    },
  };
};

const fake = makeFake({ memberships, transaksi: rows, settings: settingsRows });
const loaded = await loadLintasKomunitas({ supabase: fake, accountId: 'acc1' });
eq(loaded.map(e => e.id).sort(), ['auto_t1', 'auto_t2', 'auto_t3'], 'loader menghasilkan entri');
eq(fake.log.map(q => q.table), ['memberships', 'transaksi', 'settings'], '3 query');
eq(fake.log.every(q => q.ops[0][0] === 'select'), true, 'semua query SELECT (tidak ada tulis)');
eq(fake.log[0].ops.find(o => o[0] === 'eq'), ['eq', 'account_id', 'acc1'], 'membership hanya akun sendiri');
const tq = fake.log[1].ops;
eq(tq.find(o => o[1] === 'tenant_id')[2].sort(), ['ARS', 'RT'], 'transaksi hanya tenant saya');
eq(tq.find(o => o[1] === 'warga_id')[2].sort(), ['w-ars', 'w-rt'], 'transaksi hanya warga saya');
eq(tq.find(o => o[1] === 'jenis_txn')[2], ['IURAN', 'SIMPANAN'], 'hanya iuran & simpanan');
eq(readLintasCache('acc1').length, 3, 'cache tersimpan');
eq(readLintasCache('acc2'), [], 'cache per akun');

// Satu komunitas saja: berhenti setelah memberships
const fake1 = makeFake({ memberships: [memberships[0]] });
eq(await loadLintasKomunitas({ supabase: fake1, accountId: 'acc3' }), [], 'satu komunitas → kosong');
eq(fake1.log.length, 1, 'tidak ada query transaksi');

// Gagal → melempar (halaman menangkap & tetap pakai cache), cache lama utuh
const fakeFail = makeFake({ memberships, transaksi: rows, settings: settingsRows }, { fail: 'transaksi' });
await assert.rejects(() => loadLintasKomunitas({ supabase: fakeFail, accountId: 'acc1' }));
passed++;
eq(readLintasCache('acc1').length, 3, 'cache lama tidak terhapus saat gagal');

// Tanpa akun / tanpa supabase
eq(await loadLintasKomunitas({ supabase: fake, accountId: null }), null, 'tanpa kartu → null');
eq(await loadLintasKomunitas({ supabase: null, accountId: 'acc1' }), null, 'tanpa supabase → null');

// Data asli tidak diubah
eq(rows[0].jumlah, 50000, 'baris transaksi tidak dimutasi');

console.log(`test-iuran-lintas-komunitas: ${passed} cek lolos`);
