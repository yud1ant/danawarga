// Tes sinkron arisan: hanya grup yang berubah yang dikirim, dan perubahan dari data basi
// tidak menimpa server (ANALISIS-ARISAN-TERTIMPA-2026-12-08.md). Tanpa jaringan: Supabase tiruan.
import assert from 'node:assert/strict';
import { createServer } from 'vite';

let passed = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); passed++; };

// ── Supabase tiruan (tabel arisan di memori) ────────────────────
const fake = `
export const server = { rows: new Map(), writes: [], clock: 0, putus: '' };
const stamp = () => '2026-12-08T10:00:00.' + String(++server.clock).padStart(6, '0') + '+00:00';
const q = (table) => {
  const st = { table, filters: [], op: 'select', payload: null };
  const match = () => [...server.rows.values()].filter(r => st.filters.every(([k, v]) => r[k] === v));
  const run = () => {
    if (server.putus === 'kirim' && st.op !== 'select') return { data: null, error: { message: 'Failed to fetch' } };
    if (st.op === 'update') {
      const hits = match();
      hits.forEach(r => { Object.assign(r, st.payload, { updated_at: stamp() }); server.writes.push(['update', r.id]); });
      if (server.putus === 'jawaban') return { data: null, error: { message: 'Failed to fetch' } };
      return { data: hits.map(r => ({ updated_at: r.updated_at })), error: null };
    }
    if (st.op === 'upsert') {
      const prev = server.rows.get(st.payload.id);
      const row = { ...prev, ...st.payload, updated_at: prev ? stamp() : (st.payload.updated_at || stamp()) };
      server.rows.set(row.id, row);
      server.writes.push(['upsert', row.id]);
      return { data: [{ updated_at: row.updated_at }], error: null };
    }
    return { data: match().map(r => structuredClone(r)), error: null };
  };
  const b = {
    update(p) { st.op = 'update'; st.payload = p; return b; },
    upsert(p) { st.op = 'upsert'; st.payload = p; return b; },
    select() { return b; },
    eq(k, v) { st.filters.push([k, v]); return b; },
    maybeSingle() { const r = run(); return Promise.resolve({ data: r.data[0] || null, error: null }); },
    then(res, rej) { return Promise.resolve(run()).then(res, rej); },
  };
  return b;
};
export const supabase = { from: q, channel: () => ({ on() { return this; }, subscribe() { return this; } }), getChannels: () => [], removeChannel() {} };
export const db = new Proxy({}, { get: () => async () => [] });
export const isSupabaseConfigured = () => true;
export default supabase;
`;

const store = new Map();
globalThis.localStorage = {
  getItem: k => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: k => store.delete(k),
  clear: () => store.clear(),
  key: i => [...store.keys()][i] ?? null,
  get length() { return store.size; },
};
globalThis.window = globalThis.window || globalThis;
const alerts = [];
globalThis.alert = (msg) => alerts.push(msg);
localStorage.setItem('dw_session', JSON.stringify({ tenant_id: 'T1' }));

const vite = await createServer({
  logLevel: 'error',
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  plugins: [{
    name: 'fake-supabase',
    enforce: 'pre',
    resolveId(id, importer) {
      if (/[\\/]lib[\\/]supabase(\.js)?$/.test(id) || (id === './supabase' && importer?.includes('lib'))) return '\0fake-supabase';
      return null;
    },
    load(id) { return id === '\0fake-supabase' ? fake : null; },
  }],
});
const flush = () => new Promise(r => setTimeout(r, 30));

