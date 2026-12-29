// Pembuat PDF laporan tanpa library (dipindah dari LaporanPage lama, format sama):
// kop komunitas, garis ganda, judul, baris periode/jenis/halaman, kotak ringkasan, tabel,
// tanda tangan Ketua & Bendahara (QR opsional), footer DANAWARGA.
import QRCodeLib from 'qrcode';
import { fmt, fmtDate, fmtMonth } from '../../utils.js';
import { isMasjid, jabatanKetua } from '../masjid.js';
import { tanpaJenis } from '../namaKota.js';

export const MAX_ARCHIVE_FILE_SIZE = 5 * 1024 * 1024;

function textBytes(text) {
  return new TextEncoder().encode(text);
}

function concatBytes(parts) {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const output = new Uint8Array(total);
  let offset = 0;
  parts.forEach((part) => {
    output.set(part, offset);
    offset += part.length;
  });
  return output;
}

function createPdfFromStreams(streams) {
  const pageObjects = streams.map((stream, index) => ({
    pageId: 4 + (index * 2),
    contentId: 5 + (index * 2),
    stream,
  }));
  const pageKids = pageObjects.map(page => `${page.pageId} 0 R`).join(' ');
  const objects = [
    textBytes(`1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`),
    textBytes(`2 0 obj\n<< /Type /Pages /Kids [${pageKids}] /Count ${streams.length} >>\nendobj\n`),
    textBytes(`3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`),
  ];

  pageObjects.forEach(page => {
    const streamBytes = textBytes(page.stream);
    objects.push(textBytes(`${page.pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${page.contentId} 0 R >>\nendobj\n`));
    objects.push(textBytes(`${page.contentId} 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n${page.stream}\nendstream\nendobj\n`));
  });

  const parts = [textBytes('%PDF-1.4\n')];
  const offsets = [0];
  objects.forEach(object => {
    offsets.push(parts.reduce((sum, part) => sum + part.length, 0));
    parts.push(object);
  });
  const body = concatBytes(parts);
  const xrefOffset = body.length;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach(offset => {
    xref += `${String(offset).padStart(10, '0')} 00000 n \n`;
  });
  xref += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return new Blob([body, textBytes(xref)], { type: 'application/pdf' });
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function createSignatureQrPayload({ organizationName, role, name, documentName, reference, date }) {
  return [
    'DANAWARGA_SIGNATURE',
    `KOMUNITAS=${organizationName || 'DANAWARGA'}`,
    `DOKUMEN=${documentName || '-'}`,
    `REFERENSI=${reference || '-'}`,
    `JABATAN=${role || '-'}`,
    `NAMA=${name || '-'}`,
    `TANGGAL=${date || '-'}`,
  ].join('\n');
}

export function localDateStr(date = new Date()) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

function qrPdfCommands(value, x, y, size) {
  const qr = QRCodeLib.create(value || '-', { errorCorrectionLevel: 'M' });
  const matrixSize = qr.modules.size;
  const modules = qr.modules.data;
  const cellSize = size / matrixSize;
  const commands = [
    `q 1 g ${x - 2} ${y - 2} ${size + 4} ${size + 4} re f 0.8 G 0.3 w ${x - 2} ${y - 2} ${size + 4} ${size + 4} re S 0 g`,
  ];

  modules.forEach((isDark, index) => {
    if (!isDark) return;
    const col = index % matrixSize;
    const row = Math.floor(index / matrixSize);
    const px = x + (col * cellSize);
    const py = y + ((matrixSize - row - 1) * cellSize);
    commands.push(`${px.toFixed(2)} ${py.toFixed(2)} ${Math.max(cellSize, 0.6).toFixed(2)} ${Math.max(cellSize, 0.6).toFixed(2)} re f`);
  });

  commands.push('Q');
  return commands.join('\n');
}

// Huruf yang bisa dicetak font standar PDF saja; escape dilakukan sekali saat menulis teks.
const plain = (value) => String(value ?? '-')
  .normalize('NFKD')
  .replace(/[^\x20-\x7E]/g, '');
const sanitize = (value) => plain(value)
  .replace(/\\/g, '\\\\')
  .replace(/\(/g, '\\(')
  .replace(/\)/g, '\\)');
export const money = (value) => fmt(value).replace(/\u00a0/g, ' ');
export const fit = (value, length = 28) => {
  const clean = plain(value);
  return clean.length > length ? `${clean.slice(0, Math.max(0, length - 3))}...` : clean;
};

// Identitas dokumen dari pengaturan komunitas (sama dengan LaporanPage lama).
export const pdfContext = ({ settings = {}, user = {} } = {}) => {
  const createdDate = localDateStr();
  return {
    createdDate,
    todayLabel: fmtDate(createdDate),
    organizationName: settings?.nama_komunitas || settings?.nama_rt || 'DANAWARGA',
    subtitle: settings?.nama_rt || settings?.jenis_komunitas || 'Laporan Keuangan Komunitas',
    signatureCity: tanpaJenis(settings?.kota_komunitas) || 'Kota',
    ketuaName: settings?.ketua_komunitas || 'Ketua Komunitas',
    bendaharaName: settings?.bendahara_komunitas || user?.nama || user?.name || 'Bendahara',
    useSignatureQr: settings?.tanda_tangan_qr_aktif !== false,
    masjid: isMasjid(settings),
    jabatanKetua: jabatanKetua(settings),
    sebutan: isMasjid(settings) ? (settings?.sebutan_anggota || 'Jamaah') : 'Warga',
  };
};

export function createLaporanPdf({ ctx, title, periodLabel, jenisLabel, documentName }) {
  const streams = [];
  let text = [];
  let y = 792;
  let page = 0;
  const add = (value, x, size = 9) => {
    text.push(`BT /F1 ${size} Tf ${x} ${y} Td (${sanitize(value)}) Tj ET`);
  };
  const line = (x1, y1, x2, y2, width = '0.3') => {
    text.push(`${width} w ${x1} ${y1} m ${x2} ${y2} l S`);
  };
  const rect = (x, yPosition, width, height, fill = false, gray = '0.95') => {
    text.push(fill ? `${gray} g ${x} ${yPosition} ${width} ${height} re f 0 g` : `0.3 w ${x} ${yPosition} ${width} ${height} re S`);
  };
  const addFooter = () => {
    text.push('BT /F1 7 Tf 56 34 Td (Dokumen ini dibuat otomatis oleh aplikasi DANAWARGA. Powered by danawarga.id) Tj ET');
  };
  const titleX = Math.max(56, Math.round(297 - (String(title).length * 5.3)));
  const newPage = () => {
    if (text.length) {
      addFooter();
      streams.push(text.join('\n'));
    }
    page += 1;
    text = [];
    y = 792;
    add(String(ctx.organizationName).toUpperCase(), 56, 14);
    y -= 17;
    add(ctx.subtitle, 56, 8);
    y -= 17;
    line(56, y, 539, y, '0.8');
    y -= 6;
    line(56, y, 539, y, '0.3');
    y -= 30;
    add(title, titleX, 16);
    y -= 19;
    add(`Periode: ${periodLabel}`, 56, 9);
    add(`Jenis: ${jenisLabel}`, 230, 9);
    add(`Halaman ${page}`, 480, 9);
    y -= 24;
  };
  const ensureSpace = (height = 18) => {
    if (y - height < 56) newPage();
  };
  const row = (cells, xs, size = 8, height = 18) => {
    ensureSpace(height);
    cells.forEach((cell, index) => add(cell, xs[index], size));
    y -= height;
  };
  const section = (label) => row([label], [56], 11, 20);
  const note = (value) => row([value], [62], 8, 16);
  const tableHeader = (cells, xs, height = 20) => {
    ensureSpace(height);
    rect(56, y - 6, 483, height, true, '0.92');
    rect(56, y - 6, 483, height, false);
    cells.forEach((cell, index) => add(cell, xs[index], 8));
    y -= height;
    line(56, y + 8, 539, y + 8);
  };
  const tableRow = (cells, xs, height = 18) => {
    ensureSpace(height);
    cells.forEach((cell, index) => add(cell, xs[index], 7));
    line(56, y - 5, 539, y - 5, '0.2');
    y -= height;
  };
  const totalRow = (cells, xs) => {
    ensureSpace(20);
    rect(56, y - 5, 483, 20, true, '0.92');
    row(cells, xs, 8, 20);
  };
  const gap = (height = 10) => { y -= height; };
  // Kotak ringkasan: lebar mengikuti jumlah kotak (format lama 5 kotak = 90pt).
  const summaryBoxes = (boxes) => {
    ensureSpace(64);
    const count = Math.max(1, boxes.length);
    const width = count === 5 ? 90 : Math.floor((483 - ((count - 1) * 8)) / count);
    const step = count === 5 ? 98 : width + 8;
    boxes.forEach(([label, value], index) => {
      const x = 56 + (index * step);
      rect(x, y - 34, width, 42, true, index === 1 ? '0.94' : index === 2 ? '0.96' : '0.97');
      rect(x, y - 34, width, 42, false);
      text.push(`BT /F1 7 Tf ${x + 8} ${y - 7} Td (${sanitize(label)}) Tj ET`);
      text.push(`BT /F1 9 Tf ${x + 8} ${y - 24} Td (${sanitize(value)}) Tj ET`);
    });
    y -= 58;
  };
  const signatures = () => {
    ensureSpace(130);
    add(`${ctx.signatureCity}, ${ctx.todayLabel}`, 392, 9);
    y -= 26;
    add('Mengetahui,', 92, 9);
    add('Bendahara,', 392, 9);
    y -= 15;
    add(ctx.jabatanKetua || 'Ketua', 92, 9);
    if (ctx.useSignatureQr) {
      text.push(qrPdfCommands(createSignatureQrPayload({
        organizationName: ctx.organizationName,
        documentName,
        reference: periodLabel,
        role: ctx.masjid ? ctx.jabatanKetua : 'Ketua Komunitas',
        name: ctx.ketuaName,
        date: ctx.todayLabel,
      }), 120, y - 48, 42));
      text.push(qrPdfCommands(createSignatureQrPayload({
        organizationName: ctx.organizationName,
        documentName,
        reference: periodLabel,
        role: 'Bendahara Komunitas',
        name: ctx.bendaharaName,
        date: ctx.todayLabel,
      }), 410, y - 48, 42));
    }
    y -= 58;
    line(80, y, 220, y);
    line(360, y, 500, y);
    y -= 13;
    add(fit(ctx.ketuaName, 26), 92, 8);
    add(fit(ctx.bendaharaName, 26), 382, 8);
  };
  const toBlob = () => {
    signatures();
    addFooter();
    streams.push(text.join('\n'));
    return createPdfFromStreams(streams);
  };

  newPage();
  return { row, section, note, tableHeader, tableRow, totalRow, summaryBoxes, gap, toBlob };
}

const EMPTY = 'Tidak ada data pada periode ini.';

// ── Kas bulanan ──
export function buildKasPdf({ kas, mode, ctx }) {
  const documentName = `Laporan Kas ${kas.periodLabel}`;
  const pdf = createLaporanPdf({
    ctx,
    title: 'LAPORAN KAS BULANAN',
    periodLabel: kas.periodLabel,
    jenisLabel: mode === 'summary' ? 'Ringkas' : 'Rinci',
    documentName,
  });
  pdf.summaryBoxes([
    ['Saldo Awal', money(kas.saldoAwal)],
    ['Kas Masuk', money(kas.masuk)],
    ['Kas Keluar', money(kas.keluar)],
    ['Saldo Akhir', money(kas.saldoAkhir)],
    ['Transaksi', String(kas.transaksi)],
  ]);
  pdf.note(`${ctx.sebutan || 'Warga'} terdaftar: ${kas.wargaTerdaftar} aktif. Dana Simpan Pinjam dan dana arisan dilaporkan terpisah.`);
  pdf.gap(6);

  const dompetX = [62, 200, 292, 384, 476];
  pdf.section('RINGKASAN PER DOMPET');
  pdf.tableHeader(['Dompet Dana', 'Saldo Awal', 'Kas Masuk', 'Kas Keluar', 'Saldo Akhir'], dompetX);
  if (kas.fundRows.length === 0) pdf.tableRow([EMPTY, '', '', '', ''], dompetX);
  kas.fundRows.forEach(item => pdf.tableRow([
    fit(item.name, 24), money(item.saldoAwal), money(item.kasMasuk), money(item.kasKeluar), money(item.saldoAkhir),
  ], dompetX, 17));
  pdf.totalRow(['TOTAL', money(kas.saldoAwal), money(kas.masuk), money(kas.keluar), money(kas.saldoAkhir)], dompetX);
  pdf.gap(10);

  const iuranX = [62, 250, 360, 476];
  pdf.section(ctx.masjid ? 'PENERIMAAN PER JENIS' : 'PENERIMAAN PER JENIS IURAN');
  pdf.tableHeader(ctx.masjid ? ['Jenis', '', 'Transaksi', 'Diterima'] : ['Jenis Iuran', 'Warga Lunas', 'Pembayar', 'Diterima'], iuranX);
  if (kas.pemasukanIuran.length === 0 && kas.pemasukanLain.length === 0) pdf.tableRow([EMPTY, '', '', ''], iuranX);
  kas.pemasukanIuran.forEach(g => pdf.tableRow([
    fit(g.name, 34), g.wajib > 0 ? `${g.lunas} dari ${g.wajib}` : '-', `${g.pembayar} warga`, money(g.total),
  ], iuranX, 17));
  kas.pemasukanLain.forEach(g => pdf.tableRow([fit(g.name, 34), '-', `${g.transaksi} transaksi`, money(g.total)], iuranX, 17));
  pdf.totalRow(['TOTAL PENERIMAAN', '', '', money(kas.masuk)], iuranX);
  pdf.gap(10);

  const detailX = [62, 116, 196, 402, 476];
  const renderDetail = (label, rows) => {
    pdf.section(label);
    pdf.tableHeader(['Tanggal', 'Dana', 'Uraian', 'Petugas', 'Nominal'], detailX);
    if (rows.length === 0) pdf.tableRow([EMPTY, '', '', '', ''], detailX);
    rows.forEach(r => pdf.tableRow([r.date, fit(r.fundName, 14), fit(r.description, 38), fit(r.officer, 12), money(r.amount)], detailX, 16));
  };
  renderDetail('RINCIAN PENGELUARAN', kas.pengeluaran);
  if (mode !== 'summary') {
    pdf.gap(12);
    renderDetail('RINCIAN PENERIMAAN', kas.penerimaan);
  }
  pdf.gap(10);
  return { blob: pdf.toBlob(), documentName };
}

// ── Laporan Jumat (khusus masjid) ──
export function buildJumatPdf({ lap, ctx }) {
  const documentName = `Laporan Kas Jumat ${lap.jumat}`;
  const pdf = createLaporanPdf({ ctx, title: 'LAPORAN KAS JUMAT', periodLabel: lap.periodLabel, jenisLabel: 'Laporan Jumat', documentName });
  pdf.summaryBoxes([
    ['Saldo Awal', money(lap.awal)],
    ['Pemasukan', money(lap.masuk)],
    ['Pengeluaran', money(lap.keluar)],
    ['Saldo Akhir', money(lap.akhir)],
  ]);
  const danaX = [62, 200, 292, 384, 476];
  pdf.section('SALDO PER DANA');
  pdf.tableHeader(['Dana', 'Saldo Awal', 'Masuk', 'Keluar', 'Saldo Akhir'], danaX);
  if (lap.dana.length === 0) pdf.tableRow([EMPTY, '', '', '', ''], danaX);
  lap.dana.forEach(d => pdf.tableRow([fit(d.nama, 24), money(d.awal), money(d.masuk), money(d.keluar), money(d.akhir)], danaX, 17));
  pdf.totalRow(['TOTAL', money(lap.awal), money(lap.masuk), money(lap.keluar), money(lap.akhir)], danaX);
  if (lap.adaPindah) pdf.note('Uang yang dipindah antar dana tidak dihitung pada baris TOTAL.');
  pdf.gap(10);
  const perX = [62, 360, 476];
  [['PEMASUKAN', lap.masukPer, lap.masuk], ['PENGELUARAN', lap.keluarPer, lap.keluar]].forEach(([label, list, total]) => {
    pdf.section(label);
    pdf.tableHeader(['Jenis', 'Transaksi', 'Jumlah'], perX);
    if (list.length === 0) pdf.tableRow([EMPTY, '', ''], perX);
    list.forEach(g => pdf.tableRow([fit(g.nama, 50), `${g.transaksi}x`, money(g.total)], perX, 17));
    pdf.totalRow([`TOTAL ${label}`, '', money(total)], perX);
    pdf.gap(10);
  });
  return { blob: pdf.toBlob(), documentName };
}

// ── Daftar nama kurban (khusus masjid) ──
const barisNama = (teks, lebar) => teks.split(' ').reduce((baris, kata) => {
  const akhir = baris.at(-1);
  if (akhir && `${akhir} ${kata}`.length <= lebar) baris[baris.length - 1] = `${akhir} ${kata}`;
  else for (let i = 0; i < kata.length; i += lebar) baris.push(kata.slice(i, i + lebar));
  return baris;
}, []);

export function buildKurbanPdf({ kurban, daftar, ctx }) {
  const documentName = `Daftar Kurban ${kurban.judul}`;
  const pdf = createLaporanPdf({ ctx, title: 'DAFTAR NAMA KURBAN', periodLabel: fit(kurban.judul, 26), jenisLabel: 'Patungan Kurban', documentName });
  const jumlah = daftar.reduce((s, d) => s + d.orang.length, 0);
  pdf.summaryBoxes([['Hewan', `${daftar.length} ekor`], ['Peserta', `${jumlah} orang`]]);
  const x = [62, 100, 340];
  daftar.forEach(({ hewan, orang }) => {
    pdf.section(`${hewan.nama} (${orang.length} dari ${hewan.slot} slot)`);
    pdf.tableHeader(['No', 'Atas nama', 'Pemesan'], x);
    if (orang.length === 0) pdf.tableRow(['', 'Belum ada peserta', ''], x);
    orang.forEach((p, i) => {
      // Nama dibaca saat penyembelihan, jadi yang panjang dilanjutkan ke baris berikutnya, bukan dipotong.
      const nama = barisNama(plain(p.atas_nama), 50);
      nama.forEach((bagian, n) => pdf.tableRow(n ? ['', bagian, ''] : [String(i + 1), bagian, fit(p.pemesan, 42)], x, 17));
    });
    pdf.gap(10);
  });
  return { blob: pdf.toBlob(), documentName };
}

// ── Simpan pinjam ──
export function buildSpPdf({ sp, mode, ctx }) {
  const documentName = `Laporan Simpan Pinjam ${sp.periodLabel}`;
  const pdf = createLaporanPdf({ ctx, title: 'LAPORAN SIMPAN PINJAM', periodLabel: sp.periodLabel, jenisLabel: mode === 'summary' ? 'Ringkas' : 'Rinci', documentName });
  pdf.summaryBoxes([
    ['Saldo Awal SP', money(sp.saldoAwal)],
    ['Dana Masuk', money(sp.masuk)],
    ['Dana Keluar', money(sp.keluar)],
    ['Saldo Akhir SP', money(sp.saldoAkhir)],
    ['Sisa Piutang', money(sp.piutang)],
  ]);
  pdf.note(`Angsuran masuk: ${money(sp.angsuranMasuk)}.${sp.pendapatanBunga > 0 ? ` Pendapatan bunga: ${money(sp.pendapatanBunga)}.` : ''} Pinjaman baru: ${sp.pinjamanBaruCount} (${money(sp.pinjamanBaru)}).`);
  pdf.gap(6);

  const loanX = [62, 200, 280, 370, 476];
  pdf.section('PINJAMAN BERJALAN');
  pdf.tableHeader(['Nama', 'Tanggal', 'Pinjaman', 'Cicilan', 'Sisa'], loanX);
  if (sp.pinjamanBerjalan.length === 0) pdf.tableRow(['Tidak ada pinjaman berjalan.', '', '', '', ''], loanX);
  sp.pinjamanBerjalan.forEach(l => pdf.tableRow([
    fit(l.nama, 26), l.tanggal || '-', money(l.jumlah), l.tenor ? `${l.dibayar} dari ${l.tenor}` : `${l.dibayar}x`, money(l.sisa),
  ], loanX, 17));
  pdf.totalRow(['TOTAL SISA PIUTANG', '', '', '', money(sp.piutang)], loanX);
  pdf.gap(10);

  const simX = [62, 250, 362, 476];
  pdf.section('REKAP SIMPANAN ANGGOTA');
  pdf.tableHeader(['Nama', 'Total Setor', 'Total Tarik', 'Saldo'], simX);
  if (sp.rekapSimpanan.length === 0) pdf.tableRow(['Tidak ada saldo simpanan.', '', '', ''], simX);
  sp.rekapSimpanan.forEach(w => pdf.tableRow([fit(w.nama, 34), money(w.totalMasuk), money(w.totalTarik), money(w.saldo)], simX, 17));
  pdf.totalRow(['TOTAL SIMPANAN', '', '', money(sp.totalSimpanan)], simX);

  if (mode !== 'summary') {
    pdf.gap(12);
    const detailX = [62, 130, 476];
    pdf.section('RINCIAN PENGELUARAN DANA SP');
    pdf.tableHeader(['Tanggal', 'Uraian', 'Nominal'], detailX);
    if (sp.pengeluaran.length === 0) pdf.tableRow([EMPTY, '', ''], detailX);
    sp.pengeluaran.forEach(r => pdf.tableRow([r.date, fit(r.description, 60), money(r.amount)], detailX, 16));
  }
  pdf.gap(10);
  return { blob: pdf.toBlob(), documentName };
}

// ── Tunggakan iuran (hanya unduh, tidak diterbitkan) ──
export function buildTunggakanPdf({ rows, sampaiLabel, scopeLabel, ctx }) {
  const documentName = `Laporan Tunggakan Iuran s/d ${sampaiLabel}`;
  const pdf = createLaporanPdf({ ctx, title: 'LAPORAN TUNGGAKAN IURAN', periodLabel: `s/d ${sampaiLabel}`, jenisLabel: scopeLabel, documentName });
  const total = rows.reduce((s, w) => s + w.total, 0);
  pdf.summaryBoxes([
    ['Total Tunggakan', money(total)],
    ['Warga Menunggak', `${rows.length} warga`],
  ]);
  pdf.note('Dokumen internal pengurus. Tidak untuk disebarkan.');
  pdf.gap(6);
  const xs = [62, 190, 290, 380, 476];
  pdf.tableHeader(['Nama', 'Alamat', 'Jenis Iuran', 'Bulan', 'Jumlah'], xs);
  if (rows.length === 0) pdf.tableRow(['Semua warga sudah lunas.', '', '', '', ''], xs);
  rows.forEach(w => {
    w.tPerJenis.filter(j => j.tunggakan.length > 0).forEach((j, idx) => pdf.tableRow([
      idx === 0 ? fit(w.nama, 22) : '',
      idx === 0 ? fit(w.alamat || '-', 18) : '',
      fit(j.nama, 16),
      `${j.tunggakan.length} bln`,
      money(j.total),
    ], xs, 16));
  });
  pdf.totalRow(['TOTAL', '', '', '', money(total)], xs);
  pdf.gap(10);
  return { blob: pdf.toBlob(), documentName };
}

// ── Arisan ──
export function buildArisanPdf({ report, month, ctx }) {
  const monthLabel = fmtMonth(month);
  const documentName = `Laporan Arisan ${report.nama} ${monthLabel}`;
  const pdf = createLaporanPdf({ ctx, title: 'LAPORAN ARISAN', periodLabel: monthLabel, jenisLabel: fit(report.nama, 26), documentName });
  pdf.summaryBoxes([
    ['Peserta', `${report.pesertaCount} (${report.totalSlots} slot)`],
    ['Putaran', `${report.roundNo}, undian ${report.undianKe}x`],
    ['Setoran per Slot', money(report.nominal)],
    ['Sudah Setor', `${report.sudahSetor} dari ${report.pesertaCount}`],
  ]);
  pdf.gap(6);
  const pesertaX = [62, 280, 360, 450];
  pdf.section('PESERTA');
  pdf.tableHeader(['Nama', 'Slot', 'Sisa Slot', `Setor ${monthLabel}`], pesertaX);
  if (report.peserta.length === 0) pdf.tableRow(['Belum ada peserta.', '', '', ''], pesertaX);
  report.peserta.forEach(p => pdf.tableRow([fit(p.nama, 40), String(p.slots), String(p.sisaSlot), p.sudahSetor ? 'Sudah' : 'Belum'], pesertaX, 16));
  pdf.gap(10);
  const winX = [62, 130, 230, 476];
  pdf.section('PEMENANG');
  pdf.tableHeader(['Putaran', 'Bulan', 'Nama', 'Nominal'], winX);
  if (report.pemenang.length === 0) pdf.tableRow(['Belum ada pemenang.', '', '', ''], winX);
  report.pemenang.forEach(w => pdf.tableRow([String(w.round), w.bulan ? fmtMonth(w.bulan) : '-', fit(w.nama, 40), w.nominal ? money(w.nominal) : '-'], winX, 16));
  pdf.gap(10);
  return { blob: pdf.toBlob(), documentName };
}
