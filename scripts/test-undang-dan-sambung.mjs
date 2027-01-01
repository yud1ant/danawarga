// Menyetujui pendaftar selalu bertanya dulu selama ada nama yang belum punya akun (nama panggilan),
// dan nama yang dicatat manual punya tombol Undang. Jalankan: node scripts/test-undang-dan-sambung.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bisaDiundang } from '../src/lib/wargaTanpaAplikasi.js';
import { bagikanWa, pesanDisetujui } from '../src/lib/inviteLink.js';

const manual = { id: 'a', nama: 'Pak Kumis', custom_values: { tanpa_aplikasi: true } };
assert.equal(bisaDiundang(manual), true);
for (const beda of [{ custom_values: {} }, { aktif: false }, { is_sub_account: true }, { status: 'pending_join' }, { status: 'rejected' }]) {
  assert.equal(bisaDiundang({ ...manual, ...beda }), false, JSON.stringify(beda));
}

const dibuka = [];
globalThis.window = { open: url => dibuka.push(url) };
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { clipboard: { writeText: async () => {} } } });
await bagikanWa('halo & apa', '62812');
await bagikanWa('halo');
assert.deepEqual(dibuka, ['https://wa.me/62812?text=halo%20%26%20apa', 'https://wa.me/?text=halo']);

const gabung = readFileSync('src/components/PermintaanGabung.jsx', 'utf8');
assert.match(gabung, /bisaDisamakan\.length \? \(setCari\(''\), setPilih\(''\), setTanya\(true\)\) : jalankan\(true\)/, 'ditanya walaupun namanya tidak mirip');
assert.match(gabung, /onClick=\{\(\) => jalankan\(true, terpilih\.id\)\}/, 'menyambung hanya setelah dipilih lalu ditekan Ya');
assert.match(readFileSync('src/pages/WargaPage.jsx', 'utf8'), /isAdmin && bisaDiundang\(w\)/);
assert.equal(pesanDisetujui({ nama: 'Budi', username: 'budi', komunitas: 'RT 34' }),
  'Halo Budi, pendaftaran Anda di *RT 34* sudah disetujui.\n\nSilakan masuk di sini:\nhttps://danawarga.id/login\n\nUsername: budi\nPassword: yang Anda buat saat mendaftar');
assert.match(gabung, /if \(setuju\) diterima = w;/, 'yang ditolak tidak dikabari');
console.log('OK test-undang-dan-sambung');
