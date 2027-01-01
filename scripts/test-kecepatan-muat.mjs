// Paket kecepatan (audit Astra III): login ringan, muatan tidak dobel, cache laporan. Tanpa jaringan.
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { laporanUntukCache, UMUR_CACHE_LAPORAN_MS } from '../src/lib/cacheLaporan.js';

// ── Cache laporan: hanya laporan selesai, sudah dibaca, dan lama yang tidak disimpan di HP ──
const kini = Date.parse('2026-12-23T00:00:00Z');
const tgl = hari => new Date(kini - hari * 864e5).toISOString();
const lap = [
  { id: 'lama-selesai', status: 'DIPROSES', read: true, submitted_at: tgl(90) },
  { id: 'lama-ditolak', status: 'DITOLAK', read: true, created_at: tgl(90) },
  { id: 'lama-belum-dibaca', status: 'DIPROSES', read: false, submitted_at: tgl(90) },
  { id: 'lama-menunggu', status: 'MENUNGGU_KONFIRMASI', read: true, submitted_at: tgl(90) },
  { id: 'lama-draft', status: 'DRAFT', read: true, created_at: tgl(90) },
  { id: 'lama-disetujui', status: 'DISETUJUI', read: true, created_at: tgl(90) },
  { id: 'baru-selesai', status: 'DIPROSES', read: true, submitted_at: tgl(3) },
  { id: 'tanpa-tanggal', status: 'DIPROSES', read: true },
];
const salinan = structuredClone(lap);
assert.deepEqual(laporanUntukCache(lap, kini).map(r => r.id),
  ['lama-belum-dibaca', 'lama-menunggu', 'lama-draft', 'lama-disetujui', 'baru-selesai', 'tanpa-tanggal']);
assert.deepEqual(lap, salinan, 'daftar asli tidak berubah');
assert.deepEqual(laporanUntukCache(null), []);
assert.ok(UMUR_CACHE_LAPORAN_MS >= 31 * 864e5);

const fake = `
export const server = { rows: {}, baca: [], tulis: [], putus: () => false, tahan: null };
const hasil = async (table, tenant, ids) => {
  server.baca.push(table + ':' + (tenant || (ids ? 'id' : '?')));
  if (server.tahan) await server.tahan;
  await new Promise(r => setTimeout(r, 1));
  if (server.putus(table)) throw new Error('putus');
  return structuredClone((server.rows[table] || []).filter(r => (!tenant || r.tenant_id === tenant) && (!ids || ids.includes(r.id))));
};
const q = table => {
  const st = { f: {}, tulis: false };
  const run = async () => { if (st.tulis) { server.tulis.push(table); return { data: [], error: null }; }
    try { return { data: await hasil(table, st.f.tenant_id), error: null }; } catch (e) { return { data: null, error: e }; } };
  const b = { then: (a, c) => run().then(a, c) };
  for (const k of ['select', 'order', 'limit', 'range', 'is', 'in', 'or', 'neq', 'gte', 'maybeSingle', 'single']) b[k] = () => b;
  b.eq = (k, v) => { st.f[k] = v; return b; };
  for (const k of ['update', 'upsert', 'insert', 'delete']) b[k] = () => { st.tulis = true; return b; };
  return b;
};
export const supabase = { from: q, rpc: async (n, p) => {
  if (n === 'dw_boleh_baca') { server.baca.push('izin'); return { data: true, error: null }; }
  if (n !== 'get_financial_sync_snapshot') return { data: null, error: null };
  server.baca.push('snapshot:' + p.p_tenant_id);
  if (server.tahan) await server.tahan;
  return { data: { tenant_id: p.p_tenant_id, funds: [{ id: 'KAS', tenant_id: p.p_tenant_id, nama: 'Kas', saldo: 0 }], txns: structuredClone(server.rows.transaksi || []).filter(t => t.tenant_id === p.p_tenant_id) }, error: null };
}, channel: () => ({ on() { return this; }, subscribe() { return this; } }), getChannels: () => [], removeChannel() {}, auth: { getSession: async () => ({ data: {} }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } };
export const db = { select: (t, o = {}) => hasil(t, o.tenant_id), selectAll: (t, o = {}) => hasil(t, o.tenant_id) };
export const isSupabaseConfigured = () => true;
export const accountsDb = db, membershipsDb = db;
export const wargaDb = { getByIds: ids => hasil('warga', null, ids) };
export default supabase;
`;
const simpan = new Map();
globalThis.localStorage = { getItem: k => simpan.get(k) ?? null, setItem: (k, v) => simpan.set(k, String(v)), removeItem: k => simpan.delete(k), clear: () => simpan.clear(), key: i => [...simpan.keys()][i] ?? null, get length() { return simpan.size; } };
const dengar = {};
globalThis.window = globalThis;
globalThis.addEventListener = (n, f) => { (dengar[n] ||= new Set()).add(f); };
globalThis.removeEventListener = (n, f) => { dengar[n]?.delete(f); };
globalThis.document = { visibilityState: 'visible', addEventListener: globalThis.addEventListener, removeEventListener: globalThis.removeEventListener };
globalThis.alert = () => {};
const bunyikan = n => [...(dengar[n] || [])].forEach(f => f());
const jamAsli = Date.now; let geser = 0; Date.now = () => jamAsli() + geser;
const tunggu = ms => new Promise(r => setTimeout(r, ms));
const catat = console.log; console.log = () => {}; console.warn = () => {};

