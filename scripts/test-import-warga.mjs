// Import warga menunggu jawaban server (audit Astra II B11). Tanpa jaringan.
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const fake = `
export const server = { warga: new Map(), kirim: [], gagal: () => false, saat: null };
const q = table => {
  const st = { op: 'select', f: {} };
  const run = async () => {
    await new Promise(r => setTimeout(r, 2));
    if (st.op === 'select') return { data: [], error: null, count: 0 };
    server.kirim.push([table, st.op, structuredClone(st.p), st.f.id]);
    server.saat?.();
    if (server.gagal(table, st)) return { data: null, error: { message: 'putus' } };
    if (table !== 'warga') return { data: [], error: null };
    if (st.op === 'update') { const r = server.warga.get(st.f.id); if (r) Object.assign(r, st.p); return { data: r ? [{ id: r.id }] : [], error: null }; }
    if (!(st.o?.ignoreDuplicates && server.warga.has(st.p.id))) server.warga.set(st.p.id, { ...st.p });
    return { data: [], error: null };
  };
  const b = { then: (a, c) => run().then(a, c) };
  for (const k of ['select', 'order', 'limit', 'range', 'is', 'in', 'or', 'neq', 'gte', 'maybeSingle', 'single']) b[k] = () => b;
  b.eq = (k, v) => { st.f[k] = v; return b; };
  b.update = p => { st.op = 'update'; st.p = p; return b; };
  b.upsert = (p, o) => { st.op = 'upsert'; st.p = p; st.o = o; return b; };
  b.insert = p => { st.op = 'insert'; st.p = p; return b; };
  return b;
};
export const supabase = { from: q, rpc: async () => ({ data: null, error: null }), channel: () => ({ on() { return this; }, subscribe() { return this; } }), getChannels: () => [], removeChannel() {}, auth: { getSession: async () => ({ data: {} }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } };
export const db = new Proxy({}, { get: () => async () => [] });
export const isSupabaseConfigured = () => true;
export const accountsDb = db, membershipsDb = db;
export default supabase;
`;
const store = new Map();
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k), clear: () => store.clear(), key: i => [...store.keys()][i] ?? null, get length() { return store.size; } };
globalThis.window = globalThis.window || globalThis;
globalThis.alert = () => {};
localStorage.setItem('dw_active_comm_id', 'T1');
const diam = console.error; console.error = () => {};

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
  const useAppStore = (await vite.ssrLoadModule('/src/store/appStore.js')).default;
  const s = useAppStore.getState;
  const lama = { id: 'w1', tenant_id: 'T1', nama: 'Budi', hp: 'budi01', hp2: '6281200000001', alamat: 'A1', dawis: 'D1', roles: ['warga', 'bendahara'], aktif: true, status: 'approved', custom_values: { badges: ['b'] }, iuran: { sampah: true } };
  server.warga.set('w1', { ...lama });
  const dana = [{ id: 'SP', nama: 'SP', saldo: 123 }];
  const txns = [{ id: 't', jumlah: 1 }];
  useAppStore.setState({ activeCommunityId: 'T1', wargaList: [lama], familyGroups: [{ id: 'f0', admin_id: 'zz', anggota: [] }], funds: dana, txns, communities: [] });

  const file = [
    { nama: 'Budi', username: 'budi01', no_hp: '6281200000001', alamat: 'A2' },
    ...Array.from({ length: 9 }, (_, i) => ({ nama: `Baru ${i}`, username: `baru0${i}`, no_hp: `62813000000${i}` })),
    { nama: '', username: 'kosong', no_hp: '1' },
  ];
  // Baru 3 ditolak server; daftar di HP berubah selama menunggu.
  server.gagal = (_t, st) => st.p.nama === 'Baru 3';
  server.saat = () => { server.saat = null; useAppStore.setState({ wargaList: [...s().wargaList.map(w => ({ ...w, iuran: { sampah: false } })), { id: 'r1', nama: 'Dari HP lain', hp: 'lain' }] }); };
  const maju = [];
  let res = await s().importWarga(file, (a, b) => maju.push(`${a}/${b}`));
  assert.equal(res.success, true);
  assert.deepEqual([res.added, res.updated, res.skipped, res.gagal.length], [8, 1, 1, 1]);
  assert.equal(res.gagal[0].nama, 'Baru 3');
  assert.equal(maju.at(-1), '10/10');
  assert.ok(!s().wargaList.some(w => w.nama === 'Baru 3'), 'yang gagal tidak muncul di HP');
  assert.ok(s().wargaList.some(w => w.id === 'r1'), 'perubahan dari HP lain tidak hilang');
  const budi = s().wargaList.find(w => w.id === 'w1');
  assert.equal(budi.alamat, 'A2'); assert.deepEqual(budi.iuran, { sampah: false });
  // Warga lama: hanya kolom yang berubah.
  const kirimBudi = server.kirim.find(k => k[1] === 'update');
  assert.deepEqual(kirimBudi[2], { alamat: 'A2' });
  // Tidak menyentuh keluarga, dana, transaksi; password tidak tersisa di HP.
  assert.ok(server.kirim.every(k => k[0] === 'warga'));
  assert.equal(s().funds, dana); assert.equal(s().txns, txns);
  assert.ok(!s().wargaList.some(w => w.password));

  // Coba lagi: hanya yang gagal, id sama, tidak dobel.
  const idLama = res.gagal[0].id_impor;
  server.gagal = () => false; server.kirim.length = 0;
  res = await s().importWarga(res.gagal);
  assert.deepEqual([res.added, res.updated, res.gagal.length], [1, 0, 0]);
  assert.equal(server.kirim.length, 1); assert.equal(server.kirim[0][2].id, idLama);
  assert.equal([...server.warga.values()].filter(w => w.nama === 'Baru 3').length, 1);

  // Mengimpor file yang sama lagi: tidak ada yang dikirim.
  server.kirim.length = 0;
  res = await s().importWarga(file);
  assert.deepEqual([res.added, res.gagal.length, server.kirim.length], [0, 0, 0]);

  // Keluarga: yang anggotanya gagal dilewati, dan grup lama tidak ikut dikirim.
  server.gagal = (_t, st) => st.p.nama === 'KK2 Anak';
  res = await s().importWarga([
    { nama: 'KK1 Ayah', username: 'kk1a', no_hp: '628140001', no_kk: '1', role_keluarga: 'admin' },
    { nama: 'KK2 Ayah', username: 'kk2a', no_hp: '628140002', no_kk: '2', role_keluarga: 'admin' },
    { nama: 'KK2 Anak', username: 'kk2b', no_hp: '628140003', no_kk: '2' },
  ]);
  await new Promise(r => setTimeout(r, 30));
  assert.equal(res.familiesCreated, 1); assert.equal(res.familyWarnings.length, 1);
  assert.equal(server.kirim.filter(k => k[0] === 'family_groups').length, 1);

  // No HP boleh kosong; dua yang kosong bukan duplikat, tetapi nomor yang sama tetap ditolak.
  server.gagal = () => false;
  res = await s().importWarga([
    { nama: 'Mbah Satu', username: 'mbah01', no_hp: '' },
    { nama: 'Mbah Dua', username: 'mbah02' },
    { nama: 'Nomor Sama', username: 'mbah03', no_hp: '6281200000001' },
    { nama: 'Budi', username: 'budi01', no_hp: '' },
  ]);
  assert.deepEqual([res.added, res.updated, res.skipped], [2, 1, 1]);
  assert.equal(s().wargaList.find(w => w.id === 'w1').hp2, '6281200000001', 'No HP lama tidak terhapus oleh kolom kosong');

  // Semua gagal: daftar di HP tetap.
  const sebelum = s().wargaList.length;
  server.gagal = () => true;
  res = await s().importWarga([{ nama: 'X', username: 'xx1', no_hp: '628150001' }]);
  assert.deepEqual([res.added, res.gagal.length, s().wargaList.length], [0, 1, sebelum]);

  console.log('OK test-import-warga');
} finally {
  console.error = diam;
  await vite.close();
}
process.exit(0);
