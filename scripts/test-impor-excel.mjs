// Impor warga dari Excel: pembaca .xlsx, kebiasaan Excel (angka 0 hilang, tanggal jadi angka), dan pesan salah berkas.
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { readFileSync, readdirSync } from 'node:fs';
import { bacaExcel, bukaDeflate } from '../src/lib/bacaExcel.js';
import { buatExcel } from '../src/lib/excelSederhana.js';
import { BARIS_CONTOH, JUDUL_KOLOM, bacaBerkasWarga, barisUnduhWarga } from '../src/lib/imporWarga.js';

const satukan = async bagian => new Uint8Array(await new Blob(bagian).arrayBuffer());
const teks = s => new TextEncoder().encode(s);

// Pembuka kompresi: tanpa kompresi, tabel tetap, tabel dinamis, dan data acak.
let acak = 7; const angka = n => { acak = (acak * 1103515245 + 12345) & 0x7fffffff; return acak % n; };
for (let i = 0; i < 120; i += 1) {
  const n = [0, 1, 40, 5000, 90000][i % 5];
  const asli = Uint8Array.from({ length: n }, () => (i % 3 ? 97 + angka(1 + (i % 26)) : angka(256)));
  assert.deepEqual(bukaDeflate(deflateRawSync(asli, { level: i % 10, strategy: i % 7 === 0 ? 4 : 0 }), n), asli);
}
const padat = deflateRawSync(teks('warga '.repeat(500)));
assert.throws(() => bukaDeflate(padat.subarray(0, 10), 3000));
assert.throws(() => bukaDeflate(padat, 100), /ukuran/);
assert.throws(() => bukaDeflate(padat, 1e9), /terlalu besar/);

// Berkas seperti buatan Excel: terkompresi, teks di sharedStrings, lembar kedua yang dipakai.
const zip = (berkas) => {
  const lokal = []; const pusat = []; let posisi = 0;
  for (const [nama, isi] of berkas) {
    const n = Buffer.from(nama); const mentah = Buffer.from(isi); const d = deflateRawSync(mentah);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50); h.writeUInt16LE(8, 8); h.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50); c.writeUInt16LE(8, 10); c.writeUInt32LE(d.length, 20); c.writeUInt32LE(mentah.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(posisi, 42);
    lokal.push(h, n, d); pusat.push(c, n); posisi += 30 + n.length + d.length;
  }
  const p = Buffer.concat(pusat); const u = Buffer.alloc(22); u.writeUInt32LE(0x06054b50); u.writeUInt16LE(berkas.length, 10); u.writeUInt32LE(p.length, 12); u.writeUInt32LE(posisi, 16);
  return new Uint8Array(Buffer.concat([...lokal, p, u]));
};
const contoh = ({ awalan = '', sejak1904 = false } = {}) => {
  const x = awalan;
  return zip([
    ['xl/workbook.xml', `<${x}workbook><${x}workbookPr${sejak1904 ? ' date1904="1"' : ''}/><${x}sheets><${x}sheet name="Kas" sheetId="1" r:id="rId1"/><${x}sheet name="Warga" sheetId="2" r:id="rId2"/></${x}sheets></${x}workbook>`],
    ['xl/_rels/workbook.xml.rels', '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="/xl/worksheets/sheet2.xml"/></Relationships>'],
    ['xl/sharedStrings.xml', `<${x}sst>${['Daftar Warga RT 05', 'Nama Warga', 'Username (wajib)', 'No. HP', 'Tanggal Lahir', 'Siti &amp; Aminah'].map(t => `<${x}si><${x}t>${t}</${x}t></${x}si>`).join('')}<${x}si><${x}r><${x}t xml:space="preserve">Budi </${x}t></${x}r><${x}r><${x}t>Santoso</${x}t></${x}r></${x}si></${x}sst>`],
    ['xl/worksheets/sheet1.xml', `<${x}worksheet><${x}sheetData><${x}row r="1"><${x}c r="A1"><${x}v>5</${x}v></${x}c></${x}row></${x}sheetData></${x}worksheet>`],
    ['xl/worksheets/sheet2.xml', `<${x}worksheet><${x}cols><${x}col min="1" max="1"/></${x}cols><${x}sheetData>`
      + `<${x}row r="1"><${x}c r="A1" t="s"><${x}v>0</${x}v></${x}c></${x}row><${x}row r="2"/>`
      + `<${x}row r="3"><${x}c r="A3" t="s"><${x}v>1</${x}v></${x}c><${x}c r="B3" s="1"/><${x}c r="C3" t="s"><${x}v>2</${x}v></${x}c><${x}c r="D3" t="s"><${x}v>3</${x}v></${x}c><${x}c r="E3" t="s"><${x}v>4</${x}v></${x}c></${x}row>`
      + `<${x}row r="4"><${x}c r="A4" t="s"><${x}v>5</${x}v></${x}c><${x}c r="C4" t="str"><${x}f>LOWER("SITI")</${x}f><${x}v>siti</${x}v></${x}c><${x}c r="D4"><${x}v>8.1234567890E10</${x}v></${x}c><${x}c r="E4" s="3"><${x}v>29348</${x}v></${x}c></${x}row>`
      + `<${x}row r="5"><${x}c r="A5" t="s"><${x}v>6</${x}v></${x}c><${x}c r="C5"><${x}v>81234567891</${x}v></${x}c><${x}c r="E5" t="inlineStr"><${x}is><${x}t>7/5/1980</${x}t></${x}is></${x}c></${x}row>`
      + `<${x}row r="6"><${x}c r="A6" t="inlineStr"><${x}is><${x}t>Tanpa Username</${x}t></${x}is></${x}c></${x}row>`
      + `<${x}row r="7"><${x}c r="A7" t="inlineStr"><${x}is><${x}t>NIK Bulat</${x}t></${x}is></${x}c><${x}c r="C7"><${x}v>3578010101800001</${x}v></${x}c></${x}row>`
      + `<${x}row r="8"><${x}c r="A8" s="1"/></${x}row></${x}sheetData></${x}worksheet>`],
  ]);
};
for (const awalan of ['', 'x:']) {
  const { warga, dilewati, galat } = bacaBerkasWarga(contoh({ awalan }).buffer);
  assert.equal(galat, undefined);
  assert.deepEqual(warga.map(w => [w.nama, w.username, w.no_hp, w.tanggal_lahir]), [
    ['Siti & Aminah', 'siti', '081234567890', '1980-05-07'],
    ['Budi Santoso', '081234567891', '', '1980-05-07'],
  ]);
  assert.equal(dilewati, 2, 'tanpa username dan NIK yang sudah dibulatkan Excel');
}
assert.equal(bacaBerkasWarga(contoh({ sejak1904: true }).buffer).warga[0].tanggal_lahir, '1984-05-08');