const vite = await createServer({
  logLevel: 'error', server: { middlewareMode: true, hmr: false }, appType: 'custom',
  plugins: [{
    name: 'fake-supabase', enforce: 'pre',
    resolveId(id, importer) { return /[\\/]lib[\\/]supabase(\.js)?$/.test(id) || (id === './supabase' && importer?.includes('lib')) ? '\0fake-supabase' : null; },
    load(id) { return id === '\0fake-supabase' ? fake : null; },
  }],
});
try {
  const { server, wargaDb } = await vite.ssrLoadModule('\0fake-supabase');
  const am = await vite.ssrLoadModule('/src/lib/accountMembership.js');
  const useAppStore = (await vite.ssrLoadModule('/src/store/appStore.js')).default;
  const s = useAppStore.getState;
  const baca = k => JSON.parse(localStorage.getItem(k) || 'null');
  const jumlah = awal => server.baca.filter(x => x.startsWith(awal)).length;

  server.rows = {
    warga: [
      { id: 'a1', tenant_id: 'TA', nama: 'Saya', hp: 'saya', account_id: 'acc1', password: 'x', aktif: true },
      { id: 'a2', tenant_id: 'TA', nama: 'Tetangga', hp: 'tetangga', aktif: true },
      { id: 'b1', tenant_id: 'TB', nama: 'Saya', hp: 'saya', account_id: 'acc1', aktif: true },
      { id: 'b2', tenant_id: 'TB', nama: 'Orang B', hp: 'orangb', aktif: true },
    ],
    settings: [{ tenant_id: 'TA', nama_komunitas: 'A' }, { tenant_id: 'TB', nama_komunitas: 'B' }],
    transaksi: Array.from({ length: 300 }, (_, i) => ({ id: `t${i}`, tenant_id: 'TA', jumlah: 1, created_at: tgl(i) })),
    transfer_reports: lap.map(r => ({ ...r, tenant_id: 'TA' })),
  };
  const anggota = ['A', 'B'].map(x => ({ id: `m${x}`, account_id: 'acc1', tenant_id: `T${x}`, warga_id: `${x.toLowerCase()}1`, status: 'approved', aktif: true }));

  // ── Login: hanya data diri, satu permintaan ──
  await am.cacheDiriForMemberships([...anggota, { id: 'mc', tenant_id: 'TC', warga_id: 'c1', status: 'rejected', aktif: false }], { wargaDb });
  assert.deepEqual(server.baca, ['warga:id'], 'satu permintaan untuk semua komunitas');
  assert.deepEqual(baca('dw_TA_warga').map(w => w.id), ['a1']);
  assert.deepEqual(baca('dw_TB_warga').map(w => w.id), ['b1']);
  assert.equal(baca('dw_TC_warga'), null, 'akses yang ditolak tidak ikut');
  assert.ok(!('password' in baca('dw_TA_warga')[0]));
  // Daftar lengkap yang sudah ada tidak menyusut, data diri diperbarui.
  localStorage.setItem('dw_TA_warga', JSON.stringify([{ id: 'a1', nama: 'Lama' }, { id: 'a2', nama: 'Tetangga' }]));
  await am.cacheDiriForMemberships(anggota, { wargaDb });
  assert.deepEqual(baca('dw_TA_warga').map(w => w.nama), ['Saya', 'Tetangga']);
  // Server putus: salinan di HP dibiarkan. Data diri dihapus di server: hilang juga di HP.
  server.putus = () => true; await am.cacheDiriForMemberships(anggota, { wargaDb }); server.putus = () => false;
  assert.equal(baca('dw_TA_warga').length, 2);
  await am.cacheDiriForMemberships([{ ...anggota[0], warga_id: 'a2x' }], { wargaDb });
  assert.equal(baca('dw_TA_warga').length, 2);
  // Hasil login dipakai Hub hanya untuk akun yang sama dan sebentar saja.
  am.tandaiIdentitasSegar('acc1');
  assert.ok(am.identitasMasihSegar('acc1')); assert.ok(!am.identitasMasihSegar('acc2')); assert.ok(!am.identitasMasihSegar(undefined));
  geser += 61e3; assert.ok(!am.identitasMasihSegar('acc1'));

  // ── Banyak komunitas: menunggu dipilih, tidak mengunduh ──
  localStorage.setItem('dw_session', JSON.stringify({ isLoggedIn: true, account: { id: 'acc1' } }));
  localStorage.setItem('dw_TA_warga', JSON.stringify([{ id: 'a1', nama: 'Saya', tenant_id: 'TA' }]));
  server.baca.length = 0;
  s().setActiveCommunityId('TB', { muat: false });
  await tunggu(20);
  assert.equal(server.baca.length, 0); assert.equal(s().menungguDipilih, true);

  // ── Login lalu pilih komunitas yang sama: satu muatan ──
  const mulai = async (id, opsi, ms = 60) => { s().setActiveCommunityId(id, opsi); await tunggu(ms); };
  let lepas; server.tahan = new Promise(r => { lepas = r; });
  s().setActiveCommunityId('TA');
  assert.equal(s().menungguDipilih, false); assert.equal(s().wargaBelumLengkap, true);
  s().setActiveCommunityId('TA', { pakaiMuatan: true });            // masih berjalan
  const pinjaman = s().muatPinjamanBilaPerlu('TA');                 // tab Pinjaman dibuka saat memuat
  lepas(); server.tahan = null; await pinjaman; await tunggu(60);
  await mulai('TA', { pakaiMuatan: true });                         // sudah selesai
  await s().muatPinjamanBilaPerlu('TA');
  assert.equal(jumlah('snapshot'), 1, 'transaksi diunduh sekali'); assert.equal(jumlah('warga'), 1); assert.equal(jumlah('loans'), 1);
  assert.equal(s().wargaList.length, 2); assert.equal(s().wargaBelumLengkap, false);
  assert.equal(baca('dw_TA_warga').length, 2); assert.ok(baca('dw_TA_warga').every(w => !('password' in w)));
  // Riwayat transaksi di HP utuh (dasar saldo); laporan di layar lengkap, di HP ringkas.
  assert.equal(s().txns.length, 300); assert.equal(baca('dw_TA_txns').length, 300);
  assert.equal(s().transferReports.length, lap.length);
  assert.ok(baca('dw_TA_transfer_reports').length < lap.length);
  assert.ok(baca('dw_TA_transfer_reports').some(r => r.id === 'lama-menunggu'));

  // ── Data pinjaman > 1 menit dimuat ulang saat tab dibuka ──
  geser += 61e3; server.baca.length = 0;
  await s().muatPinjamanBilaPerlu('TA');
  assert.equal(jumlah('loans'), 1); assert.equal(jumlah('snapshot'), 1);

  // ── Muatan lama, akun lain, atau setelah logout tidak dipakai ulang ──
  for (const siapkan of [
    () => {},                                                          // muatan sudah > 1 menit
    () => localStorage.setItem('dw_session', JSON.stringify({ account: { id: 'acc2' } })),
    () => localStorage.removeItem('dw_session'),
  ]) {
    siapkan(); server.baca.length = 0;
    await mulai('TA', { pakaiMuatan: true });
    assert.equal(jumlah('snapshot'), 1);
  }
  localStorage.setItem('dw_session', JSON.stringify({ account: { id: 'acc1' } }));
  // A → B → A: data tidak tertukar.
  await mulai('TB', { pakaiMuatan: true }); assert.deepEqual(s().wargaList.map(w => w.id), ['b1', 'b2']); assert.equal(s().txns.length, 0);
  await mulai('TA', { pakaiMuatan: true }); assert.deepEqual(s().wargaList.map(w => w.id), ['a1', 'a2']); assert.equal(s().txns.length, 300);
  assert.deepEqual(baca('dw_TB_warga').map(w => w.id), ['b1', 'b2']);

  // ── Kembali dari aplikasi lain ──
  const pergi = async ms => { document.visibilityState = 'hidden'; bunyikan('visibilitychange'); geser += ms; document.visibilityState = 'visible'; server.baca.length = 0; };
  await pergi(30e3); bunyikan('visibilitychange'); await tunggu(30);
  assert.equal(server.baca.length, 0, 'sebentar: tidak memuat');
  await pergi(2 * 60e3); bunyikan('visibilitychange'); bunyikan('online'); await tunggu(40);
  assert.equal(jumlah('snapshot'), 1, 'saldo selalu dimuat, sekali'); assert.equal(jumlah('withdrawals'), 1);
  assert.equal(jumlah('polling'), 0, 'tabel ringan belum perlu');
  await pergi(11 * 60e3); bunyikan('visibilitychange'); await tunggu(40);
  assert.equal(jumlah('snapshot'), 1); assert.equal(jumlah('polling'), 1);

  // ── Login di HP baru: daftar komunitas yang baru disimpan tidak tertimpa daftar kosong ──
  localStorage.setItem('dw_communities', JSON.stringify([{ id: 'TA', nama: 'A' }, { id: 'TB', nama: 'B' }]));
  useAppStore.setState({ communities: [] });
  s().updateCommunityRole('TA', 'admin');
  assert.deepEqual(baca('dw_communities'), [{ id: 'TA', nama: 'A', role: 'admin' }, { id: 'TB', nama: 'B' }]);
  assert.equal(s().communities.length, 2);

  // ── Setelan & pengumuman tersimpan di HP: Home langsung tersusun benar saat dibuka lagi ──
  server.rows.settings[0].surat_aktif = true;
  server.rows.broadcasts = [{ id: 'bc1', tenant_id: 'TA', judul: 'Rapat' }];
  await mulai('TA', {});
  assert.equal(baca('dw_TA_settings').surat_aktif, true); assert.deepEqual(baca('dw_TA_broadcasts').map(b => b.id), ['bc1']);
  await mulai('TB', {});
  assert.equal(baca('dw_TB_settings').nama_komunitas, 'B'); assert.ok(baca('dw_TB_settings').surat_aktif !== true, 'setelan tidak tertukar');
  s().setActiveCommunityId('TA');                                   // sebelum server menjawab
  assert.equal(s().settings.surat_aktif, true); assert.equal(s().broadcasts.length, 1);
  await tunggu(60);
  // Server putus: salinan tetap dipakai. Pengumuman dihapus di server: hilang juga di HP.
  server.putus = t => t === 'broadcasts' || t === 'settings'; await mulai('TA', {}); server.putus = () => false;
  assert.equal(s().broadcasts.length, 1); assert.equal(s().settings.surat_aktif, true);
  server.rows.broadcasts = []; server.rows.settings[0].surat_aktif = false; await mulai('TA', {});
  assert.deepEqual(s().broadcasts, []); assert.deepEqual(baca('dw_TA_broadcasts'), []); assert.equal(s().settings.surat_aktif, false);
  assert.deepEqual(server.tulis, [], 'menyimpan di HP tidak mengirim apa pun ke server');

  // ── Daftar warga gagal dimuat: impor menolak, tidak menulis ──
  server.putus = t => t === 'warga';
  localStorage.setItem('dw_TA_warga', JSON.stringify([{ id: 'a1', nama: 'Saya', hp: 'saya', tenant_id: 'TA' }]));
  await mulai('TA', {});
  assert.equal(s().wargaBelumLengkap, true);
  const impor = await s().importWarga([{ nama: 'Tetangga', username: 'tetangga', no_hp: '628' }]);
  assert.equal(impor.success, false);
  server.putus = () => false;
  assert.deepEqual(server.tulis, [], 'tidak ada satu pun tulisan ke server');
  s()._unsubscribeRealtime();
} finally { await vite.close(); }
catat('OK test-kecepatan-muat');
process.exit(0);
