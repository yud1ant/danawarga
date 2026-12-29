import { useEffect, useRef, useState } from 'react';
import { PUTAR_RODA_MS, acakIndeks, sudutRoda } from '../../lib/kocokGratis';

const WARNA = ['#be123c', '#1d4ed8', '#047857', '#b45309', '#6d28d9', '#0f766e'];
const titik = (derajat, r) => {
  const a = (derajat - 90) * (Math.PI / 180);
  return `${(150 + r * Math.cos(a)).toFixed(2)} ${(150 + r * Math.sin(a)).toFixed(2)}`;
};
// Irisan pertama dan terakhir bertetangga, jadi warnanya tidak boleh sama.
const warna = (i, n) => (i === n - 1 && i > 0 && i % WARNA.length === 0 ? WARNA[3] : WARNA[i % WARNA.length]);

// peserta: [{ id, label }]. pemenang: id yang sudah dipilih induknya; roda hanya menampilkannya.
export default function RodaPutar({ peserta, pemenang, onSelesai }) {
  const [sudut, setSudut] = useState(0);
  const selesai = useRef(onSelesai);
  useEffect(() => { selesai.current = onSelesai; });
  const n = peserta.length;

  useEffect(() => {
    if (!pemenang) return undefined;
    const indeks = peserta.findIndex(p => p.id === pemenang);
    const geser = (acakIndeks(81) - 40) / 100;
    const mulai = requestAnimationFrame(() => setSudut(sudutRoda(indeks, n, 9, geser)));
    const timer = setTimeout(() => selesai.current(), PUTAR_RODA_MS + 100);
    return () => { cancelAnimationFrame(mulai); clearTimeout(timer); };
    // Induk mengganti key untuk setiap kocokan, jadi roda berputar satu kali per pemenang.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pemenang]);

  const lebar = 360 / Math.max(1, n);
  const huruf = n > 60 ? 6 : n > 36 ? 7.5 : n > 20 ? 9.5 : n > 10 ? 12 : 14;
  const maks = n > 20 ? 16 : 13;
  return (
    <div className="ka-roda">
      <span className="ka-jarum" aria-hidden="true" />
      <svg viewBox="0 0 300 300" role="img" aria-label={`Roda putar berisi ${n} nama`} style={{ transform: `rotate(${sudut}deg)`, transitionDuration: `${PUTAR_RODA_MS}ms` }}>
        {n === 1 ? <circle cx="150" cy="150" r="146" fill={WARNA[0]} /> : peserta.map((p, i) => (
          <path key={p.id} d={`M150 150 L${titik(i * lebar, 146)} A146 146 0 ${lebar > 180 ? 1 : 0} 1 ${titik((i + 1) * lebar, 146)} Z`} fill={warna(i, n)} stroke="#fff" strokeWidth={n > 40 ? 0.6 : 1.5} />
        ))}
        {peserta.map((p, i) => (
          <text key={p.id} x="288" y="150" textAnchor="end" dominantBaseline="central" fill="#fff" fontSize={huruf} fontWeight="700" transform={`rotate(${(i + 0.5) * lebar - 90} 150 150)`}>
            {p.label.length > maks ? `${p.label.slice(0, maks - 1)}…` : p.label}
          </text>
        ))}
        <circle cx="150" cy="150" r="17" fill="#fff" />
      </svg>
    </div>
  );
}
