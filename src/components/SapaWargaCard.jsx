import { useNavigate, useOutletContext } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import useAppStore from '../store/appStore';

// Kartu "Sapa warga": jumlah warga aktif + avatar orang; klik membuka daftar warga.
// Mode Admin/Koordinator -> /warga (kelola warga); mode lain -> /direktori (daftar warga).
const SAPA_AVATAR_COLORS = [
  { bg: '#dbeafe', fg: '#2563eb' },
  { bg: '#dcfce7', fg: '#16a34a' },
  { bg: '#fef3c7', fg: '#d97706' },
  { bg: '#fce7f3', fg: '#db2777' },
];

export default function SapaWargaCard({ style }) {
  const navigate = useNavigate();
  const { isAdmin, isKoordinator } = useOutletContext() || {};
  // Mode yang punya menu kelola warga (/warga): Admin & Koordinator.
  const wargaPath = isAdmin || isKoordinator ? '/warga' : '/direktori';
  const { wargaList, settings } = useAppStore(useShallow(s => ({ wargaList: s.wargaList, settings: s.settings })));
  const sebutanWarga = settings?.sebutan_anggota || 'Warga';
  const sapaWargaCount = (wargaList || []).filter(w => w && w.aktif !== false && w.status !== 'pending_join' && w.status !== 'rejected' && (w.roles || ['warga']).includes('warga')).length;
  if (sapaWargaCount <= 0) return null;

  return (
    <button
      type="button"
      onClick={() => navigate(wargaPath)}
      aria-label={`Sapa ${sebutanWarga.toLowerCase()}, buka daftar ${sebutanWarga.toLowerCase()}`}
      style={{
        width: '100%',
        border: '1px solid #e2e8f0',
        background: 'linear-gradient(135deg, #eff6ff 0%, #ffffff 60%, #f0fdf4 100%)',
        borderRadius: 20,
        padding: '14px 16px',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        textAlign: 'left',
        cursor: 'pointer',
        boxShadow: '0 10px 24px rgba(37,99,235,0.06)',
        ...style,
      }}
    >
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 14, fontWeight: 900, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Sapa {sebutanWarga.toLowerCase()}</div>
        <div style={{ fontSize: 11, color: '#64748b', fontWeight: 800, marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {sapaWargaCount} {sebutanWarga.toLowerCase()} terdaftar
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }} aria-hidden="true">
        {SAPA_AVATAR_COLORS.slice(0, Math.min(4, sapaWargaCount)).map((tone, index) => (
          <span
            key={tone.bg}
            style={{
              width: 34, height: 34, borderRadius: '50%', background: tone.bg, color: tone.fg,
              border: '2px solid #fff', marginLeft: index === 0 ? 0 : -10,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 2px 6px rgba(15,23,42,0.08)',
            }}
          >
            <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 20c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5z" />
            </svg>
          </span>
        ))}
        {sapaWargaCount > 4 && (
          <span style={{ marginLeft: -10, minWidth: 34, height: 34, padding: '0 6px', borderRadius: 17, background: '#0f172a', color: '#fff', border: '2px solid #fff', fontSize: 11, fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            +{sapaWargaCount - 4}
          </span>
        )}
      </div>
    </button>
  );
}
