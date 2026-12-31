import { useState } from 'react';
import KembaliTutup from '../components/KembaliTutup';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { arahSesudahLogin } from '../lib/tujuanLogin';
import useAuthStore from '../store/authStore';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import { LOGO_SRC, BRAND_NAME, BRAND_TAGLINE } from '../constants';
import { cekPendaftaran } from '../lib/saklarPendaftaran';
import { TUTORIAL_PLAYLIST_URL } from '../lib/tutorial';
import { useSeoHead } from '../seo/useSeoHead';
import RegisterTermsModal from '../components/RegisterTermsModal';

export default function LoginPage() {
  useSeoHead('/login', {
    title: 'Login Aplikasi Iuran RT & Kas Warga | DANAWARGA',
    description:
      'Masuk ke akun DANAWARGA untuk mengelola iuran warga, kas RT/RW, arisan, tabungan, dan laporan komunitas secara gratis dari HP atau laptop.',
    type: 'website',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    skipSchema: true,
  });
  const navigate = useNavigate();
  const location = useLocation();
  const { login, isLoading, pesanKeluar } = useAuthStore();
  const { wargaList, settings } = useAppStore(useShallow(s => ({ wargaList: s.wargaList, settings: s.settings })));
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;
  const [hp, setHp] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [showPass, setShowPass] = useState(false);

  const [showRegisterInfo, setShowRegisterInfo] = useState(false);
  const [showRegisterTerms, setShowRegisterTerms] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!hp || !password) { setError('Isi semua kolom'); return; }
    const result = await login(hp, password, wargaList, settings);
    if (result?.error) {
      setError(result.error);
    } else {
      // Sync role in communities list for Hub
      const session = useAuthStore.getState();
      const userRole = session.roles?.[0] || session.user?.role || 'warga';
      if (session.tenant_id) useAppStore.getState().updateCommunityRole(session.tenant_id, userRole);
      
      // Redirect ke Hub agar user bisa memilih komunitas;
      // jika hanya ada 1 komunitas, HubPage akan langsung auto-select
      const arah = arahSesudahLogin(location.state);
      navigate(arah.to, { state: arah.state });
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: 'linear-gradient(135deg, #dc2626 0%, #991b1b 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div style={{ width: '100%', maxWidth: 400, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <div style={{ background: '#fff', borderRadius: 20, padding: 28, width: '100%', maxWidth: 400, boxShadow: '0 20px 60px rgba(0,0,0,.2)' }}>
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <img src={LOGO_SRC} style={{ height: 64, width: 'auto', borderRadius: 12, marginBottom: 12, display: 'block', margin: '0 auto 12px' }} alt="Logo DANAWARGA" />
          <h1 style={{ fontSize: 22, fontWeight: 900, color: '#0f172a', letterSpacing: '.5px', textTransform: 'uppercase' }}>{BRAND_NAME}</h1>
          <p style={{ fontSize: 13, color: '#64748b', marginTop: 4 }}>{BRAND_TAGLINE}</p>
        </div>

        {(error || pesanKeluar) && <div className="alert-d" style={{ marginBottom: 16 }}>{error || pesanKeluar}</div>}

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label className="lbl">Username</label>
            <input type="text" placeholder="Username" value={hp} onChange={e => setHp(e.target.value)} autoFocus />
          </div>
          <div className="field">
            <label className="lbl">Password</label>
            <div style={{ position: 'relative' }}>
              <input type={showPass ? 'text' : 'password'} placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} style={{ paddingRight: 40 }} />
              <button type="button" onClick={() => setShowPass(p => !p)}
                style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', opacity: 0.6, padding: 0, width: 20, height: 20, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: '#64748b' }}>
                {showPass ? (
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                    <path d="M3 3l18 18" />
                    <path d="M10.6 10.6a3 3 0 0 0 4.24 4.24" />
                    <path d="M9.88 5.09A10.9 10.9 0 0 1 12 4.9c5.05 0 8.27 3.14 9.4 6.1a1.7 1.7 0 0 1 0 1.2 11.1 11.1 0 0 1-4.02 4.98" />
                    <path d="M6.23 6.23A11.1 11.1 0 0 0 2.6 11a1.7 1.7 0 0 0 0 1.2c1.13 2.96 4.35 6.1 9.4 6.1 1.48 0 2.82-.27 4.01-.74" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                    <path d="M2.6 12a1.7 1.7 0 0 1 0-1.2C3.73 7.84 6.95 4.7 12 4.7s8.27 3.14 9.4 6.1a1.7 1.7 0 0 1 0 1.2c-1.13 2.96-4.35 6.1-9.4 6.1S3.73 14.96 2.6 12Z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          <button 
            type="submit" 
            className="btn-primary btn-block" 
            style={{ marginTop: 8 }} 
            disabled={isLoading || !hp.trim() || !password.trim()}
          >
            {isLoading ? 'Memproses...' : 'Masuk'}
          </button>
        </form>

        <div style={{ marginTop: 24 }}>
          <button
            type="button"
            onClick={() => setShowRegisterInfo(true)}
            style={{ width: '100%', padding: '14px 16px', borderRadius: 12, background: '#dc2626', border: 'none', color: '#fff', fontSize: 13, fontWeight: 800, cursor: 'pointer', textAlign: 'center' }}
          >
            Daftarkan Komunitas Baru
          </button>
        </div>

        {showRegisterInfo && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(5px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 110, padding: 20 }}>
            <KembaliTutup onTutup={() => setShowRegisterInfo(false)} />
            <div style={{ background: '#fff', padding: 24, borderRadius: 24, width: '100%', maxWidth: 380, boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)' }}>
              <div style={{ color: '#0f172a', fontSize: 20, fontWeight: 900, marginBottom: 10 }}>Pendaftaran Komunitas Baru</div>
              <div style={{ color: '#475569', fontSize: 14, lineHeight: 1.7 }}>
                Menu ini digunakan untuk mendaftarkan komunitas baru, seperti RT/RW, grup arisan, koperasi simpan pinjam, paguyuban, klub, perkumpulan atau komunitas lain yang relevan.
              </div>
              <div style={{ color: '#dc2626', fontSize: 13, fontWeight: 800, marginTop: 12 }}>
                Bukan untuk pendaftaran anggota/warga ke komunitas yang sudah ada.
              </div>
              <div style={{ color: '#475569', fontSize: 14, lineHeight: 1.7, marginTop: 10 }}>
                Jika anda ingin bergabung dengan komunitas yang sudah ada, silahkan hubungi Admin komunitas anda untuk mendapatkan undangan.
              </div>
              <div style={{ color: '#475569', fontSize: 14, lineHeight: 1.7, marginTop: 10 }}>
                Jika Anda sudah terdaftar di komunitas, silakan langsung login menggunakan username dan password Anda.
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 22 }}>
                <button
                  type="button"
                  onClick={() => setShowRegisterInfo(false)}
                  style={{ flex: 1, padding: 14, borderRadius: 12, border: 'none', background: '#f1f5f9', color: '#64748b', fontWeight: 700, cursor: 'pointer' }}
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setShowRegisterInfo(false);
                    if ((await cekPendaftaran({ batasMs: 1500 })).dibuka) setShowRegisterTerms(true);
                    else navigate('/register');
                  }}
                  style={{ flex: 1, padding: 14, borderRadius: 12, border: 'none', background: '#dc2626', color: '#fff', fontWeight: 800, cursor: 'pointer' }}
                >
                  Lanjut
                </button>
              </div>
            </div>
          </div>
        )}
        {showRegisterTerms && (
          <RegisterTermsModal
            onClose={() => setShowRegisterTerms(false)}
            onContinue={() => {
              setShowRegisterTerms(false);
              navigate('/register');
            }}
          />
        )}
      </div>
      {!isStandalone && (
        <div style={{ marginTop: 16, textAlign: 'center', maxWidth: 380 }}>
          <Link
            to="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              color: '#fff',
              fontSize: 13,
              fontWeight: 800,
              textDecoration: 'none',
              textShadow: '0 2px 10px rgba(0,0,0,.2)',
            }}
          >
            Beranda
            <span aria-hidden="true">{">"}</span>
          </Link>
          <p style={{ margin: '14px 0 10px', fontSize: 12.5, lineHeight: 1.6, color: 'rgba(255,255,255,.92)' }}>
            Satu akun untuk mengakses kas, iuran warga, arisan, dan tabungan lintas komunitas (RT/RW, masjid, PKK, atau paguyuban) dari Android, iPhone, dan laptop.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '8px 14px', fontSize: 12, fontWeight: 700 }}>
            <Link to="/#demo-akun" style={{ color: '#fff', textDecoration: 'underline', textUnderlineOffset: 3 }}>
              Lihat Akun Demo
            </Link>
            <Link to="/download-aplikasi-rt/" style={{ color: '#fff', textDecoration: 'underline', textUnderlineOffset: 3 }}>
              Cara Pasang di HP
            </Link>
            <a href={TUTORIAL_PLAYLIST_URL} target="_blank" rel="noopener noreferrer" style={{ color: '#fff', textDecoration: 'underline', textUnderlineOffset: 3 }}>
              Video Tutorial
            </a>
            <Link to="/about/" style={{ color: '#fff', textDecoration: 'underline', textUnderlineOffset: 3 }}>
              Tentang DANAWARGA
            </Link>
            <Link to="/syarat-ketentuan/" style={{ color: '#fff', textDecoration: 'underline', textUnderlineOffset: 3 }}>
              Syarat &amp; Ketentuan
            </Link>
            <Link to="/kebijakan-privasi/" style={{ color: '#fff', textDecoration: 'underline', textUnderlineOffset: 3 }}>
              Kebijakan Privasi
            </Link>
          </div>
          <p style={{ margin: '10px 0 0', fontSize: 11.5, color: 'rgba(255,255,255,.8)' }}>
            100% gratis · Bukan pinjol · Data antar komunitas terpisah
          </p>
        </div>
      )}
      </div>
      </div>
  );
}
