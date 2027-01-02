// Tombol mengambang "+ Catat" / "+ Danaku" (ANALISIS-FAB-CATAT-HOME-2026-12-21.md).
// Menyusut jadi bulatan "+" saat halaman digulir ke bawah, kembali saat digulir ke atas.
import { useEffect, useRef, useState } from 'react';

export default function CatatFab({ label, onClick, ariaLabel }) {
  const [compact, setCompact] = useState(false);
  const [menindih, setMenindih] = useState(false);
  const lastY = useRef(0);
  const tombol = useRef(null);

  // Jangan menutupi deretan jalan pintas di Home: ikon di bawahnya jadi tidak bisa diketuk.
  useEffect(() => {
    const periksa = () => {
      const baris = document.querySelector('.jp-baris')?.getBoundingClientRect(), t = tombol.current?.getBoundingClientRect();
      setMenindih(!!baris && !!t && baris.bottom > t.top && baris.top < t.bottom);
    };
    periksa();
    const ukuran = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(periksa);
    ukuran?.observe(document.body);
    window.addEventListener('scroll', periksa, { passive: true });
    window.addEventListener('resize', periksa);
    return () => { ukuran?.disconnect(); window.removeEventListener('scroll', periksa); window.removeEventListener('resize', periksa); };
  }, []);

  useEffect(() => {
    lastY.current = window.scrollY || 0;
    const onScroll = () => {
      const y = window.scrollY || 0;
      const diff = y - lastY.current;
      if (Math.abs(diff) < 6) return;
      setCompact(diff > 0 && y > 24);
      lastY.current = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <button
      ref={tombol}
      type="button"
      onClick={onClick}
      aria-label={ariaLabel || label}
      style={{
        visibility: menindih ? 'hidden' : 'visible',
        position: 'fixed', right: 18, bottom: 'calc(86px + env(safe-area-inset-bottom, 0px))', zIndex: 40,
        height: 48, minWidth: 48, padding: compact ? 0 : '0 20px', border: 'none', borderRadius: 999,
        background: '#0f172a', color: '#fff', fontSize: compact ? 24 : 15, fontWeight: 900,
        boxShadow: '0 10px 24px rgba(15,23,42,0.28)', cursor: 'pointer', whiteSpace: 'nowrap',
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        transition: 'padding 150ms ease, font-size 150ms ease',
      }}
    >
      {compact ? '+' : `+ ${label}`}
    </button>
  );
}
