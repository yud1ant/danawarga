// Tes src/lib/kasTunai.js dan formulir yang wajib menanyakan tunai/transfer saat fitur kas tunai nyala.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';

let passed = 0;
const eq = (a, b, m) => { assert.deepEqual(a, b, m); passed++; };
const vite = await createServer({
  configFile: false, plugins: [react()], cacheDir: 'node_modules/.vite-test-kas-tunai',
  optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', css: { postcss: { plugins: [] } },
});
try {
  const k = await vite.ssrLoadModule('/src/lib/kasTunai.js');
  eq([k.metodeAwal({}), k.metodeAwal(null), k.metodeAwal({ kas_tunai_aktif: false })], ['', '', ''], 'fitur mati: tetap harus dipilih sendiri');
  eq(k.metodeAwal({ kas_tunai_aktif: true }), '', 'fitur nyala: harus dipilih sendiri');
  eq([k.metodeSah(''), k.metodeSah(undefined), k.metodeSah('cash'), k.metodeSah('qris')], [false, false, true, true], 'metode yang diterima');

  const fin = { totalKas: 53657035, activeLoans: [{ status: 'AKTIF', sisa: 32000000 }, { status: 'TERLAMBAT', sisa: 100000 }, { status: 'DISETUJUI', sisa: 5000000 }] };
  const r = k.ringkasKas(fin, { siap: true, tunai: 3500000, bank: 18050535 });
  eq([r.dipinjam, r.seharusnya, r.ada, r.selisih], [32100000, 21557035, 21550535, -6500], 'pinjaman yang belum cair tidak dihitung dipinjam');
  eq(k.ringkasKas(fin, { siap: false }).selisih, 0, 'belum isi awal: tidak ada selisih');

  const riwayat = [
    { id: 'a', tempat: 'tunai', ket: 'Simpanan Wajib [Cash]', asal: 'manual', nilai: 50000 },
    { id: 'b', tempat: 'bank', ket: 'Iuran [TR:123]', asal: 'lapor', nilai: 20000 },
    { id: 'p', tempat: 'pindah', ket: '', asal: 'tarik', nilai: 1000000 },
    { id: 'q', tempat: 'pindah', ket: 'titip', asal: 'setor', nilai: 300000 },
  ];
  eq(k.riwayatTempat(riwayat, 'tunai').map(x => [x.id, x.nilai]), [['a', 50000], ['p', 1000000], ['q', -300000]], 'riwayat tunai');
  eq(k.riwayatTempat(riwayat, 'bank').map(x => [x.id, x.nilai]), [['b', 20000], ['p', -1000000], ['q', 300000]], 'riwayat bank');
  eq([k.rapikanKet(riwayat[0].ket), k.rapikanKet(riwayat[1].ket)], ['Simpanan Wajib', 'Iuran'], 'penanda teknis disembunyikan');

  const kas = { siap: true, tunai: 500000, bank: 3000000 };
  eq([k.pesanKasKurang(kas, 'cash', 500000), k.pesanKasKurang(kas, 'transfer', 750000), k.pesanKasKurang({ siap: false }, 'cash', 1)], ['', '', ''], 'uang cukup atau belum isi awal: boleh');
  assert.match(k.pesanKasKurang(kas, 'cash', 750000), /500\.000.*kurang.*250\.000.*Pindah uang/); passed++;
  assert.match(k.pesanKasKurang(kas, 'transfer', 3000001), /Uang di bank/); passed++;
  eq(await k.cekKasCukup({}, 'T', 'cash', 9e9), '', 'fitur mati: tidak pernah memeriksa atau menolak');

  eq(k.penyebabUntuk(-1).map(x => x.id), ['BIAYA_BANK', 'KELUAR_LAIN'], 'uang kurang = pengeluaran');
  eq(k.penyebabUntuk(1).map(x => x.id), ['BUNGA_BANK', 'MASUK_LAIN'], 'uang lebih = pemasukan');
  const t = k.transaksiSelisih({ tenant: 'T', id: 'x', penyebab: 'BIAYA_BANK', dana: 'KAS', jumlah: 6500, ket: 'Biaya', tanggal: '2026-12-29', actor: {} });
  eq([t.transactionType, t.direction, t.fundId, t.amount, t.requestId, t.metadata.kas_tempat], ['PENGELUARAN', 'KELUAR', 'KAS', 6500, 'KAS-SELISIH-x', 'sudah'], 'selisih tidak menggerakkan tunai/bank dua kali');
  eq(k.transaksiSelisih({ tenant: 'T', id: 'x', penyebab: 'MASUK_LAIN', dana: 'KAS', jumlah: 1, ket: 'x', tanggal: '2026-12-29' }).direction, 'MASUK', 'uang lebih masuk');

  // Pencairan pinjaman dan penarikan: cara penyerahan disimpan dulu, baru uang dicatat keluar.
  const { supabase } = await vite.ssrLoadModule('/src/lib/supabase.js');
  let jejak = []; let balas = { data: [{ id: 'L1' }], error: null };
  supabase.from = tabel => {
    const q = { update: isi => { jejak.push([tabel, isi]); return q; }, eq: (kolom, nilai) => { jejak.push([kolom, nilai]); return q; }, select: async () => balas };
    return q;
  };
  supabase.rpc = async () => ({ data: { ok: true, siap: true, tunai: 500000, bank: 3000000 }, error: null });
  const nyala = { kas_tunai_aktif: true };
  const cair = (x = {}) => k.simpanCaraCair('loans', { settings: nyala, tenant: 'T', id: 'L1', metode: 'transfer', jumlah: 750000, ...x });
  await cair({ settings: {}, metode: '' }); eq(jejak, [], 'fitur mati: tidak menyentuh pinjaman');
  for (const [metode, semula] of [['cash', 'cash'], ['cash', undefined], ['transfer', 'transfer']]) await cair({ settings: {}, metode, semula });
  eq(jejak, [], 'fitur mati, caranya sama dengan permintaan: tidak ada yang ditulis');
  await cair({ settings: {}, metode: 'transfer', semula: 'cash' });
  eq(jejak[0], ['loans', { metode: 'transfer' }], 'fitur mati, caranya diganti: tersimpan'); jejak = [];
  for (const metode of ['', undefined, 'qris']) await assert.rejects(cair({ metode }), /Pilih dulu/);
  await assert.rejects(cair({ metode: 'cash' }), /Uang tunai tercatat hanya/);
  eq(jejak, [], 'belum dipilih atau uangnya kurang: tidak ada yang ditulis');
  await cair(); eq(jejak, [['loans', { metode: 'transfer' }], ['id', 'L1'], ['tenant_id', 'T'], ['status', 'DISETUJUI']], 'hanya cara bayar, dan hanya yang belum cair');
  balas = { data: [], error: null }; await assert.rejects(cair(), /sudah diproses/);
  balas = { data: null, error: { message: 'x' } }; await assert.rejects(cair(), /Belum dicairkan/);
  passed += 6;
  const toko = readFileSync('src/store/appStore.js', 'utf8');
  for (const [tabel, rpc] of [['loans', 'await disburseLoan('], ['withdrawals', 'await cairkan({']]) {
    const simpan = toko.indexOf(`await simpanCaraCair('${tabel}'`);
    assert.ok(simpan > 0 && simpan < toko.indexOf(rpc), `${tabel}: cara bayar harus disimpan sebelum dicairkan`); passed++;
  }
  { const isi = readFileSync('src/components/CairkanPinjaman.jsx', 'utf8'); assert.match(isi, /<Pilihan\s+label="Uang diserahkan lewat"/); assert.doesNotMatch(isi, /isKasTunaiAktif|&& \(?\s*<Pilihan/, 'pilihan pencairan selalu tampil'); assert.ok(/metodeAwal\(/.test(isi) && /!metodeSah\(/.test(isi)); passed++; }
  for (const f of ['pages/TransaksiPage']) { assert.match(readFileSync(`src/${f}.jsx`, 'utf8'), /<PilihCaraCair /); assert.doesNotMatch(readFileSync(`src/${f}.jsx`, 'utf8'), /(tanyaCara|isKasTunaiAktif\(settings\)) && \(\s*<PilihCaraCair/, 'pilihan pencairan selalu tampil'); passed++; }

  // Semua form pengurus memakai aturan yang sama.
  for (const f of ['components/IuranForm', 'components/SimpananForm', 'components/PengeluaranForm', 'components/AdminPengeluaranPage', 'components/AdminMultiPaymentPage', 'components/masjid/InfaqForm', 'components/PinjamanDetail', 'components/kas/PemasukanLainForm', 'pages/KurbanPage', 'pages/LelangPage', 'pages/TransaksiPage']) {
    const isi = readFileSync(`src/${f}.jsx`, 'utf8');
    assert.ok(/metodeAwal\(/.test(isi) && /!?metodeSah\(/.test(isi), `${f}: belum mewajibkan pilihan tunai/transfer`); passed++;
  }

  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { default: Page } = await vite.ssrLoadModule('/src/components/AdminPengeluaranPage.jsx');
  const halaman = settings => renderToStaticMarkup(createElement(Page, { funds: [{ id: 'KAS', nama: 'Kas', aktif: true }], fin: { funds: [{ id: 'KAS', nama: 'Kas', efektif: 1000 }] }, settings, onSave() {}, onClose() {} }));
  for (const s of [{}, { kas_tunai_aktif: true }]) { assert.match(halaman(s), /pilih dulu/); assert.doesNotMatch(halaman(s), /aria-checked="true"[^>]*>(Cash|Transfer)/); assert.equal(halaman(s), halaman({}), 'metode tidak terisi sendiri, fitur nyala atau mati'); passed++; }

  // Angka terakhir di HP: hanya angka, per komunitas dan akun, dibuang saat keluar.
  const isi = new Map();
  globalThis.localStorage = new Proxy({ getItem: x => isi.get(x) ?? null, setItem: (x, v) => isi.set(x, String(v)), removeItem: x => isi.delete(x) },
    { ownKeys: () => [...isi.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) });
  const t2 = await vite.ssrLoadModule('/src/lib/kasTersimpan.js');
  t2.simpanKas('T', 'A', { siap: true, tunai: 5, bank: 7, belum: [{ ket: 'rahasia' }], riwayat: [{ ket: 'rahasia' }] });
  eq(t2.bacaKas('T', 'A'), { status: 'ada', siap: true, lama: true, tunai: 5, bank: 7, jumlahBelum: 1 }, 'angka terakhir terbaca');
  assert.doesNotMatch([...isi.values()].join(), /rahasia/, 'riwayat tidak disimpan di HP'); passed++;
  eq([t2.bacaKas('T', 'B'), t2.bacaKas('U', 'A'), t2.bacaKas('T', '')], [null, null, null], 'akun atau komunitas lain tidak melihatnya');
  t2.simpanKas('U', 'A', { siap: true, tunai: 1, bank: 1 }); t2.simpanKas('U', 'A', { siap: false });
  eq(t2.bacaKas('U', 'A'), null, 'belum isi awal: tidak ada yang disimpan');
  isi.set('dw_kas_tempat_X_A', '{rusak'); eq(t2.bacaKas('X', 'A'), null, 'simpanan rusak diabaikan');
  isi.set('dw_T_warga', '[]'); t2.buangKas(); eq([...isi.keys()], ['dw_T_warga'], 'keluar akun: hanya simpanan kas yang dibuang');
  assert.match(readFileSync('src/store/authStore.js', 'utf8'), /logout: \(\) => \{\s*ls\.r\('session'\);\s*buangKas\(\);/); passed++;
} finally { await vite.close(); }
// Nama gaya Kas & Bank tidak boleh dipakai berkas CSS lain (pernah bentrok dengan kartu Tutorial, 29 Des).
{
  const { readdirSync, readFileSync: baca } = await import('node:fs');
  const src = new URL('../src/', import.meta.url);
  const css = readdirSync(src, { recursive: true }).map(f => String(f).replaceAll('\\', '/')).filter(f => f.endsWith('.css'));
  assert.ok(css.includes('components/kas/KasTunai.css'));
  for (const f of css.filter(f => f !== 'components/kas/KasTunai.css')) assert.doesNotMatch(baca(new URL(f, src), 'utf8'), /\.kb-/, `${f} memakai awalan kb-`);
  assert.doesNotMatch(baca(new URL('components/kas/KasTunai.css', src), 'utf8'), /\.kt-/);
}

console.log(`✓ test-kas-tunai: ${passed} cek lulus`);
