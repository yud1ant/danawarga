import { useMemo, useState } from 'react';
import { susunSurat, UKURAN } from '../../lib/surat/susun';

// Surat di layar, disusun oleh penyusun yang sama dengan PDF. `tandai` memberi warna pada yang diisi aplikasi.
export default function KertasSurat({ template, kop, nilai, tandai = false }) {
  const halaman = useMemo(() => susunSurat({ template, kop, nilai }), [template, kop, nilai]);
  const [besar, setBesar] = useState(false); // di HP: ketuk untuk membaca, geser ke samping
  return <div className={`sr-lembar${besar ? ' besar' : ''}`}><button type="button" className="dt-tautan sr-besar" onClick={() => setBesar(!besar)}>{besar ? 'Kecilkan' : 'Perbesar surat'}</button><div className="sr-geser-surat">{halaman.map((h, i) => (
    <svg key={i} className="sr-kertas" onClick={() => setBesar(!besar)} viewBox={`0 0 ${UKURAN.l} ${UKURAN.t}`} role="img" aria-label={`Pratinjau ${template.nama || 'surat'}, halaman ${i + 1} dari ${halaman.length}`}>
      {tandai && h.map((x, n) => x.jenis === 'teks' && x.isi && <rect key={n} x={x.x - 0.5} y={x.y - x.u * 0.82} width={x.l + 1} height={x.u * 1.08} fill="#fef08a" />)}
      {h.map((x, n) => {
        if (x.jenis === 'teks') return <text key={n} x={x.x} y={x.y} fontSize={x.u} fontWeight={x.tebal ? 700 : 400} textLength={x.l} lengthAdjust="spacingAndGlyphs">{x.t}</text>;
        if (x.jenis === 'garis') return <line key={n} x1={x.x1} x2={x.x2} y1={x.y} y2={x.y} stroke="#000" strokeWidth={x.tebal} />;
        if (x.jenis === 'gambar') return <image key={n} href={x.src} x={x.x} y={x.y} width={x.l} height={x.t} />;
        return <g key={n} fill="none" stroke="#000"><rect x={x.x} y={x.y} width={x.s} height={x.s} strokeWidth=".8" />{x.centang && <path strokeWidth="1.4" d={`M${x.x + x.s * 0.18} ${x.y + x.s * 0.5} L${x.x + x.s * 0.42} ${x.y + x.s * 0.78} L${x.x + x.s * 0.85} ${x.y + x.s * 0.2}`} />}</g>;
      })}
    </svg>
  ))}</div></div>;
}
