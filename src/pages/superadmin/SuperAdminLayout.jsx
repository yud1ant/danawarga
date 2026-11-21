import { useState } from 'react';
import { Outlet, useNavigate, useLocation, Navigate } from 'react-router-dom';
import { LOGO_SRC, BRAND_NAME } from '../../constants';

export function useSuperAdminAuth() {
  try {
    const raw = localStorage.getItem('sa_session');
    if (!raw) return false;
    const session = JSON.parse(raw);
    if (!session?.loginAt) return false;
    // Session expires after 24 hours
    const loginTime = new Date(session.loginAt).getTime();
    const now = Date.now();
    if (now - loginTime > 24 * 60 * 60 * 1000) {
      localStorage.removeItem('sa_session');
      return false;
    }
    return true;
  } catch {
    localStorage.removeItem('sa_session');
    return false;
  }
}

export default function SuperAdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const isAuth = useSuperAdminAuth();

  if (!isAuth) {
    return <Navigate to="/superadmin/login" replace />;
  }

  const tabs = [
    { label: 'Dashboard', icon: '📊', path: '/superadmin' },
    { label: 'Tenant', icon: '🏢', path: '/superadmin/tenants' },
    { label: 'Platform Setting', icon: '⚙️', path: '/superadmin/settings' },
    { label: 'Pengumuman', icon: '📢', path: '/superadmin/notif' },
    { label: 'Landing Page', icon: '🌐', path: '/superadmin/landing' },
  ];

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#0f172a' }}>
      {/* ── Desktop Sidebar ── */}
      <aside className="hidden md:flex" style={{ width: 220, background: '#1e293b', flexDirection: 'column', position: 'fixed', top: 0, left: 0, bottom: 0, zIndex: 20 }}>
        <div style={{ padding: '20px 16px', borderBottom: '1px solid rgba(255,255,255,.1)' }}>
          <img src={LOGO_SRC} style={{ width: 120, borderRadius: 8 }} alt="Logo" />
          <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 8, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.5px' }}>Super Admin</div>
        </div>
        <nav style={{ flex: 1, padding: '8px 0' }}>
          {tabs.map(t => (
            <button key={t.path} onClick={() => navigate(t.path)}
              style={{ width: '100%', padding: '12px 16px', background: location.pathname === t.path ? 'rgba(220,38,38,.3)' : 'transparent', color: location.pathname === t.path ? '#fca5a5' : '#94a3b8', border: 'none', textAlign: 'left', fontSize: 13, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10, fontWeight: location.pathname === t.path ? 700 : 400 }}>
              <span style={{ fontSize: 16 }}>{t.icon}</span> {t.label}
            </button>
          ))}
        </nav>
        <div style={{ padding: 16, borderTop: '1px solid rgba(255,255,255,.1)' }}>
          <button onClick={() => { localStorage.removeItem('sa_session'); navigate('/superadmin/login'); }}
            style={{ background: 'rgba(255,255,255,.1)', color: '#94a3b8', padding: '8px', borderRadius: 6, fontSize: 12, border: 'none', cursor: 'pointer', width: '100%' }}>
            Keluar
          </button>
        </div>
      </aside>

      {/* ── Mobile Header ── */}
      <header className="md:hidden flex justify-between items-center" style={{ background: '#1e293b', color: '#fff', padding: '10px 16px', position: 'fixed', top: 0, left: 0, right: 0, zIndex: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <img src={LOGO_SRC} style={{ height: 32, borderRadius: 6 }} alt="Logo" />
          <div style={{ fontSize: 12, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '.5px' }}>Super Admin</div>
        </div>
        <button onClick={() => { localStorage.removeItem('sa_session'); navigate('/superadmin/login'); }} style={{ background: 'rgba(255,255,255,.1)', color: '#fff', padding: '4px 10px', borderRadius: 5, fontSize: 11, fontWeight: 600, border: 'none', cursor: 'pointer' }}>Keluar</button>
      </header>

      {/* ── Main Content ── */}
      <main className="md:ml-[220px] md:pt-6 md:pb-6" style={{ flex: 1, padding: '16px', paddingTop: 64, paddingBottom: 76, color: '#e2e8f0', maxWidth: '100%' }}>
        <div style={{ maxWidth: 1000, margin: '0 auto' }}>
          <Outlet />
        </div>
      </main>

      {/* ── Mobile Bottom Nav ── */}
      <nav className="md:hidden flex" style={{ position: 'fixed', bottom: 0, left: 0, right: 0, background: '#1e293b', borderTop: '1px solid rgba(255,255,255,.1)', zIndex: 10 }}>
        {tabs.map(t => (
          <button key={t.path} style={{ flex: 1, background: 'transparent', border: 'none', borderTop: location.pathname === t.path ? '2px solid #fca5a5' : '2px solid transparent', color: location.pathname === t.path ? '#fca5a5' : '#94a3b8', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, padding: '8px 0', cursor: 'pointer' }} onClick={() => navigate(t.path)}>
            <span style={{ fontSize: 18 }}>{t.icon}</span>
            <span style={{ fontSize: 10, fontWeight: location.pathname === t.path ? 700 : 500 }}>{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
