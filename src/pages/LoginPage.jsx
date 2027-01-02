import { useRef, useState } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { arahSesudahLogin } from '../lib/tujuanLogin';
import useAuthStore from '../store/authStore';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import { LOGO_SRC, BRAND_NAME, BRAND_TAGLINE } from '../constants';
import { cekPendaftaran } from '../lib/saklarPendaftaran';
import { TUTORIAL_PLAYLIST_URL } from '../lib/tutorial';
import { useHeadRingan } from '../seo/pasangHead';
import RegisterTermsModal from '../components/RegisterTermsModal';
import SebelumDaftar from '../components/SebelumDaftar';
import { AKUN_DEMO } from '../lib/akunDemo';
import './LoginPage.css';

export default function LoginPage() {
  useHeadRingan('/login', {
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
  // Di HP, kolom yang langsung aktif memunculkan keyboard dan menggeser layar.
  const pakaiMouse = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const [hp, setHp] = useState(location.state?.demo ? AKUN_DEMO.username : '');
  const [password, setPassword] = useState(location.state?.demo ? AKUN_DEMO.password : '');
  const demoTerisi = hp === AKUN_DEMO.username && password === AKUN_DEMO.password;
  const isiDemo = () => { setHp(AKUN_DEMO.username); setPassword(AKUN_DEMO.password); setError(''); window.scrollTo(0, 0); };
  const [error, setError] = useState('');
  const [showPass, setShowPass] = useState(false);

  const [showRegisterInfo, setShowRegisterInfo] = useState(false);
  const [showRegisterTerms, setShowRegisterTerms] = useState(false);

  // Selagi orang mengetik: siapkan layar berikutnya dan bangunkan server login, supaya "Memproses" lebih singkat.
  const sudahSiap = useRef(false);
  const siapkan = () => {
    if (sudahSiap.current) return;
    sudahSiap.current = true;
    import('../lib/identitySession').then(m => m.identityFeatureEnabled()).catch(() => {});
    import('./HubPage').catch(() => {});
  };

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
    <div className="masuk">
      <header className="masuk-merah">
        <div>
          <img src={LOGO_SRC} alt="Logo DANAWARGA" />
          <div><h1>{BRAND_NAME}</h1><p>{BRAND_TAGLINE}</p></div>
        </div>
      </header>

      <div className="masuk-isi">
        <main className="masuk-lembar">
          <h2>Masuk</h2>
          {(error || pesanKeluar) && <div className="alert-d masuk-pesan" role="alert">{error || pesanKeluar}</div>}
          {demoTerisi && <div className="alert-s masuk-pesan" role="status">Akun demo sudah diisi. Tekan <b>Masuk</b> untuk mencoba.</div>}

          <form onSubmit={handleSubmit} onFocus={siapkan}>
            <label htmlFor="login-username">Username</label>
            <input id="login-username" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} type="text" placeholder="Tulis username" value={hp} onChange={e => setHp(e.target.value)} autoFocus={pakaiMouse} />
            <label htmlFor="login-password">Password</label>
            <div className="masuk-password">
              <input id="login-password" autoComplete="current-password" type={showPass ? 'text' : 'password'} placeholder="Tulis password" value={password} onChange={e => setPassword(e.target.value)} />
              <button type="button" className="masuk-mata" onClick={() => setShowPass(p => !p)} aria-label={showPass ? 'Sembunyikan password' : 'Tampilkan password'} aria-controls="login-password">
                {showPass ? (
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                    <path d="M3 3l18 18" />
                    <path d="M10.6 10.6a3 3 0 0 0 4.24 4.24" />
                    <path d="M9.88 5.09A10.9 10.9 0 0 1 12 4.9c5.05 0 8.27 3.14 9.4 6.1a1.7 1.7 0 0 1 0 1.2 11.1 11.1 0 0 1-4.02 4.98" />
                    <path d="M6.23 6.23A11.1 11.1 0 0 0 2.6 11a1.7 1.7 0 0 0 0 1.2c1.13 2.96 4.35 6.1 9.4 6.1 1.48 0 2.82-.27 4.01-.74" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                    <path d="M2.6 12a1.7 1.7 0 0 1 0-1.2C3.73 7.84 6.95 4.7 12 4.7s8.27 3.14 9.4 6.1a1.7 1.7 0 0 1 0 1.2c-1.13 2.96-4.35 6.1-9.4 6.1S3.73 14.96 2.6 12Z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
            <button type="submit" className="masuk-tombol" disabled={isLoading || !hp.trim() || !password.trim()}>
              {isLoading ? 'Memproses...' : 'Masuk'}
            </button>
          </form>

          <div className="masuk-bantu">
            <p><b>Lupa password?</b> Minta pengurus mereset.</p>
            <p><b>Warga baru?</b> Minta link undangan ke pengurus.</p>
          </div>

          <p className="masuk-pengurus">Pengurus, belum punya komunitas di sini?</p>
          <button type="button" className="masuk-daftar" onClick={() => setShowRegisterInfo(true)}>Daftarkan komunitas baru</button>
        </main>

        {!isStandalone && (
          <footer className="masuk-web">
            <p>Satu akun untuk mengakses kas, iuran warga, arisan, dan tabungan lintas komunitas (RT/RW, masjid, PKK, atau paguyuban) dari Android, iPhone, dan laptop.</p>
            <p>100% gratis · Bukan pinjol · Data terpisah</p>
            <div>
              <Link to="/">Beranda</Link>
              <Link to="/#demo-akun">Lihat Akun Demo</Link>
              <Link to="/download-aplikasi-rt/">Cara Pasang di HP</Link>
              <a href={TUTORIAL_PLAYLIST_URL} target="_blank" rel="noopener noreferrer">Video Tutorial</a>
              <Link to="/about/">Tentang DANAWARGA</Link>
              <Link to="/syarat-ketentuan/">Syarat &amp; Ketentuan</Link>
              <Link to="/kebijakan-privasi/">Kebijakan Privasi</Link>
            </div>
          </footer>
        )}
      </div>

      {showRegisterInfo && (
        <SebelumDaftar
          onTutup={() => setShowRegisterInfo(false)}
          onLogin={() => setShowRegisterInfo(false)}
          onDemo={() => { setShowRegisterInfo(false); isiDemo(); }}
          onLanjut={async () => {
            setShowRegisterInfo(false);
            if ((await cekPendaftaran({ batasMs: 1500 })).dibuka) setShowRegisterTerms(true);
            else navigate('/register');
          }}
        />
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
  );
}
