import { useState } from 'react';
import useAuthStore from '../store/authStore';
import { tipsDitutup, tutupTips } from '../lib/tipsHalaman';
import '../pages/DaftarWarga.css';

export const DaftarTips = ({ isi }) => <ul className="dw-tips">{isi.map(([ikon, teks]) => <li key={teks}><span aria-hidden="true">{ikon}</span>{teks}</li>)}</ul>;

// Muncul sampai ditutup, lalu menyusut jadi tautan "Tips" supaya bisa dibuka lagi (`tautan={false}` = tanpa tautan).
export default function TipsHalaman({ halaman, judul, isi, tombol, onTombol, tautan = true }) {
  const akun = useAuthStore(s => s.user?.account_id || s.user?.id || '');
  const [buka, setBuka] = useState(null); // null = ikut catatan di HP
  if (!akun) return null;
  if (!(buka ?? !tipsDitutup(halaman, akun))) {
    return tautan ? <button type="button" className="dw-link dw-tips-buka" onClick={() => setBuka(true)}>💡 Tips halaman ini</button> : null;
  }
  const tutup = () => { tutupTips(halaman, akun); setBuka(false); };
  return (
    <section className="dw-panel" aria-labelledby={`tips-${halaman}`}>
      <div className="dw-panel-head"><h2 id={`tips-${halaman}`}>{judul}</h2></div>
      <DaftarTips isi={isi} />
      <div className="dw-actions">
        <button type="button" className="dw-btn main" onClick={() => { tutup(); onTombol(); }}>{tombol}</button>
        <button type="button" className="dw-btn ghost" onClick={tutup}>Mengerti</button>
      </div>
    </section>
  );
}
