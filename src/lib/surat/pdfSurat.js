// Halaman hasil susunSurat -> berkas PDF, tanpa library. Huruf Times bawaan PDF, logo sebagai JPEG.
import { UKURAN } from './susun.js';

const byte = s => Uint8Array.from(s, c => c.charCodeAt(0) & 255);
const n = x => Number(x.toFixed(2));
const aman = s => s.replace(/[\\()]/g, '\\$&');

// Ukuran gambar dibaca dari berkas JPEG-nya sendiri.
const ukuranJpeg = b => {
  for (let i = 2; i < b.length - 9;) {
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1];
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { t: b[i + 5] * 256 + b[i + 6], l: b[i + 7] * 256 + b[i + 8], warna: b[i + 9] };
    i += 2 + b[i + 2] * 256 + b[i + 3];
  }
  return null;
};
export const letakGambar = (g, u) => { const s = Math.min(g.l / u.l, g.t / u.t); return { l: u.l * s, t: u.t * s, x: g.x + (g.l - u.l * s) / 2, y: g.y + (g.t - u.t * s) / 2 }; };

const perintah = (x, logo) => {
  const y = v => n(UKURAN.t - v);
  if (x.jenis === 'teks') return `BT /${x.tebal ? 'F2' : 'F1'} ${n(x.u)} Tf 1 0 0 1 ${n(x.x)} ${y(x.y)} Tm (${aman(x.t)}) Tj ET`;
  if (x.jenis === 'garis') return `${x.tebal} w ${n(x.x1)} ${y(x.y)} m ${n(x.x2)} ${y(x.y)} l S`;
  if (x.jenis === 'kotak') {
    const s = x.s, centang = x.centang ? ` 1.4 w ${n(x.x + s * 0.18)} ${y(x.y + s * 0.5)} m ${n(x.x + s * 0.42)} ${y(x.y + s * 0.78)} l ${n(x.x + s * 0.85)} ${y(x.y + s * 0.2)} l S` : '';
    return `0.8 w ${n(x.x)} ${y(x.y + s)} ${n(s)} ${n(s)} re S${centang}`;
  }
  if (x.jenis === 'gambar' && logo) { const p = letakGambar(x, logo.u); return `q ${n(p.l)} 0 0 ${n(p.t)} ${n(p.x)} ${y(p.y + p.t)} cm /Logo Do Q`; }
  return '';
};

export function pdfSurat(halaman) {
  const src = halaman.flat().find(x => x.jenis === 'gambar')?.src || '';
  let logo = null;
  if (src.startsWith('data:image/jpeg;base64,')) { const isi = byte(atob(src.split(',')[1])), u = ukuranJpeg(isi); if (u) logo = { isi, u }; }
  const objek = [], tambah = (...bagian) => { objek.push(bagian); return objek.length; };
  tambah('<< /Type /Catalog /Pages 2 0 R >>');
  tambah(''); // daftar halaman, diisi di bawah
  tambah('<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman /Encoding /WinAnsiEncoding >>');
  tambah('<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold /Encoding /WinAnsiEncoding >>');
  const idLogo = logo && tambah(`<< /Type /XObject /Subtype /Image /Width ${logo.u.l} /Height ${logo.u.t} /ColorSpace /${logo.u.warna === 1 ? 'DeviceGray' : 'DeviceRGB'} /BitsPerComponent 8 /Filter /DCTDecode /Length ${logo.isi.length} >>\nstream\n`, logo.isi, '\nendstream');
  const id = halaman.map(h => {
    const isi = h.map(x => perintah(x, logo)).filter(Boolean).join('\n');
    const c = tambah(`<< /Length ${isi.length} >>\nstream\n${isi}\nendstream`);
    return tambah(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${UKURAN.l} ${UKURAN.t}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>${idLogo ? ` /XObject << /Logo ${idLogo} 0 R >>` : ''} >> /Contents ${c} 0 R >>`);
  });
  objek[1] = [`<< /Type /Pages /Kids [${id.map(x => `${x} 0 R`).join(' ')}] /Count ${id.length} >>`];
  const bagian = [byte('%PDF-1.4\n')], letak = [];
  let posisi = bagian[0].length;
  const tulis = x => { const b = typeof x === 'string' ? byte(x) : x; bagian.push(b); posisi += b.length; };
  objek.forEach((o, i) => { letak.push(posisi); tulis(`${i + 1} 0 obj\n`); o.forEach(tulis); tulis('\nendobj\n'); });
  const xref = posisi;
  tulis(`xref\n0 ${objek.length + 1}\n0000000000 65535 f \n${letak.map(x => `${String(x).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objek.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(bagian, { type: 'application/pdf' });
}
