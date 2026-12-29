import { useState } from 'react';
import { Link } from 'react-router-dom';
import './KartuKota.css';

const TUNDA = 7 * 24 * 60 * 60 * 1000;
const kunci = komunitas => `dw_kartu_rekening_nanti_${komunitas}`;
const ditutup = komunitas => {
  try { return Date.now() - Number(localStorage.getItem(kunci(komunitas)) || 0) < TUNDA; } catch { return false; }
};

// Ajakan mengisi rekening atau QRIS, hanya di Home mode admin. "Nanti" menyembunyikannya 7 hari di HP ini.
export default function KartuRekening({ komunitas }) {
  const [tutup, setTutup] = useState(() => ditutup(komunitas));
  if (tutup) return null;
  const nanti = () => {
    try { localStorage.setItem(kunci(komunitas), String(Date.now())); } catch { /* penyimpanan penuh: muncul lagi nanti */ }
    setTutup(true);
  };
  return (
    <section className="kk-kartu" aria-labelledby="kr-judul">
      <h2 id="kr-judul">Warga belum bisa bayar lewat aplikasi</h2>
      <p>Isi rekening atau QRIS komunitas supaya warga tahu harus transfer ke mana.</p>
      <div className="kk-tombol">
        <button type="button" className="btn-ghost" onClick={nanti}>Nanti</button>
        <Link to="/settings?tab=bayar" className="btn-primary">Isi sekarang</Link>
      </div>
    </section>
  );
}
