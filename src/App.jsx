import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import useAuthStore from './store/authStore';
import useAppStore from './store/appStore';
import { initSupabase } from './lib/supabaseInit';
import PwaUpdatePrompt from './components/PwaUpdatePrompt';
import ForceUpdateGate from './components/ForceUpdateGate';
import { PerluKas } from './components/StatusKas';
import GerbangKomunitas from './components/GerbangKomunitas';
import { arahSesudahLogin, stateTujuan, tujuanDariLokasi } from './lib/tujuanLogin';

// Layouts
const AppLayout = lazy(() => import('./components/layout/AppLayout'));

// Public pages
const LandingPage = lazy(() => import('./pages/LandingPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const BuktiPage = lazy(() => import('./pages/BuktiPage'));
const TamuPage = lazy(() => import('./pages/TamuPage'));
const LaporanJumatPublikPage = lazy(() => import('./pages/LaporanJumatPublikPage'));
const LelangPublikPage = lazy(() => import('./pages/LelangPublikPage'));
const LelangPage = lazy(() => import('./pages/LelangPage'));
const SaweranPage = lazy(() => import('./pages/SaweranPage'));
const KurbanPublikPage = lazy(() => import('./pages/KurbanPublikPage'));
const KurbanPage = lazy(() => import('./pages/KurbanPage'));
const DataWargaPage = lazy(() => import('./pages/DataWargaPage'));
const SuratPage = lazy(() => import('./pages/SuratPage'));
const TamuIsiPage = lazy(() => import('./pages/TamuIsiPage'));
const SeoArticlePage = lazy(() => import('./pages/SeoArticlePage'));
const SeoRtPintarPage = lazy(() => import('./pages/SeoRtPintarPage'));
const SeoRtRwResmiPage = lazy(() => import('./pages/SeoRtRwResmiPage'));
const SeoApaItuDanawargaPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoApaItuDanawargaPage })));
const SeoProyekSosialPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoProyekSosialPage })));
const KebijakanPrivasiPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.KebijakanPrivasiPage })));
const SeoPindahDigitalPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoPindahDigitalPage })));
const SeoKelolaSimpanPinjamPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoKelolaSimpanPinjamPage })));
const SeoKeamananPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoKeamananPage })));
const SeoVerifikasiPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoVerifikasiPage })));
const SeoLaporTamuPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoLaporTamuPage })));
const SeoPendataanWargaPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoPendataanWargaPage })));
const SeoManajemenMasjidPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoManajemenMasjidPage })));
const SeoPengurusSajaPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoPengurusSajaPage })));
const AboutPage = lazy(() => import('./pages/AboutPage'));
const SeoArisanGratisPage = lazy(() => import('./pages/SeoArisanKasPages').then(m => ({ default: m.SeoArisanGratisPage })));
const SeoBukuKasExcelPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoBukuKasExcelPage })));
const SeoBukanPinjolPage = lazy(() => import('./pages/SeoBukanPinjolPage'));
const SeoAndroidKasRtPage = lazy(() => import('./pages/SeoAndroidKasRtPage'));
const SeoSimpanPinjamPage = lazy(() => import('./pages/SeoSimpanPinjamPage'));
const SeoJimpitanRtPage = lazy(() => import('./pages/SeoJimpitanRtPage'));
const SeoSapaWargaPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoSapaWargaPage })));
const SeoSayangWargaPage = lazy(() => import('./pages/SeoSayangWargaPage'));
const SeoIuranLingkunganPage = lazy(() => import('./pages/SeoKeywordArticlePages').then(m => ({ default: m.SeoIuranLingkunganPage })));
const SeoManajemenIuranPage = lazy(() => import('./pages/SeoKeywordArticlePages').then(m => ({ default: m.SeoManajemenIuranPage })));
const SeoDataWargaPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoDataWargaPage })));
const SeoDataWargaExcelPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoDataWargaExcelPage })));
const SeoCaraMendataPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoCaraMendataPage })));
const SeoBuatDatabasePage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoBuatDatabasePage })));
const SeoRtExcelPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoRtExcelPage })));
const SeoDataPendudukPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoDataPendudukPage })));
const SeoRekomendasiDataWargaPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoRekomendasiDataWargaPage })));
const SeoSuratPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoSuratPage })));
const SeoSuratPengantarPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoSuratPengantarPage })));
const SeoSuratDomisiliPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoSuratDomisiliPage })));
const SeoSuratIzinKerjaPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoSuratIzinKerjaPage })));
const SeoNomorSuratPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoNomorSuratPage })));
const SeoSuratMasihWajibPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoSuratMasihWajibPage })));
const SeoAdministrasiRtPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoAdministrasiRtPage })));
const SeoSistemInformasiRtPage = lazy(() => import('./pages/SeoKeywordArticlePages').then(m => ({ default: m.SeoSistemInformasiRtPage })));
const SeoIuranBulananPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoIuranBulananPage })));
const SeoDownloadAplikasiRtPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoDownloadAplikasiRtPage })));
const SeoIplPerumahanPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoIplPerumahanPage })));
const SeoKasMasjidPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoKasMasjidPage })));
const SeoContohLaporanKasPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoContohLaporanKasPage })));
const SeoKocokArisanPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoKocokArisanPage })));
const SeoContohPesanWaPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoContohPesanWaPage })));
const SeoKasRtVsExcelPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoKasRtVsExcelPage })));
const SeoMigrasiExcelPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoMigrasiExcelPage })));
const SeoKoperasiPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoKoperasiPage })));
const SeoPaguyubanPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoPaguyubanPage })));
const SeoRtOnlinePage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoRtOnlinePage })));
const SeoIuranOnlinePage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoIuranOnlinePage })));
const SeoIuranAnggotaPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoIuranAnggotaPage })));
const SeoPengingatTagihanPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoPengingatTagihanPage })));
const SeoInventarisRtPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoInventarisRtPage })));
const SeoLpjBendaharaPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoLpjBendaharaPage })));
const SeoSerahTerimaBendaharaPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoSerahTerimaBendaharaPage })));
const SeoTunggakanIuranPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoTunggakanIuranPage })));
const SeoKasTunaiBankPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoKasTunaiBankPage })));
const SeoTugasBendaharaPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoTugasBendaharaPage })));
const SeoKasPkkPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoKasPkkPage })));
const SeoKartuIuranPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoKartuIuranPage })));
const SeoSuratEdaranIuranPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoSuratEdaranIuranPage })));
const SeoIuranPungliPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoIuranPungliPage })));
const SeoKasKarangTarunaPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoKasKarangTarunaPage })));
const SeoTutorialPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoTutorialPage })));
const SeoKapanPindahPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoKapanPindahPage })));
const SeoArisanPkkPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoArisanPkkPage })));
const SeoPanduanIplPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoPanduanIplPage })));
const SeoIuranKelasPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoIuranKelasPage })));
const SeoKasKelasPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoKasKelasPage })));
const SeoBungaSimpanPinjamPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoBungaSimpanPinjamPage })));
const SeoDanakuPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoDanakuPage })));
const SeoBendaharaRtRwPage = lazy(() => import('./pages/SeoPillarPages').then(m => ({ default: m.SeoBendaharaRtRwPage })));

