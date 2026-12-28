import { useEffect, useState } from 'react';

// Angka mundur menuju botol berputar. Dihitung ulang dari jam, jadi tidak meleset walau HP sempat lambat.
export default function HitungMundur({ mulaiPada }) {
  const [kini, setKini] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setKini(Date.now()), 200);
    return () => clearInterval(t);
  }, []);
  const sisa = Math.max(1, Math.ceil((mulaiPada - kini) / 1000));
  return (
    <div className="ar-mundur" role="timer" aria-label={`Botol berputar dalam ${sisa} detik`}>
      <strong key={sisa}>{sisa}</strong>
      <span>Botol segera berputar</span>
    </div>
  );
}
