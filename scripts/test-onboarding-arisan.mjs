// Alur awal komunitas jenis Arisan: baca nama tempelan, saran nama yang sama, link undangan, dan pendaftaran ringkas.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';

process.env.VITE_SUPABASE_URL ||= 'http://127.0.0.1:9';
process.env.VITE_SUPABASE_ANON_KEY ||= 'palsu';
globalThis.window = { location: { origin: 'https://contoh.test' }, addEventListener() {}, dispatchEvent() {} };
const vite = await createServer({
  configFile: false, cacheDir: 'node_modules/.vite-test-onboarding-arisan', optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', css: { postcss: { plugins: [] } },
});
try {
  const { pecahNama, mirip, namaMirip } = await vite.ssrLoadModule('/src/lib/namaPeserta.js');
  assert.deepEqual(pecahNama('1. Bu Ani\r\n2) *Bu Tuti* ✅\n\n- Bu Wati 🙏\n• Hj. Siti Aminah\n10 Rina').nama, ['Bu Ani', 'Bu Tuti', 'Bu Wati', 'Hj. Siti Aminah', 'Rina']);
  assert.deepEqual(pecahNama('Ani, Tuti, Wati').nama, ['Ani', 'Tuti', 'Wati']);
  assert.deepEqual(pecahNama('Ani, S.Pd\nTuti').nama, ['Ani, S.Pd', 'Tuti'], 'gelar tidak dipecah bila satu baris satu nama');
  assert.deepEqual(pecahNama('Bu Ani\nbu  ani\nTuti'), { nama: ['Bu Ani', 'Tuti'], dobel: ['bu ani'] });
  assert.deepEqual(pecahNama(' \n12.\n---\n🙏').nama, []);
  assert.deepEqual(pecahNama('Siti (RT 3)\nBu Ani 2').nama, ['Siti (RT 3)', 'Bu Ani 2'], 'pembeda nama tetap');
  for (const [a, b] of [['Bu Ani', 'Ani Suryani'], ['Hj. Siti', 'Siti Aminah'], ['Ani Suriani', 'ani suryani'], ['Bu Ani', 'ANI']]) assert.ok(mirip(a, b), `${a} ~ ${b}`);
  for (const [a, b] of [['Bu Ani', 'Bu Ana'], ['Bu Ani', 'Bu Tuti'], ['Ani Suryani', 'Ani Wijaya'], ['', 'Ani']]) assert.ok(!mirip(a, b), `${a} !~ ${b}`);
  assert.deepEqual(namaMirip('Ani', [{ nama: 'Ani Suryani' }, { nama: 'Tuti' }, { nama: 'Bu Ani' }, { nama: 'Ani' }]).map(w => w.nama), ['Ani', 'Ani Suryani', 'Bu Ani']);

  const { undanganArisan } = await vite.ssrLoadModule('/src/lib/inviteLink.js');
  assert.deepEqual(undanganArisan({ user: { nama: 'Bu Sri', warga_id: 'w1' }, tenantId: 'KA', arisan: { id: 'AR-1', nama: 'PKK Melati' } }), {
    url: 'https://contoh.test/join?tenant=KA&ref=w1&arisan=AR-1',
    pesan: 'Anda diundang oleh *Bu Sri* untuk bergabung dalam grup arisan *PKK Melati*.\nhttps://contoh.test/join?tenant=KA&ref=w1&arisan=AR-1',
  });

  const { arahSesudahLogin } = await vite.ssrLoadModule('/src/lib/tujuanLogin.js');
  assert.deepEqual(arahSesudahLogin({ tujuan: '/join?tenant=KA&ref=w1&arisan=AR-1' }), { to: '/join?tenant=KA&ref=w1&arisan=AR-1' });
  assert.deepEqual(arahSesudahLogin(undefined), { to: '/hub', state: undefined });
  for (const t of ['/join', '//jahat.test/join?x', 'https://jahat.test/join?x=1', '/joinx?a=1']) assert.equal(arahSesudahLogin({ tujuan: t }).to, '/hub', t);

  // Harus sama dengan danawarga_private.arisan_sudah_dikocok (SQL 69).
  const { arisanSudahDikocok } = await vite.ssrLoadModule('/src/lib/arisanLama.js');
  for (const [h, hasil, lain] of [[[], false], [[{ source: 'buku_lama' }], false], [[{ source: 'manual_offline', payout_paid: 0 }], false], [[{ source: 'buku_lama', payout_paid: 1000 }], true],
    [[{ source: 'draw' }], true], [[{}], true], [[{ round_no: 1 }], false, { current_round: 2 }], [[], true, { status: 'CLOSED' }]]) {
    assert.equal(arisanSudahDikocok({ history: h, current_round: 1, ...lain }), hasil, JSON.stringify([h, lain]));
  }

  // Isi kartu mengikuti jawaban. Data tiruan, tanpa server.
  const simpanan = new Map();
  globalThis.localStorage = { getItem: k => simpanan.get(k) ?? null, setItem: (k, v) => simpanan.set(k, String(v)), removeItem: k => simpanan.delete(k) };
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { MemoryRouter } = await import('react-router-dom');
  const { default: useAppStore } = await vite.ssrLoadModule('/src/store/appStore.js');
  const { writeOnboardingFlags } = await vite.ssrLoadModule('/src/lib/onboardingFlags.js');
  const { default: OnboardingCard } = await vite.ssrLoadModule('/src/components/OnboardingCard.jsx');
  let no = 0;
  const kartuDengan = (flags, orang, history = [], target = 0) => {
    const id = `T${no += 1}`;
    writeOnboardingFlags(id, flags);
    const arisans = orang ? [{ id: 'AR-1', nama: 'Melati', nominal: 50000, tgl_kocok: '10', status: 'ACTIVE', current_round: 1, history, participants: Array.from({ length: orang }, (_, i) => ({ warga_id: `w${i}`, status: 'ACCEPTED', slots: 1 })) }] : [];
    Object.assign(useAppStore.getInitialState(), { activeCommunityId: id, communityLoadedId: id, arisans, txns: [], wargaList: [], funds: [], settings: { jenis_komunitas: 'Arisan', arisan_aktif: true, iuran_aktif: false, jenis_iuran: target ? [{ arisan_id: 'AR-1', jumlah_peserta: { n: target, putaran: 1 } }] : [] } });
    return renderToStaticMarkup(createElement(MemoryRouter, null, createElement(OnboardingCard)));
  };
  for (const [ket, isi, ada, tidakAda] of [
    ['belum dijawab', kartuDengan({}, 0), ['baru mulai atau sudah berjalan?', '>Baru mulai<', '>Sudah berjalan<', '0 dari 5'], ['Isi arisannya']],
    ['baru', kartuDengan({ arisanMulai: 'baru' }, 0), ['Arisannya apa?', '1 dari 4'], []],
    ['baru, 2 orang', kartuDengan({ arisanMulai: 'baru' }, 2), ['Pesertanya sudah semua?', '>Sudah semua<', '>Tambah lagi<', 'Undang lewat WA'], []],
    ['baru, lengkap', kartuDengan({ arisanMulai: 'baru', arisanPeserta: true }, 2), ['Catat setoran pertama', '3 dari 4'], ['pernah dapat']],
    ['berjalan, lengkap', kartuDengan({ arisanMulai: 'lama', arisanPeserta: true }, 2), ['Siapa yang sudah pernah dapat?', 'Tandai namanya', '3 dari 5'], ['>Belum ada<']],
    ['berjalan, sudah ditandai', kartuDengan({ arisanMulai: 'lama', arisanPeserta: true, arisanDapat: 'ada' }, 3, [{ id: 'L', winner_id: 'w0', round_no: 1, source: 'buku_lama' }]), ['sudah terkumpul untuk kocokan berikutnya', '4 dari 5'], []],
    ['berjalan, baru 12 dari 20', kartuDengan({ arisanMulai: 'lama' }, 12, [], 20), ['12 dari 20 orang sudah diisi', 'tidak perlu daftar dulu', 'Catat setoran dulu', 'Undang lewat WA'], ['>Sudah semua<']],
    ['berjalan, lengkap 20', kartuDengan({ arisanMulai: 'lama' }, 20, [], 20), ['Siapa yang sudah pernah dapat?', 'Semua dihitung 1 slot', 'Ada yang ikut 2 slot? Atur di sini'], ['Pesertanya sudah semua?']],
    ['grup lama', kartuDengan({}, 2), ['Sudah ada yang pernah dapat?', '>Belum ada<', '2 dari 4'], ['baru mulai atau']],
  ]) {
    for (const t of ada) assert.ok(isi.includes(t), `${ket}: harus ada "${t}"`);
    for (const t of tidakAda) assert.ok(!isi.includes(t), `${ket}: tidak boleh ada "${t}"`);
  }

  // Jumlah orang dikunci hanya pada putaran saat angkanya diisi.
  const { jumlahOrang, pesanPenuh } = await vite.ssrLoadModule('/src/lib/arisanView.js');
  const setelan = { jenis_iuran: [{ arisan_id: 'AR-1', jumlah_peserta: { n: 2, putaran: 1 } }] };
  const grup = { id: 'AR-1', current_round: 1, participants: [{ warga_id: 'a', status: 'ACCEPTED' }, { warga_id: 'b', status: 'ACCEPTED' }, { warga_id: 'c', status: 'INVITED' }] };
  assert.equal(jumlahOrang(setelan, grup), 2);
  assert.equal(jumlahOrang(setelan, { ...grup, current_round: 2 }), 0, 'putaran baru tidak terkunci');
  assert.equal(jumlahOrang({}, grup), 0);
  assert.equal(pesanPenuh(setelan, grup, ['a']), '', 'yang sudah ikut tetap boleh');
  assert.match(pesanPenuh(setelan, grup, ['c']), /diisi 2 orang/);
  assert.equal(pesanPenuh(setelan, { ...grup, id: 'AR-9' }, ['c']), '');

  // Lewat store: peserta ke-3 ditolak, angka yang diubah tidak ikut masuk ke baris arisan.
  useAppStore.setState({ activeCommunityId: 'T-kunci', settings: setelan, arisans: [{ ...grup, tenant_id: 'T-kunci', nama: 'M', nominal: 1000, history: [] }], setSettings: fn => useAppStore.setState({ settings: fn(useAppStore.getState().settings) }), setToast: () => {} });
  assert.equal((await useAppStore.getState().tambahPesertaArisan('AR-1', ['d'])).ok, false);
  useAppStore.getState().updateArisan('AR-1', { jumlah_peserta: 3 });
  assert.equal(jumlahOrang(useAppStore.getState().settings, useAppStore.getState().arisans[0]), 3);
  assert.ok(!('jumlah_peserta' in useAppStore.getState().arisans[0]), 'jangan dikirim ke tabel arisan');

  // Bulan kocokan berikutnya untuk arisan yang sudah berjalan.
  const { bulanKocokBerikut } = await vite.ssrLoadModule('/src/lib/arisanView.js');
  for (const [hari, tgl, hasil] of [['2026-12-31', 10, '2027-01'], ['2026-12-10', 10, '2026-12'], ['2026-12-05', 10, '2026-12'], ['2026-06-20', NaN, '2026-06']]) assert.equal(bulanKocokBerikut(hari, tgl), hasil, `${hari} tgl ${tgl}`);
} finally { await vite.close(); }

const kartu = readFileSync('src/components/OnboardingCard.jsx', 'utf8');
assert.match(kartu, /jenis_komunitas === 'Arisan' && arOn && !iuranOn && !flags\.arisanLengkap/, 'arisan yang memakai iuran tetap memakai kartu biasa');
assert.match(kartu, /mulai \|\| !grup \?/, 'grup lama tidak ditanya baru mulai atau sudah berjalan');
assert.match(kartu, /mulai === 'baru' && !dapat \? \[\]/, 'arisan baru tidak ditanya siapa yang sudah dapat');
assert.match(kartu, /cukup && \(!mulai \|\| !!flags\.arisanPeserta/, 'kartu menunggu jawaban peserta sudah semua');
// Layar baru tidak boleh menulis uang.
for (const f of ['src/components/arisan/MulaiArisan.jsx', 'src/components/PermintaanGabung.jsx', 'src/components/arisan/UndanganArisan.jsx', 'src/lib/gabungArisan.js']) {
  assert.doesNotMatch(readFileSync(f, 'utf8'), /addTxn|setFunds|post_(financial|balance)_transaction|saldo:/, f);
}
console.log('OK test-onboarding-arisan');
