import { useState } from 'react';
import { Link } from 'react-router-dom';

// Hero landing: menunjukkan dua cara memakai aplikasi. "Pengurus saja" tampil lebih dulu karena
// banyak pengurus mengira warga wajib ikut memakai aplikasi. HP hanya bergerak saat pilihan ditekan.
const PILIHAN = [
  { id: 'pengurus', label: 'Pengurus saja' },
  { id: 'warga', label: 'Pengurus + warga' },
];

export default function HeroPakai() {
  const [mode, setMode] = useState('pengurus');
  const pengurusSaja = mode === 'pengurus';
  return (
    <div className="dw-hero-item dw-hero-dual-wrap" data-mode={mode}>
      <p className="dw-pakai-judul" id="dw-pakai-judul">Bisa digunakan oleh:</p>
      <div className="dw-pakai-pilih" role="group" aria-labelledby="dw-pakai-judul">
        {PILIHAN.map(p => (
          <button key={p.id} type="button" aria-pressed={mode === p.id} onClick={() => setMode(p.id)}>
            {p.label}
          </button>
        ))}
      </div>
      <div className="dw-pakai-ket">
        <p data-untuk="pengurus">
          Pengurus yang mencatat. Bukti setoran dikirim ke WA warga, cukup dibuka lewat link.{' '}
          <Link to="/aplikasi-kas-rt-tanpa-warga-pakai-aplikasi/">Lihat caranya</Link>
        </p>
        <p data-untuk="warga">
          Warga yang mau bisa cek iuran dan kirim bukti bayar sendiri. Yang tidak, tetap dicatat pengurus.
        </p>
      </div>
      <div className="dw-hero-dual-stage">
        <div className="dw-hero-dual-phone dw-hero-dual-back">
          <img
            src="/screenshots/dashboard-admin-kas-rt.png"
            alt="Tampilan Dashboard Admin DANAWARGA"
            width="390"
            height="820"
            fetchPriority="high"
          />
        </div>
        <div className="dw-hero-dual-phone dw-hero-dual-front" aria-hidden={pengurusSaja}>
          <img
            src="/screenshots/beranda-iuran-warga.png"
            alt="Tampilan Beranda Warga DANAWARGA"
            width="390"
            height="820"
          />
        </div>
        <div className="dw-pakai-wa" aria-hidden={!pengurusSaja}>
          <b>WhatsApp ke Bu Ratna</b>
          Iuran bulan ini Rp 50.000 sudah diterima.
          <span>Lihat bukti setoran</span>
        </div>
      </div>
    </div>
  );
}
