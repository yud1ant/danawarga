// Membuat berkas .xlsx satu lembar tanpa pustaka tambahan. Teks selalu ditulis sebagai teks, jadi NIK tidak berubah
// menjadi 3,3E+15 dan isian yang diawali "=" tidak pernah dijalankan sebagai rumus.
const aman = v => String(v)
  // eslint-disable-next-line no-control-regex
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const huruf = n => (n < 26 ? String.fromCharCode(65 + n) : huruf(Math.floor(n / 26) - 1) + String.fromCharCode(65 + (n % 26)));

const TABEL_CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = b => { let c = 0xffffffff; for (const x of b) c = TABEL_CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

const zip = berkas => {
  const lokal = []; const pusat = []; let posisi = 0;
  const kepala = (ukuran, isi) => { const d = new DataView(new ArrayBuffer(ukuran)); isi.forEach(([p, v, b]) => (b === 4 ? d.setUint32(p, v, true) : d.setUint16(p, v, true))); return new Uint8Array(d.buffer); };
  berkas.forEach(([nama, teks]) => {
    const n = new TextEncoder().encode(nama); const isi = new TextEncoder().encode(teks); const crc = crc32(isi);
    lokal.push(kepala(30, [[0, 0x04034b50, 4], [4, 20], [6, 0x800], [12, 0x21], [14, crc, 4], [18, isi.length, 4], [22, isi.length, 4], [26, n.length]]), n, isi);
    pusat.push(kepala(46, [[0, 0x02014b50, 4], [4, 20], [6, 20], [8, 0x800], [14, 0x21], [16, crc, 4], [20, isi.length, 4], [24, isi.length, 4], [28, n.length], [42, posisi, 4]]), n);
    posisi += 30 + n.length + isi.length;
  });
  const panjang = pusat.reduce((a, b) => a + b.length, 0);
  return [...lokal, ...pusat, kepala(22, [[0, 0x06054b50, 4], [8, berkas.length], [10, berkas.length], [12, panjang, 4], [16, posisi, 4]])];
};

// `baris[0]` = judul kolom. Sel berupa number ditulis sebagai angka, selain itu teks.
export const buatExcel = (baris, lembar = 'Data') => {
  const sel = (v, b, k, gaya) => (typeof v === 'number' && Number.isFinite(v)
    ? `<c r="${huruf(k)}${b}"><v>${v}</v></c>`
    : `<c r="${huruf(k)}${b}" t="inlineStr"${gaya}><is><t xml:space="preserve">${aman(v ?? '')}</t></is></c>`);
  const lebar = baris[0].map((_, k) => Math.min(45, Math.max(6, ...baris.slice(0, 200).map(b => String(b[k] ?? '').length + 2))));
  const akhir = `${huruf(baris[0].length - 1)}${baris.length}`;
  const awal = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const ns = 'http://schemas.openxmlformats.org';
  return zip([
    ['[Content_Types].xml', `${awal}<Types xmlns="${ns}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`],
    ['_rels/.rels', `${awal}<Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${awal}<workbook xmlns="${ns}/spreadsheetml/2006/main" xmlns:r="${ns}/officeDocument/2006/relationships"><sheets><sheet name="${aman(lembar.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31))}" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${awal}<Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${ns}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', `${awal}<styleSheet xmlns="${ns}/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs></styleSheet>`],
    ['xl/worksheets/sheet1.xml', `${awal}<worksheet xmlns="${ns}/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${lebar.map((l, k) => `<col min="${k + 1}" max="${k + 1}" width="${l}" customWidth="1"/>`).join('')}</cols><sheetData>${baris.map((b, i) => `<row r="${i + 1}">${b.map((v, k) => sel(v, i + 1, k, i ? '' : ' s="1"')).join('')}</row>`).join('')}</sheetData><autoFilter ref="A1:${akhir}"/></worksheet>`],
  ]);
};

export const unduhExcel = (baris, namaBerkas, lembar) => {
  const url = URL.createObjectURL(new Blob(buatExcel(baris, lembar), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = namaBerkas;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
};
