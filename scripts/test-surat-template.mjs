// Uji template surat RT: penyisipan kolom, pemeriksaan, susunan A4, dan PDF. Tanpa jaringan.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const vite = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
try {
const { dariLayar, ditanyakan, keLayar, KOP_KOSONG, kolomBaru, kopAwal, kopTerisi, labelDipakai, nilaiContoh, nilaiOtomatis, periksaTemplate, rapikanTemplate, templateKosong } = await vite.ssrLoadModule('/src/lib/surat/template.js');
const { dariSiapPakai, SIAP_PAKAI } = await vite.ssrLoadModule('/src/lib/surat/siapPakai.js');
const { bersih, lebar, susunSurat, UKURAN } = await vite.ssrLoadModule('/src/lib/surat/susun.js');
const { pdfSurat } = await vite.ssrLoadModule('/src/lib/surat/pdfSurat.js');

const kop = { ...KOP_KOSONG, rt: '05', rw: '02', kelurahan: 'Sukamaju', kecamatan: 'Cipta Karya', kota: 'Kota Surabaya', ketua_rt: 'Hadi Contoh' };
const teks = h => h.map(p => p.filter(x => x.jenis === 'teks').map(x => x.t).join(' ')).join('\n');

// Tulisan di layar <-> tersimpan selalu bolak-balik sama
for (const s of SIAP_PAKAI) {
  const t = dariSiapPakai(s.asal);
  for (const b of t.isi) if (b.teks) assert.equal(dariLayar(keLayar(b.teks, t), t), b.teks);
  assert.deepEqual(periksaTemplate(t), { galat: [], ingat: [] }, s.asal);
  assert.ok(ditanyakan(t).some(k => k.id === 'nik'));
  assert.ok(!ditanyakan(t).some(k => k.id === 'nomor_urut'));
  const halaman = susunSurat({ template: t, kop, nilai: nilaiContoh(t, kop, '2026-12-30') });
  assert.equal(halaman.length, 1, `${s.asal} muat satu halaman`);
  for (const x of halaman[0]) if (x.jenis === 'teks') assert.ok(x.x >= UKURAN.tepi - 1 && x.x + x.l <= UKURAN.l - UKURAN.tepi + 1 && x.y <= UKURAN.t - 40, `${s.asal}: ${x.t}`);
  assert.ok(teks(halaman).includes('BUDI SANTOSO') && !teks(halaman).includes('{{'));
  if (process.argv[2]) writeFileSync(`${process.argv[2]}/${s.asal}.pdf`, Buffer.from(await pdfSurat(halaman).arrayBuffer()));
}
// Ketua berhalangan: hanya blok tanda tangan ketua RT yang berganti, yang lain tetap.
{
  const t = dariSiapPakai('tidak_mampu'), wakil = { ...kop, atas_nama: true, wakil_nama: 'Sari Contoh', wakil_jabatan: 'Sekretaris' };
  const cetak = k => teks(susunSurat({ template: t, kop: k, nilai: nilaiContoh(t, k, '2026-12-30') }));
  const w = cetak(wakil);
  assert.ok(/a\.n\. Ketua RT 05 Sekretaris/.test(w) && w.includes('Sari Contoh') && !w.includes('Hadi Contoh') && w.includes('Ketua RW 02') && w.includes('Pemohon,'), w);
  for (const k of [{ ...wakil, atas_nama: false }, { ...wakil, wakil_nama: ' ' }, kop]) assert.ok(cetak(k).includes('Hadi Contoh') && !cetak(k).includes('a.n.'));
  t.ttd[1] = { ...t.ttd[1], atas: 'Ketua Rukun Tetangga', nama: 'NAMA DIKETIK' };
  assert.ok(!cetak(wakil).includes('NAMA DIKETIK') && cetak(wakil).includes('Sari Contoh'), 'nama yang diketik sendiri juga berganti');
}
// Jadwal, buku surat, dan status perbaikan
{
  const M = await vite.ssrLoadModule('/src/lib/surat/permohonan.js');
  assert.equal(M.jadwalTampil({ tanggal: '2027-01-02', jam: '19.00', tempat: 'Rumah Pak RT' }), 'Sabtu, 2 Januari 2027, jam 19.00, di Rumah Pak RT');
  assert.deepEqual([M.jadwalTampil(null), M.jadwalTampil({ jam: '08.00' })], ['', 'jam 08.00']);
  const p = { nomor: 7, tanggal: '2026-12-30', status: 'siap', nama: 'Budi', jenis: 'Surat Pengantar', keperluan: 'SKCK', oleh: 'Sari', pola: dariSiapPakai('pengantar').nomor, kop };
  assert.equal(M.nomorLengkap(p), '007/SP/RT.05-RW.02/XII/2026');
  assert.equal(M.nomorLengkap({ ...p, pola: '' }), '007'); assert.equal(M.nomorLengkap({ ...p, pola: 'No. 474/{{nomor_urut}}{{x_lain}}' }), '474/007');
  assert.deepEqual(M.barisBuku([p])[1], [1, '30 Desember 2026', '007/SP/RT.05-RW.02/XII/2026', 'Budi', 'Surat Pengantar', 'SKCK', 'Selesai', 'Sari']);
  assert.deepEqual([M.statusSurat({ status: 'menunggu', perbaikan: { kolom: ['nik'] } }).label, M.statusSurat({ status: 'menunggu' }).label, M.statusSurat({ status: 'siap', perbaikan: {} }).label], ['Perlu dibetulkan', 'Menunggu diperiksa', 'Bisa diambil']);
}
// Salinan tidak berbagi isi dengan aslinya
const a = dariSiapPakai('pengantar'), b = dariSiapPakai('pengantar');
a.isi[1].baris[0].label = 'Diubah'; a.ttd[0].atas = 'x';
assert.equal(b.isi[1].baris[0].label, 'Nama'); assert.notEqual(b.ttd[0].atas, 'x');
assert.equal(dariSiapPakai('pengantar', { ...a, aktif: true }).id, a.id);
assert.equal(dariSiapPakai('pengantar', { ...a, aktif: true }).aktif, true);
assert.equal(dariSiapPakai('pengantar', { ...a, aktif: false }).aktif, false);
{
  // Komunitas baru langsung punya 9 surat aktif; draf yang diubah tetap terbaca, draf rusak diabaikan.
  const isi = new Map();
  globalThis.localStorage = { getItem: k => isi.get(k) ?? null, setItem: (k, v) => isi.set(k, v), removeItem: k => isi.delete(k) };
  const P = await vite.ssrLoadModule('/src/lib/surat/drafSurat.js');
  const awal = P.bacaDraf('x');
  assert.deepEqual(awal.daftar.map(t => [t.id, t.aktif]), ['pengantar', 'domisili', 'tidak_mampu', 'usaha', 'skck', 'beasiswa', 'pindah', 'kelahiran', 'kematian'].map(x => [x, true]));
  P.tulisDraf('x', { kop: null, daftar: P.gantiTemplate(awal.daftar, { ...awal.daftar[0], aktif: false }).slice(0, 3) });
  assert.deepEqual(P.bacaDraf('x').daftar.map(t => [t.id, t.aktif]), [['pengantar', false], ['domisili', true], ['tidak_mampu', true]]);
  isi.set('dw_surat_uji_x', '{rusak'); assert.equal(P.bacaDraf('x').daftar.length, 9);

  // Permohonan: isian awal dari Data Warga dan surat lama, pemeriksaan, dan nilai cetak.
  const M = await vite.ssrLoadModule('/src/lib/surat/permohonan.js');
  const kel = { warga_id: 'w1', isi: { k: { kk: '3578000000000002', alamat: 'Jl. A' }, orang: [{ id: 'o1', nama: 'Budi', warga_id: 'w1', n: { nik: '3578000000000001', lahir: '1985-05-12', kawin: 'Kawin' } }, { id: 'o2', nama: 'Dika', warga_id: null, n: {} }] } };
  const [budi, dika] = M.orangKeluarga(kel);
  assert.equal(dika.warga_id, 'w1', 'surat anak tetap milik akun keluarganya');
  const t = dariSiapPakai('pengantar');
  const lama = { nama: 'budi', nik: '3578000000000001', tempat_lahir: 'Surabaya', keperluan: 'Lama', alamat: 'Alamat lama' };
  const n = M.isianAwal(t, budi, [{ nilai: lama }]);
  assert.deepEqual([n.nik, n.kk, n.tanggal_lahir, n.status_kawin, n.tempat_lahir, n.keperluan, n.alamat], ['3578000000000001', '3578000000000002', '1985-05-12', 'Kawin', 'Surabaya', '', 'Jl. A']);
  assert.equal(M.isianAwal(t, dika, [{ nilai: lama }]).nik, '', 'data ayah tidak terisi ke surat anak');
  assert.equal(M.isianAwal(t, { nama: '', isi: {} }, [{ nilai: { nama: '', nik: '1' } }]).nik, '', 'orang lain tidak terisi data siapa pun');
  assert.match(M.cekNilai(t, n), /belum diisi/); assert.equal(M.cekNilai(t, n, false), '');
  assert.match(M.cekNilai(t, { ...n, nik: '12' }, false), /Sekarang 2 angka/);
  const c = M.nilaiCetak(t, KOP_KOSONG, n, { tanggal: '2026-12-30' });
  assert.deepEqual([c.tanggal_lahir, c.nomor_urut, c.bulan_romawi, M.nilaiCetak(t, KOP_KOSONG, n, { nomor: 7, tanggal: '2026-12-30' }).nomor_urut], ['12 Mei 1985', '.......', 'XII', '007']);
  // Hasil bacaan AI: identitas RT, tahun, dan tanggal yang tercetak menjadi isian; yang aneh dibuang.
  const { dariBacaan } = await vite.ssrLoadModule('/src/lib/surat/bacaFoto.js');
  const { periksaTemplate: periksaAi, kopDariFoto } = await vite.ssrLoadModule('/src/lib/surat/template.js');
  const { template: ai, kop: kopAi } = dariBacaan({
    kop: { baris: ['RT 03 RW 09', 'KELURAHAN HARAPAN BARU KECAMATAN SENTOSA', 'KOTA CONTOHREJO', 'Sekretariat: Jl. Melati 1'] }, judul: 'SURAT KETERANGAN USAHA', nomor: 'Nomor : ........ / RT03 / ........ / 2026',
    isi: [{ jenis: 'paragraf', teks: 'Ketua RT 03 RW 009 Kelurahan Harapan Baru menerangkan:' }, { jenis: 'isian', baris: [{ no: '1.', label: 'Nama :', nilai: ': {{nama}}' }, { no: '2.', label: 'Jenis kelamin', nilai: 'Laki-laki / Perempuan *)' }, { no: '3.', label: 'Usaha', nilai: '{{nama_usaha}}' }] },
      { jenis: 'pilihan', butir: ['A', 'Lainnya: {{lain}}'] }, { jenis: 'paragraf', teks: 'RT 04 tetap, usaha {{nama_usaha}}' }, { jenis: 'aneh' }, null],
    tanda_tangan: [{ posisi: 'atas', baris_atas: ['Contohrejo, {{tanggal_surat}} 2026', 'Ketua RT 03'], nama: '( SUPARMAN )' }], catatan_bawah: ['*) Coret yang tidak perlu'],
    kolom: [{ id: 'nama_usaha', label: 'Nama', jenis: 'teks' }, { id: 'lain', label: 'Lainnya', jenis: 'pilihan', pilihan: ['x'] }],
  });
  assert.equal(ai.nomor, 'Nomor : {{nomor_urut}} / RT{{rt}} / {{bulan_romawi}} / {{tahun}}');
  assert.deepEqual([ai.nama, ai.isi.length, ai.isi[0].teks, ai.isi[1].bernomor, ai.catatan], ['Surat Keterangan Usaha', 4, 'Ketua RT {{rt}} RW {{rw}} Kelurahan {{kelurahan}} menerangkan:', true, '']);
  assert.deepEqual(ai.isi[1].baris.slice(0, 2).map(x => [x.label, x.nilai]), [['Nama', '{{nama}}'], ['Jenis kelamin', '{{kelamin}}']]);
  assert.deepEqual(ai.kolom.map(x => [x.label, x.jenis]), [['Nama 2', 'teks'], ['Lainnya', 'teks'], ['Pilihan 1', 'pilihan']]);
  assert.ok(ai.isi[3].teks.startsWith('RT 04 tetap') && ai.isi[3].teks.includes(ai.kolom[0].id));
  assert.deepEqual(ai.ttd.map(x => [x.posisi, x.atas, x.nama]), [['kanan', '{{tempat_surat}}, {{tanggal_surat}}\nKetua RT {{rt}}', '{{ketua_rt}}']]);
  assert.deepEqual(periksaAi(ai), { galat: [], ingat: [] });
  const kopBaru = kopDariFoto({ ...KOP_KOSONG, kota: 'Kota Surabaya' }, kopAi);
  assert.deepEqual([kopBaru.rt, kopBaru.kelurahan, kopBaru.kecamatan, kopBaru.kota, kopBaru.ketua_rt, kopBaru.baris.map(x => x.tebal).join()], ['03', 'Harapan Baru', 'Sentosa', 'Kota Surabaya', 'SUPARMAN', 'true,true,true,false']);
  // Kop asli dari RT: "07/10" tanpa kata RW, dan baris tanggal berdiri sendiri di atas tanda tangan.
  {
    const h = dariBacaan({ judul: 'SURAT PENGANTAR', nomor: 'No. {{nomor_urut}}/{{bulan_romawi}}/{{tahun}}', kop: { baris: ['RUKUN TETANGGA 07/10 PERUMAHAN GRIYA ALAM SENTOSA', 'DESA PASIR ANGIN, KECAMATAN CILEUNGSI', 'KABUPATEN BOGOR - 16820'] },
      isi: [{ jenis: 'paragraf', teks: 'Ketua RT. 07 RW.10 Desa Pasir Angin Kecamatan Cileungsi Kabupaten Bogor, Menerangkan bahwa :' }, { jenis: 'paragraf', teks: 'Bogor, {{tanggal_surat}}' }, { jenis: 'paragraf', teks: 'Tanggal 07/10/2026 dan RT 03/04 tetap.' }],
      tanda_tangan: [{ posisi: 'kanan', baris_atas: ['Ketua RT. 07 RW. 10'], nama: 'Supriadi' }], kolom: [] });
    assert.deepEqual([h.kop.rt, h.kop.rw, h.kop.kota, h.kop.ketua_rt], ['07', '10', 'Kabupaten Bogor', 'Supriadi']);
    assert.equal(h.kop.baris[0].teks, 'RUKUN TETANGGA {{rt}}/{{rw}} PERUMAHAN GRIYA ALAM SENTOSA');
    assert.deepEqual(h.template.isi.map(b => b.teks), ['Ketua RT. {{rt}} RW.{{rw}} Desa {{kelurahan}} Kecamatan {{kecamatan}} {{kota}}, Menerangkan bahwa :', '{{tempat_surat}}, {{tanggal_surat}}', 'Tanggal 07/10/2026 dan RT 03/04 tetap.']);
    assert.equal(h.template.ttd[0].atas, 'Ketua RT. {{rt}} RW. {{rw}}');
    const baca = b => { const k = dariBacaan({ judul: 'A', kop: { baris: [b] }, isi: [{ jenis: 'paragraf', teks: 'Ketua RT 5 RW 9' }] }).kop; return [k.rt, k.rw, k.baris[0].teks]; };
    assert.deepEqual(baca('RT/RW 05/02'), ['05', '02', 'RT/RW {{rt}}/{{rw}}']);
    assert.deepEqual(baca('PENGURUS RT 05'), ['05', '9', 'PENGURUS RT {{rt}}']);
  }
  for (const x of [null, {}, { isi: 'x' }, { judul: 5, isi: [1, 'a', { jenis: 'isian', baris: [null, 3] }] }, { judul: 'A', isi: [{ teks: '{{a'.repeat(9000) }], kolom: [null], tanda_tangan: [null, 'x'] }]) assert.doesNotThrow(() => dariBacaan(x));
  t.isi.push({ id: 'p', jenis: 'pilihan', kolom: 'x_p', butir: ['A', 'B'] }); t.kolom.push({ id: 'x_p', label: 'Pilihan 1', jenis: 'pilihan', pilihan: [] });
  assert.deepEqual(M.isianSurat(t).filter(k => k.id === 'x_p').map(k => [k.label, k.pilihan]), [['Pilih salah satu', ['A', 'B']]]);
}
assert.equal(dariSiapPakai('tidak-ada'), null);

// Kolom buatan sendiri: ganti nama ikut di semua tempat, yang tidak dipakai dibuang
const t = templateKosong(), hp = kolomBaru(' Nomor [HP] '), sisa = kolomBaru('Sisa');
assert.equal(hp.label, 'Nomor HP');
t.kolom = [hp, sisa]; t.nama = 'Uji';
t.isi[0].teks = dariLayar('Nama [nama], HP [Nomor HP], [Salah]', t);
assert.equal(t.isi[0].teks, `Nama {{nama}}, HP {{${hp.id}}}, [Salah]`);
hp.label = 'No. WA'; assert.equal(keLayar(t.isi[0].teks, t), 'Nama [Nama], HP [No. WA], [Salah]');
assert.ok(labelDipakai(t, 'no. wa') && !labelDipakai(t, 'no. wa', hp.id) && labelDipakai(t, 'NIK'));
assert.deepEqual(rapikanTemplate(t).kolom.map(k => k.id), [hp.id]);
assert.ok(periksaTemplate(t).ingat.some(x => x.includes('[Salah]')));
assert.ok(periksaTemplate({ ...t, nomor: 'No. ....... / RT' }).ingat.length >= 3);
assert.ok(periksaTemplate({ ...t, nama: ' ' }).galat.length);

// Nomor dan tanggal
const o = nilaiOtomatis(kop, { nomor: 48, tanggal: '2027-01-05' });
assert.deepEqual([o.nomor_urut, o.bulan_romawi, o.tahun, o.tanggal_surat, o.tempat_surat], ['048', 'I', '2027', '5 Januari 2027', 'Surabaya']);
assert.equal(nilaiOtomatis(kop, { nomor: 1234, tanggal: '2027-01-05' }).nomor_urut, '1234');
const k0 = kopAwal({ nama_komunitas: 'RT 5 / RW.02 Sukamaju', kota_komunitas: 'Kota Surabaya', ketua_komunitas: 'Hadi' });
assert.deepEqual([k0.rt, k0.rw, k0.kota, k0.ketua_rt], ['05', '02', 'Kota Surabaya', 'Hadi']);
assert.ok(kopTerisi(kop) && !kopTerisi(k0) && kopAwal(null).rt === '');

// Isian kosong jadi titik-titik; huruf aneh disederhanakan; kata sangat panjang tidak keluar kertas
const kosong = susunSurat({ template: dariSiapPakai('pengantar'), kop: { ...kop, ketua_rt: '' }, nilai: {} });
assert.ok(teks(kosong).includes('......')); assert.ok(!teks(kosong).includes('undefined'));
assert.equal(bersih('“é” – ✓ 😀'), '"e" - V ');
const pjg = dariSiapPakai('pengantar'); pjg.isi[0].teks = `${'W'.repeat(400)} akhir`;
susunSurat({ template: pjg, kop, nilai: nilaiContoh(pjg, kop, '2026-12-30') }).flat().filter(x => x.jenis === 'teks').forEach(x => assert.ok(x.x + x.l <= UKURAN.l - UKURAN.tepi + 1));
// Surat sangat panjang pecah halaman, tidak ada yang jatuh di bawah kertas
const banyak = dariSiapPakai('pengantar'); banyak.isi = Array.from({ length: 40 }, (_, i) => ({ id: String(i), jenis: 'paragraf', teks: 'Kalimat panjang sekali untuk uji pecah halaman. '.repeat(5) }));
const hb = susunSurat({ template: banyak, kop, nilai: nilaiContoh(banyak, kop, '2026-12-30') });
assert.ok(hb.length > 1); hb.flat().forEach(x => assert.ok((x.y ?? 0) <= UKURAN.t - 30));
// Daftar centang
const c = templateKosong(); c.isi.push({ id: 'p', jenis: 'pilihan', kolom: 'x_p', butir: ['Beasiswa', 'Lainnya'] }); c.kolom = [{ id: 'x_p', label: 'Keperluan khusus', jenis: 'pilihan', pilihan: [] }];
assert.deepEqual(susunSurat({ template: c, kop, nilai: { x_p: 'Lainnya' } }).flat().filter(x => x.jenis === 'kotak').map(x => x.centang), [false, true]);
assert.ok(ditanyakan(c).some(k => k.id === 'x_p'));
assert.ok(lebar('AAA', 12, true) > lebar('iii', 12, true));
console.log('Template surat: semua lolos');
} finally { await vite.close(); }
