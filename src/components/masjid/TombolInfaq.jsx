import { Link } from 'react-router-dom';
import { adaTujuanBayar } from '../../lib/tujuanBayar';

// Tombol infaq di Home jamaah. Hanya tampil bila pengurus sudah mengisi rekening atau QRIS.
export default function TombolInfaq({ settings }) {
  if (!adaTujuanBayar(settings)) return null;
  return (
    <Link to="/donasi-warga" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '15px 16px', borderRadius: 20, background: 'linear-gradient(135deg, #047857 0%, #065f46 100%)', color: '#fff', textDecoration: 'none', boxShadow: '0 12px 26px rgba(4,120,87,.24)' }}>
      <span style={{ width: 40, height: 40, borderRadius: 14, background: 'rgba(255,255,255,.16)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20s-6.5-4.2-8.5-8.1C1.8 8.7 3.7 5 7.3 5c2 0 3.1 1.1 4.7 3 1.6-1.9 2.7-3 4.7-3 3.6 0 5.5 3.7 3.8 6.9C18.5 15.8 12 20 12 20z" /></svg>
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 15, fontWeight: 900 }}>Infaq / Donasi</span>
        <span style={{ display: 'block', fontSize: 12, color: '#d1fae5', lineHeight: 1.45, marginTop: 2 }}>Isi nilainya, transfer, lalu kirim buktinya</span>
      </span>
      <span aria-hidden="true" style={{ fontSize: 20, fontWeight: 900 }}>›</span>
    </Link>
  );
}