// Template dan hasil unduhan bisa langsung diimpor lagi.
const template = bacaBerkasWarga((await satukan(buatExcel([JUDUL_KOLOM, ...BARIS_CONTOH]))).buffer);
assert.deepEqual([template.warga.length, template.dilewati, template.warga[0].no_hp, template.warga[0].tanggal_lahir], [2, 0, '081234567890', '1980-05-07']);
const daftar = [
  { nama: "Nur'aini <RT>", hp: '0811', hp2: '6281200000001', alamat: 'Blok A, No. 1', dawis: 'Melati', custom_values: { tanggal_lahir: '1990-01-02' }, password: 'rahasia' },
  { nama: 'Akun anak', hp: 'anak', is_sub_account: true }, { nama: 'Admin saja', hp: 'adm', roles: ['admin'] },
];
const unduhan = barisUnduhWarga(daftar);
assert.ok(!JSON.stringify(unduhan).includes('rahasia'));
assert.deepEqual(bacaBerkasWarga((await satukan(buatExcel(unduhan))).buffer).warga, [
  { nama: "Nur'aini <RT>", username: '0811', no_hp: '6281200000001', alamat: 'Blok A, No. 1', tanggal_lahir: '1990-01-02', dawis: 'Melati', password_default: '' },
]);

// CSV lama tetap terbaca, isinya tidak diubah.
const csv = bacaBerkasWarga(teks("\uFEFFnama;username;no_hp;alamat;tanggal_lahir;koordinator;password_default\r\nBudi;budi;'0812;\"Jl. A; 1\";5/7/1980;;123\r\n;;;;;;\r\n").buffer);
assert.deepEqual(csv, { warga: [{ nama: 'Budi', username: 'budi', no_hp: '0812', alamat: 'Jl. A; 1', tanggal_lahir: '5/7/1980', dawis: '', password_default: '123' }], dilewati: 0 });

// Berkas salah: ada pesan yang bisa diikuti, tidak pernah melempar galat.
const galat = b => bacaBerkasWarga(b.buffer).galat;
assert.match(galat(new Uint8Array()), /kosong/);
assert.match(galat(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0])), /\.xlsx/);
assert.match(galat(new Uint8Array([0xff, 0xd8, 0, 1])), /bukan Excel/);
assert.match(galat(contoh().slice(0, 300)), /tidak terbaca/);
assert.match(galat(teks('alamat,kota\nA,B')), /Kolom Nama/);
assert.deepEqual(bacaBerkasWarga(teks('nama,alamat,lunas sampai\nA,B,Des 2026').buffer), { warga: [{ nama: 'A', username: '', no_hp: '', alamat: 'B', tanggal_lahir: '', dawis: '', password_default: '', lunas: 'Des 2026' }], dilewati: 0, tanpaUsername: true });
assert.match(galat(teks('nama,username\nA,')), /Belum ada warga/);

// Berkas Excel sungguhan yang ada di situs.
const map = new URL('../public/unduhan/', import.meta.url);
for (const f of readdirSync(map).filter(n => n.endsWith('.xlsx'))) {
  const { lembar } = bacaExcel(new Uint8Array(readFileSync(new URL(f, map))));
  assert.ok(lembar.length && lembar.some(l => l.baris.flat().some(v => v !== '')), f);
}

// Layar impor tidak lagi menyebut CSV.
const layar = readFileSync(new URL('../src/components/ImportExportWarga.jsx', import.meta.url), 'utf8') + readFileSync(new URL('../src/components/AdminSettingsGuide.jsx', import.meta.url), 'utf8');
assert.ok(!/>[^<{]*\bCSV\b|'[^']*\bCSV\b/.test(layar));

console.log('OK test-impor-excel');
