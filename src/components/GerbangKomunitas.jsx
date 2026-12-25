import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useAppStore from '../store/appStore';
import useAuthStore from '../store/authStore';
import { cekKomunitasDitutup, ditutupTersimpan } from '../lib/komunitasDitutup';
import PesanDitutup from './PesanDitutup';

const SELANG_CEK = 5 * 60 * 1000;

// Komunitas yang dinonaktifkan superadmin tidak dibuka (SQL 52). Pemeriksaan berjalan di belakang,
// jadi komunitas yang aktif tidak menunggu dan tetap terbuka saat server tidak terjangkau.
export default function GerbangKomunitas({ children }) {
  const navigate = useNavigate();
  const id = useAppStore(s => s.activeCommunityId);
  const nama = useAppStore(s => s.communities?.find(c => c.id === s.activeCommunityId)?.nama || '');
  const logout = useAuthStore(s => s.logout);
  const [ditutup, setDitutup] = useState(ditutupTersimpan);

  useEffect(() => {
    let batal = false;
    const cek = () => {
      if (document.visibilityState !== 'visible') return;
      cekKomunitasDitutup([id], { umurMaksMs: SELANG_CEK }).then(hasil => { if (!batal) setDitutup(hasil); });
    };
    cek();
    document.addEventListener('visibilitychange', cek);
    return () => { batal = true; document.removeEventListener('visibilitychange', cek); };
  }, [id]);

  if (!Object.hasOwn(ditutup, id)) return children;

  return (
    <main style={{ minHeight: '100vh', background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div style={{ width: '100%', maxWidth: 400, background: '#fff', border: '1px solid #e2e8f0', borderRadius: 18, padding: 24, textAlign: 'center' }}>
        <h1 style={{ fontSize: 20, fontWeight: 900, color: '#0f172a', margin: '0 0 12px', overflowWrap: 'anywhere' }}>{nama || 'Komunitas'}</h1>
        <p style={{ fontSize: 15, lineHeight: 1.6, color: '#475569', margin: '0 0 20px' }}><PesanDitutup alasan={ditutup[id]} /></p>
        <button type="button" className="btn-primary btn-block" style={{ minHeight: 48 }} onClick={() => navigate('/hub', { replace: true })}>Lihat komunitas lain</button>
        <button type="button" onClick={() => { logout(); navigate('/login', { replace: true }); }}
          style={{ width: '100%', minHeight: 48, marginTop: 10, background: '#fff', color: '#dc2626', border: '1px solid #fecaca', borderRadius: 12, fontSize: 14, fontWeight: 800, cursor: 'pointer' }}>Keluar</button>
      </div>
    </main>
  );
}