try {
  const { server } = await vite.ssrLoadModule('\0fake-supabase');
  const { sync } = await vite.ssrLoadModule('/src/lib/supabaseSync.js');

  // ── supabaseSync.arisans ──────────────────────────────────────
  server.rows.set('A1', { id: 'A1', tenant_id: 'T1', nama: 'Grup', history: [{ id: 'H1', payout_paid: 900 }], updated_at: 'v1' });
  let saved = []; let stale = [];
  const opts = { onSaved: (id, u) => saved.push([id, u]), onStale: (row, id) => stale.push([id, row?.history?.[0]?.payout_paid]) };

  // Versi basi: server sudah 'v1' tapi perangkat ini berbasis 'v0' → tidak ditulis.
  await sync.arisans([{ id: 'A1', tenant_id: 'T1', nama: 'Grup', history: [{ id: 'H1', payout_paid: 0 }], updated_at: 'lokal' }], 'T1', { ...opts, baseUpdatedAt: { A1: 'v0' } });
  eq(server.rows.get('A1').history[0].payout_paid, 900, 'Data basi tidak menimpa server');
  eq(stale, [['A1', 900]], 'onStale menerima baris server terbaru');
  eq(server.writes.length, 0, 'Tidak ada tulisan saat basi');

  // Versi cocok → ditulis, updated_at baru dari server dikembalikan.
  await sync.arisans([{ id: 'A1', tenant_id: 'T1', nama: 'Grup baru', history: [{ id: 'H1', payout_paid: 900 }], updated_at: 'lokal' }], 'T1', { ...opts, baseUpdatedAt: { A1: 'v1' } });
  eq(server.rows.get('A1').nama, 'Grup baru', 'Versi cocok: perubahan ditulis');
  assert.notEqual(server.rows.get('A1').updated_at, 'lokal'); passed++;
  eq(saved, [['A1', server.rows.get('A1').updated_at]], 'onSaved menerima updated_at server');

  // Grup baru (tanpa base) → upsert biasa.
  await sync.arisans([{ id: 'A2', tenant_id: 'T1', nama: 'Baru' }], 'T1', opts);
  eq(server.rows.has('A2'), true, 'Grup baru tersimpan');

  // ── appStore.setArisans / checkArisanExpiries ─────────────────
  server.rows.clear(); server.writes.length = 0; alerts.length = 0;
  const { default: useAppStore } = await vite.ssrLoadModule('/src/store/appStore.js');
  const recent = new Date().toISOString();
  const rowA = { id: 'A1', tenant_id: 'T1', nama: 'PKK', status: 'ACTIVE', current_round: 2, participants: [{ warga_id: 'W1', status: 'ACCEPTED', slots: 1 }], history: [{ id: 'H1', round_no: 2, payout_paid: 900 }], updated_at: 's1' };
  const rowB = { id: 'B1', tenant_id: 'T1', nama: 'Lain', status: 'RECRUITING', current_round: 1, participants: [{ warga_id: 'W2', status: 'INVITED', invited_at: recent }], history: [], updated_at: 's2' };
  server.rows.set('A1', structuredClone(rowA));
  server.rows.set('B1', structuredClone(rowB));
  useAppStore.setState({ activeCommunityId: 'T1', arisans: [structuredClone(rowA), structuredClone(rowB)] });

  useAppStore.getState().checkArisanExpiries();
  await flush();
  eq(server.writes.length, 0, 'Buka halaman tanpa undangan kedaluwarsa: tidak menulis apa pun');

  useAppStore.getState().setArisans(list => list.map(a => a.id === 'B1' ? { ...a, nama: 'Lain 2' } : a));
  await flush();
  eq(server.writes, [['update', 'B1']], 'Hanya grup yang berubah yang dikirim');
  eq(useAppStore.getState().arisans.find(a => a.id === 'B1').updated_at, server.rows.get('B1').updated_at, 'updated_at lokal disalin dari server');

  // Perubahan kedua berturut-turut memakai versi server terbaru → tidak bentrok.
  useAppStore.getState().setArisans(list => list.map(a => a.id === 'B1' ? { ...a, nama: 'Lain 3' } : a));
  await flush();
  eq([server.rows.get('B1').nama, alerts.length], ['Lain 3', 0], 'Perubahan berikutnya tetap tersimpan');

  // Perangkat lain mengubah A1 (pencairan), perangkat ini masih basi lalu menyimpan.
  server.rows.get('A1').history[0].payout_paid = 1800;
  server.rows.get('A1').updated_at = 's1-baru';
  server.writes.length = 0;
  useAppStore.getState().setArisans(list => list.map(a => a.id === 'A1' ? { ...a, status: 'CLOSED' } : a));
  await flush();
  eq(server.writes.length, 0, 'Data basi tidak menimpa pencairan dari perangkat lain');
  eq(server.rows.get('A1').history[0].payout_paid, 1800, 'Pencairan di server utuh');
  const lokalA = useAppStore.getState().arisans.find(a => a.id === 'A1');
  eq([lokalA.status, lokalA.history[0].payout_paid, lokalA.updated_at], ['ACTIVE', 1800, 's1-baru'], 'Data lokal dimuat ulang dari server');
  eq(alerts.length, 1, 'Pengguna diminta mengulang');

  // ── Mengesahkan pemenang: "sah" hanya setelah server menyimpan ──
  const peserta = ['W1', 'W2', 'W3'].map(warga_id => ({ warga_id, status: 'ACCEPTED', slots: 1 }));
  const rowC = { id: 'C1', tenant_id: 'T1', nama: 'Kocok', status: 'ACTIVE', nominal: 50000, winners_per_draw: 2, current_round: 1, participants: peserta, history: [], updated_at: 'c1' };
  const mulai = () => { server.rows.set('C1', structuredClone(rowC)); useAppStore.setState({ arisans: [...useAppStore.getState().arisans.filter(a => a.id !== 'C1'), structuredClone(rowC)], funds: [{ id: 'FUND-C1', saldo: 150000 }], txns: [] }); server.writes.length = 0; alerts.length = 0; };
  const lokal = () => useAppStore.getState().arisans.find(a => a.id === 'C1');
  const diServer = () => server.rows.get('C1').history.map(h => h.winner_id);
  const sah = (w, id) => useAppStore.getState().drawWinner('C1', { month: '2026-12', winner_id: w, history_id: id });

  mulai(); server.putus = 'kirim';
  eq(await sah('W1', 'WIN-1'), { ok: false, alasan: 'gagal' }, 'Internet putus: tidak dinyatakan sah');
  eq([lokal().history, diServer()], [[], []], 'Internet putus: riwayat di HP juga tidak berubah');
  server.putus = 'jawaban'; // server menyimpan, tetapi jawabannya hilang di jalan
  eq((await sah('W1', 'WIN-1')).ok, false, 'Jawaban hilang: belum dinyatakan sah');
  server.putus = '';
  eq((await sah('W1', 'WIN-1')).ok, true, 'Coba lagi: dinyatakan sah');
  eq([diServer(), lokal().history.length], [['W1'], 1], 'Coba lagi: pemenang tercatat satu kali');
  eq((await sah('W1', 'WIN-1')).ok, true, 'Ditekan sekali lagi tetap aman');
  eq(diServer(), ['W1'], 'Tidak tercatat dua kali');
  eq(lokal().updated_at, server.rows.get('C1').updated_at, 'Versi lokal mengikuti server');
  eq([(await sah('W2', 'WIN-2')).ok, diServer()], [true, ['W1', 'W2']], 'Pemenang kedua tersimpan');
  eq(await sah('W3', 'WIN-3'), { ok: false, alasan: 'berubah' }, 'Pemenang bulan ini sudah lengkap');

  // Pengurus lain lebih dulu menyimpan pemenang → milik HP ini ditolak dan data terbaru dimuat.
  mulai();
  Object.assign(server.rows.get('C1'), { history: [{ id: 'WIN-LAIN', winner_id: 'W2', winner_slot_no: 1, round_no: 1, bulan: '2026-12', source: 'draw' }], updated_at: 'c1-lain' });
  eq(await sah('W1', 'WIN-9'), { ok: false, alasan: 'berubah' }, 'Kocokan bersamaan: yang belakangan ditolak');
  eq([diServer(), lokal().history.map(h => h.id)], [['W2'], ['WIN-LAIN']], 'Pemenang pengurus lain utuh dan dimuat');

  // Hanya undangan yang dijawab di HP lain → tetap tersimpan tanpa kocok ulang, jawaban itu tidak hilang.
  mulai();
  Object.assign(server.rows.get('C1'), { participants: [...peserta, { warga_id: 'W4', status: 'ACCEPTED', slots: 1 }], updated_at: 'c1-jawab' });
  eq([(await sah('W1', 'WIN-10')).ok, diServer(), server.rows.get('C1').participants.length], [true, ['W1'], 4], 'Jawaban undangan tidak tertimpa');
  eq([useAppStore.getState().funds, useAppStore.getState().txns, alerts.length], [[{ id: 'FUND-C1', saldo: 150000 }], [], 0], 'Saldo dan transaksi tidak tersentuh');
  server.rows.delete('C1'); useAppStore.setState({ arisans: useAppStore.getState().arisans.filter(a => a.id !== 'C1') });

  // Undangan kedaluwarsa tetap diproses.
  useAppStore.setState({ arisans: useAppStore.getState().arisans.map(a => a.id === 'B1' ? { ...a, participants: [{ warga_id: 'W2', status: 'INVITED', invited_at: '2026-01-01T00:00:00Z' }] } : a) });
  server.writes.length = 0;
  useAppStore.getState().checkArisanExpiries();
  await flush();
  eq([server.writes, server.rows.get('B1').participants[0].status], [[['update', 'B1']], 'EXPIRED'], 'Undangan kedaluwarsa disimpan');
} finally {
  await vite.close();
}

console.log(`Arisan sync tests passed (${passed} checks).`);
