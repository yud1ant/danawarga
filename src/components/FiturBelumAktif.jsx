import { createPortal } from 'react-dom';
import useKembaliMenutup from '../lib/useKembaliMenutup';

// Info saat warga menekan menu fitur yang belum dinyalakan admin (lihat fiturBelumAktif di lib/fiturKomunitas.js).
export default function FiturBelumAktif({ tab, onTutup }) {
  useKembaliMenutup(true, onTutup);
  return createPortal(
    <div onClick={onTutup} style={{ position: 'fixed', inset: 0, zIndex: 3200, background: 'rgba(15,23,42,.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 18 }}>
      <div role="dialog" aria-modal="true" aria-labelledby="fba-judul" onClick={e => e.stopPropagation()} style={{ width: '100%', maxWidth: 360, maxHeight: '90vh', overflowY: 'auto', background: '#fff', borderRadius: 24, padding: '22px 22px 20px', textAlign: 'center' }}>
        <div aria-hidden="true" style={{ width: 60, height: 60, margin: '0 auto 10px', borderRadius: 20, background: '#f1f5f9', color: '#475569', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{tab.icon}</div>
        <h2 id="fba-judul" style={{ margin: 0, fontSize: 18, fontWeight: 900, color: '#0f172a' }}>{tab.belumAktif.nama}</h2>
        <ul style={{ listStyle: 'none', margin: '14px 0', padding: 0, display: 'grid', gap: 9, textAlign: 'left' }}>
          {tab.belumAktif.isi.map(teks => (
            <li key={teks} style={{ display: 'flex', gap: 10, fontSize: 14, lineHeight: 1.45, color: '#334155' }}>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#16a34a" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0, marginTop: 1 }}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
              {teks}
            </li>
          ))}
        </ul>
        <p style={{ margin: '0 0 16px', padding: '10px 12px', borderRadius: 14, background: '#fefce8', fontSize: 13.5, lineHeight: 1.5, color: '#713f12' }}>{tab.belumAktif.pesan || 'Belum aktif di komunitas Anda. Silakan hubungi admin.'}</p>
        <button type="button" className="btn-primary btn-block" onClick={onTutup}>Mengerti</button>
      </div>
    </div>,
    document.body,
  );
}
