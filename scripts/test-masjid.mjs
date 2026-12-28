// Tes fitur khusus masjid: dana, form infaq, laporan Jumat, rencana keuangan, SQL 53,
// dan bukti bahwa komunitas selain Masjid tidak melewati satu pun jalur baru.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
try {
  const muat = p => vite.ssrLoadModule(p);
  const M = await muat('/src/lib/masjid.js');
  const J = await muat('/src/lib/laporan/laporanJumat.js');
  const R = await muat('/src/lib/rencanaMasjid.js');
  const { computeKasBulanan } = await muat('/src/lib/laporan/kasBulanan.js');
  const { pdfContext, buildJumatPdf } = await muat('/src/lib/laporan/pdfLaporan.js');
  const { hiddenTabIds, KAS_SAJA_SETTINGS } = await muat('/src/lib/fiturKomunitas.js');
  const { normalizeExpenseTypeId, getExpenseTypes } = await muat('/src/lib/adminPengeluaran.js');
  const { JENIS_KOMUNITAS_KARTU, opsiJenisKomunitas } = await muat('/src/constants.js');

  // ── Komunitas lain tidak berubah ──
  for (const s of [undefined, null, {}, { jenis_komunitas: 'RT/RW' }, { jenis_komunitas: 'Lainnya' }, { jenis_komunitas: 'masjid' }]) {
    assert.equal(M.isMasjid(s), false);
    assert.equal(M.jabatanKetua(s), 'Ketua');
    assert.equal(M.labelMasjid('Undang Warga', s), 'Undang Warga');
    assert.ok(['rencana', 'lelang', 'kurban'].every(id => hiddenTabIds(s).has(id)));
  }
  assert.deepEqual(JENIS_KOMUNITAS_KARTU.map(k => k.id).sort(), ['Arisan', 'Lainnya', 'Masjid', 'RT/RW'], 'nilai tersimpan tetap');
  assert.equal(opsiJenisKomunitas('RT/RW').length, 4);
  assert.deepEqual(opsiJenisKomunitas('Koperasi').at(-1), { id: 'Koperasi', nama: 'Koperasi' }, 'komunitas koperasi lama tidak kehilangan pilihannya');
  const masjid = { ...KAS_SAJA_SETTINGS, jenis_komunitas: 'Masjid', sebutan_anggota: 'Jamaah', nama_komunitas: 'Masjid Uji' };
  assert.ok(!['rencana', 'lelang', 'kurban'].some(id => hiddenTabIds(masjid).has(id)));
  assert.equal(M.labelMasjid('Kata Warga', masjid), 'Kata Jamaah');
  assert.equal(M.jabatanKetua(masjid), 'Ketua Takmir');
  assert.equal(M.jabatanKetua({ ...masjid, masjid: { jabatan_ketua: 'Ketua DKM' } }), 'Ketua DKM');
  assert.equal(M.jabatanKetua({ jenis_komunitas: 'RT/RW', masjid: { jabatan_ketua: 'Ketua DKM' } }), 'Ketua');

  // ── Dana masjid ──
  const bawaan = [{ id: 'DANA_IURAN1', nama: 'Dana Iuran Masjid Uji', saldo: 0 }, { id: 'SP', nama: 'Dana Simpan Pinjam', saldo: 0 }, { id: 'LL', nama: 'Dana Lain-Lain', saldo: 0 }, { id: 'DONASI', nama: 'Dana Donasi Warga', saldo: 0 }];
  assert.deepEqual(M.danaMasjid({ funds: bawaan, settings: masjid }).map(f => f.id), [], 'sebelum memilih dana belum ada yang tampil');
  assert.deepEqual(M.danaMasjid({ funds: [...bawaan, { id: 'DANA_UTAMA', nama: 'Dana Iuran Utama', saldo: 0 }], txns: [{ dana: 'LL' }], settings: masjid }).map(f => f.id), ['LL'], 'dompet bayangan tersembunyi');
  assert.deepEqual(M.danaMasjid({ funds: [{ id: 'DANA_UTAMA', nama: 'Dana Iuran Utama', saldo: 9 }], settings: masjid }).map(f => f.id), ['DANA_UTAMA'], 'dompet iuran yang berisi tetap terlihat');
  assert.deepEqual(M.danaMasjid({ funds: [{ id: 'I1', nama: 'Dana Iuran Jamaah', saldo: 0 }], settings: { ...masjid, iuran_aktif: true } }).map(f => f.id), ['I1'], 'iuran menyala: dompetnya terlihat');
  const pilih = ['MSJ_OPERASIONAL', 'MSJ_PEMBANGUNAN'];
  const rencana = M.rencanaDanaMasjid({ pilihan: pilih, funds: bawaan, settings: masjid });
  assert.deepEqual(rencana.map(f => [f.id, f.nama, f.saldo]), [['DANA_IURAN1', 'Operasional', 0], ['MSJ_PEMBANGUNAN', 'Pembangunan', 0]]);
  // Dompet iuran yang sudah terpakai tidak boleh diganti nama.
  const aman = (funds, txns = [], settings = masjid) => M.rencanaDanaMasjid({ pilihan: pilih, funds, txns, settings }).map(f => f.id);
  assert.deepEqual(aman([{ ...bawaan[0], saldo: 5000 }]), pilih, 'ada saldo');
  assert.deepEqual(aman(bawaan, [{ dana: 'DANA_IURAN1' }]), pilih, 'ada transaksi');
  assert.deepEqual(aman(bawaan, [], { ...masjid, jenis_iuran: [{ fund_id: 'DANA_IURAN1' }] }), pilih, 'dipakai iuran');
  assert.deepEqual(aman([{ id: 'F1', nama: 'Dana Operasional', saldo: 9 }]), ['MSJ_PEMBANGUNAN'], 'nama yang sudah ada tidak dibuat ganda');
  const jadi = [{ id: 'DANA_IURAN1', nama: 'Operasional', saldo: 0 }, { id: 'MSJ_PEMBANGUNAN', nama: 'Pembangunan', saldo: 0 }, ...bawaan.slice(1)];
  assert.deepEqual(M.danaMasjid({ funds: jadi, settings: masjid }).map(f => f.nama), ['Operasional', 'Pembangunan']);
  assert.ok(M.danaMasjid({ funds: jadi.map(f => (f.id === 'LL' ? { ...f, saldo: 7 } : f)), settings: masjid }).some(f => f.id === 'LL'), 'Dana Lain-Lain yang berisi tetap terlihat');
  assert.deepEqual(aman(jadi), [], 'memilih ulang tidak membuat apa pun');

  // ── Form infaq ──
  const isi = { kategori: 'DONATUR_TETAP', dana: 'MSJ_PEMBANGUNAN', jumlah: '150000', tgl: '2027-01-03', nama_pemberi: 'Budi', warga_id: 'w1' };
  const donatur = M.susunInfaq(isi).data;
  assert.deepEqual([donatur.dana, donatur.jumlah, donatur.warga_id, donatur.ket, donatur.jenisPenerimaan], ['MSJ_PEMBANGUNAN', 150000, 'w1', 'Donatur Tetap - dari: Budi', 'DONASI']);
  const hamba = JSON.stringify(M.susunInfaq({ ...isi, hamba: true }).data);
  assert.ok(hamba.includes('Hamba Allah') && !hamba.includes('Budi') && !hamba.includes('w1'), 'Hamba Allah: nama dan ID tidak tersimpan');
  assert.equal(M.susunInfaq({ ...isi, kategori: 'INFAQ_JUMAT', saksi: 'Pak Hasan' }).data.ket, 'Infaq Jumat - dihitung bersama: Pak Hasan');
  assert.equal(M.susunInfaq({ ...isi, kategori: 'INFAQ_JUMAT' }).data.warga_id, '');
  for (const salah of [{ kategori: '' }, { dana: '' }, { jumlah: '0' }, { jumlah: '-5' }, { tgl: '' }, { kategori: 'LAINNYA', ket: ' ' }]) assert.ok(M.susunInfaq({ ...isi, ...salah }).error, JSON.stringify(salah));

  // ── Jenis pengeluaran ──
  for (const k of M.KATEGORI_KELUAR) assert.equal(normalizeExpenseTypeId(k.nama), k.id);
  assert.ok(!getExpenseTypes(M.jenisKeluarMasjid([{ id: 'HONOR', aktif: false }])).some(t => t.id === 'HONOR'), 'jenis yang dihapus tidak kembali');

  // ── Laporan Jumat: angka sama dengan contoh di artikel ──
  const T = (id, tanggal, jenis, dana, jumlah, x = {}) => ({ id, tanggal, jenis, dana, jumlah, jenis_txn: jenis === 'MASUK' ? 'LAIN_LAIN' : 'PENGELUARAN', ...x });
  const masuk = name => ({ metadata: { income_category: { name } } });
  const keluar = name => ({ metadata: { expense_category: { name } } });
  const txns = [
    T('a1', '2026-12-31', 'MASUK', 'OP', 4500000, { jenis_txn: 'SALDO_AWAL' }), T('a2', '2026-12-31', 'MASUK', 'PB', 10000000, { jenis_txn: 'SALDO_AWAL' }), T('a3', '2026-12-31', 'MASUK', 'YT', 1200000, { jenis_txn: 'SALDO_AWAL' }),
    T('1', '2027-01-01', 'MASUK', 'OP', 1850000, masuk('Infaq Jumat')), T('2', '2027-01-02', 'KELUAR', 'OP', 620000, keluar('Listrik & Air')),
    T('3', '2027-01-03', 'MASUK', 'PB', 1500000, { ...masuk('Donatur Tetap'), keterangan: 'Donatur Tetap - dari: Budi' }), T('4', '2027-01-05', 'KELUAR', 'PB', 2400000, keluar('Pembangunan')),
    T('5', '2027-01-08', 'MASUK', 'OP', 1700000, masuk('Infaq Jumat')), T('6', '2027-01-09', 'MASUK', 'YT', 400000, masuk('Kotak Amal')), T('7', '2027-01-12', 'KELUAR', 'OP', 750000, keluar('Honor')),
  ];
  const saldo = (id, list = txns) => list.filter(t => t.dana === id).reduce((s, t) => s + (t.jenis === 'MASUK' ? t.jumlah : -t.jumlah), 0);
  const buatDana = list => [['OP', 'Operasional'], ['PB', 'Pembangunan'], ['YT', 'Santunan Yatim']].map(([id, nama]) => ({ id, nama, saldo: saldo(id, list) }));
  const funds = buatDana(txns);
  const beku = JSON.stringify({ txns, funds });
  const lap = J.computeLaporanJumat({ txns, financeFunds: funds, funds, jumat: '2027-01-08' });
  assert.deepEqual([lap.dari, lap.sampai, lap.awal, lap.masuk, lap.keluar, lap.akhir], ['2027-01-01', '2027-01-07', 15700000, 3350000, 3020000, 16030000]);
  assert.deepEqual(lap.dana.map(d => d.akhir), [5730000, 9100000, 1200000]);
  assert.equal(lap.periodLabel, '1-7 Januari 2027');
  assert.deepEqual(lap.masukPer.map(g => [g.nama, g.total]), [['Infaq Jumat', 1850000], ['Donatur Tetap', 1500000]]);
  const lap2 = J.computeLaporanJumat({ txns, financeFunds: funds, funds, jumat: '2027-01-15' });
  assert.equal(lap2.awal, lap.akhir, 'pekan berikutnya menyambung');
  assert.equal(lap2.akhir, 17380000);
  const teks = J.teksLaporanJumat(lap, 'Masjid Uji');
  assert.ok(teks.includes('16.030.000') && !teks.includes('Budi'), 'teks WA tanpa nama donatur');
  assert.ok(!teks.includes('tanpa login') && J.teksLaporanJumat(lap, 'Masjid Uji', 'https://danawarga.id/laporan-jumat/abc').includes('\nhttps://danawarga.id/laporan-jumat/abc\n'));
  // Pindah antar dana: saldo per dana berubah, total tidak.
  const pindah = [...txns, T('p1', '2027-01-06', 'KELUAR', 'OP', 500000, { metadata: { fund_transfer: { counterpart_fund_id: 'PB' } }, jenis_txn: 'TRANSFER_ANTAR_DANA' }), T('p2', '2027-01-06', 'MASUK', 'PB', 500000, { metadata: { fund_transfer: { counterpart_fund_id: 'OP' } }, jenis_txn: 'TRANSFER_ANTAR_DANA' })];
  const lapP = J.computeLaporanJumat({ txns: pindah, financeFunds: buatDana(pindah), funds: buatDana(pindah), jumat: '2027-01-08' });
  assert.deepEqual([lapP.masuk, lapP.keluar, lapP.akhir, lapP.adaPindah], [lap.masuk, lap.keluar, lap.akhir, true]);
  assert.equal(lapP.dana.find(d => d.id === 'OP').akhir, 5230000);
  // Cocok dengan laporan bulanan bila pekan-pekan dijumlahkan.
  const bulan = computeKasBulanan({ txns, financeFunds: funds, funds, settings: masjid, startMonth: '2027-01', endMonth: '2027-01' });
  assert.deepEqual([bulan.saldoAwal, bulan.masuk, bulan.keluar, bulan.saldoAkhir], [lap.awal, lap.masuk + lap2.masuk, lap.keluar + lap2.keluar, lap2.akhir]);
  assert.deepEqual(bulan.pemasukanLain.map(g => g.name), ['Infaq Jumat', 'Donatur Tetap', 'Kotak Amal']);
  // Hari apa pun menghasilkan Jumat yang benar, termasuk pergantian tahun.
  assert.deepEqual(['2027-01-06', '2027-01-07', '2027-01-08', '2027-01-09', '2026-12-31', '2027-01-03'].map(J.jumatBawaan), ['2027-01-01', '2027-01-08', '2027-01-08', '2027-01-08', '2027-01-01', '2027-01-01']);
  for (let i = 0; i < 400; i++) { const h = J.geserHari('2026-11-20', i); assert.equal(new Date(`${J.jumatBawaan(h)}T12:00:00Z`).getUTCDay(), 5); assert.ok(J.jumatBerikut(h) >= h && J.jumatBawaan(h) <= J.jumatBerikut(h)); }
  assert.equal(J.labelPeriode('2026-12-25', '2026-12-31'), '25-31 Desember 2026');
  assert.equal(J.labelPeriode('2026-12-31', '2027-01-06'), '31 Desember 2026 - 6 Januari 2027');
  const pdf = await buildJumatPdf({ lap, ctx: pdfContext({ settings: masjid }) }).blob.text();
  assert.ok(pdf.includes('(Ketua Takmir)') && pdf.includes('16.030.000') && !pdf.includes('Budi'));

  // ── Rencana keuangan ──
  const angg = R.hitungAnggaran({ pos: [{ nama: 'Listrik & Air', jumlah: 600000 }, { nama: 'Honor', jumlah: 900000 }, { nama: 'Pemeliharaan', jumlah: 1000000 }], txns, tahun: 2027 });
  assert.deepEqual(angg.baris.map(b => [b.terpakai, b.sisa, b.status]), [[620000, -20000, 'lewat'], [750000, 150000, 'hampir'], [0, 1000000, 'aman']]);
  assert.equal(angg.diLuar, 2400000);
  assert.equal(R.hitungAnggaran({ pos: [{ nama: 'Honor', jumlah: 1 }], txns, tahun: 2026 }).terpakai, 0, 'tahun lain tidak ikut');
  const info = jumlah => R.infoAnggaran({ anggaran: { 2027: [{ nama: 'Honor', jumlah: 900000 }] }, txns, tahun: 2027, jenisNama: 'Honor', jumlah });
  assert.equal(info(150000).lewat, false);
  assert.equal(info(150001).lewat, true);
  assert.equal(R.infoAnggaran({ anggaran: {}, txns, tahun: 2027, jenisNama: 'Honor', jumlah: 5 }), null);
  const tg = { id: 'T1', nama: 'Atap', jumlah: 20000000, fund_id: 'PB', mulai: '2027-01-04', batas: '2027-05' };
  const hasil = R.hitungTarget({ target: tg, funds, txns, hariIni: '2027-01-15' });
  assert.deepEqual([hasil.terkumpul, hasil.dipakai, hasil.kurang, hasil.persen, hasil.perBulan], [11500000, 2400000, 8500000, 57, 1700000], 'belanja tidak menurunkan kemajuan');
  assert.equal(R.hitungTarget({ target: { ...tg, jumlah: 11500000 }, funds, txns, hariIni: '2027-01-15' }).tercapai, true);
  assert.equal(R.hitungTarget({ target: { ...tg, batas: '2026-12' }, funds, txns, hariIni: '2027-01-15' }).lewatBatas, true);
  assert.equal(R.hitungTarget({ target: { ...tg, mulai: '2027-01-01' }, funds: buatDana(pindah), txns: pindah.map(t => (t.id === 'p1' ? { ...t, dana: 'PB' } : t)).filter(t => t.id !== 'p2'), hariIni: '2027-01-15' }).dipakai, 2400000, 'pindah dana bukan belanja');
  assert.ok(R.cekPos([{ nama: 'Honor', jumlah: 1 }, { nama: 'honor', jumlah: 2 }]) && R.cekPos([{ nama: 'Honor', jumlah: 0 }]) && !R.cekPos([{ nama: 'Honor', jumlah: 5 }]));
  assert.equal(JSON.stringify({ txns, funds }), beku, 'semua hitungan hanya membaca');

  // ── Jalur simpan: komunitas lain tetap ke Dana Lain-Lain, berkas masjid tidak menulis uang ──
  const modal = fs.readFileSync('src/components/Modal.jsx', 'utf8').replace(/\r\n/g, '\n');
  assert.ok(modal.includes("fundId: data.dana || 'LL'"));
  const formLama = modal.slice(modal.indexOf('function LainLainForm('), modal.indexOf('function FamilyHeadChangeModal('));
  assert.ok(!/dana:|income_category/.test(formLama), 'form komunitas lain tidak mengirim dana');
  const tulis = ['src/lib/masjidSimpan.js', 'src/pages/RencanaKeuanganPage.jsx', 'src/components/masjid/DanaMasjidSheet.jsx'].map(f => fs.readFileSync(f, 'utf8')).join('\n');
  assert.ok(!/addTxn|postFinancial|from\('(transaksi|funds)'\)|rpc\(/.test(tulis), 'tidak ada penulisan transaksi atau saldo');

  console.log('test-masjid: lulus');
} finally { await vite.close(); }
