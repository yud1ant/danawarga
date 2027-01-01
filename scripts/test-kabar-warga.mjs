// Kabar ke warga: terkirim hanya sesudah server memastikan, tanpa nominal, dan kegagalan tidak merusak apa pun.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const asli = readFileSync('src/lib/kabarWarga.js', 'utf8').replace(/^import .*$/gm, '');
const { KABAR_WARGA, kabariWarga } = await import('data:text/javascript,' + encodeURIComponent('const supabase=null,sendPushBroadcast=null;' + asli));
const data = { tenantId: 'T1', wargaId: 'w1', id: 'x1' };
const coba = async (jenis, statusnya, d = data, gagal = false) => {
  const kirim = [], baca = [];
  const ok = await kabariWarga(jenis, d, { tunggu: async () => {}, kirim: async p => { if (gagal) throw new Error('mati'); kirim.push(p); }, baca: async (...a) => { baca.push(a); const s = statusnya[Math.min(baca.length, statusnya.length) - 1]; if (s instanceof Error) throw s; return s; } });
  return { ok, kirim, baca };
};
let n = 0; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };
for (const [jenis, k] of Object.entries(KABAR_WARGA)) {
  const r = await coba(jenis, [k.status]);
  eq(r.ok, true, jenis); eq(r.kirim.length, 1, jenis);
  eq([r.kirim[0].tenant_id, r.kirim[0].target_mode, r.kirim[0].user_ids, r.kirim[0].type], ['T1', 'user_ids', ['w1'], jenis], jenis);
  eq(/Rp|\d/.test(k.title + k.body), false, `${jenis} tanpa nominal`);
  eq(/^\/(?![/\\])/.test(k.url), true, `${jenis} halaman aplikasi`);
  if (k.tabel) {
    eq((await coba(jenis, ['PENDING', new Error('putus'), k.status])).ok, true, `${jenis} menunggu server`);
    const t = await coba(jenis, ['PENDING']); eq([t.ok, t.kirim.length, t.baca.length], [false, 0, 5], `${jenis} tidak tersimpan`);
  }
}
eq((await coba('transfer_dicatat', ['DIPROSES'], data, true)).ok, false, 'gagal kirim tidak melempar');
eq((await coba('transfer_dicatat', [], { ...data, wargaId: null })).kirim.length, 0, 'tanpa warga');
eq((await coba('ngawur', [])).kirim.length, 0, 'jenis tak dikenal');
const trx = readFileSync('src/pages/TransaksiPage.jsx', 'utf8');
eq(/if \(bukti\.teks \|\| bukti\.alasan === 'mati'\) kabariWarga\('transfer_dicatat'/.test(trx), true, 'transfer dicatat menunggu bukti server');
const logo = readFileSync('public/logo.webp');
eq(logo.readUInt32LE(4) + 8, logo.length, 'logo notifikasi utuh');
console.log(`test-kabar-warga: ${n} lulus`);
