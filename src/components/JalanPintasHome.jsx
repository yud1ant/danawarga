import { Link } from 'react-router-dom';
import { jalanPintasWarga } from '../lib/fiturKomunitas';
import './JalanPintasHome.css';

const IKON = {
  tamu: ['#ffe4e6', '#e11d48', <><rect x="4" y="8" width="16" height="12" rx="2.5" /><path d="M9 8V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" /><path d="M9 12v4" /><path d="M15 12v4" /></>],
  polling: ['#ffe4e6', '#e11d48', <><path d="M4 7h16v12H4z" /><path d="M8 11l2 2 4-4" /></>],
  danaku: ['#dbeafe', '#2563eb', <><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H17v4" /><rect x="4" y="7.5" width="16" height="12" rx="2.5" /><path d="M16 13.5h.01" /></>],
  riwayat: ['#dcfce7', '#15803d', <><path d="M4 12a8 8 0 1 0 2.6-5.9" /><path d="M4 4v4h4" /><path d="M12 8v4.5l3 1.8" /></>],
  nomor: ['#fef3c7', '#b45309', <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7l.4 2.6a2 2 0 0 1-.6 1.8L7 9.9a16 16 0 0 0 7.1 7.1l1.8-1.9a2 2 0 0 1 1.8-.6l2.6.4a2 2 0 0 1 1.7 2z" />],
};

// Jalan pintas di Home mode warga, supaya menu yang sering dicari tidak perlu lewat "Lainnya".
export default function JalanPintasHome({ settings }) {
  return (
    <nav className="jp-baris" aria-label="Jalan pintas">
      {jalanPintasWarga(settings).map(({ id, label, path }) => {
        const [bg, warna, gambar] = IKON[id];
        return (
          <Link key={id} to={path} className="jp-item">
            <span className="jp-ikon" style={{ background: bg, color: warna }}>
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{gambar}</svg>
            </span>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
