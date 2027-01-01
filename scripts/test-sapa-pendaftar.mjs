// Uji aturan nomor WA pendaftar, penjelasan langkah, dan rekap superadmin.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ALASAN_BINGUNG, JAWABAN_SAPA, LANGKAH_MULAI, penjelasanLangkah, periksaWa, perluDisapa, pesanSapa, rekapBingung } from '../src/lib/sapaPendaftar.js';
import { SARINGAN } from '../src/lib/komunitasDitutup.js';

for (const v of ['', '   ', null, undefined]) assert.deepEqual(periksaWa(v), { wa: '' });
for (const v of ['081234567890', '0812-3456-7890', '+62 812 3456 7890', '6281234567890', '81234567890']) assert.deepEqual(periksaWa(v), { wa: '6281234567890' }, v);
for (const v of ['busri', '0812', '0211234567', '08123456789012345', 'wa081234567890']) assert.ok(periksaWa(v).salah, v);

const kini = Date.parse('2027-01-10T00:00:00Z'), lalu = h => new Date(kini - h * 86400000).toISOString();
const t = x => ({ created_at: lalu(3), warga_aktif: 1, kontak: { wa: '6281234567890', disapa_at: null }, ...x });
assert.equal(perluDisapa(t(), kini), true);
for (const x of [{ kontak: null }, { created_at: lalu(0.5) }, { created_at: lalu(15) }, { created_at: null }, { warga_aktif: 2 }, { nonaktif: {} }, { kontak: { wa: '628', disapa_at: lalu(1) } }]) assert.equal(perluDisapa(t(x), kini), false, JSON.stringify(x));
assert.equal(SARINGAN.sapa.cocok(t(), kini), true);

const pesan = pesanSapa({ nama: 'RT Contoh', admin_nama: 'Sri' });
assert.match(pesan, /^Halo Pak\/Bu Sri, saya dari DANAWARGA\. .*\*RT Contoh\*/);
assert.match(pesanSapa({}), /^Halo Pak\/Bu, saya/);

// Setiap langkah punya penjelasan; yang lain tidak. Kata yang dihindari tidak dipakai.
for (const k of Object.keys(LANGKAH_MULAI)) for (const lama of [true, false]) {
  const p = penjelasanLangkah(k, { lama });
  assert.ok(p.judul && p.isi.length && /^[\w-]{11}$/.test(p.video), k);
  assert.doesNotMatch(JSON.stringify(p), /dompet|csv|amanah/i);
}
assert.notEqual(penjelasanLangkah('kas', { lama: true }).judul, penjelasanLangkah('kas').judul);
for (const k of ['sp', 'arisan', 'dimuka', 'pinjaman', '']) assert.equal(penjelasanLangkah(k), null);
const tutorial = readFileSync(new URL('../src/seo/artikelTutorial.js', import.meta.url), 'utf8');
for (const k of Object.keys(LANGKAH_MULAI)) assert.ok(tutorial.includes(penjelasanLangkah(k).video), `video ${k} ada di halaman tutorial`);

// Pilihan di aplikasi sama dengan yang diterima server.
const sql = readFileSync(new URL('../supabase/sql/supabase-sapa-pendaftar-71-install.sql', import.meta.url), 'utf8');
for (const k of [...Object.keys(LANGKAH_MULAI), ...ALASAN_BINGUNG.map(a => a[0]), ...JAWABAN_SAPA.map(a => a[0])]) assert.ok(sql.includes(`'${k}'`), k);

assert.deepEqual(rekapBingung([{ langkah: 'asal', dibuka: 5, istilah: 0, isi: 1, coba: 2 }, { langkah: 'kas', dibuka: 3, istilah: 2, isi: 1, coba: 0 }, { langkah: 'aneh', dibuka: 9 }]).map(b => [b.langkah, b.bingung]), [['kas', 3], ['asal', 1]]);
assert.deepEqual(rekapBingung(undefined), []);
console.log('OK aturan nomor WA pendaftar dan rekap bingung');
