import { useEffect, useRef, useState } from 'react';

// Server tidak mengirim kemajuan, jadi batangnya perkiraan dari lama bacaan yang biasa (5 sampai 30 detik, tergantung penyedia):
// melambat mendekati penuh dan tidak pernah penuh sebelum jawabannya datang. Hitungan detiknya yang pasti.
export default function ProgresBaca() {
  const [detik, setDetik] = useState(0);
  const kotak = useRef(null);
  useEffect(() => {
    const mulai = Date.now(), jam = setInterval(() => setDetik((Date.now() - mulai) / 1000), 500);
    kotak.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    return () => clearInterval(jam);
  }, []);
  const lama = detik >= 30;
  return (
    <div className="sr-progres" ref={kotak}>
      <div className="sr-progres-atas"><b role="status">{lama ? 'Masih membaca, lebih lama dari biasanya' : 'Sedang membaca surat'}</b><span>{Math.floor(detik)} detik</span></div>
      <div className="sr-batang" role="progressbar" aria-label="Membaca surat"><i style={{ width: `${Math.round(6 + 90 * (1 - Math.exp(-detik / 7)))}%` }} /></div>
      <p>{lama ? 'Tunggu sebentar lagi. Paling lama dua menit.' : 'Biasanya kurang dari setengah menit. Jangan tutup halaman ini.'}</p>
    </div>
  );
}
