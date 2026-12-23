// Penolakan kunci tabel uang (SQL 46) harus sampai ke layar, dan error lain tidak ikut tertangkap.
import assert from 'node:assert/strict';
import { bacaPenolakan, fetchDenganPenolakan, EVENT_DITOLAK } from '../src/lib/penolakanServer.js';

const tolakan = { code: '42501', hint: 'kunci_uang', message: 'Belum tersimpan', details: 'loans INSERT tolak:tanpa_kartu' };
assert.deepEqual(bacaPenolakan(tolakan), { pesan: 'Belum tersimpan', tabel: 'loans', tanpaKartu: true });
assert.equal(bacaPenolakan({ ...tolakan, details: 'loans INSERT tolak:pinjaman_orang_lain' }).tanpaKartu, false);
assert.equal(bacaPenolakan({ code: '42501', message: 'row-level security' }), null);
assert.equal(bacaPenolakan(null), null);

const terima = [];
globalThis.window = new EventTarget();
window.addEventListener(EVENT_DITOLAK, e => terima.push(e.detail));
const jawab = (status, body) => { globalThis.fetch = async () => new Response(body, { status }); };

for (const status of [401, 403]) {
  jawab(status, JSON.stringify(tolakan));
  const res = await fetchDenganPenolakan('x');
  assert.deepEqual(await res.json(), tolakan, 'Isi jawaban tetap bisa dibaca pemanggil');
}
assert.equal(terima.length, 2);
jawab(403, 'bukan json'); assert.equal(await (await fetchDenganPenolakan('x')).text(), 'bukan json');
jawab(200, JSON.stringify(tolakan)); await fetchDenganPenolakan('x');
jawab(400, JSON.stringify(tolakan)); await fetchDenganPenolakan('x');
assert.equal(terima.length, 2);
globalThis.fetch = async () => { throw new TypeError('offline'); };
await assert.rejects(fetchDenganPenolakan('x'), /offline/);
console.log('OK: penolakan server.');
