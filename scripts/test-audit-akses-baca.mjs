// Skenario audit akses baca (1 Jan 2027): jawaban tak pasti, terlambat, atau sebagian tidak merusak data di HP.
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';

const palsu = `
export const server = { rows: {}, izin: { data: true, error: null }, tutup: false, gagal: {}, jeda: [], fitur: [], panggilFitur: 0, tanya: 0, kartu: null };
const tidur = ms => new Promise(r => setTimeout(r, ms));
const isi = (t, tenant) => server.tutup ? [] : structuredClone((server.rows[t] || []).filter(r => !tenant || r.tenant_id === tenant));
const ambil = async (t, tenant) => { if (server.gagal[t] > 0) { server.gagal[t]--; throw new Error('putus'); } return isi(t, tenant); };
export const supabase = {
  from: t => { const b = { then: (a, c) => Promise.resolve({ data: t === 'app_min_version' ? { wajib_kartu: true } : [], error: null }).then(a, c) }; for (const k of ['select','eq','in','is','or','order','limit','maybeSingle','single','update','upsert','insert','delete']) b[k] = () => b; return b; },
  rpc: async (n, p) => {
    if (n === 'dw_boleh_baca') { server.tanya++; return typeof server.izin === 'function' ? server.izin() : server.izin; }
    if (n === 'get_financial_sync_snapshot') {
      if (server.gagal.keuangan > 0) { server.gagal.keuangan--; return { data: null, error: { code: '', message: 'putus' } }; }
      const data = { tenant_id: p.p_tenant_id, funds: isi('funds', p.p_tenant_id), txns: isi('transaksi', p.p_tenant_id) };
      await tidur(server.jeda.shift() || 0); return { data, error: null };
    }
    return { data: null, error: null };
  },
  functions: { invoke: async () => { server.panggilFitur++; return server.fitur.shift() || { data: { enabled: true }, error: null }; } },
  channel: () => ({ on() { return this; }, subscribe() { return this; } }), getChannels: () => [], removeChannel() {},
  auth: { getSession: async () => ({ data: { session: server.kartu && { user: { app_metadata: { account_id: server.kartu } } } } }), signOut: async () => {} },
};
export const db = { select: (t, o = {}) => ambil(t, o.tenant_id), selectAll: (t, o = {}) => ambil(t, o.tenant_id) };
export const isSupabaseConfigured = () => true;
export const accountsDb = db, membershipsDb = { getByAccount: async () => [] }, komunitasDb = db, wargaDb = { getByIds: async () => [] };
`;
const simpan = new Map();
globalThis.localStorage = { getItem: k => simpan.get(k) ?? null, setItem: (k, v) => simpan.set(k, String(v)), removeItem: k => simpan.delete(k), clear: () => simpan.clear(), key: i => [...simpan.keys()][i] ?? null, get length() { return simpan.size; } };
const pendengar = new EventTarget();
globalThis.window = globalThis;
for (const k of ['addEventListener', 'removeEventListener', 'dispatchEvent']) globalThis[k] = pendengar[k].bind(pendengar);
globalThis.document = { visibilityState: 'visible', addEventListener() {}, removeEventListener() {} };
globalThis.alert = () => {};
const catat = console.log; console.log = () => {}; console.warn = () => {}; console.error = () => {};
const vite = await createServer({
  configFile: false, cacheDir: 'node_modules/.vite-test-audit-baca', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom',
  optimizeDeps: { noDiscovery: true, include: [] }, css: { postcss: { plugins: [] } },
  plugins: [{ name: 'palsu', enforce: 'pre',
    resolveId: (id, dari) => (/[\\/]lib[\\/]supabase(\.js)?$/.test(id) || (id === './supabase' && dari?.includes('lib')) ? '\0palsu' : null),
    load: id => (id === '\0palsu' ? palsu : null) }, react()],
});
try {
  const { server } = await vite.ssrLoadModule('\0palsu');
  const toko = (await vite.ssrLoadModule('/src/store/appStore.js')).default;
  const kartu = await vite.ssrLoadModule('/src/lib/identitySession.js');
  const s = toko.getState, tunggu = ms => new Promise(r => setTimeout(r, ms));
  const sesi = id => simpan.set('dw_session', JSON.stringify({ isLoggedIn: true, account: { id }, user: { account_id: id } }));
  const kas = () => [s().funds.find(f => f.id === 'KAS')?.saldo, s().txns.length, JSON.parse(simpan.get('dw_TA_txns') || '[]').length];
  const txn = (id, jumlah) => ({ id, tenant_id: 'TA', dana: 'KAS', jenis: 'MASUK', jumlah, created_at: `2027-01-0${id.slice(1)}` });
  const awal = async () => {
    Object.assign(server, { izin: { data: true, error: null }, tutup: false, gagal: {}, jeda: [] });
    server.rows = {
      warga: [{ id: 'w1', tenant_id: 'TA', nama: 'Budi', aktif: true }], settings: [{ tenant_id: 'TA', nama_komunitas: 'A', jenis_iuran: [{ id: 'KAS', nama: 'Kas', aktif: true }] }],
      funds: [{ id: 'KAS', tenant_id: 'TA', nama: 'Kas', saldo: 75000 }], transaksi: [txn('t1', 75000)],
      loans: [{ id: 'l1', tenant_id: 'TA', sisa: 5 }], payments: [{ id: 'p1', tenant_id: 'TA', loan_id: 'l1' }], withdrawals: [],
    };
    assert.equal((await s().refreshCommunityFromCloud('TA')).success, true); assert.deepEqual(kas(), [75000, 1, 1]);
  };
  sesi('a1');
  s().setActiveCommunityId('TA'); await tunggu(80); await awal();
  let ditolak = 0; window.addEventListener('dw-baca-ditolak', () => { ditolak++; });

  // 1. Jawaban kosong hanya dipasang bila izinnya tegas.
  for (const [izin, harapTolak] of [[{ data: false, error: null }, 1], [{ data: null, error: { code: 'PGRST202' } }, 0], [{ data: null, error: null }, 0], [{ data: null, error: { code: '', message: 'putus' } }, 0]]) {
    await awal(); server.tutup = true; server.izin = izin; ditolak = 0;
    assert.equal((await s().refreshFinancialFromCloud('TA')).failed, true); assert.equal((await s().refreshCommunityFromCloud('TA')).success, false);
    assert.deepEqual(kas(), [75000, 1, 1], JSON.stringify(izin)); assert.equal(ditolak > 0, Boolean(harapTolak));
  }
  await awal(); server.gagal = { keuangan: 1 }; assert.equal((await s().refreshFinancialFromCloud('TA')).failed, true); assert.deepEqual(kas(), [75000, 1, 1]);
  // Komunitas yang sungguh kosong tetap bisa dimuat.
  await awal(); server.rows.funds = []; server.rows.transaksi = []; assert.equal((await s().refreshFinancialFromCloud('TA')).success, true); assert.equal(kas()[1], 0);

  // 2. Jawaban lama yang datang belakangan dibuang, dalam kedua urutan dan di kedua jalur.
  for (const lama of ['refreshFinancialFromCloud', 'refreshCommunityFromCloud']) for (const jeda of [[120, 0], [0, 60]]) {
    await awal(); server.jeda = [...jeda];
    const satu = s()[lama]('TA'); await tunggu(15);
    server.rows.funds[0].saldo = 80000; server.rows.transaksi.push(txn('t2', 5000));
    const dua = s().refreshFinancialFromCloud('TA');
    assert.deepEqual((await Promise.all([satu, dua])).map(r => r.success), [true, true]); assert.deepEqual(kas(), [80000, 2, 2], `${lama} ${jeda}`);
  }
  // Kosong karena kartu baru terpasang di tengah muatan: diambil ulang, bukan dipasang.
  await awal(); server.tutup = true; server.izin = () => { server.tutup = false; return { data: true, error: null }; };
  assert.equal((await s().refreshFinancialFromCloud('TA')).success, true); assert.deepEqual(kas(), [75000, 1, 1]);
  // Akun berganti saat memuat: jawabannya tidak dipasang.
  await awal(); server.jeda = [60]; server.rows.funds[0].saldo = 1; const usang = s().refreshFinancialFromCloud('TA'); sesi('a2');
  assert.equal((await usang).success, false); assert.deepEqual(kas(), [75000, 1, 1]); sesi('a1');

  // 4. Pembayaran gagal: dicoba sekali lagi; tetap gagal = tidak dianggap segar.
  await awal(); server.gagal = { payments: 1 }; assert.equal((await s().refreshLoanDataFromCloud('TA')).success, true); assert.ok(s().loanDataFreshAt > 0);
  await awal(); server.gagal = { payments: 2 }; assert.equal((await s().refreshLoanDataFromCloud('TA')).success, false);
  assert.equal(s().loanDataFreshAt, 0); assert.equal(s().payments.length, 1, 'riwayat lama tetap ada'); assert.equal(s().ensureFreshLoanData(), false, 'aksi pinjaman menunggu data lengkap');
  await tunggu(30); assert.ok(s().loanDataFreshAt > 0, 'pulih sendiri');
  await awal(); server.gagal = { payments: 1 }; await s().refreshCommunityFromCloud('TA'); assert.equal(s().loanDataFreshAt, 0);
  for (const k of ['loans', 'payments']) assert.equal(JSON.parse(simpan.get(`dw_TA_${k}`)).length, 1, `salinan ${k} di HP utuh`);

  // 5. Riwayat mendadak kosong sementara kas masih ada: dipastikan dulu.
  await awal(); server.rows.transaksi = []; server.izin = { data: null, error: null }; assert.equal((await s().refreshFinancialFromCloud('TA')).failed, true); assert.deepEqual(kas(), [75000, 1, 1]);
  await awal(); server.tanya = 0; await s().refreshFinancialFromCloud('TA'); assert.equal(server.tanya, 0, 'muatan biasa tidak menambah permintaan');

  // 3. Gagal cek fitur kartu tidak diingat; jawaban pasti diingat.
  server.panggilFitur = 0; server.fitur = [{ data: null, error: { message: 'putus' } }, { data: {}, error: null }, { data: { enabled: true }, error: null }];
  assert.deepEqual([await kartu.identityFeatureEnabled(), await kartu.identityFeatureEnabled(), await kartu.identityFeatureEnabled(), await kartu.identityFeatureEnabled()], [false, false, true, true]);
  assert.equal(server.panggilFitur, 3, 'sesudah pasti tidak bertanya lagi');
  s()._unsubscribeRealtime?.();
} finally { await vite.close(); }
catat('test-audit-akses-baca: lulus');
process.exit(0);
