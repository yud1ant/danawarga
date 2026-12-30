import { useState } from 'react';
import { Link } from 'react-router-dom';
import FiturBelumAktif from './FiturBelumAktif';
import { jalanPintas } from '../lib/fiturKomunitas';
import './JalanPintasHome.css';

const IKON = {
  data_warga: ['#ede9fe', '#6d28d9', <><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="8.5" cy="11" r="2" /><path d="M5.5 16a3 3 0 0 1 6 0" /><path d="M14.5 10h4M14.5 14h4" /></>],
  surat: ['#cffafe', '#0e7490', <><path d="M8 3h6l4 4v14H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" /><path d="M14 3v4h4" /><path d="M9 12h6" /><path d="M9 16h5" /></>],
  laporan: ['#dcfce7', '#15803d', <><path d="M4 20h16" /><path d="M7 16v-4" /><path d="M12 16V6" /><path d="M17 16V9" /></>],
  tamu: ['#ffe4e6', '#e11d48', <><rect x="4" y="8" width="16" height="12" rx="2.5" /><path d="M9 8V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" /><path d="M9 12v4" /><path d="M15 12v4" /></>],
  polling: ['#ffe4e6', '#e11d48', <><path d="M4 7h16v12H4z" /><path d="M8 11l2 2 4-4" /></>],
  danaku: ['#dbeafe', '#2563eb', <><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H17v4" /><rect x="4" y="7.5" width="16" height="12" rx="2.5" /><path d="M16 13.5h.01" /></>],
  riwayat: ['#dcfce7', '#15803d', <><path d="M4 12a8 8 0 1 0 2.6-5.9" /><path d="M4 4v4h4" /><path d="M12 8v4.5l3 1.8" /></>],
  nomor: ['#fef3c7', '#b45309', <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7l.4 2.6a2 2 0 0 1-.6 1.8L7 9.9a16 16 0 0 0 7.1 7.1l1.8-1.9a2 2 0 0 1 1.8-.6l2.6.4a2 2 0 0 1 1.7 2z" />],
};

// Jalan pintas di Home, supaya menu yang sering dicari tidak perlu lewat "Lainnya".
// `jumlahSurat`: surat yang perlu dilihat, sama dengan angka di menu Surat.
export default function JalanPintasHome({ settings, mode = 'warga', jumlahSurat = 0 }) {
  const [info, setInfo] = useState(null);
  const daftar = jalanPintas(settings, mode);
  if (!daftar.length) return null;
  return (
    <nav className="jp-baris" aria-label="Jalan pintas" style={{ '--jp-kolom': daftar.length > 4 ? 3 : daftar.length }}>
      {daftar.map(x => {
        const [bg, warna, gambar] = IKON[x.id], n = x.id === 'surat' && !x.belumAktif ? jumlahSurat : 0;
        const svg = <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{gambar}</svg>;
        const isi = <>
          <span className="jp-ikon" style={{ background: bg, color: warna }}>{svg}{n > 0 && <b className="jp-angka">{n > 99 ? '99+' : n}</b>}</span>
          {x.label}
          {x.belumAktif && <small>Belum aktif</small>}
        </>;
        return x.belumAktif
          ? <button key={x.id} type="button" className="jp-item mati" onClick={() => setInfo({ icon: svg, belumAktif: x.belumAktif })}>{isi}</button>
          : <Link key={x.id} to={x.path} className="jp-item">{isi}</Link>;
      })}
      {info && <FiturBelumAktif tab={info} onTutup={() => setInfo(null)} />}
    </nav>
  );
}
