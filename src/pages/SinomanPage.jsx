import { Navigate, useLocation } from 'react-router-dom';
import SinomanApp from './sinoman/SinomanApp';

const SINOMAN_NEW_URL = 'https://sinoman.danawarga.id';

function SinomanMovedPage() {
  return (
    <main style={{
      minHeight: '100vh',
      display: 'grid',
      placeItems: 'center',
      padding: '24px',
      background: 'linear-gradient(180deg, #f8fafc 0%, #ecfdf5 100%)',
      color: '#0f172a',
      fontFamily: 'Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    }}>
      <section style={{
        width: 'min(100%, 460px)',
        padding: '30px 24px',
        border: '1px solid #bbf7d0',
        borderRadius: '26px',
        background: '#ffffff',
        boxShadow: '0 26px 80px rgba(15, 23, 42, 0.14)',
        textAlign: 'center',
      }}>
        <img
          src="/logo-sinoman.png"
          alt="Logo Yayasan Sinoman Rajawali"
          style={{ width: 92, height: 92, objectFit: 'contain', margin: '0 auto 16px' }}
        />
        <span style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: 28,
          padding: '0 12px',
          borderRadius: 999,
          background: '#ecfdf5',
          color: '#047857',
          fontSize: 11,
          fontWeight: 900,
          letterSpacing: 0.6,
          textTransform: 'uppercase',
        }}>
          Alamat Baru
        </span>
        <h1 style={{ margin: '18px 0 10px', fontSize: 28, lineHeight: 1.15, fontWeight: 950 }}>
          Portal Sinoman Sudah Pindah
        </h1>
        <p style={{ margin: '0 0 22px', color: '#64748b', fontSize: 15, lineHeight: 1.7, fontWeight: 650 }}>
          Layanan Sinoman sekarang menggunakan alamat baru agar akses anggota, pendaftaran,
          dan informasi yayasan lebih rapi dalam satu tempat.
        </p>
        <a
          href={SINOMAN_NEW_URL}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: 52,
            borderRadius: 16,
            background: 'linear-gradient(135deg, #059669 0%, #10b981 100%)',
            color: '#ffffff',
            textDecoration: 'none',
            fontSize: 15,
            fontWeight: 950,
            boxShadow: '0 16px 34px rgba(5, 150, 105, 0.28)',
          }}
        >
          Buka sinoman.danawarga.id
        </a>
        <p style={{ margin: '16px 0 0', color: '#94a3b8', fontSize: 12, lineHeight: 1.6, fontWeight: 750 }}>
          Silakan simpan alamat baru ini untuk akses berikutnya.
        </p>
      </section>
    </main>
  );
}

export default function SinomanPage() {
  const location = useLocation();

  const isLoginPage = location.pathname === '/sinoman/login' || location.pathname.startsWith('/sinoman/login');
  const isMemberPortal = location.pathname === '/sinoman/anggota' || location.pathname.startsWith('/sinoman/anggota');
  const citizenSession = location.state?.citizenSession || null;

  if (isMemberPortal) {
    if (!citizenSession) return <Navigate to="/sinoman" replace />;
    return <SinomanApp initialSession={citizenSession} persistSession={false} />;
  }

  if (isLoginPage) {
    return <SinomanApp />;
  }

  return <SinomanMovedPage />;
}
