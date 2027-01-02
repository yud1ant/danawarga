// Panduan tampilan (CLAUDE.md) harus cocok dengan nilai di index.css, dan halaman patokan memakainya.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const baca = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const ada = new Set([...baca('src/index.css').matchAll(/^\s*(--dw-[\w-]+):/gm)].map(m => m[1]));
const panduan = new Set([...baca('CLAUDE.md').matchAll(/`(--dw-[\w-]+)`/g)].map(m => m[1]));
assert.deepEqual([...panduan].sort(), [...ada].sort(), 'variabel di panduan dan di index.css harus sama');
assert.match(baca('AGENTS.md'), /CLAUDE\.md/);

for (const f of ['src/pages/LoginPage.css', 'src/components/DaftarHub.css', 'src/components/HalamanDaftar.css', 'src/components/FormWarga.css', 'src/components/FormMulai.css', 'src/components/arisan/FormArisan.css', 'src/components/simpin/SimpinAdmin.css', 'src/components/transaksi/DaftarTransaksi.css', 'src/pages/InvitePage.css', 'src/components/tunggakan/DaftarTunggakan.css', 'src/components/dashboard/Dashboard.css', 'src/pages/IuranWarga.css', 'src/components/simpin/SimpinWarga.css', 'src/components/HalamanForm.css']) {
  const isi = baca(f);
  for (const [, v] of isi.matchAll(/var\((--dw-[\w-]+)/g)) assert.ok(ada.has(v), `${f}: ${v} tidak dikenal`);
  for (const [, px] of isi.matchAll(/font-size: ([\d.]+)px/g)) assert.ok(Number(px) >= 12, `${f}: huruf ${px} terlalu kecil`);
  assert.doesNotMatch(isi, /#(e11d48|be123c|dc2626|b91c1c)\b/i, `${f}: pakai variabel merah`);
}
console.log('OK test-gaya-baku');
