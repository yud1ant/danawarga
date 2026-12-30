// Komunitas yang mendaftar tanggal 1 dini hari harus mulai iuran bulan itu, bukan bulan sebelumnya.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFileSync } from 'node:fs';

const kode = `
  const Asli = Date; const kini = Asli.parse(process.env.KINI);
  globalThis.Date = class extends Asli { constructor(...a) { super(...(a.length ? a : [kini])); } static now() { return kini; } };
  const { createServer } = await import('vite');
  const vite = await createServer({ configFile: false, cacheDir: 'node_modules/.vite-test-bulan-' + process.env.NO, optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' });
  const { INIT_SETTINGS } = await vite.ssrLoadModule('/src/constants.js');
  const { bulanIniStr } = await vite.ssrLoadModule('/src/utils.js');
  console.log(INIT_SETTINGS.iuran_mulai + ' ' + bulanIniStr());
  await vite.close();
`;
const jalankan = promisify(execFile);
const bulan = async (TZ, KINI, NO) => (await jalankan(process.execPath, ['--input-type=module', '-e', kode], { env: { ...process.env, TZ, KINI, NO: String(NO) } })).stdout.trim();
await Promise.all([
  ['Asia/Jakarta', '2026-12-31T23:59:00+07:00', '2026-12'],
  ['Asia/Jakarta', '2027-01-01T00:01:00+07:00', '2027-01'],
  ['Asia/Makassar', '2027-01-01T01:00:00+08:00', '2027-01'],
  ['Asia/Jayapura', '2027-01-01T08:30:00+09:00', '2027-01'],
  ['Asia/Jakarta', '2027-03-01T06:59:00+07:00', '2027-03'],
].map(async ([tz, jam, harap], i) => assert.equal(await bulan(tz, jam, i), `${harap} ${harap}`, `${tz} ${jam}`)));
for (const f of ['src/constants.js', 'src/pages/RegisterPage.jsx', 'src/pages/SettingsPage.jsx']) {
  assert.doesNotMatch(readFileSync(f, 'utf8'), /toISOString\(\)\.slice\(0, 7\)/, `${f} masih memakai jam dunia`);
}
console.log('OK test-bulan-mulai-iuran');