// Protected pages
const HubPage = lazy(() => import('./pages/HubPage'));
const HomePage = lazy(() => import('./pages/HomePage'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const TransaksiPage = lazy(() => import('./pages/TransaksiPage'));
const PinjamanPage = lazy(() => import('./pages/PinjamanPage'));
const ArisanPage = lazy(() => import('./pages/ArisanPage'));
const SimpananPage = lazy(() => import('./pages/SimpananPage'));
const IuranWargaPage = lazy(() => import('./pages/IuranWargaPage'));
const WargaPage = lazy(() => import('./pages/WargaPage'));
const LaporanPage = lazy(() => import('./pages/LaporanPage'));
const RencanaKeuanganPage = lazy(() => import('./pages/RencanaKeuanganPage'));
const BackupPage = lazy(() => import('./pages/BackupPage'));
const LaporanRTPage = lazy(() => import('./pages/LaporanRTPage'));
const TunggakanPage = lazy(() => import('./pages/TunggakanPage'));
const BroadcastPage = lazy(() => import('./pages/BroadcastPage'));
const DirektoriPage = lazy(() => import('./pages/DirektoriPage'));
const ProfilPage = lazy(() => import('./pages/ProfilPage'));
const FAQPage = lazy(() => import('./pages/FAQPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const DonasiPage = lazy(() => import('./pages/DonasiPage'));
const DonasiWargaPage = lazy(() => import('./pages/DonasiWargaPage'));
const InventarisPage = lazy(() => import('./pages/InventarisPage'));
const KataWargaPage = lazy(() => import('./pages/KataWargaPage'));
const NomorPentingPage = lazy(() => import('./pages/NomorPentingPage'));
const PollingPage = lazy(() => import('./pages/PollingPage'));
const FamilyPage = lazy(() => import('./pages/FamilyPage'));
const KearsipanPage = lazy(() => import('./pages/KearsipanPage'));
const KeuanganPribadiPage = lazy(() => import('./pages/KeuanganPribadiPage'));
const InvitePage = lazy(() => import('./pages/InvitePage'));
const JoinPage = lazy(() => import('./pages/JoinPage'));
const SHUPage = lazy(() => import('./pages/SHUPage'));
const SimpanPinjamPage = lazy(() => import('./pages/SimpanPinjamPage'));
const PanduanPage = lazy(() => import('./pages/PanduanPage'));
const SyaratKetentuanPage = lazy(() => import('./pages/SyaratKetentuanPage'));
const SinomanMovedPage = lazy(() => import('./pages/SinomanMovedPage'));
const SinomanMemberDetailPage = lazy(() => import('./pages/sinoman/SinomanMemberDetailPage'));
const SuperSettingsPage = lazy(() => import('./pages/superadmin/SuperSettingsPage'));

// SuperAdmin pages
const SuperAdminLayout = lazy(() => import('./pages/superadmin/SuperAdminLayout'));
const SuperAdminLogin = lazy(() => import('./pages/superadmin/SuperAdminLogin'));
const SuperAdminDashboard = lazy(() => import('./pages/superadmin/SuperAdminDashboard'));
const SuperAdminTenants = lazy(() => import('./pages/superadmin/SuperAdminTenants'));
const SuperAdminNotifications = lazy(() => import('./pages/superadmin/SuperAdminNotifications'));
const SuperAdminLanding = lazy(() => import('./pages/superadmin/SuperAdminLanding'));

// ── Protected Route ────────────────────────────────────────────
// `publik`: halaman pengganti untuk pengunjung yang belum login, per alamat.
// Alamat dari notifikasi memakai ?buka=1 supaya pemiliknya diarahkan login, bukan ke halaman publik.
function ProtectedRoute({ children, publik }) {
  const isLoggedIn = useAuthStore(s => s.isLoggedIn);
  const location = useLocation();
  // Tujuan hanya diingat bila halaman DIBUKA saat belum login, bukan saat pengguna menekan Keluar.
  const [dibukaSaatLogin] = React.useState(isLoggedIn);
  if (!isLoggedIn) {
    const umum = !dibukaSaatLogin && !new URLSearchParams(location.search).has('buka') && publik?.[location.pathname.replace(/\/+$/, '')];
    if (umum) return umum;
    const tujuan = dibukaSaatLogin ? '' : tujuanDariLokasi(location);
    return <Navigate to="/login" replace state={stateTujuan(tujuan)} />;
  }
  return children;
}

// ── Public Route (redirect jika sudah login) ──────────────────
function PublicRoute({ children }) {
  const isLoggedIn = useAuthStore(s => s.isLoggedIn);
  const location = useLocation();
  if (isLoggedIn) return <Navigate replace {...arahSesudahLogin(location.state)} />;
  return children;
}

function RootRoute() {
  const isLoggedIn = useAuthStore(s => s.isLoggedIn);
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;

  if (isStandalone) {
    return <Navigate to={isLoggedIn ? '/hub' : '/login'} replace />;
  }

  return <LandingPage />;
}

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname]);

  return null;
}

function PageLoading() {
  return (
    <div style={{ minHeight: '100vh', background: '#fff' }} aria-label="Memuat halaman" />
  );
}

// ── Error Boundary ────────────────────────────────────────────
class ErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { hasError: false, error: null }; }
  static getDerivedStateFromError(error) { return { hasError: true, error }; }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: 40, background: '#fef2f2', color: '#991b1b', minHeight: '100vh', fontFamily: 'monospace' }}>
          <h1 style={{ fontSize: 24, fontWeight: 900 }}>🚨 Aplikasi Mengalami Gangguan</h1>
          <p style={{ marginTop: 10, fontWeight: 700 }}>Error Message:</p>
          <pre style={{ background: '#fee2e2', padding: 20, borderRadius: 12, marginTop: 10, whiteSpace: 'pre-wrap' }}>
            {this.state.error?.toString()}
          </pre>
          <button onClick={() => window.location.href='/hub'} style={{ marginTop: 20, padding: '12px 24px', background: '#991b1b', color: '#fff', border: 'none', borderRadius: 8, fontWeight: 700, cursor: 'pointer' }}>
            Kembali ke Hub
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  useEffect(() => {
    // checkSession() sekarang dipanggil di main.jsx SEBELUM render pertama.
    // Dulu dipanggil di sini (setelah render pertama), sehingga halaman yang butuh
    // login sempat mengira "belum login", melempar ke /login lalu /hub saat refresh,
    // dan komunitas dimuat dua kali (sekali dari sesi, sekali dari klik di Hub).

    // Initialize Supabase sync
    const tenantId = localStorage.getItem('dw_active_comm_id') || 'default';
    initSupabase(useAppStore.getState(), tenantId).then(ok => {
      if (ok) console.log('[App] Supabase initialized');
    });

    // ── PWA: Install prompt ──
    let deferredPrompt = null;
    const promptEventName = 'danawarga:pwa-ready';
    const isSinomanPath = () => window.location.pathname === '/sinoman' || window.location.pathname.startsWith('/sinoman/');
    const installBrand = () => isSinomanPath() ? 'SINOMAN' : 'DANAWARGA';
    const publishPrompt = (prompt) => {
      window.__danawargaPwaPrompt = prompt;
      window.dispatchEvent(new Event(promptEventName));
    };
    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      deferredPrompt = e;
      publishPrompt(deferredPrompt);
      if (localStorage.getItem('pwa-dismissed') === '1') return;
      if (window.location.pathname === '/') return; // Jangan muncul di Landing Page
      
      setTimeout(() => {
        if (deferredPrompt && !window.matchMedia('(display-mode: standalone)').matches && !document.getElementById('pwa-banner') && !/^\/(bukti|tamu|laporan-jumat|lelang|kurban)\//.test(window.location.pathname)) {
          const banner = document.createElement('div');
          banner.id = 'pwa-banner';
          banner.style.cssText = 'position:fixed;bottom:70px;left:12px;right:12px;background:#1e293b;color:#fff;border-radius:12px;padding:12px 16px;display:flex;align-items:center;gap:12px;z-index:9999;box-shadow:0 4px 20px rgba(0,0,0,.3);font-family:Arial,sans-serif;font-size:13px;';
          const ico = document.createElement('span'); ico.textContent = '📲'; ico.style.fontSize = '28px';
          const txt = document.createElement('div'); txt.style.flex = '1';
          txt.innerHTML = `<div style="font-weight:700;margin-bottom:2px">Install ${installBrand()}</div><div style="color:#94a3b8;font-size:11px">Tambahkan ke layar utama HP Anda</div>`;
          const btnI = document.createElement('button'); btnI.id = 'pwa-install'; btnI.textContent = 'Install';
          btnI.style.cssText = 'background:#dc2626;color:#fff;border:none;border-radius:8px;padding:8px 14px;font-weight:700;cursor:pointer;font-size:12px;white-space:nowrap';
          const btnC = document.createElement('button'); btnC.id = 'pwa-close'; btnC.textContent = '×';
          btnC.style.cssText = 'background:transparent;color:#94a3b8;border:none;font-size:20px;cursor:pointer;padding:0 4px';
          banner.appendChild(ico); banner.appendChild(txt); banner.appendChild(btnI); banner.appendChild(btnC);
          document.body.appendChild(banner);
          
          btnI.onclick = () => {
            deferredPrompt.prompt();
            deferredPrompt.userChoice.then(() => {
              deferredPrompt = null;
              publishPrompt(null);
              banner.remove();
            });
          };
          btnC.onclick = () => {
            banner.remove();
            localStorage.setItem('pwa-dismissed', '1');
          };
        }
      }, 3000);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    if (window.__danawargaPwaPrompt) publishPrompt(window.__danawargaPwaPrompt);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      const b = document.getElementById('pwa-banner');
      if (b) b.remove();
      publishPrompt(null);
    };
  }, []);

  return (
    <ErrorBoundary>
      <BrowserRouter>
        <ScrollToTop />
        <PwaUpdatePrompt />
        <ForceUpdateGate />
        <Suspense fallback={<PageLoading />}>
          <Routes>
        {/* Public */}
        <Route path="/" element={<RootRoute />} />
        <Route path="/aplikasi-iuran-kas-rt-rw" element={<SeoArticlePage />} />
        <Route path="/aplikasi-iuran-bulanan-warga" element={<SeoIuranBulananPage />} />
        <Route path="/download-aplikasi-rt" element={<SeoDownloadAplikasiRtPage />} />
        <Route path="/aplikasi-ipl-perumahan" element={<SeoIplPerumahanPage />} />
        <Route path="/aplikasi-kas-masjid-gratis" element={<SeoKasMasjidPage />} />
        <Route path="/contoh-laporan-kas-rt-bulanan" element={<SeoContohLaporanKasPage />} />
        <Route path="/aplikasi-kocok-arisan-online" element={<SeoKocokArisanPage />} />
        <Route path="/contoh-pesan-tagih-iuran-rt-wa" element={<SeoContohPesanWaPage />} />
        <Route path="/aplikasi-kas-rt-vs-excel" element={<SeoKasRtVsExcelPage />} />
        <Route path="/panduan-migrasi-excel-ke-danawarga" element={<SeoMigrasiExcelPage />} />
        <Route path="/aplikasi-koperasi-simpan-pinjam-gratis" element={<SeoKoperasiPage />} />
        <Route path="/aplikasi-kas-paguyuban-gratis" element={<SeoPaguyubanPage />} />
        <Route path="/aplikasi-rt-online-gratis" element={<SeoRtOnlinePage />} />
        <Route path="/aplikasi-iuran-online" element={<SeoIuranOnlinePage />} />
        <Route path="/aplikasi-iuran-anggota" element={<SeoIuranAnggotaPage />} />
        <Route path="/aplikasi-bendahara-rt-rw-terlengkap" element={<SeoBendaharaRtRwPage />} />
        <Route path="/aplikasi-pengingat-tagihan-iuran-otomatis" element={<SeoPengingatTagihanPage />} />
        <Route path="/danaku-aplikasi-catatan-keuangan-pribadi" element={<SeoDanakuPage />} />
        <Route path="/pencatatan-inventaris-barang-rt" element={<SeoInventarisRtPage />} />
        <Route path="/contoh-laporan-pertanggungjawaban-bendahara-rt" element={<SeoLpjBendaharaPage />} />
        <Route path="/contoh-berita-acara-serah-terima-bendahara-rt" element={<SeoSerahTerimaBendaharaPage />} />
        <Route path="/cara-mengatasi-warga-menunggak-iuran-rt" element={<SeoTunggakanIuranPage />} />
        <Route path="/cara-mencocokkan-kas-tunai-dan-bank" element={<SeoKasTunaiBankPage />} />
        <Route path="/tugas-bendahara-rt" element={<SeoTugasBendaharaPage />} />
        <Route path="/contoh-kartu-iuran-rt" element={<SeoKartuIuranPage />} />
        <Route path="/contoh-surat-edaran-iuran-rt" element={<SeoSuratEdaranIuranPage />} />
        <Route path="/iuran-rt-wajib-atau-pungli" element={<SeoIuranPungliPage />} />
        <Route path="/buku-kas-karang-taruna" element={<SeoKasKarangTarunaPage />} />
        <Route path="/tutorial-danawarga" element={<SeoTutorialPage />} />
        <Route path="/aplikasi-iuran-kas-kelas-gratis" element={<SeoIuranKelasPage />} />
        <Route path="/buku-kas-kelas" element={<SeoKasKelasPage />} />
        <Route path="/aplikasi-kas-pkk-dasawisma" element={<SeoKasPkkPage />} />
        <Route path="/contoh-perhitungan-bunga-simpan-pinjam-rt" element={<SeoBungaSimpanPinjamPage />} />
        <Route path="/aplikasi-rt-pintar" element={<SeoRtPintarPage />} />
        <Route path="/aplikasi-rt-rw-resmi-indonesia" element={<SeoRtRwResmiPage />} />
        <Route path="/apa-itu-danawarga" element={<SeoApaItuDanawargaPage />} />
        <Route path="/aplikasi-rt-gratis-proyek-sosial" element={<SeoProyekSosialPage />} />
        <Route path="/kebijakan-privasi" element={<KebijakanPrivasiPage />} />
        <Route path="/panduan" element={<PanduanPage />} />
        <Route path="/panduan/data-warga-rt-excel" element={<SeoDataWargaExcelPage />} />
        <Route path="/panduan/cara-mendata-warga-rt" element={<SeoCaraMendataPage />} />
        <Route path="/panduan/cara-membuat-database-warga-rt" element={<SeoBuatDatabasePage />} />
        <Route path="/aplikasi-rt-rw-excel-gratis" element={<SeoRtExcelPage />} />
        <Route path="/rekomendasi-aplikasi-data-warga-rt" element={<SeoRekomendasiDataWargaPage />} />
        <Route path="/aplikasi-data-penduduk-rt-rw" element={<SeoDataPendudukPage />} />
        <Route path="/contoh-surat-pengantar-rt" element={<SeoSuratPengantarPage />} />
        <Route path="/contoh-surat-keterangan-domisili-rt" element={<SeoSuratDomisiliPage />} />
        <Route path="/contoh-surat-keterangan-rt-tidak-masuk-kerja" element={<SeoSuratIzinKerjaPage />} />
        <Route path="/contoh-nomor-surat-rt" element={<SeoNomorSuratPage />} />
        <Route path="/surat-pengantar-rt-masih-wajib" element={<SeoSuratMasihWajibPage />} />
        <Route path="/administrasi-rt" element={<SeoAdministrasiRtPage />} />
        <Route path="/panduan/arisan-pkk" element={<SeoArisanPkkPage />} />
        <Route path="/kapan-waktu-tepat-beralih-ke-danawarga" element={<SeoKapanPindahPage />} />
        <Route path="/panduan/ipl-perumahan" element={<SeoPanduanIplPage />} />
        <Route path="/cara-pindah-catatan-manual-ke-digital" element={<SeoPindahDigitalPage />} />
        <Route path="/mengelola-simpan-pinjam-warga-rt" element={<SeoKelolaSimpanPinjamPage />} />
        <Route path="/aplikasi-iuran-warga-rt-yang-aman" element={<SeoKeamananPage />} />
        <Route path="/perlukah-verifikasi-pembayaran-iuran-rt-otomatis" element={<SeoVerifikasiPage />} />
        <Route path="/aplikasi-lapor-tamu-rt" element={<SeoLaporTamuPage />} />
        <Route path="/aplikasi-pendataan-warga-gratis" element={<SeoPendataanWargaPage />} />
        <Route path="/aplikasi-manajemen-masjid-gratis" element={<SeoManajemenMasjidPage />} />
        <Route path="/aplikasi-kas-rt-tanpa-warga-pakai-aplikasi" element={<SeoPengurusSajaPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/aplikasi-arisan-gratis" element={<SeoArisanGratisPage />} />
        <Route path="/buku-kas-rt-excel" element={<SeoBukuKasExcelPage />} />
        <Route path="/danawarga-bukan-aplikasi-pinjol" element={<SeoBukanPinjolPage />} />
        <Route path="/aplikasi-android-pencatatan-kas-iuran-laporan-rt" element={<SeoAndroidKasRtPage />} />
        <Route path="/aplikasi-simpan-pinjam-warga" element={<SeoSimpanPinjamPage />} />
        <Route path="/iuran-jimpitan-rt-digital" element={<SeoJimpitanRtPage />} />
        <Route path="/aplikasi-sapa-warga-rt-digital" element={<SeoSapaWargaPage />} />
        <Route path="/aplikasi-sayang-warga-rt-digital" element={<SeoSayangWargaPage />} />
        <Route path="/aplikasi-iuran-lingkungan-digital" element={<SeoIuranLingkunganPage />} />
        <Route path="/aplikasi-manajemen-iuran-warga" element={<SeoManajemenIuranPage />} />
        <Route path="/aplikasi-data-warga-rt-digital" element={<SeoDataWargaPage />} />
        <Route path="/sistem-informasi-manajemen-rt" element={<SeoSistemInformasiRtPage />} />
        <Route path="/sinoman/detail-anggota/:memberNumber" element={<SinomanMemberDetailPage />} />
        <Route path="/sinoman/login" element={<SinomanMovedPage />} />
        <Route path="/sinoman/anggota" element={<SinomanMovedPage />} />
        <Route path="/sinoman/anggota/" element={<SinomanMovedPage />} />
        <Route path="/sinoman" element={<SinomanMovedPage />} />
        <Route path="/sinoman/" element={<SinomanMovedPage />} />
        <Route path="/bukti/:kode" element={<BuktiPage />} />
        <Route path="/laporan-jumat/:kode" element={<LaporanJumatPublikPage />} />
        <Route path="/lelang/:kode" element={<LelangPublikPage />} />
        <Route path="/kurban/:kode" element={<KurbanPublikPage />} />
        <Route path="/tamu/:kode" element={<TamuIsiPage />} />
        <Route path="/login" element={<PublicRoute><LoginPage /></PublicRoute>} />
        <Route path="/register" element={<PublicRoute><RegisterPage /></PublicRoute>} />
        <Route path="/register-community" element={<ProtectedRoute><RegisterPage /></ProtectedRoute>} />
        <Route path="/hub" element={<ProtectedRoute><HubPage /></ProtectedRoute>} />

        {/* Protected — pakai AppLayout */}
        <Route path="/" element={<ProtectedRoute publik={{ '/syarat-ketentuan': <SyaratKetentuanPage publik />, '/surat': <SeoSuratPage /> }}><GerbangKomunitas><AppLayout /></GerbangKomunitas></ProtectedRoute>}>
          <Route path="home" element={<HomePage />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="transaksi" element={<PerluKas><TransaksiPage /></PerluKas>} />
          <Route path="pinjaman" element={<PerluKas><PinjamanPage /></PerluKas>} />
          <Route path="arisan" element={<PerluKas><ArisanPage /></PerluKas>} />
          <Route path="simpanan" element={<PerluKas><SimpananPage /></PerluKas>} />
          <Route path="simpan-pinjam" element={<SimpanPinjamPage />} />
          <Route path="iuran" element={<PerluKas><IuranWargaPage /></PerluKas>} />
          <Route path="warga" element={<WargaPage />} />
          <Route path="laporan" element={<PerluKas><LaporanPage /></PerluKas>} />
          <Route path="rencana-keuangan" element={<PerluKas><RencanaKeuanganPage /></PerluKas>} />
          <Route path="lelang" element={<LelangPage />} />
          <Route path="kurban" element={<KurbanPage />} />
          <Route path="saweran" element={<SaweranPage />} />
          <Route path="data-warga" element={<DataWargaPage />} />
          {/* Fitur Surat Warga. */}
          <Route path="surat" element={<SuratPage />} />
          <Route path="backup" element={<BackupPage />} />
          <Route path="shu" element={<SHUPage />} />
          <Route path="laporan-rt" element={<PerluKas><LaporanRTPage /></PerluKas>} />
          <Route path="tunggakan" element={<PerluKas><TunggakanPage /></PerluKas>} />
          <Route path="broadcast" element={<BroadcastPage />} />
          <Route path="direktori" element={<DirektoriPage />} />
          <Route path="profil" element={<ProfilPage />} />
          <Route path="faq" element={<FAQPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="donasi" element={<DonasiPage />} />
          <Route path="donasi-warga" element={<PerluKas><DonasiWargaPage /></PerluKas>} />
          <Route path="inventaris" element={<InventarisPage />} />
          <Route path="kata-warga" element={<KataWargaPage />} />
          <Route path="nomor-penting" element={<NomorPentingPage />} />
          <Route path="tamu" element={<TamuPage />} />
          <Route path="polling" element={<PollingPage />} />
          <Route path="keluarga" element={<FamilyPage />} />
          <Route path="keuangan-pribadi" element={<KeuanganPribadiPage />} />
          {/* Galeri dinonaktifkan (22 Des 2026): cegah upload foto berlebihan. */}
          <Route path="galeri" element={<Navigate to="/home" replace />} />
          <Route path="kearsipan" element={<KearsipanPage />} />
          <Route path="invite" element={<InvitePage />} />
          <Route path="syarat-ketentuan" element={<SyaratKetentuanPage />} />

        </Route>

        <Route path="/join" element={<JoinPage />} />

        {/* SuperAdmin */}
        <Route path="/superadmin/login" element={<SuperAdminLogin />} />
        <Route path="/superadmin" element={<SuperAdminLayout />}>
          <Route index element={<SuperAdminDashboard />} />
          <Route path="tenants" element={<SuperAdminTenants />} />
          <Route path="settings" element={<SuperSettingsPage />} />
          <Route path="notif" element={<SuperAdminNotifications />} />
          <Route path="landing" element={<SuperAdminLanding />} />
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
    </BrowserRouter>
    </ErrorBoundary>
  );
}
