// Tes asap PDF laporan: 4 jenis bisa dibuat, berformat PDF, memuat bagian penting. Tanpa jaringan.
import assert from 'node:assert/strict';
import { buildKasPdf, buildSpPdf, buildTunggakanPdf, buildArisanPdf, pdfContext } from '../src/lib/laporan/pdfLaporan.js';

let passed = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); passed++; };
const text = async (blob) => Buffer.from(await blob.arrayBuffer()).toString('latin1');
const ctx = pdfContext({ settings: { nama_komunitas: 'RT 05 Mawar', tanda_tangan_qr_aktif: true } });

const kas = {
  periodLabel: 'Desember 2026', wargaTerdaftar: 120, saldoAwal: 1000, saldoAkhir: 1500, masuk: 800, keluar: 300, transaksi: 3,
  fundRows: [{ name: 'Kas RT', saldoAwal: 1000, kasMasuk: 800, kasKeluar: 300, saldoAkhir: 1500 }],
  pemasukanIuran: [{ name: 'Iuran Kas RT', wajib: 120, lunas: 96, pembayar: 98, total: 700 }],
  pemasukanLain: [{ name: 'Sewa tenda', transaksi: 1, total: 100 }],
  pengeluaran: [{ date: '2026-12-03', fundName: 'Kas RT', description: 'Beli lampu (jalan)', officer: 'Bendahara', amount: 300 }],
  penerimaan: [{ date: '2026-12-01', fundName: 'Kas RT', description: 'Iuran Ahmad', officer: 'Bendahara', amount: 700 }],
};
for (const mode of ['summary', 'detail']) {
  const { blob, documentName } = buildKasPdf({ kas, mode, ctx });
  const s = await text(blob);
  ok(s.startsWith('%PDF-1.4') && s.trimEnd().endsWith('%%EOF'), `kas ${mode} PDF valid`);
  ok(s.includes('LAPORAN KAS BULANAN') && s.includes('PENERIMAAN PER JENIS IURAN') && s.includes('96 dari 120'), `kas ${mode} isi`);
  ok(s.includes('RINCIAN PENGELUARAN') && s.includes('Beli lampu \\(jalan\\)'), `kas ${mode} pengeluaran ikut (Ringkas juga)`);
  ok(s.includes('RINCIAN PENERIMAAN') === (mode === 'detail'), `kas ${mode} penerimaan per transaksi hanya di Rinci`);
  ok(s.includes('Warga terdaftar: 120 aktif'), 'baris warga terdaftar');
  ok(documentName === 'Laporan Kas Desember 2026');
}
const sp = { periodLabel: 'Desember 2026', saldoAwal: 1, saldoAkhir: 2, masuk: 1, keluar: 0, piutang: 5, angsuranMasuk: 1, pinjamanBaru: 0, pinjamanBaruCount: 0, pinjamanBerjalan: [], rekapSimpanan: [], totalSimpanan: 0, pengeluaran: [] };
ok((await text(buildSpPdf({ sp, mode: 'detail', ctx }).blob)).includes('LAPORAN SIMPAN PINJAM'), 'SP');
const rows = [{ nama: 'Ahmad', alamat: 'A1', total: 40000, tPerJenis: [{ nama: 'Kas RT', tunggakan: ['2026-11', '2026-12'], total: 40000 }] }];
const tg = await text(buildTunggakanPdf({ rows, sampaiLabel: 'Desember 2026', scopeLabel: 'Semua Wilayah', ctx }).blob);
ok(tg.includes('LAPORAN TUNGGAKAN IURAN') && tg.includes('2 bln') && tg.includes('Dokumen internal'), 'tunggakan');
const report = { nama: 'Ibu', pesertaCount: 2, totalSlots: 3, roundNo: 1, undianKe: 1, nominal: 100000, sudahSetor: 1, peserta: [{ nama: 'Ahmad', slots: 1, sisaSlot: 1, sudahSetor: true }], pemenang: [{ round: 1, bulan: '2026-11', nama: 'Budi', nominal: 300000 }] };
ok((await text(buildArisanPdf({ report, month: '2026-12', ctx }).blob)).includes('LAPORAN ARISAN'), 'arisan');

console.log(`[test-laporan-pdf] lolos ${passed} cek, gagal=0`);
