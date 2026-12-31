// Tempel nama tanpa Username dan "Lunas sampai". Jalankan: node scripts/test-lunas-sampai.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
process.env.VITE_SUPABASE_URL ||= 'http://127.0.0.1:9';
process.env.VITE_SUPABASE_ANON_KEY ||= 'palsu';

const simpanan = new Map();
globalThis.localStorage = { getItem: k => simpanan.get(k) ?? null, setItem: (k, v) => simpanan.set(k, String(v)), removeItem: k => simpanan.delete(k) };
globalThis.window = { location: { origin: 'https://contoh.test' }, addEventListener() {}, dispatchEvent() {} };
const vite = await createServer({
  configFile: false, cacheDir: 'node_modules/.vite-test-lunas-sampai', optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', css: { postcss: { plugins: [] } },
});
try {
  const { bacaBulan, geser, lunasTersimpan, pecahTempel, rencanaLunas, wargaDitagih } = await vite.ssrLoadModule('/src/lib/lunasSampai.js');
  const { computeTunggakanIuran } = await vite.ssrLoadModule('/src/lib/tunggakanIuran.js');
  const { getIuranStartMonth } = await vite.ssrLoadModule('/src/utils.js');

  for (const t of ['Desember 2026', 'des 26', 'Des-26', 'Dec-26', '12/2026', '2026-12', '2026-12-31', '31/12/2026', '1-Des-2026']) assert.equal(bacaBulan(t), '2026-12', t);
  for (const t of ['Desember', '', '13/2026', 'lunas', '12', 'Jl. Mawar 26', null]) assert.equal(bacaBulan(t), '', String(t));
  assert.equal(geser('2026-12', 1), '2027-01');
  assert.equal(geser('2027-01', -1), '2026-12');

  const p = pecahTempel('No\tNama\tAlamat\tLunas sampai\r\n1\tPak Budi\tJl. Mawar 1\tDes 2026\r\n2\tBu Sri\t\tMaret 2027\r\n3\tPak Joko\tJl. Mei\tOktober\r\n4\tBu Tuti\tBlok Mei\t');
  assert.deepEqual(p.nama, ['Pak Budi', 'Bu Sri', 'Pak Joko', 'Bu Tuti']);
  assert.deepEqual([...p.lunas], [['pak budi', '2026-12'], ['bu sri', '2027-03']]);
  assert.deepEqual([...p.takTerbaca], ['pak joko'], 'bulan tanpa tahun ditanya, tidak ditebak');
  assert.deepEqual([...pecahTempel('Nama\tLunas sampai\nA\tbelum\nB\t').takTerbaca], ['a'], 'isi kolom Lunas yang tidak terbaca ditanya');
  assert.deepEqual([...pecahTempel('A\tDes 2026\nB\tOktober').takTerbaca], ['b']);
  assert.deepEqual(pecahTempel('1. Pak Budi\n2. Bu Sri').nama, ['Pak Budi', 'Bu Sri']);

  const settings = { iuran_mulai: '2026-12', jenis_iuran: [{ id: 'S', nama: 'Sampah', fund_id: 'F', nominal_default: 50000 }] };
  const orang = (id, x = {}) => ({ id, nama: id, roles: ['warga'], aktif: true, ...x });
  const wargaList = [orang('budi'), orang('sri'), orang('joko'), orang('anak'), orang('baru', { status: 'pending_join' }), orang('pindah', { aktif: false })];
  const familyGroups = [{ admin_id: 'budi', anggota: [{ id: 'budi', status: 'active' }, { id: 'anak', status: 'active' }] }];
  const daftar = wargaDitagih({ wargaList, settings, familyGroups });
  assert.deepEqual(daftar.map(w => w.id), ['budi', 'joko', 'sri'], 'hanya yang ditagih');

  const pakai = (rencana, s = settings) => ({
    settings: rencana.komunitas ? { ...s, iuran_mulai: rencana.komunitas } : s,
    warga: daftar.map(w => ({ ...w, ...rencana.ubah.find(u => u.id === w.id) })),
  });
  const mulai = h => Object.fromEntries(h.warga.map(w => [w.id, getIuranStartMonth(w, h.settings, h.settings.jenis_iuran[0])]));
  const lunas = (umum, beda) => ({ daftar, settings, umum, lunasOf: id => beda[id] ?? umum });

  // Tidak diubah apa-apa: tidak ada yang ditulis.
  let r = rencanaLunas({ ...lunas('2026-11', {}), bolehGeser: true });
  assert.deepEqual([r.komunitas, r.ubah], ['', []]);

  // Semua lunas Desember, Sri sampai Maret: komunitas maju, hanya Sri yang diberi bulan sendiri.
  r = rencanaLunas({ ...lunas('2026-12', { sri: '2027-03' }), bolehGeser: true });
  assert.equal(r.komunitas, '2027-01');
  assert.deepEqual(r.ubah, [{ id: 'sri', iuran: { _mulai: '2027-04' } }]);
  assert.deepEqual([r.sama, r.dimuka, r.belum, r.bukuLama], [2, 1, 0, 0]);
  assert.deepEqual(mulai(pakai(r)), { budi: '2027-01', joko: '2027-01', sri: '2027-04' });

  // Joko belum bayar Desember: komunitas tidak boleh maju, supaya tagihan Joko tidak hilang.
  r = rencanaLunas({ ...lunas('2026-12', { joko: '2026-11' }), bolehGeser: true });
  assert.equal(r.komunitas, '');
  const h = pakai(r);
  assert.deepEqual(mulai(h), { budi: '2027-01', joko: '2026-12', sri: '2027-01' });
  const tunggak = computeTunggakanIuran({ warga: h.warga, settings: h.settings, jenisIuran: settings.jenis_iuran, months: ['2026-12'] });
  assert.deepEqual(tunggak.map(w => [w.id, w.total]), [['joko', 50000]]);

  // Menunggak sebelum mulai komunitas: tetap ditagih dari mulai komunitas, sisanya di buku lama.
  r = rencanaLunas({ ...lunas('2026-12', { joko: '2026-08' }), bolehGeser: true });
  assert.equal(r.bukuLama, 1);
  assert.equal(mulai(pakai(r)).joko, '2026-12');

  // Iuran sudah pernah dibayar: komunitas tidak pernah digeser.
  assert.equal(rencanaLunas(lunas('2026-12', {})).komunitas, '');

  // Dibuka lagi: isian lama terbaca, data iuran lain tidak hilang, dan bisa dikembalikan.
  const sri = { ...daftar[2], iuran: { S: { aktif: true, nominal: 40000 }, _mulai: '2027-04' } };
  assert.deepEqual(lunasTersimpan([sri], settings), { sri: '2027-03' });
  r = rencanaLunas({ daftar: [sri], settings, umum: '2026-11', lunasOf: () => '2026-11' });
  assert.deepEqual(r.ubah, [{ id: 'sri', iuran: { S: { aktif: true, nominal: 40000 } } }]);

  // Layarnya bisa ditampilkan.
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { default: useAppStore } = await vite.ssrLoadModule('/src/store/appStore.js');
  const { LunasSampaiSheet, TempelWargaSheet } = await vite.ssrLoadModule('/src/components/PindahWarga.jsx');
  Object.assign(useAppStore.getInitialState(), { settings, wargaList, familyGroups, txns: [], activeCommunityId: 'T' });
  const layar = renderToStaticMarkup(createElement(LunasSampaiSheet, { awal: { sri: '2027-03' }, perlu: ['joko'] }));
  for (const t of ['Lunas sampai bulan apa?', '3 warga.', '1 bayar di muka', '1 orang belum dipilih bulannya: joko']) assert.ok(layar.includes(t), t);
  const tempel = renderToStaticMarkup(createElement(TempelWargaSheet, { data: [{ nama: 'Pak Budi', lunas: '2026-12-31' }, { nama: 'Wati' }] }));
  for (const t of ['2 nama terbaca', '1 dengan bulan lunas', 'Pak Budi: orangnya sama', 'Jawab dulu yang kuning']) assert.ok(tempel.includes(t), t);

  // Kartu Mulai: pertanyaannya baru muncul sesudah nama warga ada, dan yang sudah menjawab tidak ditanya lagi.
  const { MemoryRouter } = await import('react-router-dom');
  const { default: OnboardingCard } = await vite.ssrLoadModule('/src/components/OnboardingCard.jsx');
  const { writeOnboardingFlags } = await vite.ssrLoadModule('/src/lib/onboardingFlags.js');
  const kartu = (id, flags, warga) => {
    writeOnboardingFlags(id, { asal: 'lama', mulaiTanggal: '2026-12-01', kas: true, tunggakan: 'tidak', ajak: true, sp: 'tidak', arisan: 'tidak', ...flags });
    Object.assign(useAppStore.getInitialState(), { activeCommunityId: id, communityLoadedId: id, wargaList: warga, funds: [], arisans: [], loans: [], settings: { ...settings, jenis_komunitas: 'RT', iuran_aktif: true } });
    return renderToStaticMarkup(createElement(MemoryRouter, null, createElement(OnboardingCard)));
  };
  const TANYA = 'Iurannya sudah lunas sampai bulan apa?';
  assert.ok(kartu('K1', {}, wargaList).includes(TANYA));
  assert.ok(!kartu('K2', {}, [orang('admin')]).includes(TANYA));
  assert.ok(!kartu('K3', { dimuka: 'tidak' }, wargaList).includes(TANYA));
  assert.ok(kartu('K4', { ajak: false }, [orang('admin')]).includes('Atau tempel daftar nama'));

  const kode = readFileSync('src/components/PindahWarga.jsx', 'utf8') + readFileSync('src/lib/lunasSampai.js', 'utf8');
  assert.doesNotMatch(kode, /setFunds|setTxns|addTxn|sync\.(funds|txns|transaksi)|saldo\s*:/, 'tidak menyentuh saldo atau transaksi');
  console.log('OK test-lunas-sampai');
} finally { await vite.close(); }
