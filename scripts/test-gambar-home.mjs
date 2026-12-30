// Gambar bawaan Home: gambar DANAWARGA selalu ada, ajakan hanya untuk admin yang komunitasnya belum punya foto.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';

const vite = await createServer({
  configFile: false, cacheDir: 'node_modules/.vite-test-gambar-home', optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', css: { postcss: { plugins: [] } },
});
try {
  const { susunGambarHome } = await vite.ssrLoadModule('/src/lib/gambarHome.js');
  const jenis = x => susunGambarHome(x).map(s => (s.ajakan ? 'ajakan' : s.bawaan ? 'tetap' : s.url));
  assert.deepEqual(jenis({}), ['tetap']);
  assert.deepEqual(jenis({ setelanSiap: true }), ['tetap'], 'warga tidak melihat ajakan');
  assert.deepEqual(jenis({ admin: true }), ['tetap'], 'setelan belum termuat: ajakan ditahan');
  assert.deepEqual(jenis({ admin: true, setelanSiap: true }), ['tetap', 'ajakan']);
  for (const admin of [true, false]) assert.deepEqual(jenis({ admin, setelanSiap: true, foto: [{ url: 'a' }, { url: 'b' }] }), ['a', 'b', 'tetap'], 'foto komunitas dulu, gambar tetap ikut');
} finally { await vite.close(); }
// Gambar bawaan tidak boleh ikut tersimpan di setelan komunitas.
assert.doesNotMatch(readFileSync('src/pages/SettingsPage.jsx', 'utf8'), /gambarHome|home-danawarga|home-ubah/);
// Aplikasi tidak boleh menghapus transaksi sendiri: aturan lama "di atas Rp1 miliar dianggap salah ketik" sudah dibuang.
for (const f of ['src/pages/HomePage.jsx', 'src/store/appStore.js']) assert.doesNotMatch(readFileSync(f, 'utf8'), /cleanupErrorTransactions|jumlah > 1_?000_?000_?000/, f);
assert.doesNotMatch(readFileSync('src/pages/HomePage.jsx', 'utf8'), /deleteTxn/);
// Letaknya tepat di bawah sapaan: di atas kartu Mulai, kas masjid, dan kas saja.
const home = readFileSync('src/pages/HomePage.jsx', 'utf8');
const letak = ['Selamat datang,', '{currentSlide.ajakan ?', '<OnboardingCard />', '<KartuKasMasjid ', '>Saldo kas<'].map(x => home.indexOf(x));
assert.ok(letak.every((n, i) => n > 0 && (i === 0 || n > letak[i - 1])), 'urutan kartu Home berubah');
console.log('OK test-gambar-home');
