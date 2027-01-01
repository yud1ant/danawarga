// Muat bertahap (audit kecepatan 1 Jan 2027): kas tampil lebih dulu, saldo belum datang tidak ditulis 0,
// muatan ditunda di layar pilih komunitas, login lebih sedikit menunggu. Tanpa jaringan.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';

const fake = `
export const server = { rows: {}, baca: [], putus: () => false, tahan: {} };
const hasil = async (table, tenant) => {
  server.baca.push(table + ':' + (tenant || '?'));
  if (server.tahan[table]) await server.tahan[table];
  await new Promise(r => setTimeout(r, 1));
  if (server.putus(table)) throw new Error('putus');
  return structuredClone((server.rows[table] || []).filter(r => !tenant || r.tenant_id === tenant));
};
const q = table => {
  const st = { f: {}, tulis: false };
  const run = async () => { if (st.tulis) return { data: [], error: null };
    try { return { data: await hasil(table, st.f.tenant_id), error: null }; } catch (e) { return { data: null, error: e }; } };
  const b = { then: (a, c) => run().then(a, c) };
  for (const k of ['select', 'order', 'limit', 'range', 'is', 'in', 'or', 'neq', 'gte', 'maybeSingle', 'single']) b[k] = () => b;
  b.eq = (k, v) => { st.f[k] = v; return b; };
  for (const k of ['update', 'upsert', 'insert', 'delete']) b[k] = () => { st.tulis = true; return b; };
  return b;
};
export const supabase = { from: q, rpc: async (n, p) => {
  if (n === 'dw_boleh_baca') return { data: true, error: null };
  if (n !== 'get_financial_sync_snapshot') return { data: null, error: null };
  server.baca.push('snapshot:' + p.p_tenant_id);
  if (server.tahan.snapshot) await server.tahan.snapshot;
  if (server.putus('snapshot')) return { data: null, error: { code: '57014', message: 'putus' } };
  const milik = t => structuredClone(server.rows[t] || []).filter(r => r.tenant_id === p.p_tenant_id);
  return { data: { tenant_id: p.p_tenant_id, funds: milik('funds'), txns: milik('transaksi') }, error: null };
}, channel: () => ({ on() { return this; }, subscribe() { return this; } }), getChannels: () => [], removeChannel() {}, auth: { getSession: async () => ({ data: {} }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) }, functions: { invoke: async () => ({ data: null, error: new Error('x') }) } };
export const db = { select: (t, o = {}) => hasil(t, o.tenant_id), selectAll: (t, o = {}) => hasil(t, o.tenant_id) };
export const isSupabaseConfigured = () => true;
export const accountsDb = db, membershipsDb = db, komunitasDb = db, wargaDb = db;
export default supabase;
`;
const simpan = new Map();
globalThis.localStorage = { getItem: k => simpan.get(k) ?? null, setItem: (k, v) => simpan.set(k, String(v)), removeItem: k => simpan.delete(k), clear: () => simpan.clear(), key: i => [...simpan.keys()][i] ?? null, get length() { return simpan.size; } };
globalThis.window = globalThis;
globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {};
globalThis.document = { visibilityState: 'visible', addEventListener() {}, removeEventListener() {} };
globalThis.alert = () => {};
globalThis.location = { pathname: '/home' };
const tunggu = ms => new Promise(r => setTimeout(r, ms));
const sampai = async (f, pesan) => { for (let i = 0; i < 400; i++) { if (f()) return; await tunggu(10); } assert.fail('tidak tercapai: ' + pesan); };
const gerbang = () => { let buka; const p = new Promise(r => { buka = r; }); return Object.assign(p, { buka }); };
const catat = console.log; console.log = () => {}; console.warn = () => {}; console.error = () => {};

