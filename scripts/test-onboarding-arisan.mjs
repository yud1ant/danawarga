// Alur awal komunitas jenis Arisan: baca nama tempelan, saran nama yang sama, link undangan, dan pendaftaran ringkas.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';

globalThis.window = { location: { origin: 'https://contoh.test' } };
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
} finally { await vite.close(); }

const kartu = readFileSync('src/components/OnboardingCard.jsx', 'utf8');
assert.match(kartu, /jenis_komunitas === 'Arisan' && arOn && !iuranOn && !flags\.arisanLengkap/, 'arisan yang memakai iuran tetap memakai kartu biasa');
// Layar baru tidak boleh menulis uang.
for (const f of ['src/components/arisan/MulaiArisan.jsx', 'src/components/PermintaanGabung.jsx', 'src/components/arisan/UndanganArisan.jsx', 'src/lib/gabungArisan.js']) {
  assert.doesNotMatch(readFileSync(f, 'utf8'), /addTxn|setFunds|post_(financial|balance)_transaction|saldo:/, f);
}
console.log('OK test-onboarding-arisan');
