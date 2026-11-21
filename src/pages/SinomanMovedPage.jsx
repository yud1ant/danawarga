import { useEffect } from 'react';
import './SinomanMovedPage.css';

const SINOMAN_NEW_URL = 'https://sinoman.danawarga.id';

export default function SinomanMovedPage() {
  useEffect(() => {
    document.title = 'SINOMAN Sudah Pindah - Danawarga';
    return () => { document.title = 'DANAWARGA'; };
  }, []);

  return (
    <main className="sinoman-moved">
      <div className="sinoman-moved__sky" />
      <div className="sinoman-moved__cloud sinoman-moved__cloud--1" />
      <div className="sinoman-moved__cloud sinoman-moved__cloud--2" />
      <div className="sinoman-moved__cloud sinoman-moved__cloud--3" />

      <section className="sinoman-moved__card">
        <div className="sinoman-moved__emblem">
          <img src="/logo-sinoman.png" alt="Sinoman Rajawali" onError={(e) => { e.target.style.display = 'none'; }} />
          <span className="sinoman-moved__city">SURABAYA</span>
        </div>

        <div className="sinoman-moved__badge">
          <span className="sinoman-moved__badge-icon" aria-hidden="true">BOX</span>
          <span>Kami Pindah Rumah!</span>
        </div>

        <div className="sinoman-moved__truck-scene" aria-hidden="true">
          <svg viewBox="0 0 320 160" className="sinoman-moved__truck-svg" xmlns="http://www.w3.org/2000/svg">
            <line x1="0" y1="138" x2="320" y2="138" stroke="#cbd5e1" strokeWidth="2" strokeDasharray="10 8" className="sinoman-moved__road" />
            <ellipse cx="160" cy="142" rx="110" ry="6" fill="#0f172a" opacity="0.08" />

            <g className="sinoman-moved__truck-body">
              <rect x="40" y="55" width="150" height="80" rx="8" fill="#047857" />
              <rect x="40" y="55" width="150" height="80" rx="8" fill="url(#boxGrad)" opacity="0.25" />
              <line x1="60" y1="60" x2="60" y2="130" stroke="#065f46" strokeWidth="2" opacity="0.4" />
              <line x1="170" y1="60" x2="170" y2="130" stroke="#065f46" strokeWidth="2" opacity="0.4" />
              <rect x="90" y="78" width="50" height="34" rx="4" fill="#ffffff" opacity="0.92" />
              <text x="115" y="94" textAnchor="middle" fontSize="11" fontWeight="800" fill="#047857" fontFamily="system-ui">SINOMAN</text>
              <text x="115" y="106" textAnchor="middle" fontSize="8" fontWeight="600" fill="#10b981" fontFamily="system-ui">RAJAWALI</text>
              <line x1="40" y1="70" x2="190" y2="70" stroke="#065f46" strokeWidth="1.5" strokeDasharray="3 3" opacity="0.5" />
              <line x1="40" y1="120" x2="190" y2="120" stroke="#065f46" strokeWidth="1.5" strokeDasharray="3 3" opacity="0.5" />
            </g>

            <g className="sinoman-moved__truck-cabin">
              <path d="M190 80 L190 135 L255 135 L255 100 L240 100 L230 82 Z" fill="#dc2626" />
              <path d="M190 80 L190 135 L255 135 L255 100 L240 100 L230 82 Z" fill="url(#cabinGrad)" opacity="0.2" />
              <path d="M198 86 L226 86 L236 100 L198 100 Z" fill="#bae6fd" opacity="0.9" />
              <line x1="212" y1="86" x2="212" y2="100" stroke="#dc2626" strokeWidth="1.5" />
            </g>

            <g className="sinoman-moved__wheel sinoman-moved__wheel--1">
              <circle cx="80" cy="138" r="14" fill="#1e293b" />
              <circle cx="80" cy="138" r="6" fill="#64748b" />
              <circle cx="80" cy="138" r="2.5" fill="#cbd5e1" />
            </g>
            <g className="sinoman-moved__wheel sinoman-moved__wheel--2">
              <circle cx="150" cy="138" r="14" fill="#1e293b" />
              <circle cx="150" cy="138" r="6" fill="#64748b" />
              <circle cx="150" cy="138" r="2.5" fill="#cbd5e1" />
            </g>
            <g className="sinoman-moved__wheel sinoman-moved__wheel--3">
              <circle cx="225" cy="138" r="14" fill="#1e293b" />
              <circle cx="225" cy="138" r="6" fill="#64748b" />
              <circle cx="225" cy="138" r="2.5" fill="#cbd5e1" />
            </g>

            <g className="sinoman-moved__floater sinoman-moved__floater--1">
              <rect x="0" y="0" width="16" height="16" rx="2" fill="#f59e0b" transform="rotate(8)" />
              <rect x="2" y="2" width="12" height="3" fill="#fbbf24" transform="rotate(8)" />
            </g>
            <g className="sinoman-moved__floater sinoman-moved__floater--2">
              <rect x="0" y="0" width="12" height="12" rx="2" fill="#3b82f6" transform="rotate(-12)" />
            </g>
            <g className="sinoman-moved__floater sinoman-moved__floater--3">
              <circle cx="0" cy="0" r="6" fill="#ec4899" />
            </g>

            <defs>
              <linearGradient id="boxGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#065f46" />
              </linearGradient>
              <linearGradient id="cabinGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#991b1b" />
              </linearGradient>
            </defs>
          </svg>
        </div>

        <div className="sinoman-moved__address">
          <span className="sinoman-moved__address-label">Alamat Baru</span>
          <span className="sinoman-moved__address-url">sinoman.danawarga.id</span>
        </div>

        <a className="sinoman-moved__cta" href={SINOMAN_NEW_URL}>
          <span>Kunjungi SINOMAN Baru</span>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12h14" />
            <path d="m12 5 7 7-7 7" />
          </svg>
        </a>

        <div className="sinoman-moved__foot">
          <a href="https://danawarga.id" target="_blank" rel="noreferrer" className="sinoman-moved__powered">
            Powered by <strong>danawarga.id</strong>
          </a>
        </div>
      </section>
    </main>
  );
}
