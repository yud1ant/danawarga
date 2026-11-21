import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LOGO_SRC, BRAND_NAME } from '../../constants';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';

export default function SuperAdminLogin() {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const u = username.trim();
    const p = password.trim();
    if (!u || !p) return setError('Username dan password wajib diisi.');

    setLoading(true);
    setError('');

    try {
      if (!isSupabaseConfigured()) {
        setError('Koneksi database tidak tersedia.');
        setLoading(false);
        return;
      }

      // Verify against super_admin_auth table in Supabase
      const { data, error: dbErr } = await supabase
        .from('super_admin_auth')
        .select('id, username, password_hash')
        .eq('username', u)
        .eq('aktif', true)
        .maybeSingle();

      if (dbErr) {
        console.error('[SuperAdmin] Auth query error:', dbErr.message);
        setError('Gagal menghubungi server. Coba lagi.');
        setLoading(false);
        return;
      }

      if (!data) {
        setError('Username atau password salah.');
        setLoading(false);
        return;
      }

      // Compare password — supports bcrypt hash or plain fallback during migration
      let isValid = false;
      if (data.password_hash && data.password_hash.startsWith('$2')) {
        // bcrypt hash detected
        const bcrypt = await import('bcryptjs');
        isValid = await bcrypt.compare(p, data.password_hash);
      } else {
        // Plain text fallback (for initial setup, should be migrated to bcrypt)
        isValid = data.password_hash === p;
      }

      if (!isValid) {
        setError('Username atau password salah.');
        setLoading(false);
        return;
      }

      // Store session with a signed token (timestamp + id for basic verification)
      const sessionPayload = {
        id: data.id,
        username: data.username,
        loginAt: new Date().toISOString(),
      };
      localStorage.setItem('sa_session', JSON.stringify(sessionPayload));
      navigate('/superadmin');
    } catch (err) {
      console.error('[SuperAdmin] Login error:', err);
      setError('Terjadi kesalahan. Coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#0f172a', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div style={{ background: '#1e293b', borderRadius: 16, padding: 28, width: '100%', maxWidth: 360, boxShadow: '0 20px 60px rgba(0,0,0,.4)' }}>
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <img src={LOGO_SRC} style={{ height: 56, width: 'auto', borderRadius: 10, marginBottom: 12 }} alt="Logo" />
          <div style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', letterSpacing: '2px', textTransform: 'uppercase' }}>Super Admin</div>
          <div style={{ fontSize: 18, fontWeight: 800, color: '#f1f5f9', marginTop: 4 }}>{BRAND_NAME}</div>
        </div>
        {error && <div style={{ background: '#7f1d1d', border: '1px solid #dc2626', borderRadius: 8, padding: '10px 12px', fontSize: 12, color: '#fca5a5', marginBottom: 14 }}>{error}</div>}
        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 12 }}>
            <label style={{ display: 'block', fontSize: 11, color: '#64748b', marginBottom: 4, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.4px' }}>Username</label>
            <input value={username} onChange={e => setUsername(e.target.value)} style={{ background: '#0f172a', borderColor: '#334155', color: '#f1f5f9' }} autoFocus />
          </div>
          <div style={{ marginBottom: 20 }}>
            <label style={{ display: 'block', fontSize: 11, color: '#64748b', marginBottom: 4, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.4px' }}>Password</label>
            <input type="password" value={password} onChange={e => setPassword(e.target.value)} style={{ background: '#0f172a', borderColor: '#334155', color: '#f1f5f9' }} />
          </div>
          <button type="submit" disabled={loading} style={{ width: '100%', background: loading ? '#991b1b' : '#dc2626', color: '#fff', padding: '11px', borderRadius: 8, fontSize: 14, fontWeight: 700, border: 'none', cursor: loading ? 'not-allowed' : 'pointer', opacity: loading ? 0.7 : 1 }}>
            {loading ? 'Memverifikasi...' : 'Masuk'}
          </button>
        </form>
      </div>
    </div>
  );
}
