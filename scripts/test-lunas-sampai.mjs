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
  const { bacaBulan, geser, isianTersimpan, kunciLepas, pecahTempel, rencanaLunas, totalTunggak, wargaDitagih } = await vite.ssrLoadModule('/src/lib/lunasSampai.js');
  const { computeTunggakanIuran } = await vite.ssrLoadModule('/src/lib/tunggakanIuran.js');
  const { getBulanAwalTagihan, getIuranStartMonth, isIuranMonthBilled } = await vite.ssrLoadModule('/src/utils.js');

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
  const lunas = (umum, beda) => ({ daftar, settings, familyGroups, umum, lunasOf: id => beda[id] ?? umum });

  // Tidak diubah apa-apa: tidak ada yang ditulis.
  let r = rencanaLunas({ ...lunas('2026-11', {}), bolehGeser: true });
  assert.deepEqual([r.komunitas, r.ubah], ['', []]);

  // Semua lunas Desember, Sri sampai Maret: komunitas maju, hanya Sri yang diberi bulan sendiri.
  r = rencanaLunas({ ...lunas('2026-12', { sri: '2027-03' }), bolehGeser: true });
  assert.equal(r.komunitas, '2027-01');
  assert.deepEqual(r.ubah, [{ id: 'sri', iuran: { _mulai: '2027-04' } }]);
  assert.deepEqual(mulai(pakai(r)), { budi: '2027-01', joko: '2027-01', sri: '2027-04' });

  // Tunggakan yang terlihat di halaman Tunggakan, dari bulan paling awal sampai Januari 2027.
  const S = settings.jenis_iuran[0];
  const bulan = ['2027-01', '2026-12', '2026-11', '2026-10', '2026-09', '2026-08', '2026-07'];
  const tagihan = (h, txns = []) => Object.fromEntries(computeTunggakanIuran({
    warga: h.warga, settings: h.settings, jenisIuran: h.settings.jenis_iuran, txns, months: bulan.filter(m => m >= getBulanAwalTagihan(h.settings, h.warga)),
  }).map(w => [w.id, w.tPerJenis.flatMap(j => j.tunggakan)]));

  // Joko belum bayar Desember, yang lain lunas: komunitas maju ke Januari dan Desember milik Joko tidak hilang.
  r = rencanaLunas({ ...lunas('2026-12', { joko: '2026-11' }), bolehGeser: true });
  assert.equal(r.komunitas, '2027-01');
  assert.deepEqual(r.ubah, [{ id: 'joko', iuran: { S: { lama: ['2026-12'] } } }]);
  assert.deepEqual(tagihan(pakai(r)), { joko: ['2027-01', '2026-12'], budi: ['2027-01'], sri: ['2027-01'] });

  // Menunggak sebelum mulai komunitas, bolong-bolong: Oktober ternyata sudah dibayar.
  const lepas = new Set([kunciLepas('joko', 'S', '2026-10')]);
  r = rencanaLunas({ ...lunas('2026-12', { joko: '2026-08' }), lepas, bolehGeser: true });
  assert.equal(totalTunggak(r.rincian.get('joko')), 150000);
  assert.equal(totalTunggak(r.rincian.get('budi')), 0);
  let h = pakai(r);
  assert.deepEqual(tagihan(h).joko, ['2027-01', '2026-12', '2026-11', '2026-09']);
  assert.deepEqual(tagihan(h).budi, ['2027-01'], 'warga lain tidak ikut tertagih');
  assert.equal(getIuranStartMonth({ id: 'menyusul' }, h.settings, S), '2027-01', 'warga baru tidak ditagih bulan lama');
  assert.equal(isIuranMonthBilled({ id: 'menyusul' }, h.settings, '2026-09', S), false);

  // Dibayar: bulannya hilang dari tunggakan, yang lain tetap.
  assert.deepEqual(tagihan(h, [{ jenis_txn: 'IURAN', dana: 'F', warga_id: 'joko', bulan: '2026-09', jumlah: 50000 }]).joko, ['2027-01', '2026-12', '2026-11']);

  // Bulan yang sama bisa dibayar di form setoran, dan bulan yang sudah lunas tidak ditawarkan.
  const { adminIuranMonths, buildAdminIuranItems } = await vite.ssrLoadModule('/src/lib/adminMultiPayment.js');
  const item = (id, x = h) => buildAdminIuranItems({ warga: x.warga.find(w => w.id === id), settings: x.settings, wargaList: x.warga, familyGroups, months: adminIuranMonths(getBulanAwalTagihan(x.settings, x.warga), new Date(2026, 11, 31)) })[0];
  assert.deepEqual(item('joko').unpaid.filter(m => m <= '2027-01').sort(), ['2026-09', '2026-11', '2026-12', '2027-01']);
  assert.equal(item('budi').unpaid.filter(m => m < '2027-01').length, 0);

  // Dibuka lagi tanpa mengubah apa pun: tidak ada yang ditulis ulang.
  const ulang = (x, beda = {}) => {
    const t = isianTersimpan({ daftar: x.warga, settings: x.settings, familyGroups });
    const isi = { ...t.lunas, ...beda };
    return rencanaLunas({ daftar: x.warga, settings: x.settings, familyGroups, umum: geser(x.settings.iuran_mulai, -1), lunasOf: id => isi[id] ?? geser(x.settings.iuran_mulai, -1), lepas: new Set(t.lepas), utuh: id => isi[id] === t.lunas[id] && !!isi[id] });
  };
  assert.deepEqual(isianTersimpan({ daftar: h.warga, settings: h.settings, familyGroups }), { lunas: { joko: '2026-08' }, lepas: ['joko|S|2026-10'] });
  assert.deepEqual([ulang(h).komunitas, ulang(h).ubah], ['', []]);
  // Dikembalikan menjadi lunas: penandanya hilang bersih.
  assert.deepEqual(ulang(h, { joko: '2026-12' }).ubah, [{ id: 'joko', iuran: {} }]);

  // Iuran sudah pernah dibayar: komunitas tidak digeser, tunggakan tetap bisa diisi per warga.
  r = rencanaLunas(lunas('2026-12', { joko: '2026-10' }));
  assert.equal(r.komunitas, '');
  h = pakai(r);
  assert.deepEqual(tagihan(h).joko, ['2027-01', '2026-12', '2026-11']);
  assert.deepEqual(tagihan(h).budi, ['2027-01']);
  assert.equal(totalTunggak(r.rincian.get('joko')), 100000, 'Desember lewat tagihan biasa ikut dihitung');

  // Hampir semua belum bayar dua bulan terakhir: cukup satu jawaban, dan yang lunas sampai batas buku diubah sendiri.
  r = rencanaLunas({ ...lunas('2026-09', { sri: '2026-11' }), bolehGeser: true });
  assert.equal(r.komunitas, '');
  assert.deepEqual(r.ubah.map(u => [u.id, u.iuran.S.lama]), [['budi', ['2026-10', '2026-11']], ['joko', ['2026-10', '2026-11']]]);
  assert.deepEqual(['budi', 'joko', 'sri'].map(id => totalTunggak(r.rincian.get(id))), [100000, 100000, 0]);

  // Pindah di tengah Desember: yang sudah bayar Desember di buku tidak ditagih lagi, yang lain tetap ditagih Desember.
  r = rencanaLunas({ ...lunas('2026-11', { budi: '2026-12' }), bolehGeser: true });
  assert.deepEqual([r.komunitas, r.ubah], ['', [{ id: 'budi', iuran: { _mulai: '2027-01' } }]]);
  assert.deepEqual(mulai(pakai(r)), { budi: '2027-01', joko: '2026-12', sri: '2026-12' });

  // Dua jenis iuran, hanya menunggak satu. Data iuran lain tidak hilang, dan mundurnya dibatasi 24 bulan.
  const dua = { ...settings, jenis_iuran: [S, { id: 'K', nama: 'Keamanan', fund_id: 'G', nominal_default: 20000 }] };
  const wati = orang('wati', { iuran: { S: { aktif: true, nominal: 40000 } } });
  r = rencanaLunas({ daftar: [wati], settings: dua, umum: '2026-11', lunasOf: () => '2026-10', lepas: new Set([kunciLepas('wati', 'K', '2026-11')]) });
  assert.deepEqual(r.ubah, [{ id: 'wati', iuran: { S: { aktif: true, nominal: 40000, lama: ['2026-11'] } } }]);
  assert.equal(totalTunggak(r.rincian.get('wati')), 40000);
  r = rencanaLunas({ daftar: [wati], settings, umum: '2026-11', lunasOf: () => '2020-01' });
  assert.deepEqual([r.ubah[0].iuran.S.lama.length, r.ubah[0].iuran.S.lama[0]], [24, '2024-12']);

  // Bayar di muka sekaligus punya tunggakan lama (diatur di Edit warga): bulan mulainya tidak hilang.
  const campur = { settings, warga: [orang('tuti', { iuran: { _mulai: '2027-04', S: { lama: ['2026-10'] } } })] };
  assert.deepEqual(ulang(campur).ubah, []);

  // Layarnya bisa ditampilkan.
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { default: useAppStore } = await vite.ssrLoadModule('/src/store/appStore.js');
  const { LunasSampaiSheet, TempelWargaSheet } = await vite.ssrLoadModule('/src/components/PindahWarga.jsx');
  Object.assign(useAppStore.getInitialState(), { settings, wargaList, familyGroups, txns: [], activeCommunityId: 'T' });
  const layar = renderToStaticMarkup(createElement(LunasSampaiSheet, { awal: { sri: '2027-03' }, perlu: ['joko'] }));
  for (const t of ['Lunas sampai bulan apa?', '3 warga: ', '1 bayar di muka', '1 orang belum dipilih bulannya: joko']) assert.ok(layar.includes(t), t);
  const layar2 = renderToStaticMarkup(createElement(LunasSampaiSheet, { awal: { joko: '2026-09' } }));
  for (const t of ['1 menunggak Rp', '100.000', 'Biarkan di buku lama saja', 'Tekan bulan yang ternyata sudah dibayar']) assert.ok(layar2.includes(t), t);
  const tempel = renderToStaticMarkup(createElement(TempelWargaSheet, { data: [{ nama: 'Pak Budi', lunas: '2026-12-31' }, { nama: 'Wati' }] }));
  for (const t of ['2 nama terbaca', '1 dengan bulan lunas', '<b>Pak Budi</b><span>Orangnya sama', 'Jawab dulu di atas', '1 orang']) assert.ok(tempel.includes(t), t);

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

  // Layar yang menghitung bulan: tunggakan lama tampil di semuanya. Bulan lamanya selalu tahun lalu, jadi tanggal tes tidak memengaruhi.
  const { Outlet, Route, Routes } = await import('react-router-dom');
  const { default: useAuthStore } = await vite.ssrLoadModule('/src/store/authStore.js');
  const { default: TunggakanPage } = await vite.ssrLoadModule('/src/pages/TunggakanPage.jsx');
  const { default: IuranWargaPage } = await vite.ssrLoadModule('/src/pages/IuranWargaPage.jsx');
  const { default: IuranForm } = await vite.ssrLoadModule('/src/components/IuranForm.jsx');
  const { default: TransferPaymentPage } = await vite.ssrLoadModule('/src/pages/TransferPaymentPage.jsx');
  const tahun = new Date().getFullYear();
  const buka = (Halaman, warga) => {
    Object.assign(useAppStore.getInitialState(), { activeCommunityId: 'T', communityLoadedId: 'T', wargaList: warga, familyGroups: [], txns: [], arisans: [], settings: { ...settings, iuran_mulai: `${tahun}-01` } });
    Object.assign(useAuthStore.getInitialState(), { user: { id: 'joko', warga_id: 'joko', nama: 'joko' }, roles: ['admin'] });
    return renderToStaticMarkup(createElement(MemoryRouter, null, createElement(Routes, null,
      createElement(Route, { element: createElement(Outlet, { context: { isAdmin: true, effectiveMode: 'admin' } }) }, createElement(Route, { path: '*', element: createElement(Halaman, { onSubmit() {}, onClose() {}, wargaList: warga, txns: [], settings: useAppStore.getInitialState().settings }) })))));
  };
  const joko = orang('joko', { iuran: { S: { lama: [`${tahun - 1}-11`] } } });
  const bulanLama = new RegExp(`Nov\\w* ${tahun - 1}`);
  const halaman = buka(TunggakanPage, [joko, orang('budi')]);
  assert.equal(halaman.match(new RegExp(bulanLama, 'g')).length, 1, 'hanya Joko');
  assert.ok(halaman.includes('Isi tunggakan dari buku lama'));
  assert.doesNotMatch(buka(TunggakanPage, [orang('joko'), orang('budi')]), bulanLama);
  for (const H of [IuranWargaPage, IuranForm, TransferPaymentPage]) assert.ok(buka(H, [joko]).length > 200, 'layarnya terbuka');

  const kode = readFileSync('src/components/PindahWarga.jsx', 'utf8') + readFileSync('src/lib/lunasSampai.js', 'utf8');
  assert.doesNotMatch(kode, /setFunds|setTxns|addTxn|sync\.(funds|txns|transaksi)|saldo\s*:/, 'tidak menyentuh saldo atau transaksi');
  console.log('OK test-lunas-sampai');
} finally { await vite.close(); }
