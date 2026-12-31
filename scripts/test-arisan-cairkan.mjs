// Pencairan arisan selalu menampilkan Tunai/Transfer, tidak ada yang terpilih sendiri, dan belum bisa dicairkan sebelum dipilih.
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const isi = new Map();
globalThis.localStorage = { getItem: k => isi.get(k) ?? null, setItem: (k, v) => isi.set(k, String(v)), removeItem: k => isi.delete(k) };
process.env.VITE_SUPABASE_URL ||= 'http://127.0.0.1:9';
process.env.VITE_SUPABASE_ANON_KEY ||= 'palsu';
// Bingkai lembar memakai portal yang butuh document, jadi diganti tiruan. Isi formnya tetap yang asli.
const bingkai = {
  name: 'bingkai-tiruan', enforce: 'pre',
  resolveId: id => (id === './ArisanParts' ? '\0bingkai' : null),
  load: id => (id === '\0bingkai' ? 'export const Lembar = ({ children }) => children;' : null),
};
const vite = await createServer({
  plugins: [bingkai],
  configFile: false, cacheDir: 'node_modules/.vite-test-arisan-cairkan', optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', css: { postcss: { plugins: [] } },
});
try {
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { default: ArisanCairkan } = await vite.ssrLoadModule('/src/components/arisan/ArisanCairkan.jsx');
  const html = renderToStaticMarkup(createElement(ArisanCairkan, {
    arisan: { nama: 'Melati' }, saldo: 200000, onSubmit() {}, onClose() {},
    baris: [{ key: 'H1', winner_id: 'w1', history_id: 'H1', nama: 'Jenzen', due: 200000, paid: 0, sisa: 200000 }],
  }));
  const tombol = (isi, nama) => isi.match(new RegExp(`<button[^>]*>${nama}`))[0];
  for (const nama of ['Tunai', 'Transfer']) assert.match(tombol(html, nama), /aria-pressed="false"/);
  assert.match(tombol(html, 'Cairkan'), /disabled/);
  assert.match(html, /pilih dulu/);
  assert.match(html, /Upload foto bukti/);

  const { teksCair } = await vite.ssrLoadModule('/src/lib/linkBukti.js');
  const { default: BuktiCairArisan } = await vite.ssrLoadModule('/src/components/arisan/BuktiCairArisan.jsx');
  const cair = { nama: 'Jenzen', arisan: 'Melati', jumlah: 150000, tanggal: '2026-12-31', metode: 'transfer', sisa: 50000, adaFoto: true, pencatat: 'Bu Sri', komunitas: 'PKK Melati' };
  const teks = teksCair(cair);
  for (const isi of [/Jenzen/, /Transfer/, /150\.000/, /Sisa jatah: .*50\.000/, /PKK Melati/]) assert.match(teks, isi);
  assert.doesNotMatch(teksCair({ ...cair, sisa: 0 }), /Sisa jatah/);
  const hasil = renderToStaticMarkup(createElement(BuktiCairArisan, { cair, nomor: '628123456789', onClose() {} }));
  assert.match(hasil, /Transfer · ada bukti/);
  assert.match(hasil, /Menyiapkan link bukti/);
  console.log('OK test-arisan-cairkan');
} finally {
  await vite.close();
}
