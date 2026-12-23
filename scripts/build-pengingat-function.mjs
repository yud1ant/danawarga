// Membuat supabase/functions/pengingat-tagihan/index.ts (satu berkas, siap ditempel di Supabase)
// dari sumber.js + aturan di src/lib. Pakai --cek untuk memastikan hasilnya masih terbaru.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rolldown } from 'rolldown';

const dir = new URL('../supabase/functions/pengingat-tagihan/', import.meta.url);
const bundle = await rolldown({ input: fileURLToPath(new URL('sumber.js', dir)), external: /^npm:/, logLevel: 'silent' });
const { output } = await bundle.generate({ format: 'esm', minify: false });
const code = '// @ts-nocheck\n// DIBUAT OTOMATIS oleh scripts/build-pengingat-function.mjs. Jangan diedit langsung.\n'
  + output[0].code.replace(/^\/\/#(end)?region.*\n/gm, '');
const target = new URL('index.ts', dir);
if (process.argv.includes('--cek')) {
  const lama = readFileSync(target, 'utf8').replace(/\r\n/g, '\n');
  if (lama !== code) { console.error('index.ts sudah usang: jalankan node scripts/build-pengingat-function.mjs'); process.exit(1); }
  console.log('index.ts masih terbaru');
} else {
  writeFileSync(target, code);
  console.log(`index.ts dibuat (${code.split('\n').length} baris)`);
}
