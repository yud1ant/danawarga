// Tombol Kembali HP (temuan 05): dialog paling atas ditutup dulu, halaman di belakangnya tidak pindah.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dengarkanKembali, pasangDialog, pasangPenjaga } from '../src/lib/penjagaPerubahan.js';

// Riwayat browser tiruan. go() diantre seperti di browser: alamat baru berubah saat antreannya jalan.
const buat = (daftar, posisi) => {
  const pendengar = [];
  const antre = [];
  const win = { entri: daftar.map((pathname, idx) => ({ pathname, state: { idx } })), posisi, router: [], keluarAplikasi: 0 };
  win.addEventListener = (_, fn) => pendengar.push(fn);
  win.location = { get pathname() { return win.entri[win.posisi].pathname; }, get href() { return win.entri[win.posisi].pathname; } };
  win.history = {
    get state() { return win.entri[win.posisi].state; },
    go: n => antre.push(n),
    back: () => antre.push(-1),
    pushState: (state, _, pathname) => { win.entri.splice(win.posisi + 1); win.entri.push({ pathname, state }); win.posisi += 1; },
  };
  win.jalan = () => {
    while (antre.length) {
      const tujuan = win.posisi + antre.shift();
      if (tujuan < 0) { win.keluarAplikasi += 1; continue; }
      if (tujuan >= win.entri.length || tujuan === win.posisi) continue;
      win.posisi = tujuan;
      let berhenti = false;
      pendengar.forEach(fn => { if (!berhenti) fn({ stopImmediatePropagation: () => { berhenti = true; } }); });
    }
  };
  win.kembali = (kali = 1) => { for (let i = 0; i < kali; i += 1) antre.push(-1); win.jalan(); };
  dengarkanKembali(win);
  win.addEventListener('popstate', () => win.router.push(win.location.pathname));
  return win;
};

{ // satu dialog: ditutup, halaman tetap; Kembali berikutnya baru pindah halaman
  const win = buat(['/hub', '/home', '/warga'], 2);
  let tutup = 0;
  const lepas = pasangDialog(() => { tutup += 1; lepas(); }, win);
  win.kembali();
  assert.deepEqual([tutup, win.location.pathname, win.router.length], [1, '/warga', 0]);
  win.kembali();
  assert.deepEqual([tutup, win.router], [1, ['/home']]);
}
{ // dialog bertumpuk: yang terakhir dibuka ditutup lebih dulu
  const win = buat(['/home', '/warga'], 1);
  const urutan = [];
  const a = pasangDialog(() => { urutan.push('bawah'); a(); }, win);
  const b = pasangDialog(() => { urutan.push('atas'); b(); }, win);
  win.kembali(); win.kembali();
  assert.deepEqual(urutan, ['atas', 'bawah']);
  assert.equal(win.location.pathname, '/warga');
}
{ // sedang menyimpan: dialog menolak ditutup, ditekan berkali-kali pun halaman tidak pindah
  const win = buat(['/hub', '/home', '/transaksi'], 2);
  let ditekan = 0;
  const lepas = pasangDialog(() => { ditekan += 1; }, win);
  win.kembali(); win.kembali(2);
  assert.ok(ditekan >= 2);
  assert.deepEqual([win.location.pathname, win.router.length], ['/transaksi', 0]);
  lepas();
}
{ // halaman pertama (aplikasi baru dibuka): dialog tertutup, aplikasi tidak ikut tertutup
  const win = buat(['/home'], 0);
  let tutup = 0;
  const lepas = pasangDialog(() => { tutup += 1; lepas(); }, win);
  win.kembali();
  assert.deepEqual([tutup, win.keluarAplikasi, win.router.length], [1, 0, 0]);
  // lanjut ke halaman lain: Kembali sekali langsung ke halaman pertama, bukan ke salinannya
  win.history.pushState({ idx: 2 }, '', '/warga');
  win.kembali();
  assert.equal(win.posisi, 0);
  assert.deepEqual(win.router, ['/home']);
}
{ // dialog yang menutup sambil mundur sendiri (Danaku dari Home): mundur tepat satu halaman
  const win = buat(['/hub', '/home', '/keuangan'], 2);
  const lepas = pasangDialog(() => { lepas(); win.history.back(); }, win);
  win.kembali();
  assert.deepEqual([win.location.pathname, win.router], ['/home', ['/home']]);
}
{ // halaman Setting dengan perubahan: dialog dulu, baru pertanyaan simpan
  const win = buat(['/home', '/settings'], 1);
  const tanya = [];
  const lepasPenjaga = pasangPenjaga({ push() {}, replace() {} }, lanjut => tanya.push(lanjut), win);
  let tutup = 0;
  const lepas = pasangDialog(() => { tutup += 1; lepas(); }, win);
  win.kembali();
  assert.deepEqual([tutup, tanya.length, win.location.pathname], [1, 0, '/settings']);
  win.kembali();
  assert.deepEqual([tanya.length, win.location.pathname], [1, '/settings']);
  tanya[0](); win.jalan();
  assert.equal(win.location.pathname, '/home');
  lepasPenjaga();
}

// Setiap dialog di aplikasi warga harus ikut aturan ini, termasuk dialog yang dibuat nanti.
const baca = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const berkas = (dir) => readdirSync(new URL(`../${dir}`, import.meta.url), { withFileTypes: true })
  .flatMap(d => d.isDirectory() ? berkas(`${dir}/${d.name}`) : [`${dir}/${d.name}`])
  .filter(f => f.endsWith('.jsx') && !/NB110097PW411|\/sinoman\/|\/superadmin\//.test(f));
// Bukan dialog: tombol mengambang, pemberitahuan, layar tunggu, dan gerbang yang memang tidak boleh ditutup.
const BUKAN = { 'CatatFab.jsx': 1, 'ForceUpdateGate.jsx': 1, 'IdentityGate.jsx': 1, 'PwaUpdatePrompt.jsx': 1, 'HubPage.jsx': 1, 'FamilyPage.jsx': 1, 'AppLayout.jsx': 4 };
for (const f of [...berkas('src/pages'), ...berkas('src/components')]) {
  const isi = baca(f);
  const lapisan = (isi.match(/position: 'fixed'|className="modal-bg|className="amp-page|className="apg-sheet-bg|className="ar-lembar|className="dw-menu-bg|className="dw-photo/g) || []).length;
  const terpasang = (isi.match(/<KembaliTutup(Form)?\b|useKembaliMenutup\(/g) || []).length;
  const perlu = lapisan - (BUKAN[f.split('/').pop()] || 0);
  assert.ok(terpasang >= perlu, `${f}: ${lapisan} lapisan, ${terpasang} terpasang`);
}
const modal = baca('src/components/Modal.jsx');
assert.match(modal, /data-sibuk=\{menyimpan\}[^\n]*\n\s+<KembaliTutupForm key=\{modal\.type/);
for (const [f, tanda] of [['WargaForm', 'menyimpan'], ['BayarTransferForm', 'loading'], ['BalanceTransactionForm', 'submitting'], ['FundTransferForm', 'submitting'], ['AdminMultiPaymentPage', 'busy'], ['AdminPengeluaranPage', 'busy']]) {
  assert.ok(baca(`src/components/${f}.jsx`).includes(`data-sibuk={${tanda}}`), `${f} ditahan selama menyimpan`);
}
console.log('Tombol Kembali dan dialog: OK');
