// Uji bagian aplikasi fitur tamu menginap (SQL 50). Tidak terhubung ke server.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } });
try {
  const m = await vite.ssrLoadModule('/src/lib/tamu.js');
  const { hiddenTabIds } = await vite.ssrLoadModule('/src/lib/fiturKomunitas.js');

  // Mati sampai dinyalakan dengan tegas.
  for (const s of [undefined, {}, { tamu_aktif: null }, { tamu_aktif: false }]) assert.ok(hiddenTabIds(s).has('tamu'));
  assert.ok(!hiddenTabIds({ tamu_aktif: true }).has('tamu'));

  // Himbauan: kosong = bawaan; nomor ketikan admin dibuang, isi yang diawali angka tidak rusak.
  assert.deepEqual(m.daftarHimbauan(' \n'), m.HIMBAUAN_BAWAAN);
  assert.deepEqual(m.daftarHimbauan('1. Lapor RT\n\n- Jaga kebersihan\n2) Parkir rapi\n22.00 sudah tenang'), ['Lapor RT', 'Jaga kebersihan', 'Parkir rapi', '22.00 sudah tenang']);
  for (const t of ['', null, undefined, m.HIMBAUAN_BAWAAN.join('\n')]) assert.equal(m.himbauanUntukSimpan(t), null);
  assert.equal(m.himbauanUntukSimpan(' Lapor \n'), 'Lapor');
  assert.match(m.HIMBAUAN_BAWAAN.join(' '), /ketertiban.*narkoba.*berjudi/s);

  const H = '2026-12-25', t = (x) => ({ status: 'diketahui', nama: 'Rudi', tamu_lain: ['Sri'], anak: 2, datang: '2026-12-25', pulang: '2026-12-28', ...x });
  assert.equal(m.kelompokTamu(t(), H), 'menginap');
  assert.equal(m.kelompokTamu(t({ pulang: H }), H), 'menginap', 'hari pulang masih menginap');
  for (const x of [{ pulang: '2026-12-24', datang: '2026-12-20' }, { sudah_pulang: true }, { status: 'ditolak' }]) assert.equal(m.kelompokTamu(t(x), H), 'riwayat');
  assert.equal(m.kelompokTamu({ status: 'link' }, H), 'link');
  assert.equal(m.perluDicek(t({ status: 'menunggu' }), H), true);
  assert.equal(m.perluDicek(t({ status: 'menunggu', datang: '2026-12-20', pulang: '2026-12-21' }), H), false);
  assert.equal(m.lamaMenginap(t()), 3); assert.equal(m.jumlahOrang(t()), 4);
  assert.equal(m.teksTanggal(t()), '25 Des 2026 sampai 28 Des 2026 (3 malam)');
  assert.deepEqual(m.rekapBulan([t(), t({ anak: 0 }), t({ status: 'ditolak' }), t({ datang: '2026-11-30' }), { status: 'link', datang: null }], '2026-12'), { laporan: 2, dewasa: 4, anak: 2 });

  const isi = (x) => ({ nama: 'Rudi', tamu_lain: [], asal: 'Solo', hubungan: 'Teman', datang: H, pulang: '2026-12-26', ...x });
  assert.equal(m.periksaIsian(isi()), '');
  assert.match(m.periksaIsian(isi({ tamu_lain: ['Sri', ' '] })), /setiap tamu dewasa/);
  for (const x of [{ nama: ' ' }, { asal: '' }, { hubungan: '' }, { pulang: '' }, { pulang: '2026-12-24' }]) assert.notEqual(m.periksaIsian(isi(x)), '');

  // Foto KTP: sisi terpanjang 1400, foto kecil tidak dibesarkan, tanda air menyebut komunitas.
  const k = await vite.ssrLoadModule('/src/lib/fotoKtp.js');
  assert.deepEqual([k.ukuranFoto(4000, 3000), k.ukuranFoto(3000, 4000), k.ukuranFoto(800, 500)], [[1400, 1050], [1050, 1400], [800, 500]]);
  assert.equal(k.teksTandaAir('RT 05', '25 Des 2026'), 'Hanya untuk lapor tamu RT 05 25 Des 2026');
  assert.deepEqual([await k.unggahKtp(null, {}), await k.unggahKtp({ tiket: 'x' }, {})], [{}, { tiket: 'x' }]);

  const kode = 'a1'.repeat(10);
  const teks = m.teksLinkTamu({ kode, tuanRumah: 'Budi', komunitas: 'RT 05', sampai: '2026-12-28T03:00:00Z' });
  assert.ok(teks.includes(`https://danawarga.id/tamu/${kode}`) && teks.includes('rumah Budi (RT 05)') && teks.includes('28 Des 2026'));
  assert.doesNotMatch(teks, /rombongan|sekali|satu orang/i, 'SQL 60: setiap tamu boleh mengisi sendiri');
  for (const k of ['', 'abc', '../x', 'A'.repeat(20)]) assert.deepEqual(await m.bukaFormTamu(k), { ada: false, alasan: 'tidak_ada' });
} finally { await vite.close(); }

const baca = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
assert.match(baca('App.jsx'), /path="\/tamu\/:kode" element=\{<TamuIsiPage \/>\}/);
assert.match(baca('App.jsx'), /path="tamu" element=\{<TamuPage \/>\}/);
assert.match(baca('pages/TamuIsiPage.jsx'), /noindex/);
// Halaman publik tidak pernah memakai fungsi pengurus; data tamu tidak disimpan di HP; saldo tidak disentuh.
assert.doesNotMatch(baca('pages/TamuIsiPage.jsx'), /muatDaftarTamu|aksiTamu|appStore/);
const semua = ['lib/tamu.js', 'store/tamuStore.js', 'pages/TamuPage.jsx', 'pages/TamuIsiPage.jsx', 'components/TamuForm.jsx', 'lib/fotoKtp.js'].map(baca).join('\n');
assert.doesNotMatch(semua, /localStorage|persist\(|addTxn|updateFund|\.from\(|\.insert\(|\.update\(|\.upsert\(/);
// Foto KTP tidak pernah lewat penyimpanan foto umum.
assert.doesNotMatch(semua, /mediaUpload|cloudinary/i);
assert.match(baca('pages/SettingsPage.jsx'), /tamu_wajib_ktp === true \? \{ tamu_wajib_ktp: true \}/);
// Link bukti yang dimatikan harus tetap tampil mati saat Setting dibuka lagi.
assert.match(baca('pages/SettingsPage.jsx'), /bukti_link_aktif === false \? \{ bukti_link_aktif: false \}/);
console.log('OK tamu menginap');
