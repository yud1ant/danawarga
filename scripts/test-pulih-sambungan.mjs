// Sambungan langsung putus lalu pulih: warga, pinjaman, dan kas di HP menyusul sendiri tanpa muat ulang manual.
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';

const palsu = `
export const kanal = {};
export const server = { baca: [], jedaTabel: {}, rows: {}, izin: { data: true, error: null }, tutup: false, gagal: {}, jeda: [], fitur: [], panggilFitur: 0, tanya: 0, kartu: null };
const tidur = ms => new Promise(r => setTimeout(r, ms));
const isi = (t, tenant) => server.tutup ? [] : structuredClone((server.rows[t] || []).filter(r => !tenant || r.tenant_id === tenant));
const ambil = async (t, tenant) => { server.baca.push(t); if (server.gagal[t] > 0) { server.gagal[t]--; throw new Error('putus'); } const d = isi(t, tenant); await tidur(server.jedaTabel[t] || 0); return d; };
export const supabase = {
  from: t => { const b = { then: (a, c) => Promise.resolve({ data: t === 'app_min_version' ? { wajib_kartu: true } : [], error: null }).then(a, c) }; for (const k of ['select','eq','in','is','or','order','limit','maybeSingle','single','update','upsert','insert','delete']) b[k] = () => b; return b; },
  rpc: async (n, p) => {
    if (n === 'dw_boleh_baca') { server.tanya++; return typeof server.izin === 'function' ? server.izin() : server.izin; }
    if (n === 'get_financial_sync_snapshot') {
      server.baca.push('keuangan');
      if (server.gagal.keuangan > 0) { server.gagal.keuangan--; return { data: null, error: { code: '', message: 'putus' } }; }
      const data = { tenant_id: p.p_tenant_id, funds: isi('funds', p.p_tenant_id), txns: isi('transaksi', p.p_tenant_id) };
      await tidur(server.jeda.shift() || 0); return { data, error: null };
    }
    return { data: null, error: null };
  },
  functions: { invoke: async () => { server.panggilFitur++; return server.fitur.shift() || { data: { enabled: true }, error: null }; } },
  channel: nama => { const k = { topic: 'realtime:' + nama, on(_, f, cb) { kanal[f.table] = { pesan: cb }; this.t = f.table; return this; }, subscribe(cb) { kanal[this.t].status = cb; return this; } }; return k; }, getChannels: () => [], removeChannel() {},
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
globalThis.document = { visibilityState: 'visible', addEventListener: globalThis.addEventListener, removeEventListener: globalThis.removeEventListener };
globalThis.alert = () => {};
const catat = console.log; console.log = () => {}; console.warn = () => {}; console.error = () => {};
const vite = await createServer({
  configFile: false, cacheDir: 'node_modules/.vite-test-pulih', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom',
  optimizeDeps: { noDiscovery: true, include: [] }, css: { postcss: { plugins: [] } },
  plugins: [{ name: 'palsu', enforce: 'pre',
    resolveId: (id, dari) => (/[\\/]lib[\\/]supabase(\.js)?$/.test(id) || (id === './supabase' && dari?.includes('lib')) ? '\0palsu' : null),
    load: id => (id === '\0palsu' ? palsu : null) }, react()],
});
try {
  const { server, kanal } = await vite.ssrLoadModule('\0palsu');
  const s = (await vite.ssrLoadModule('/src/store/appStore.js')).default.getState;
  const tunggu = ms => new Promise(r => setTimeout(r, ms));
  const sesi = id => simpan.set('dw_session', JSON.stringify({ isLoggedIn: true, account: { id }, user: { account_id: id } }));
  const sampai = async (cek, ms = 9000) => { const akhir = Date.now() + ms; while (!cek() && Date.now() < akhir) await tunggu(40); return cek(); };
  const putus = (...t) => t.forEach(x => kanal[x].status('CHANNEL_ERROR')), pulih = (...t) => t.forEach(x => kanal[x].status('SUBSCRIBED'));
  const layar = () => [s().txns.length, s().funds.find(f => f.id === 'KAS')?.saldo, s().loans[0]?.sisa, s().wargaList[0]?.nama];
  const hitung = t => server.baca.filter(x => x === t).length;
  const PINJAMAN = ['loans', 'payments', 'withdrawals', 'transfer_reports'];
  const mulai = async () => {
    Object.assign(server, { tutup: false, izin: { data: true, error: null }, gagal: {}, jeda: [], jedaTabel: {} });
    server.rows = {
      warga: [{ id: 'w1', tenant_id: 'TA', nama: 'Lama', aktif: true }], settings: [{ tenant_id: 'TA', nama_komunitas: 'A', jenis_iuran: [{ id: 'KAS', nama: 'Kas', aktif: true }] }],
      funds: [{ id: 'KAS', tenant_id: 'TA', nama: 'Kas', saldo: 75000 }], transaksi: [{ id: 't1', tenant_id: 'TA', dana: 'KAS', jenis: 'MASUK', jumlah: 75000, created_at: '2027-01-01' }],
      loans: [{ id: 'l1', tenant_id: 'TA', sisa: 5 }], payments: [{ id: 'p1', tenant_id: 'TA', loan_id: 'l1' }], withdrawals: [],
    };
    document.visibilityState = 'visible'; sesi('a1');
    s().setActiveCommunityId('TA'); await tunggu(80); pulih(...Object.keys(kanal)); await tunggu(20);
    assert.deepEqual(layar(), [1, 75000, 5, 'Lama']); server.baca.length = 0;
  };
  const ubah = () => {
    server.rows.warga[0].nama = 'Baru'; server.rows.loans[0].sisa = 3; server.rows.funds[0].saldo = 80000;
    server.rows.transaksi.push({ id: 't2', tenant_id: 'TA', dana: 'KAS', jenis: 'MASUK', jumlah: 5000, created_at: '2027-01-02' });
  };

  // Semua kanal putus lalu pulih: semuanya menyusul, permintaan digabung, transaksi diunduh sekali.
  await mulai(); putus(...Object.keys(kanal)); ubah(); await tunggu(50); pulih(...Object.keys(kanal));
  assert.equal(s().loanDataFreshAt, 0); assert.equal(s().ensureFreshLoanData(), false, 'aksi pinjaman menunggu'); server.baca.length = 0;
  assert.ok(await sampai(() => JSON.stringify(layar()) === JSON.stringify([2, 80000, 3, 'Baru'])), JSON.stringify(layar()));
  await tunggu(2700); assert.equal(hitung('warga'), 1); assert.ok(hitung('loans') <= 2); assert.ok(hitung('keuangan') <= 2); assert.ok(s().loanDataFreshAt > 0);
  assert.equal(JSON.parse(simpan.get('dw_TA_warga'))[0].nama, 'Baru'); assert.equal(JSON.parse(simpan.get('dw_TA_loans'))[0].sisa, 3);

  // Satu kanal saja: hanya kelompoknya yang dimuat.
  await mulai(); ubah(); putus('warga'); pulih('warga');
  assert.ok(await sampai(() => layar()[3] === 'Baru')); assert.deepEqual([...new Set(server.baca)], ['warga']);
  for (const t of PINJAMAN) {
    await mulai(); ubah(); putus(t); pulih(t);
    assert.ok(await sampai(() => layar()[2] === 3), t); assert.equal(hitung('keuangan') + hitung('warga'), 0, t);
  }

  // Gagal memuat: data lama tetap ada, lalu dicoba lagi sampai berhasil.
  await mulai(); ubah(); server.gagal = { warga: 1, loans: 1 }; putus('warga', 'loans'); pulih('warga', 'loans');
  await sampai(() => hitung('warga') && hitung('loans')); await tunggu(30); assert.deepEqual([layar()[2], layar()[3]], [5, 'Lama']);
  assert.ok(await sampai(() => layar()[2] === 3 && layar()[3] === 'Baru'), 'dicoba lagi');

  // Perubahan yang datang saat memuat tidak ditimpa jawaban yang lebih tua.
  await mulai(); server.jedaTabel = { warga: 200, loans: 200 }; putus('warga', 'loans'); pulih('warga', 'loans');
  await sampai(() => hitung('warga') && hitung('loans')); ubah(); server.jedaTabel = {};
  kanal.warga.pesan({ eventType: 'UPDATE', new: { ...server.rows.warga[0] }, old: {} }); kanal.loans.pesan({ eventType: 'UPDATE', new: { ...server.rows.loans[0] }, old: {} });
  const mundur = []; const akhir = Date.now() + 3500; while (Date.now() < akhir) { if (layar()[2] !== 3 || layar()[3] !== 'Baru') mundur.push(layar()); await tunggu(20); }
  assert.equal(mundur.length, 0, 'tidak pernah mundur'); assert.ok(hitung('warga') >= 2 && hitung('loans') >= 2, 'dimuat ulang');

  // Akun berganti, izin dicabut, dan latar belakang.
  await mulai(); ubah(); server.jedaTabel = { warga: 150, loans: 150 }; putus('warga', 'loans'); pulih('warga', 'loans');
  await sampai(() => hitung('warga') && hitung('loans')); sesi('a2'); await tunggu(400); assert.deepEqual([layar()[2], layar()[3]], [5, 'Lama'], 'jawaban sesi lama tidak dipasang');
  await mulai(); server.tutup = true; server.izin = { data: false, error: null }; putus('warga', 'loans'); pulih('warga', 'loans');
  await sampai(() => hitung('warga') && hitung('loans')); await tunggu(100); assert.deepEqual([layar()[2], layar()[3]], [5, 'Lama'], 'kosong karena ditolak tidak menimpa');
  await mulai(); ubah(); document.visibilityState = 'hidden'; putus('warga', 'loans'); pulih('warga', 'loans');
  await tunggu(2800); assert.equal(server.baca.length, 0, 'di latar belakang tidak meminta');
  document.visibilityState = 'visible'; window.dispatchEvent(new Event('visibilitychange'));
  assert.ok(await sampai(() => layar()[2] === 3 && layar()[3] === 'Baru'));
  // Pindah komunitas: tidak ada permintaan tersisa.
  await mulai(); putus('warga'); pulih('warga'); s()._unsubscribeRealtime(); await tunggu(2700); assert.equal(hitung('warga'), 0);
  s()._unsubscribeRealtime?.();
} finally { await vite.close(); }
catat('test-pulih-sambungan: lulus');
process.exit(0);
