// Halaman Setting: simpan menunggu server (07) dan pindah halaman ditanya dulu (08).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dengarkanKembali, lewatPenjaga, pasangPenjaga } from '../src/lib/penjagaPerubahan.js';

// Riwayat browser tiruan: go() memicu popstate seperti browser.
const buatWindow = (daftar, posisi) => {
  const pendengar = [];
  const win = {
    entri: daftar.map((pathname, idx) => ({ pathname, state: { idx } })), posisi, sampaiRouter: 0,
    addEventListener: (_, fn) => pendengar.push(fn),
  };
  win.location = { get pathname() { return win.entri[win.posisi].pathname; }, get href() { return win.entri[win.posisi].pathname; } };
  win.history = {
    get state() { return win.entri[win.posisi].state; },
    go: n => {
      win.posisi += n;
      let berhenti = false;
      [...pendengar].forEach(fn => { if (!berhenti) fn({ stopImmediatePropagation: () => { berhenti = true; } }); });
    },
    back: () => win.history.go(-1),
    pushState: (state, _, pathname) => { win.entri.splice(win.posisi + 1); win.entri.push({ pathname, state }); win.posisi += 1; },
  };
  return win;
};
const siapkan = () => {
  const win = buatWindow(['/hub', '/home', '/settings'], 2);
  // Sama seperti di aplikasi: pendengar kita lebih dulu, lalu router, baru halaman Setting dibuka.
  dengarkanKembali(win);
  win.addEventListener('popstate', () => { win.sampaiRouter += 1; });
  const jalan = [];
  const nav = { push: to => jalan.push(to), replace: to => jalan.push(['ganti', to]) };
  const asli = { ...nav };
  const tanya = [];
  const lepas = pasangPenjaga(nav, lanjut => tanya.push(lanjut), win);
  return { win, jalan, nav, asli, tanya, lepas };
};

{ // menu bawah ditahan, lalu diteruskan tepat sekali
  const s = siapkan();
  s.nav.push({ pathname: '/transaksi' });
  s.nav.replace('/arisan?x=1');
  assert.equal(s.jalan.length, 0);
  assert.equal(s.tanya.length, 2);
  s.nav.push('/settings?tab=iuran');
  assert.deepEqual(s.jalan, ['/settings?tab=iuran'], 'halaman yang sama tidak ditanya');
  s.tanya[0]();
  assert.deepEqual(s.jalan[1], { pathname: '/transaksi' });
  assert.equal(s.nav.push, s.asli.push, 'penjaga dilepas');
}
{ // ganti mode/keluar akun: tindakannya tidak jalan sebelum dijawab
  const s = siapkan();
  let mode = 'admin';
  lewatPenjaga(() => { mode = 'warga'; });
  assert.equal(mode, 'admin');
  s.tanya[0]();
  assert.equal(mode, 'warga');
  lewatPenjaga(() => { mode = 'bebas'; });
  assert.equal(mode, 'bebas');
}
{ // tombol Kembali: alamat tetap di Setting, router tidak ikut pindah
  const s = siapkan();
  s.win.history.back();
  assert.equal(s.win.location.pathname, '/settings');
  assert.equal(s.win.sampaiRouter, 0);
  assert.equal(s.tanya.length, 1);
  s.win.history.back(); // ditekan lagi
  assert.equal(s.win.location.pathname, '/settings');
  s.tanya[0]();
  assert.equal(s.win.location.pathname, '/home');
  assert.equal(s.win.sampaiRouter, 1);
}
{ // dilepas (sudah disimpan): semuanya normal lagi
  const s = siapkan();
  s.lepas(); s.lepas();
  s.nav.push('/home');
  s.win.history.back();
  assert.equal(s.tanya.length, 0);
  assert.deepEqual(s.jalan, ['/home']);
  assert.equal(s.win.sampaiRouter, 1);
}

const baca = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const store = baca('src/store/appStore.js');
const simpan = store.slice(store.indexOf('  simpanPengaturan: async'), store.indexOf('  pasangSettingsLokal: ('));
assert.ok(simpan.indexOf('sync.settingsPatch(') < simpan.indexOf('pasangSettingsLokal('), 'server dulu, baru HP');
assert.ok(simpan.indexOf('sync.funds(') < simpan.indexOf("ls.s('funds'"), 'dompet: server dulu, baru HP');
assert.match(simpan, /mergeFundSettingsWithoutSaldo\(dompetForm, get\(\)\.funds\)/, 'saldo tidak pernah dari formulir');
const halaman = baca('src/pages/SettingsPage.jsx');
assert.ok(!/setSettings\(|setFunds\(/.test(halaman), 'halaman Setting tidak menyimpan tanpa menunggu server');
assert.match(halaman, /if \(hasil\.success\) \{\n\s+if \(kasBaru\.length\)[^\n]+\n\s+setBaseline\(JSON\.stringify\(\{ \.\.\.JSON\.parse\(draftJson\), myFunds: dompetLengkap \}\)\);/);
assert.ok(!/n\[i\]\[field\]\s*=/.test(halaman), 'isian tidak mengubah objek milik store');
assert.match(halaman, /usePenjagaPerubahan\(isDirty/);
const layout = baca('src/components/layout/AppLayout.jsx');
assert.ok(!/setActiveMode\([^)]*\); navigate\(/.test(layout), 'ganti mode lewat penjaga');
const main = baca('src/main.jsx');
assert.ok(main.indexOf("import './lib/penjagaPerubahan") >= 0 && main.indexOf("import './lib/penjagaPerubahan") < main.indexOf('./App'), 'terdaftar sebelum router');
console.log('Penjaga pengaturan: OK');
