// Pencairan arisan selalu menampilkan Tunai/Transfer. Kas & Bank mati: Tunai terpilih. Menyala: wajib dipilih dulu.
import assert from 'node:assert/strict';
import { createServer } from 'vite';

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
  const { metodeAwal } = await vite.ssrLoadModule('/src/lib/kasTunai.js');
  const layar = settings => renderToStaticMarkup(createElement(ArisanCairkan, {
    arisan: { nama: 'Melati' }, saldo: 200000, metodeAwal: metodeAwal(settings), onSubmit() {}, onClose() {},
    baris: [{ key: 'H1', winner_id: 'w1', history_id: 'H1', nama: 'Jenzen', due: 200000, paid: 0, sisa: 200000 }],
  }));
  const tombol = (html, nama) => html.match(new RegExp(`<button[^>]*>${nama}`))[0];
  const mati = layar({});
  assert.match(tombol(mati, 'Tunai'), /aria-pressed="true"/);
  assert.match(tombol(mati, 'Transfer'), /aria-pressed="false"/);
  assert.doesNotMatch(tombol(mati, 'Cairkan'), /disabled/);
  const nyala = layar({ kas_tunai_aktif: true });
  assert.match(tombol(nyala, 'Tunai'), /aria-pressed="false"/);
  assert.match(tombol(nyala, 'Cairkan'), /disabled/);
  console.log('OK test-arisan-cairkan');
} finally {
  await vite.close();
}
