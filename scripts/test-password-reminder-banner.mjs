// Tes logika pop-up pengingat ganti password (PasswordReminderBanner) tanpa browser.
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';

const store = new Map();
globalThis.localStorage = {
  getItem: k => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: k => store.delete(k),
  key: i => Array.from(store.keys())[i] ?? null,
  get length() { return store.size; },
};

const vite = await createServer({
  configFile: false,
  plugins: [react()],
  cacheDir: 'node_modules/.vite-test-reminder',
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
});
try {
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { default: Banner } = await vite.ssrLoadModule('/src/components/PasswordReminderBanner.jsx');
  const { default: useAuthStore } = await vite.ssrLoadModule('/src/store/authStore.js');

  const render = (props, security) => renderToStaticMarkup(createElement(Banner, {
    enabled: true, security, userKey: 'acc1', isPengurus: false, isDemo: false, onChangePassword: () => {}, ...props,
  }));
  let passed = 0;
  const shows = (html, msg) => { assert.ok(html.includes('Saatnya perbarui password Anda'), msg); passed++; };
  const hidden = (html, msg) => { assert.equal(html, '', msg); passed++; };

  hidden(render({ enabled: false }, null), 'saklar mati → tidak tampil');
  hidden(render({ isDemo: true }, null), 'akun demo → tidak tampil');
  hidden(render({ userKey: '' }, null), 'tanpa pengguna → tidak tampil');

  let html = render({}, { perlu_ganti_password: true, alasan: 'default' });
  shows(html, 'password 123456 → tampil');
  assert.ok(html.includes('password bawaan')); passed++;
  assert.ok(!html.includes('Sudah aman'), 'status pasti dari server → tanpa tombol Sudah aman'); passed++;

  hidden(render({}, { perlu_ganti_password: false, alasan: null }), 'sudah aman menurut server → tidak tampil');

  html = render({}, null);
  shows(html, 'status belum diketahui → tampil');
  assert.ok(html.includes('Sudah aman'), 'warga: ada tombol Sudah aman'); passed++;

  html = render({ isPengurus: true }, null);
  assert.ok(!html.includes('Sudah aman'), 'pengurus: tanpa tombol Sudah aman'); passed++;
  assert.ok(html.includes('login lagi'), 'pengurus: petunjuk login ulang'); passed++;
  assert.ok(html.includes('keuangan komunitas'), 'pengurus: kalimat khusus pengurus'); passed++;

  store.set('dw_pw_reminder_ok_acc1', String(Date.now()));
  hidden(render({}, null), 'sudah pilih Sudah aman → tidak tampil (status belum diketahui)');
  shows(render({}, { perlu_ganti_password: true, alasan: 'lemah' }), 'Sudah aman tidak berlaku jika server bilang lemah');
  store.clear();

  store.set('dw_pw_reminder_snooze_acc1', String(Date.now() + 60_000));
  hidden(render({}, { perlu_ganti_password: true, alasan: 'default' }), 'sedang ditunda → tidak tampil');
  store.set('dw_pw_reminder_snooze_acc1', String(Date.now() - 1));
  shows(render({}, { perlu_ganti_password: true, alasan: 'default' }), 'tunda habis → tampil lagi');
  store.clear();

  // markPasswordChanged menyimpan status "aman" di sesi; pop-up membaca status itu.
  store.set('dw_session', JSON.stringify({ isLoggedIn: true, user: { id: 'w1' } }));
  useAuthStore.getState().markPasswordChanged();
  const after = useAuthStore.getState().security;
  assert.equal(after.perlu_ganti_password, false, 'markPasswordChanged mengubah status'); passed++;
  assert.equal(JSON.parse(store.get('dw_session')).security.perlu_ganti_password, false, 'status tersimpan di sesi HP'); passed++;
  hidden(render({ isPengurus: true }, after), 'setelah berhasil ganti password → tidak tampil');

  console.log(`Tes pop-up pengingat password: ${passed} pemeriksaan lulus.`);
} finally {
  await vite.close();
}
