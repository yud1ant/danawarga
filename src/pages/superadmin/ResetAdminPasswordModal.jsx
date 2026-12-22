import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  readSuperadminSession,
  clearSuperadminSession,
  superadminTenantAdmins,
  superadminResetAdminPassword,
} from '../../lib/passwordAuth';

// Reset password admin komunitas oleh superadmin (SQL 35).
// Password sementara dibuat server dan hanya tampil sekali di sini.
const btn = (bg, color = '#fff') => ({
  background: bg, color, border: 'none', borderRadius: 8, padding: '8px 12px',
  fontSize: 12, fontWeight: 700, cursor: 'pointer',
});

export default function ResetAdminPasswordModal({ tenant, onClose }) {
  const navigate = useNavigate();
  const [admins, setAdmins] = useState(null);
  const [error, setError] = useState('');
  const [confirmUser, setConfirmUser] = useState(null);
  const [busy, setBusy] = useState(false);
  const [hasil, setHasil] = useState(null);
  const [copied, setCopied] = useState(false);

  const handleResult = (r) => {
    if (r?.unauthorized) {
      clearSuperadminSession();
      navigate('/superadmin/login', { replace: true });
      return false;
    }
    if (!r?.ok) { setError(r?.error || 'Gagal memproses.'); return false; }
    return true;
  };

  useEffect(() => {
    let alive = true;
    const session = readSuperadminSession();
    (session ? superadminTenantAdmins(session.token, tenant.id) : Promise.resolve({ unauthorized: true }))
      .then(r => {
        if (!alive) return;
        if (handleResult(r)) setAdmins(r.admins || []);
      });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenant.id]);

  const doReset = async () => {
    if (!confirmUser) return;
    setBusy(true); setError('');
    const session = readSuperadminSession();
    const r = session
      ? await superadminResetAdminPassword(session.token, tenant.id, confirmUser.username)
      : { unauthorized: true };
    setBusy(false);
    if (handleResult(r)) {
      setHasil({ nama: confirmUser.nama, username: r.username, password: r.password_sementara });
      setAdmins(list => (list || []).map(a => a.username === r.username ? { ...a, terkunci: false, punya_password: true } : a));
    }
    setConfirmUser(null);
  };

  const pesanWa = hasil
    ? `Halo ${hasil.nama || ''}, password akun admin DANAWARGA (${tenant.nama}) sudah direset.\n` +
      `Username: ${hasil.username}\nPassword sementara: ${hasil.password}\n` +
      'Silakan login lalu segera ganti password di menu Setting.'
    : '';

  const copy = async () => {
    try { await navigator.clipboard.writeText(pesanWa); setCopied(true); } catch { setCopied(false); }
  };

  return (
    <div onClick={busy ? undefined : onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(2,6,23,.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, zIndex: 1000 }}>
      <div onClick={e => e.stopPropagation()} style={{ width: '100%', maxWidth: 440, background: '#0f172a', border: '1px solid rgba(255,255,255,.12)', borderRadius: 14, padding: 18, color: '#e2e8f0', maxHeight: '90vh', overflowY: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
          <div>
            <div style={{ fontSize: 16, fontWeight: 800, color: '#f8fafc' }}>Reset password admin</div>
            <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>{tenant.nama}</div>
          </div>
          <button onClick={onClose} disabled={busy} style={{ ...btn('transparent', '#94a3b8'), padding: 4, fontSize: 18 }} aria-label="Tutup">✕</button>
        </div>

        {error && <div style={{ marginTop: 12, background: '#7f1d1d', border: '1px solid #dc2626', borderRadius: 8, padding: '8px 10px', fontSize: 12, color: '#fca5a5' }}>{error}</div>}

        {hasil ? (
          <div style={{ marginTop: 14 }}>
            <div style={{ background: 'rgba(16,185,129,.12)', border: '1px solid rgba(16,185,129,.4)', borderRadius: 10, padding: 12 }}>
              <div style={{ fontSize: 12, color: '#6ee7b7', fontWeight: 700 }}>Password berhasil direset</div>
              <div style={{ fontSize: 12, color: '#cbd5e1', marginTop: 8 }}>Username: <b>{hasil.username}</b></div>
              <div style={{ fontSize: 22, fontWeight: 900, letterSpacing: 2, color: '#f8fafc', fontFamily: 'monospace', marginTop: 6 }}>{hasil.password}</div>
            </div>
            <div style={{ fontSize: 11, color: '#fbbf24', marginTop: 10, lineHeight: 1.5 }}>
              Password ini hanya tampil sekali. Kirim ke admin lewat WA, lalu minta admin segera menggantinya.
              Password berlaku untuk akun ini di semua komunitas yang ia ikuti.
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
              <button onClick={copy} style={{ ...btn('#2563eb'), flex: 1 }}>{copied ? '✓ Pesan tersalin' : 'Salin pesan untuk WA'}</button>
              <button onClick={onClose} style={btn('rgba(255,255,255,.1)', '#e2e8f0')}>Selesai</button>
            </div>
          </div>
        ) : confirmUser ? (
          <div style={{ marginTop: 14 }}>
            <div style={{ fontSize: 13, lineHeight: 1.6 }}>
              Reset password <b>{confirmUser.nama || confirmUser.username}</b> (@{confirmUser.username})?
              Password lamanya langsung tidak berlaku. Saldo dan data komunitas tidak berubah.
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
              <button onClick={doReset} disabled={busy} style={{ ...btn('#dc2626'), flex: 1, cursor: busy ? 'wait' : 'pointer' }}>{busy ? 'Memproses...' : 'Ya, reset password'}</button>
              <button onClick={() => setConfirmUser(null)} disabled={busy} style={btn('rgba(255,255,255,.1)', '#e2e8f0')}>Batal</button>
            </div>
          </div>
        ) : (
          <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {admins === null && !error && <div style={{ fontSize: 12, color: '#94a3b8' }}>Memuat daftar admin...</div>}
            {admins && admins.length === 0 && <div style={{ fontSize: 12, color: '#94a3b8' }}>Tidak ada admin aktif di komunitas ini.</div>}
            {(admins || []).map(a => (
              <div key={a.username} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, background: '#1e293b', borderRadius: 10, padding: '10px 12px' }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#f8fafc' }}>{a.nama || '-'}</div>
                  <div style={{ fontSize: 11, color: '#94a3b8' }}>
                    @{a.username}
                    {a.terkunci && <span style={{ color: '#f87171', fontWeight: 700 }}> · terkunci (5x salah)</span>}
                    {!a.punya_password && <span style={{ color: '#fbbf24' }}> · belum punya password</span>}
                  </div>
                </div>
                <button onClick={() => { setError(''); setConfirmUser(a); }} style={btn('#b45309')}>Reset</button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