const vite = await createServer({
  logLevel: 'error', server: { middlewareMode: true, hmr: false }, appType: 'custom',
  plugins: [{
    name: 'fake-supabase', enforce: 'pre',
    resolveId(id, importer) { return /[\\/]lib[\\/]supabase(\.js)?$/.test(id) || (id === './supabase' && importer?.includes('lib')) ? '\0fake-supabase' : null; },
    load(id) { return id === '\0fake-supabase' ? fake : null; },
  }],
});
try {
  const { server } = await vite.ssrLoadModule('\0fake-supabase');
  const { default: toko } = await vite.ssrLoadModule('/src/store/appStore.js');
  const { default: auth } = await vite.ssrLoadModule('/src/store/authStore.js');
  const am = await vite.ssrLoadModule('/src/lib/accountMembership.js');
  const S = () => toko.getState();
  const sesi = id => localStorage.setItem('dw_session', JSON.stringify({ isLoggedIn: true, tenant_id: 'a', account: { id }, user: { id: 'w1', account_id: id } }));
  const ulang = () => { S().reset(); simpan.clear(); server.tahan = {}; server.putus = () => false; server.baca.length = 0; sesi('akun1'); };
  const trx = (t, id, jumlah, jenis = 'MASUK') => ({ id, tenant_id: t, dana: 'KAS', jenis, jenis_txn: jenis === 'MASUK' ? 'LAINNYA' : 'PENGELUARAN', jumlah, tanggal: '2026-12-01', created_at: '2026-12-01T00:00:00Z' });
  const dasar = t => ({ id: 1, tenant_id: t, nama_komunitas: 'K ' + t });
  server.rows = {
    settings: [dasar('a'), dasar('b'), dasar('nol')],
    funds: [{ id: 'KAS', tenant_id: 'a', nama: 'Kas', saldo: 70000 }, { id: 'KAS', tenant_id: 'b', nama: 'Kas', saldo: 5000 }, { id: 'KAS', tenant_id: 'nol', nama: 'Kas', saldo: 0 }],
    transaksi: [trx('a', 't1', 100000), trx('a', 't2', 30000, 'KELUAR'), trx('b', 't3', 5000)],
    warga: ['a', 'b', 'nol'].map(t => ({ id: 'w-' + t, tenant_id: t, nama: 'W ' + t, aktif: true })),
    loans: [], payments: [], withdrawals: [],
    polling: [{ id: 'p-a', tenant_id: 'a' }, { id: 'p-b', tenant_id: 'b' }],
    community_archives: [{ id: 'ar-a', tenant_id: 'a' }],
    broadcasts: [{ id: 'bc-a', tenant_id: 'a', created_at: '2026-12-01' }],
  };
  const saldo = () => S().funds.reduce((n, f) => n + Number(f.saldo || 0), 0);

  // 1. Arsip ditahan: kas tetap terpasang, isi lain menyusul.
  ulang();
  const arsip = gerbang(); server.tahan = { community_archives: arsip };
  S().setActiveCommunityId('a');
  assert.equal(S().kasStatus, 'memuat', 'tanpa salinan: memuat, bukan 0');
  await sampai(() => S().kasStatus === 'siap', 'kas terpasang selagi arsip lambat');
  assert.equal(saldo(), 70000); assert.equal(S().txns.length, 2); assert.equal(S().wargaList.length, 1);
  await sampai(() => S().communityLoadedId === 'a', 'muatan awal dianggap selesai');
  assert.equal(S().pollingList.length, 0, 'isi lain belum datang');
  arsip.buka();
  await sampai(() => S().archives.length === 1, 'arsip menyusul');
  assert.equal(S().pollingList.length, 1); assert.equal(S().broadcasts.length, 1);
  const finBertahap = JSON.stringify(S().getFin());

  // 2. Hasil akhirnya sama dengan muat ulang penuh, sampai angka terakhir.
  await S().refreshCommunityFromCloud('a');
  assert.equal(JSON.stringify(S().getFin()), finBertahap, 'angka sama dengan muatan penuh');
  assert.ok(!server.baca.some(b => b.startsWith('gallery_albums')), 'galeri tidak diminta');

  // 3. Dengan salinan di HP: saldo langsung boleh tampil.
  S().setActiveCommunityId('b'); await sampai(() => S().communityLoadedId === 'b', 'b dimuat');
  S().setActiveCommunityId('a');
  assert.equal(S().kasStatus, 'siap'); assert.equal(saldo(), 70000);
  await sampai(() => S().communityLoadedId === 'a', 'a dimuat lagi');

  // 4. Nol yang sah tetap nol.
  ulang(); S().setActiveCommunityId('nol'); await sampai(() => S().kasStatus === 'siap', 'nol siap');
  assert.equal(saldo(), 0);

  // 5. Isi lain gagal semua: kas tidak terganggu.
  ulang(); server.putus = t => ['polling', 'community_archives', 'inventaris', 'kata_warga', 'broadcasts', 'admin_notifs'].includes(t);
  S().setActiveCommunityId('a'); await sampai(() => S().kasStatus === 'siap', 'kas siap walau isi lain gagal');
  assert.equal(saldo(), 70000);

  // 6. Kas gagal: dikatakan gagal (bukan 0), lalu pulih sendiri.
  ulang(); server.putus = t => t === 'snapshot';
  S().setActiveCommunityId('a');
  assert.deepEqual((await sampai(() => S().communityLoadedId === 'a', 'selesai walau gagal'), S().kasStatus !== 'siap'), true);
  await S().refreshFinancialFromCloud('a'); assert.equal(S().kasStatus, 'gagal');
  server.putus = () => false;
  await S().refreshFinancialFromCloud('a'); assert.equal(S().kasStatus, 'siap'); assert.equal(saldo(), 70000);

  // 7. Pindah komunitas saat isi lain masih ditahan: milik komunitas lama tidak ikut terpasang.
  ulang();
  const poll = gerbang(); server.tahan = { polling: poll };
  S().setActiveCommunityId('a'); await sampai(() => S().communityLoadedId === 'a', 'inti a');
  server.tahan = {}; S().setActiveCommunityId('b');
  poll.buka(); await sampai(() => S().pollingList.length === 1, 'isi b'); await tunggu(50);
  assert.deepEqual([S().pollingList[0].id, S().archives.length, S().broadcasts.length, saldo()], ['p-b', 0, 0, 5000]);

  // 8. Akun berganti di antara dua tahap: tahap kedua dibuang. Di tahap pertama: kas dibuang.
  ulang();
  const poll2 = gerbang(); server.tahan = { polling: poll2 };
  S().setActiveCommunityId('a'); await sampai(() => S().communityLoadedId === 'a', 'inti a lagi');
  sesi('akun2'); poll2.buka(); await tunggu(60);
  assert.equal(S().pollingList.length, 0, 'isi untuk akun lama dibuang');
  ulang();
  const snap = gerbang(); server.tahan = { snapshot: snap };
  S().setActiveCommunityId('a'); await tunggu(20); sesi('akun2'); snap.buka(); await tunggu(60);
  assert.equal(S().txns.length, 0, 'kas untuk akun lama dibuang');

  // 9. Salinan yang baru sebagian tidak dianggap lengkap pada pembukaan berikutnya.
  ulang(); server.putus = t => t === 'snapshot';
  S().setActiveCommunityId('a'); await sampai(() => S().communityLoadedId === 'a', 'gagal');
  localStorage.setItem('dw_a_txns', JSON.stringify([trx('a', 'baru', 1000)])); localStorage.setItem('dw_a_funds', '[]');
  S().setActiveCommunityId('b'); S().setActiveCommunityId('a');
  assert.notEqual(S().kasStatus, 'siap', 'salinan sebagian: tetap memuat');
  server.putus = () => false; S().setActiveCommunityId('a');
  await sampai(() => S().kasStatus === 'siap', 'lengkap'); assert.equal(saldo(), 70000);
  S().setActiveCommunityId('b'); S().setActiveCommunityId('a'); assert.equal(S().kasStatus, 'siap');
  await sampai(() => S().communityLoadedId === 'a', 'tenang');

  // 10. Sesi lama: di layar pilih komunitas dengan >1 komunitas tidak mengunduh dulu.
  const anggota = n => localStorage.setItem('dw_memberships', JSON.stringify(['a', 'b'].slice(0, n).map(t => ({ id: 'm' + t, account_id: 'akun1', tenant_id: t, warga_id: 'w-' + t, status: 'approved', aktif: true }))));
  for (const [jalur, n, memuat] of [['/hub', 2, false], ['/login', 2, false], ['/hub', 1, true], ['/home', 2, true], ['/lelang', 2, true]]) {
    ulang(); anggota(n); location.pathname = jalur;
    auth.getState().checkSession(); await tunggu(80);
    assert.equal(server.baca.includes('snapshot:a'), memuat, `${jalur} dengan ${n} komunitas`);
    assert.equal(S().menungguDipilih, !memuat);
  }

  // 11. Login: daftar komunitas diminta bersamaan; id yang tidak cocok tidak dipakai.
  const urut = []; const akunDb = { getByUsername: async () => { urut.push('akun'); await tunggu(20); urut.push('akun selesai'); return { id: 'x', username: 'u' }; } };
  const angDb = { getByAccount: async id => { urut.push('anggota ' + id); return [{ id: 'm', account_id: id, tenant_id: 'a' }]; } };
  assert.equal((await am.loadAccountIdentityToCache('u', { accountsDb: akunDb, membershipsDb: angDb, accountId: 'x' })).memberships[0].account_id, 'x');
  assert.deepEqual(urut, ['anggota x', 'akun', 'akun selesai']);
  assert.equal((await am.loadAccountIdentityToCache('u', { accountsDb: akunDb, membershipsDb: angDb, accountId: 'lain' })).memberships[0].account_id, 'x');
  let gagal = 0; const kadang = { getByAccount: async id => { if (!gagal++) throw new Error('putus'); return [{ id: 'm', account_id: id, tenant_id: 'a' }]; } };
  assert.equal((await am.loadAccountIdentityToCache('u', { accountsDb: akunDb, membershipsDb: kadang, accountId: 'x' })).memberships.length, 1, 'permintaan awal gagal: diulang');

  // 12. Halaman login & publik tidak menarik katalog artikel.
  for (const h of ['LoginPage', 'TamuIsiPage', 'BuktiPage', 'KurbanPublikPage', 'LelangPublikPage', 'LaporanJumatPublikPage']) {
    const isi = readFileSync(`src/pages/${h}.jsx`, 'utf8');
    assert.ok(isi.includes('useHeadRingan(') && !/useSeoHead|seoCatalog/.test(isi), h);
  }
  assert.ok(!/seoCatalog/.test(readFileSync('src/seo/pasangHead.js', 'utf8').replace(/\/\/.*|\*.*/g, '')));

  // 13. Semua jalur ke halaman yang menghitung uang, dan formulir uang, menunggu data kas.
  const app = readFileSync('src/App.jsx', 'utf8');
  for (const r of ['transaksi', 'pinjaman', 'arisan', 'simpanan', 'iuran', 'laporan', 'laporan-rt', 'tunggakan', 'rencana-keuangan', 'donasi-warga']) assert.ok(app.includes(`path="${r}" element={<PerluKas>`), r);
  assert.ok(/<PerluKas>\{activeTab === 'simpanan'/.test(readFileSync('src/pages/SimpanPinjamPage.jsx', 'utf8')), 'tab SIMPIN');
  const modal = readFileSync('src/components/Modal.jsx', 'utf8');
  const butuh = modal.slice(modal.indexOf('const BUTUH_KAS'), modal.indexOf('export default function Modal'));
  for (const j of ['iuran', 'multi_admin', 'pengeluaran', 'saldo_awal_admin', 'pinjaman_cairkan', 'tarik_simpanan', 'bayar_transfer']) assert.ok(butuh.includes(`'${j}'`), 'formulir ' + j);
  S().reset();
  catat('OK test-muat-bertahap');
} catch (e) { catat(e.stack); process.exitCode = 1; } finally { await vite.close(); process.exit(); }
