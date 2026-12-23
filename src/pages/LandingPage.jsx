import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useRef } from 'react';
import { LOGO_SRC, BRAND_NAME, BRAND_TAGLINE, BRAND_COPYRIGHT } from '../constants';
import { COMMUNITY_REGISTRATION_ENABLED } from '../config/featureFlags';
import { HOME_COMPARISON_TABLE, INTRO_VIDEO, LANDING_FAQS, YOUTUBE_CHANNEL_URL } from '../seo/seoCatalog';
import { useSeoHead } from '../seo/useSeoHead';
import RegisterTermsModal from '../components/RegisterTermsModal';
import './LandingPage.css';

function IconWrap({ children, size = 28, tone = 'red' }) {
  const background = tone === 'blue' ? '#eff6ff' : '#fef2f2';
  const color = tone === 'blue' ? '#2563eb' : '#dc2626';

  return (
    <span
      style={{
        width: size + 20,
        height: size + 20,
        borderRadius: 16,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        background,
        color,
      }}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ width: size, height: size }}
        aria-hidden="true"
      >
        {children}
      </svg>
    </span>
  );
}

const iconSet = {
  neighborhood: (
    <>
      <path d="M3 11.5L12 4l9 7.5" />
      <path d="M5 10.5V20h14v-9.5" />
      <path d="M9 20v-5h6v5" />
    </>
  ),
  wallet: (
    <>
      <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H19v14H6.5A2.5 2.5 0 0 1 4 16.5z" />
      <path d="M19 9h-4.5a2.5 2.5 0 0 0 0 5H19" />
      <circle cx="14.5" cy="11.5" r=".75" fill="currentColor" stroke="none" />
    </>
  ),
  dice: (
    <>
      <rect x="5" y="5" width="14" height="14" rx="3" />
      <circle cx="9" cy="9" r="1" fill="currentColor" stroke="none" />
      <circle cx="15" cy="9" r="1" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
      <circle cx="9" cy="15" r="1" fill="currentColor" stroke="none" />
      <circle cx="15" cy="15" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  school: (
    <>
      <path d="M3 9l9-4 9 4-9 4-9-4z" />
      <path d="M7 11.5V16c0 1.5 2.5 3 5 3s5-1.5 5-3v-4.5" />
      <path d="M21 10v5" />
    </>
  ),
  mosque: (
    <>
      <path d="M5 20h14" />
      <path d="M7 20v-6a5 5 0 0 1 10 0v6" />
      <path d="M12 6.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z" />
      <path d="M17 8V4" />
    </>
  ),
  handshake: (
    <>
      <path d="M8 12l2.5 2.5a2 2 0 0 0 3 0L17 11" />
      <path d="M3.5 10.5l3-3a2.5 2.5 0 0 1 3.5 0l1 1" />
      <path d="M20.5 10.5l-3-3a2.5 2.5 0 0 0-3.5 0l-1 1" />
      <path d="M5 12l2 2" />
      <path d="M19 12l-2 2" />
    </>
  ),
  chat: <path d="M5 6h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H11l-4.5 3V17H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" />,
  book: (
    <>
      <path d="M6 5.5h10a3 3 0 0 1 3 3V19H8.5A2.5 2.5 0 0 0 6 21z" />
      <path d="M6 5.5V21" />
      <path d="M8.5 8H16" />
    </>
  ),
  building: (
    <>
      <rect x="5" y="4" width="14" height="16" rx="2" />
      <path d="M9 8h.01M15 8h.01M9 12h.01M15 12h.01M9 16h.01M15 16h.01" />
    </>
  ),
  sparkles: (
    <>
      <path d="M12 3l1.3 3.7L17 8l-3.7 1.3L12 13l-1.3-3.7L7 8l3.7-1.3L12 3z" />
      <path d="M18.5 14l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2z" />
      <path d="M5.5 14l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2z" />
    </>
  ),
  receipt: (
    <>
      <path d="M7 4h10v16l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5-2 1.5V4z" />
      <path d="M9 9h6M9 13h6" />
    </>
  ),
  checklist: (
    <>
      <path d="M9 7h10M9 12h10M9 17h10" />
      <path d="M4.5 7l1.5 1.5L8 6.5" />
      <path d="M4.5 12l1.5 1.5L8 11.5" />
      <path d="M4.5 17l1.5 1.5L8 16.5" />
    </>
  ),
  coins: (
    <>
      <ellipse cx="12" cy="7" rx="6" ry="2.5" />
      <path d="M6 7v6c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5V7" />
      <path d="M6 11.5c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5" />
    </>
  ),
  card: (
    <>
      <rect x="3" y="6" width="18" height="12" rx="2.5" />
      <path d="M3 10h18" />
      <path d="M7 15h3" />
    </>
  ),
  chart: (
    <>
      <path d="M5 19V9" />
      <path d="M12 19V5" />
      <path d="M19 19v-7" />
    </>
  ),
  file: (
    <>
      <path d="M8 3h6l4 4v14H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
      <path d="M14 3v4h4" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3l7 3v5c0 4.5-2.7 7.7-7 10-4.3-2.3-7-5.5-7-10V6l7-3z" />
      <path d="M9.5 12l1.7 1.7 3.3-3.4" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 1 1 8 0v3" />
    </>
  ),
  users: (
    <>
      <path d="M16.5 19a4.5 4.5 0 0 0-9 0" />
      <circle cx="12" cy="9" r="3" />
      <path d="M19 19a3.5 3.5 0 0 0-2.8-3.4" />
      <path d="M5 19a3.5 3.5 0 0 1 2.8-3.4" />
    </>
  ),
  upload: (
    <>
      <path d="M12 16V6" />
      <path d="M8.5 9.5L12 6l3.5 3.5" />
      <path d="M5 18.5h14" />
    </>
  ),
  hub: (
    <>
      <circle cx="12" cy="6" r="2" />
      <circle cx="6" cy="17" r="2" />
      <circle cx="18" cy="17" r="2" />
      <path d="M12 8v3.5M10.5 12.5L7.5 15M13.5 12.5l3 2.5" />
    </>
  ),
  vote: (
    <>
      <path d="M4 7h16v12H4z" />
      <path d="M8 11l2 2 4-4" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6" />
      <path d="M20 20l-4.2-4.2" />
    </>
  ),
  bell: (
    <>
      <path d="M7 10a5 5 0 0 1 10 0v4l2 2H5l2-2z" />
      <path d="M10 18a2 2 0 0 0 4 0" />
    </>
  ),
  smartphone: (
    <>
      <rect x="7" y="3" width="10" height="18" rx="2.5" />
      <path d="M11 17h2" />
    </>
  ),
  laptop: (
    <>
      <rect x="5" y="5" width="14" height="10" rx="1.5" />
      <path d="M3 19h18" />
    </>
  ),
  tablet: (
    <>
      <rect x="6" y="3.5" width="12" height="17" rx="2" />
      <path d="M11 17.5h2" />
    </>
  ),
};

export default function LandingPage() {
  useSeoHead('/');
  const navigate = useNavigate();
  const [installPrompt, setInstallPrompt] = useState(() => Boolean(window.__danawargaPwaPrompt));
  const [installNotice, setInstallNotice] = useState(null);
  const [showRegisterInfo, setShowRegisterInfo] = useState(false);
  const [showRegisterTerms, setShowRegisterTerms] = useState(false);
  const [selectedAudience, setSelectedAudience] = useState(null);
  const [selectedShot, setSelectedShot] = useState(null);
  const [playIntroVideo, setPlayIntroVideo] = useState(false);
  const [navMenuOpen, setNavMenuOpen] = useState(false);
  const [activeFeatureIndex, setActiveFeatureIndex] = useState(1);
  const featureScrollerRef = useRef(null);
  const isStandalone = useMemo(
    () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true,
    []
  );
  const isIOS = useMemo(() => /iPad|iPhone|iPod/.test(window.navigator.userAgent), []);

  useEffect(() => {
    const syncPrompt = () => setInstallPrompt(Boolean(window.__danawargaPwaPrompt));
    syncPrompt();
    window.addEventListener('danawarga:pwa-ready', syncPrompt);
    window.addEventListener('focus', syncPrompt);
    document.addEventListener('visibilitychange', syncPrompt);
    return () => {
      window.removeEventListener('danawarga:pwa-ready', syncPrompt);
      window.removeEventListener('focus', syncPrompt);
      document.removeEventListener('visibilitychange', syncPrompt);
    };
  }, []);

  useEffect(() => {
    const revealItems = document.querySelectorAll('.dw-reveal');
    if (!revealItems.length) return undefined;

    const observer = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14, rootMargin: '0px 0px -40px' }
    );

    revealItems.forEach(item => observer.observe(item));
    return () => observer.disconnect();
  }, []);

  const handleInstall = async () => {
    const prompt = window.__danawargaPwaPrompt;
    if (isStandalone) return;

    if (prompt?.prompt) {
      prompt.prompt();
      try {
        const choice = await prompt.userChoice;
        window.__danawargaPwaPrompt = null;
        setInstallPrompt(false);
        if (choice?.outcome === 'accepted') {
          return;
        }
      } catch (err) {
        console.error('[LandingPage] PWA install prompt failed', err);
      }
      return;
    }

    if (isIOS) {
      setInstallNotice({
        title: 'Pasang di iPhone / iPad',
        body: 'Buka Danawarga lewat Safari, lalu pilih Share > Add to Home Screen.',
      });
      return;
    }

    setInstallNotice({
      title: 'Install Belum Siap',
      body: 'Di Chrome Android, tunggu sekitar 30 detik lalu refresh halaman. Jika masih belum muncul, buka menu titik tiga Chrome dan pilih Add to Home screen atau Install app.',
    });
  };

  const handleIOSGuide = () => {
    if (isStandalone) return;
    setInstallNotice({
      title: 'Pasang di iPhone / iPad',
      body: 'Buka Danawarga lewat Safari, lalu pilih Share > Add to Home Screen.',
    });
  };

  const handleRegisterIntent = () => setShowRegisterInfo(true);
  const scrollToInstall = () => {
    document.getElementById('install-app')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  const scrollToDemo = () => {
    document.getElementById('demo-akun')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const handleFeatureScroll = () => {
    const scroller = featureScrollerRef.current;
    if (!scroller) return;
    const cards = Array.from(scroller.querySelectorAll('.dw-feature-card'));
    if (!cards.length) return;
    const scrollerBox = scroller.getBoundingClientRect();
    const center = scrollerBox.left + scrollerBox.width / 2;
    let nextIndex = 0;
    let closestDistance = Infinity;
    cards.forEach((card, index) => {
      const box = card.getBoundingClientRect();
      const cardCenter = box.left + box.width / 2;
      const distance = Math.abs(center - cardCenter);
      if (distance < closestDistance) {
        closestDistance = distance;
        nextIndex = index;
      }
    });
    setActiveFeatureIndex(nextIndex);
  };

  const scrollToFeature = (index) => {
    const scroller = featureScrollerRef.current;
    if (!scroller) return;

    const cards = Array.from(scroller.querySelectorAll('.dw-feature-card'));
    const target = cards[index];
    if (!target) return;

    const left = target.offsetLeft - ((scroller.clientWidth - target.clientWidth) / 2);
    scroller.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
    setActiveFeatureIndex(index);
  };

  const goToPrevFeature = () => {
    scrollToFeature(Math.max(0, activeFeatureIndex - 1));
  };

  const goToNextFeature = () => {
    scrollToFeature(Math.min(features.length - 1, activeFeatureIndex + 1));
  };

  const audienceCards = [
    {
      icon: <IconWrap>{iconSet.neighborhood}</IconWrap>,
      label: 'RT / RW',
      href: '/aplikasi-iuran-kas-rt-rw',
      title: 'Cocok untuk RT / RW',
      body: 'DANAWARGA membantu kegiatan administrasi RT/RW berjalan lebih rapi, mulai dari iuran warga, kas masuk dan keluar, tunggakan, laporan keuangan, data warga, pengumuman, sampai dokumentasi kegiatan. Pengurus lebih mudah mencatat dan membagikan informasi, sementara warga bisa ikut memantau status pembayaran, kas komunitas, dan kabar penting lingkungan dengan lebih jelas. Warga juga dapat membayar iuran melalui transfer atau QRIS jika komunitas mengaktifkan metode pembayaran tersebut.',
      highlights: ['Iuran warga', 'Kas RT/RW', 'Transfer/QRIS', 'Laporan'],
    },
    {
      icon: <IconWrap>{iconSet.wallet}</IconWrap>,
      label: 'Koperasi Kecil',
      href: '/aplikasi-koperasi-simpan-pinjam-gratis',
      title: 'Cocok untuk Koperasi Kecil',
      body: 'DANAWARGA dapat membantu koperasi kecil atau koperasi simpan pinjam komunitas mencatat simpanan, pinjaman, angsuran, kas, biaya admin, dan laporan sederhana. Pengurus koperasi lebih mudah memantau transaksi dan kewajiban anggota, sementara anggota dapat melihat catatan simpanan, pinjaman, pembayaran, dan informasi penting yang dibagikan komunitas secara lebih jelas.',
      highlights: ['Simpanan', 'Pinjaman', 'Angsuran', 'Laporan'],
    },
    {
      icon: <IconWrap>{iconSet.dice}</IconWrap>,
      label: 'Arisan',
      href: '/aplikasi-arisan-gratis',
      title: 'Cocok untuk Arisan',
      body: 'DANAWARGA cocok untuk grup arisan yang ingin mencatat peserta, setoran, riwayat pembayaran, pengocokan pemenang, dan informasi grup secara lebih rapi. Pengurus bisa memantau siapa yang sudah setor dan mengelola arisan dengan lebih tertib, sementara anggota dapat melihat status setoran, riwayat arisan, dan informasi pemenang secara transparan.',
      highlights: ['Peserta', 'Setoran', 'Kocok arisan', 'Riwayat'],
    },
    {
      icon: <IconWrap>{iconSet.mosque}</IconWrap>,
      label: 'Masjid',
      href: '/aplikasi-kas-masjid-gratis',
      title: 'Cocok untuk Masjid',
      body: 'DANAWARGA dapat membantu pengurus masjid atau mushola mencatat kas kegiatan, donasi jamaah, pengeluaran operasional, laporan sederhana, nomor penting, arsip dokumen, dan dokumentasi kegiatan. Pengurus lebih mudah menjaga pencatatan dana agar tertib, sementara jamaah atau warga sekitar dapat melihat informasi kegiatan, laporan yang dibagikan, dan kabar penting masjid dengan lebih mudah.',
      highlights: ['Kas kegiatan', 'Donasi', 'Arsip', 'Info jamaah'],
    },
    {
      icon: <IconWrap>{iconSet.handshake}</IconWrap>,
      label: 'Group/Paguyuban',
      href: '/aplikasi-kas-paguyuban-gratis',
      title: 'Cocok untuk Group/Paguyuban',
      body: 'DANAWARGA bisa dipakai oleh paguyuban, perkumpulan keluarga, komunitas sosial, atau kelompok warga yang memiliki iuran, kas bersama, kegiatan rutin, dan kebutuhan laporan. Pengurus komunitas dapat mencatat transaksi dan membagikan informasi dengan lebih rapi, sementara anggota dapat memantau iuran, kas, kegiatan, dan pengumuman komunitas dalam satu tempat.',
      highlights: ['Iuran anggota', 'Kas bersama', 'Kegiatan', 'Pengumuman'],
    },
    {
      icon: <IconWrap>{iconSet.sparkles}</IconWrap>,
      label: 'Perumahan / Cluster',
      href: '/aplikasi-ipl-perumahan',
      title: 'Cocok untuk Perumahan & Cluster',
      body: 'DANAWARGA dapat digunakan sebagai aplikasi IPL perumahan dan iuran cluster untuk mencatat iuran pengelolaan lingkungan, keamanan, kebersihan, tunggakan, pembayaran rapel beberapa bulan lewat Multi Payment QRIS/transfer, serta laporan kas PDF bertanda tangan QR yang mudah dibagikan ke penghuni.',
      highlights: ['IPL bulanan', 'Multi blok', 'Bukti QRIS', 'Laporan PDF'],
    },
  ];

  const features = [
    { icon: <IconWrap>{iconSet.sparkles}</IconWrap>, title: 'Ini Baru Sebagian', label: 'Sekilas fitur', accent: '#e11d48', chips: ['Geser untuk melihat'], desc: 'Yang terlihat di sini baru sebagian fitur DANAWARGA. Masih ada banyak alat bantu lain untuk pengurus dan warga, dari kebutuhan sehari-hari sampai urusan komunitas yang lebih khusus. Fitur-fitur dapat diaktifkan, dinonaktifkan, dan disesuaikan sesuai kebutuhan komunitas Anda.' },
    { icon: <IconWrap>{iconSet.checklist}</IconWrap>, title: 'Iuran Warga/Anggota', label: 'Urusan iuran', accent: '#dc2626', chips: ['Status bayar', 'Cash/transfer', 'Multi iuran'], desc: 'Pengaturan iuran yang dapat disesuaikan kebutuhan. Warga bisa melihat status iuran dan membayar beberapa iuran sekaligus dengan cash maupun transfer.' },
    { icon: <IconWrap>{iconSet.receipt}</IconWrap>, title: 'Kas Masuk & Keluar', label: 'Urusan kas', accent: '#16a34a', chips: ['Pemasukan', 'Pengeluaran'], desc: 'Catat pemasukan dan pengeluaran komunitas secara tertib, lengkap dengan rekap yang mudah dipantau oleh pengurus dan semua anggota.' },
    { icon: <IconWrap>{iconSet.hub}</IconWrap>, title: 'Multi Komunitas', label: 'Banyak komunitas', accent: '#2563eb', chips: ['Data terpisah', 'Pindah mudah'], desc: 'Buat, kelola dan pindah antar komunitas dengan mudah. Setiap komunitas memiliki data, anggota, kas, iuran, dan pengaturan sendiri.' },
    { icon: <IconWrap>{iconSet.chat}</IconWrap>, title: 'Undangan Anggota', label: 'Urusan anggota', accent: '#db2777', chips: ['Link undangan', 'Admin cek'], desc: 'Kirim link undangan lewat WhatsApp agar anggota bisa bergabung dan melengkapi data sendiri. Pengurus tinggal mengecek dan merapikan data yang masuk.' },
    { icon: <IconWrap>{iconSet.coins}</IconWrap>, title: 'Simpan Pinjam', label: 'Simpan pinjam', accent: '#ca8a04', chips: ['Simpanan', 'Angsuran'], desc: 'Kelola tabungan, pengajuan pinjaman, angsuran, biaya admin, dan sisa pokok dalam satu sistem komunitas. Fitur ini opsional dan dapat diaktifkan atau dinonaktifkan sesuai kebutuhan komunitas.' },
    { icon: <IconWrap>{iconSet.dice}</IconWrap>, title: 'Arisan Digital', label: 'Arisan', accent: '#7c3aed', chips: ['Setoran', 'Kocok pemenang'], desc: 'Kelola grup arisan, setoran peserta, dan pengocokan pemenang dengan alur yang transparan untuk semua anggota.' },
    { icon: <IconWrap>{iconSet.chart}</IconWrap>, title: 'Laporan Transparan', label: 'Laporan', accent: '#0891b2', chips: ['Rekap', 'PDF'], desc: 'Pantau saldo, mutasi kas, rekap pembayaran, hingga laporan PDF supaya keuangan komunitas mudah dipertanggungjawabkan.' },
    { icon: <IconWrap>{iconSet.smartphone}</IconWrap>, title: 'Akses di Semua Perangkat', label: 'Akses', accent: '#0f766e', chips: ['HP', 'Laptop'], desc: 'Gunakan DANAWARGA dari smartphone, tablet, hingga laptop tanpa instalasi rumit, sehingga pengurus dan warga tetap mudah terhubung.' },
    { icon: <IconWrap>{iconSet.sparkles}</IconWrap>, title: 'Fitur Lainnya yang Bermanfaat', label: 'Tambahan', accent: '#f97316', chips: ['Inventaris', 'Arsip'], desc: 'Termasuk pencatatan keuangan pribadi, buku inventaris, notifikasi, pengingat, arsip digital, polling, migrasi Excel, dan berbagai fitur praktis lain untuk pengurus dan anggota.' },
  ];

  const demoAccounts = [
    { role: 'Akun Demo', username: 'demo', password: '123456', desc: 'Satu akun untuk mencoba tampilan admin dan warga di beberapa komunitas demo.' },
  ];

  const appScreenshots = [
    {
      src: '/screenshots/dashboard-admin-kas-rt.png',
      title: 'Dashboard Admin',
      desc: 'Pantau saldo tercatat, tersedia, piutang, cadangan, dan statistik warga.',
      alt: 'Tampilan Dashboard Admin DANAWARGA untuk ringkasan kas RT dan statistik warga',
    },
    {
      src: '/screenshots/beranda-iuran-warga.png',
      title: 'Beranda Warga',
      desc: 'Cek status iuran lunas, Bayar/Setor QRIS, pemenang arisan, dan info RT.',
      alt: 'Tampilan Beranda Warga DANAWARGA menampilkan status iuran bulanan lunas dan menu Bayar/Setor',
    },
    {
      src: '/screenshots/kocokan-arisan-online-hp.png',
      title: 'Kocokan Arisan Online',
      desc: 'Animasi botol transparan, multi-tiket peserta, dan mode simulasi.',
      alt: 'Tampilan kocokan arisan online PKK di HP memakai aplikasi DANAWARGA',
    },
    {
      src: '/screenshots/simpanan-tabungan-keluarga.png',
      title: 'Simpanan & Tabungan',
      desc: 'Pisah saldo pribadi dan kontribusi keluarga lengkap dengan mutasi.',
      alt: 'Tampilan Buku Tabungan dan Simpanan Warga dengan saldo pribadi serta kontribusi keluarga',
    },
  ];

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const scroller = featureScrollerRef.current;
      const initialCard = scroller?.querySelectorAll('.dw-feature-card')?.[1];
      if (scroller && initialCard) {
        const left = initialCard.offsetLeft - ((scroller.clientWidth - initialCard.clientWidth) / 2);
        scroller.scrollTo({ left: Math.max(0, left), behavior: 'auto' });
      }
      handleFeatureScroll();
    });
    window.addEventListener('resize', handleFeatureScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', handleFeatureScroll);
    };
  }, []);

  const navLinks = [
    { href: '#fitur', label: 'Fitur' },
    { href: '#tampilan-aplikasi', label: 'Tampilan' },
    { href: '#video-pengenalan', label: 'Video' },
    { href: '#kenapa-danawarga', label: 'Keunggulan' },
    { href: '#faq', label: 'FAQ' },
    { href: '#demo-akun', label: 'Demo' },
  ];

  const handleNavJump = (e, href) => {
    e.preventDefault();
    setNavMenuOpen(false);
    const id = href.replace('#', '');
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div id="top" className="dw-landing-page" style={{ fontFamily: "'Inter', sans-serif", color: '#1e293b', background: '#fff' }}>
      <nav className="dw-nav-enter dw-topbar" aria-label="Navigasi halaman">
        <div className="dw-topbar-inner">
          <a
            href="#top"
            className="dw-topbar-brand"
            onClick={(e) => {
              e.preventDefault();
              setNavMenuOpen(false);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            <img src={LOGO_SRC} style={{ height: 32, width: 'auto', borderRadius: 6 }} alt="Logo DANAWARGA" />
            <span>{BRAND_NAME}</span>
          </a>

          <div className="dw-topbar-links">
            {navLinks.map(item => (
              <a
                key={item.href}
                href={item.href}
                className="dw-topbar-link"
                onClick={(e) => handleNavJump(e, item.href)}
              >
                {item.label}
              </a>
            ))}
          </div>

          <div className="dw-topbar-actions">
            <button
              className="dw-hover-lift dw-topbar-cta"
              type="button"
              onClick={() => {
                setNavMenuOpen(false);
                scrollToInstall();
              }}
            >
              Download / Install
            </button>
            <button
              type="button"
              className="dw-topbar-toggle"
              aria-label={navMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
              aria-expanded={navMenuOpen}
              aria-controls="dw-mobile-nav"
              onClick={() => setNavMenuOpen(prev => !prev)}
            >
              {navMenuOpen ? (
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                  <path d="M4 7h16M4 12h16M4 17h16" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {navMenuOpen && (
          <div id="dw-mobile-nav" className="dw-topbar-drawer">
            {navLinks.map(item => (
              <a
                key={item.href}
                href={item.href}
                className="dw-topbar-drawer-link"
                onClick={(e) => handleNavJump(e, item.href)}
              >
                {item.label}
              </a>
            ))}
          </div>
        )}
      </nav>

      <section className="dw-hero2">
        <div className="dw-hero2-inner">
          <div>
            <p className="dw-hero-item dw-hero2-sosial">
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.3 3 4.5 6.7 4.5c2.2 0 4 1.2 5.3 3 1.3-1.8 3.1-3 5.3-3 3.7 0 5.8 3.8 4.3 7.3C19.5 16.4 12 21 12 21Z" /></svg>
              Proyek sosial Indonesia, 100% gratis
            </p>
            <h1 className="dw-hero-item dw-hero2-title">
              Kelola dana warga<br />
              <em>tanpa ribet, tanpa biaya.</em>
            </h1>
            <p className="dw-hero-item dw-hero2-lead">
              Aplikasi iuran online gratis untuk RT/RW dan komunitas di Indonesia. Catat iuran warga bulanan, kas masuk-keluar, tunggakan, pembayaran QRIS/transfer, arisan, sampai simpan pinjam dari HP Android &amp; iPhone.
            </p>
            <div className="dw-hero-item dw-hero2-cta">
              <button type="button" className="dw-hero2-btn dw-hero2-btn-primary" onClick={handleRegisterIntent}>
                Daftar
              </button>
              <button type="button" className="dw-hero2-btn dw-hero2-btn-ghost" onClick={scrollToDemo}>
                Login/Demo
              </button>
            </div>
            <div className="dw-hero-item dw-hero2-chips">
              <span className="dw-hero2-chip dw-hero2-chip-warn">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M12 7v6M12 17h.01" /></svg>
                Bukan aplikasi Pinjol
              </span>
              <span className="dw-hero2-chip">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
                Tanpa instalasi rumit
              </span>
              <span className="dw-hero2-chip">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
                Tidak perlu langganan bulanan
              </span>
            </div>
          </div>

          <div className="dw-hero-item dw-hero-dual-wrap">
            <div className="dw-hero-dual-stage">
              <div className="dw-hero-dual-phone dw-hero-dual-back">
                <img
                  src="/screenshots/dashboard-admin-kas-rt.png"
                  alt="Tampilan Dashboard Admin DANAWARGA"
                  width="390"
                  height="820"
                />
              </div>
              <div className="dw-hero-dual-phone dw-hero-dual-front">
                <img
                  src="/screenshots/beranda-iuran-warga.png"
                  alt="Tampilan Beranda Warga DANAWARGA"
                  width="390"
                  height="820"
                  fetchPriority="high"
                />
              </div>
              <div className="dw-hero2-float dw-hero-dual-badge">
                <span style={{ background: '#fef3c7' }}>⭐</span>
                Mode Admin &amp; Warga
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="proyek-sosial" className="dw-sosial">
        <div className="dw-sosial-inner">
          <div>
            <h2>Proyek sosial untuk RT/RW di Indonesia</h2>
            <p>
              DANAWARGA adalah proyek sosial nonkomersial dari aktivis kemasyarakatan Indonesia. Berawal dari kebutuhan mencatat kas di lingkungan sendiri, aplikasi ini dibagikan gratis untuk pengurus RT/RW dan komunitas di seluruh Indonesia, dan terus dikembangkan.
            </p>
            <Link to="/about/">Tentang DANAWARGA</Link>
          </div>
          <ul>
            <li><b>Rp0 untuk semua fitur</b>Tanpa langganan dan tanpa batas anggota.</li>
            <li><b>Uang warga tetap di komunitas</b>Transfer langsung masuk ke rekening komunitas. DANAWARGA hanya mencatat.</li>
            <li><b>Terus dikembangkan</b>Fitur baru dan perbaikan terus ditambahkan, tetap gratis.</li>
          </ul>
        </div>
      </section>

      <section className="dw-reveal" style={{ padding: '64px 24px', background: '#f8fafc', textAlign: 'center' }}>
        <h2 style={{ fontSize: 'clamp(23px, 6vw, 28px)', fontWeight: 800, marginBottom: 8 }}>Untuk apa, Untuk siapa?</h2>
        <p style={{ color: '#64748b', fontSize: 15, marginBottom: 40 }}>Bukan sekedar aplikasi pencatatan konvensional biasa. Untuk komunitas yang uangnya perlu dicatat, bukan cuma diingat-ingat.</p>
        <div className="dw-audience-grid">
          {audienceCards.map(item => (
            <div className="dw-card-motion dw-reveal dw-audience-card" key={item.label}>
              <button
                type="button"
                className="dw-info-pulse dw-audience-info-btn"
                aria-label={`Lihat ringkasan ${item.label}`}
                onClick={() => setSelectedAudience(item)}
              >
                ?
              </button>
              <Link to={item.href} className="dw-audience-card-link">
                <div style={{ fontSize: 36, marginBottom: 8 }}>{item.icon}</div>
                <div style={{ fontWeight: 700, fontSize: 14, color: '#0f172a' }}>{item.label}</div>
                <span className="dw-audience-card-cta">Lihat panduan →</span>
              </Link>
            </div>
          ))}
        </div>
      </section>

      <section id="fitur" className="dw-reveal" style={{ padding: '64px 0', textAlign: 'left', background: 'radial-gradient(circle at 100% 0%, rgba(220, 38, 38, 0.1), transparent 30%), linear-gradient(180deg, #ffffff 0%, #fff7f8 100%)', scrollMarginTop: 64 }}>
        <div style={{ maxWidth: 980, margin: '0 auto', padding: '0 24px 18px', display: 'grid', gridTemplateColumns: '1fr auto', gap: 18, alignItems: 'end' }}>
          <div style={{ textAlign: 'center', justifySelf: 'center' }}>
            <h2 style={{ fontSize: 28, fontWeight: 900, margin: '0 0 8px', color: '#0f172a' }}>Fitur Apa Aja?</h2>
            <p style={{ color: '#64748b', fontSize: 15, lineHeight: 1.65, margin: 0, maxWidth: 620 }}>Ada yang penting, ada yang tidak penting. Yang penting, pengurus tidak pusing, warga jadi tahu hal yang penting.</p>
          </div>
          <div className="dw-feature-counter" style={{ padding: '12px 14px', borderRadius: 10, background: '#fff', border: '1px solid #fecdd3', color: '#9f1239', boxShadow: '0 10px 24px rgba(220,38,38,0.08)', textAlign: 'right', minWidth: 112 }}>
            <div style={{ fontSize: 21, lineHeight: 1, fontWeight: 900 }}>{String(activeFeatureIndex).padStart(2, '0')} / {String(features.length - 1).padStart(2, '0')}</div>
            <div style={{ marginTop: 5, color: '#be123c', fontSize: 11, fontWeight: 900 }}>klik / geser</div>
          </div>
        </div>
        <div
          ref={featureScrollerRef}
          className="dw-feature-carousel"
          onScroll={handleFeatureScroll}
          style={{ display: 'grid', gridAutoFlow: 'column', gridAutoColumns: 'minmax(260px, 31%)', gap: 14, maxWidth: 980, margin: '0 auto', textAlign: 'left', overflowX: 'auto', padding: '12px 28px 18px', scrollSnapType: 'x mandatory', scrollbarWidth: 'none' }}
        >
          {features.map((f, index) => (
            <div
              className={`dw-feature-card dw-card-motion dw-reveal${index === activeFeatureIndex ? ' is-active' : ''}`}
              key={f.title}
              style={{ '--feature-accent': f.accent }}
            >
              <div className="dw-feature-topline">
                <div className="dw-feature-number">{String(index).padStart(2, '0')}</div>
                <div className="dw-feature-label">{f.label}</div>
              </div>
              <div>
                <div style={{ fontSize: 28, marginBottom: 12 }}>{f.icon}</div>
                <div className="dw-feature-title">{f.title}</div>
                <div className="dw-feature-desc">{f.desc}</div>
              </div>
              <div className="dw-feature-chip-row">
                {f.chips.map(chip => (
                  <span key={chip}>{chip}</span>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="dw-feature-controls" aria-label="Navigasi fitur">
          <button
            type="button"
            className="dw-feature-nav-btn"
            onClick={goToPrevFeature}
            disabled={activeFeatureIndex === 0}
            aria-label="Fitur sebelumnya"
          >
            ‹
          </button>
          <div className="dw-feature-dots">
            {features.map((f, index) => (
              <button
                type="button"
                key={f.title}
                className={index === activeFeatureIndex ? 'is-active' : ''}
                onClick={() => scrollToFeature(index)}
                aria-label={`Lihat fitur ${index + 1}: ${f.title}`}
                aria-current={index === activeFeatureIndex ? 'true' : undefined}
              />
            ))}
          </div>
          <button
            type="button"
            className="dw-feature-nav-btn"
            onClick={goToNextFeature}
            disabled={activeFeatureIndex === features.length - 1}
            aria-label="Fitur berikutnya"
          >
            ›
          </button>
        </div>
      </section>

      <section id="tampilan-aplikasi" className="dw-shots-section dw-reveal">
        <div className="dw-shots-head">
          <div style={{ fontSize: 12, fontWeight: 900, letterSpacing: '0.8px', textTransform: 'uppercase', color: '#dc2626', marginBottom: 8 }}>
            Tampilan Aplikasi
          </div>
          <h2 style={{ fontSize: 'clamp(22px, 5vw, 28px)', fontWeight: 900, color: '#0f172a', margin: '0 0 8px' }}>
            Intip Tampilan Asli Aplikasi
          </h2>
          <p style={{ color: '#64748b', fontSize: 14.5, lineHeight: 1.6, margin: 0 }}>
            Dirancang ringan dan mudah dibaca di layar HP Android maupun iPhone. Ketuk layar untuk memperbesar. (Data pada contoh bersifat fiktif.)
          </p>
        </div>
        <div className="dw-shots-grid">
          {appScreenshots.map((shot) => (
            <button
              type="button"
              key={shot.src}
              className="dw-shot-card"
              onClick={() => setSelectedShot(shot)}
              aria-label={`Perbesar tampilan ${shot.title}`}
            >
              <div className="dw-shot-frame">
                <img src={shot.src} alt={shot.alt} width="390" height="820" loading="lazy" />
              </div>
              <div className="dw-shot-title">{shot.title}</div>
              <div className="dw-shot-desc">{shot.desc}</div>
            </button>
          ))}
        </div>
      </section>

      <section id="video-pengenalan" className="dw-video-section dw-reveal">
        <div className="dw-video-head">
          <div style={{ fontSize: 12, fontWeight: 900, letterSpacing: '0.8px', textTransform: 'uppercase', color: '#dc2626', marginBottom: 8 }}>
            Video Pengenalan
          </div>
          <h2 style={{ fontSize: 'clamp(22px, 5vw, 28px)', fontWeight: 900, color: '#0f172a', margin: '0 0 8px' }}>
            Kenalan Singkat dalam {INTRO_VIDEO.durationLabel}
          </h2>
          <p style={{ color: '#64748b', fontSize: 14.5, lineHeight: 1.6, margin: 0 }}>
            Tonton ringkasan fitur kas RT/RW, iuran bulanan, arisan digital, dan simpan pinjam internal DANAWARGA.
          </p>
        </div>
        <div className="dw-video-shell">
          <div className="dw-video-frame">
            {playIntroVideo ? (
              <iframe
                src={`${INTRO_VIDEO.embedUrl}?autoplay=1&rel=0`}
                title={INTRO_VIDEO.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            ) : (
              <button
                type="button"
                className="dw-video-poster"
                onClick={() => setPlayIntroVideo(true)}
                aria-label={`Putar video: ${INTRO_VIDEO.title}`}
              >
                <img
                  src={INTRO_VIDEO.thumbnailHdUrl}
                  alt={INTRO_VIDEO.title}
                  width="1280"
                  height="720"
                  loading="lazy"
                  decoding="async"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = INTRO_VIDEO.thumbnailUrl;
                  }}
                />
                <span className="dw-video-scrim" aria-hidden="true" />
                <span className="dw-video-play" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor">
                    <path d="M8 5.5v13l11-6.5L8 5.5z" />
                  </svg>
                </span>
                <span className="dw-video-badge" aria-hidden="true">
                  Putar Video &bull; {INTRO_VIDEO.durationLabel}
                </span>
              </button>
            )}
          </div>
          <div className="dw-video-meta">
            <a href={INTRO_VIDEO.watchUrl} target="_blank" rel="noopener noreferrer">
              Tonton di YouTube →
            </a>
            <span aria-hidden="true">&bull;</span>
            <a href={YOUTUBE_CHANNEL_URL} target="_blank" rel="noopener noreferrer">
              Channel @dana-warga
            </a>
          </div>
        </div>
      </section>

      <section id="kenapa-danawarga" className="dw-compare-section dw-reveal">
        <div className="dw-compare-head">
          <div style={{ fontSize: 12, fontWeight: 900, letterSpacing: '0.8px', textTransform: 'uppercase', color: '#dc2626', marginBottom: 8 }}>
            100% Gratis &bull; Tanpa Batas
          </div>
          <h2 style={{ fontSize: 'clamp(22px, 5vw, 30px)', fontWeight: 900, color: '#0f172a', margin: '0 0 8px' }}>
            Kenapa Pilih DANAWARGA?
          </h2>
          <p style={{ color: '#64748b', fontSize: 14.5, lineHeight: 1.6, margin: 0 }}>
            Kelola anggota, iuran bulanan, kas, arisan, dan simpan pinjam tanpa biaya langganan dan tanpa potongan penarikan dana.
          </p>
        </div>
        <div className="dw-compare-card">
          <div className="dw-compare-wrap">
            <table className="dw-compare-table">
              <thead>
                <tr>
                  <th scope="col">{HOME_COMPARISON_TABLE.headers[0]}</th>
                  <th scope="col">{HOME_COMPARISON_TABLE.headers[1]}</th>
                  <th scope="col" className="dw-compare-brand">{HOME_COMPARISON_TABLE.headers[2]}</th>
                </tr>
              </thead>
              <tbody>
                {HOME_COMPARISON_TABLE.rows.map(([fitur, lainnya, dw]) => (
                  <tr key={fitur}>
                    <th scope="row">{fitur}</th>
                    <td>{lainnya}</td>
                    <td className="dw-compare-win">{dw}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="dw-reveal" id="faq" style={{ padding: '56px 24px 64px', background: '#fff', borderTop: '1px solid #e2e8f0', scrollMarginTop: 64 }}>
        <div style={{ maxWidth: 820, margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: 24 }}>
            <h2 style={{ fontSize: 'clamp(22px, 5vw, 28px)', fontWeight: 900, color: '#0f172a', margin: '0 0 8px' }}>
              Pertanyaan yang Sering Diajukan
            </h2>
            <p style={{ color: '#64748b', fontSize: 14, margin: 0 }}>
              Informasi singkat soal aplikasi iuran RT gratis, iuran bulanan, dan cara download aplikasi RT di HP.
            </p>
          </div>
          <div style={{ display: 'grid', gap: 12 }}>
            {LANDING_FAQS.map(([question, answer]) => (
              <details
                key={question}
                style={{
                  border: '1px solid #e2e8f0',
                  borderRadius: 14,
                  padding: '14px 18px',
                  background: '#f8fafc',
                }}
              >
                <summary style={{ fontWeight: 800, fontSize: 14, color: '#0f172a', cursor: 'pointer', lineHeight: 1.5 }}>
                  {question}
                </summary>
                <p style={{ margin: '10px 0 0', fontSize: 13.5, lineHeight: 1.7, color: '#475569' }}>
                  {answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section id="demo-akun" className="dw-hero-shell dw-reveal" style={{ background: 'linear-gradient(135deg, #dc2626 0%, #7f1d1d 100%)', padding: '64px 24px', textAlign: 'center', color: '#fff', scrollMarginTop: 64 }}>
        <span className="dw-hero-orb dw-hero-orb-one" aria-hidden="true" />
        <span className="dw-hero-orb dw-hero-orb-two" aria-hidden="true" />
        <div style={{ maxWidth: 920, margin: '0 auto', position: 'relative', zIndex: 1 }}>
          <div className="dw-hero-item dw-hero-badge" style={{ display: 'inline-block', background: 'rgba(255,255,255,.15)', borderRadius: 20, padding: '4px 16px', fontSize: 12, fontWeight: 700, letterSpacing: '1px', textTransform: 'uppercase', marginBottom: 18 }}>
            Demo Akun
          </div>
          <h2 className="dw-hero-item" style={{ fontSize: 'clamp(34px, 7vw, 56px)', fontWeight: 900, lineHeight: 1.04, margin: '0 0 16px', color: '#fff' }}>
            COBA AJA DULU
          </h2>
          <p className="dw-hero-item" style={{ fontSize: 14, lineHeight: 1.65, opacity: 0.92, maxWidth: 600, margin: '0 auto 28px' }}>
            Silahkan masuk pakai akun demo di bawah ini untuk merasakan sensasi DANAWARGA. Kalau belum cocok, coba lagi pelan-pelan, mungkin kita belum sepenuhnya saling memahami, tapi percayalah aku serius (membuat aplikasi ini).
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16, maxWidth: 340, margin: '0 auto 24px', textAlign: 'left' }}>
            {demoAccounts.map(account => (
              <div className="dw-card-motion dw-reveal" key={account.role} style={{ background: '#fff', color: '#0f172a', borderRadius: 16, padding: 20, boxShadow: '0 18px 36px rgba(0,0,0,.18)', border: '1px solid rgba(255,255,255,.24)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
                  <div style={{ fontSize: 18, fontWeight: 900 }}>{account.role}</div>
                  <span style={{ borderRadius: 999, padding: '4px 10px', background: '#fee2e2', color: '#dc2626', fontSize: 12, fontWeight: 800 }}>Demo</span>
                </div>
                <div style={{ display: 'grid', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '10px 12px', borderRadius: 12, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                    <span style={{ color: '#64748b', fontSize: 13, fontWeight: 700 }}>Username</span>
                    <strong style={{ fontSize: 14 }}>{account.username}</strong>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '10px 12px', borderRadius: 12, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                    <span style={{ color: '#64748b', fontSize: 13, fontWeight: 700 }}>Password</span>
                    <strong style={{ fontSize: 14 }}>{account.password}</strong>
                  </div>
                </div>
                <p style={{ color: '#64748b', fontSize: 13, lineHeight: 1.6, margin: '14px 0 0' }}>{account.desc}</p>
              </div>
            ))}
          </div>
          <div style={{ display: 'grid', justifyItems: 'center', gap: 12 }}>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
              <Link className="dw-hover-lift" to="/login" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: '#fff', color: '#dc2626', padding: '8px 14px', borderRadius: 8, fontSize: 13, fontWeight: 900, textDecoration: 'none', boxShadow: '0 4px 16px rgba(0,0,0,.2)', minWidth: 108 }}>
                Demo Dulu
              </Link>
              <button className="dw-hover-lift" type="button" onClick={handleRegisterIntent} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(255,255,255,.15)', color: '#fff', padding: '8px 14px', borderRadius: 8, fontSize: 13, fontWeight: 900, textDecoration: 'none', border: '1.5px solid rgba(255,255,255,.45)', minWidth: 108, cursor: 'pointer' }}>
                Langsung Gas
              </button>
            </div>
            <div style={{ display: 'grid', justifyItems: 'center', gap: 8, marginTop: 2 }}>
              <div style={{ color: 'rgba(255,255,255,.82)', fontSize: 13, fontWeight: 700 }}>
                Sudah terdaftar?
              </div>
              <Link className="dw-hover-lift" to="/login" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(255,255,255,.12)', color: '#fff', padding: '10px 22px', borderRadius: 10, fontSize: 14, fontWeight: 800, textDecoration: 'none', border: '1.5px solid rgba(255,255,255,.38)' }}>
                Masuk
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="dw-reveal" id="install-app" style={{ padding: '32px 24px 28px', background: '#fff', scrollMarginTop: 84 }}>
        <div
          style={{
            maxWidth: 760,
            margin: '0 auto',
            border: '1px solid #e2e8f0',
            borderRadius: 18,
            padding: '20px 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            flexWrap: 'wrap',
            boxShadow: '0 10px 24px rgba(15, 23, 42, 0.06)',
          }}
        >
          <div style={{ minWidth: 220, flex: '1 1 280px' }}>
            <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: '1px', textTransform: 'uppercase', color: '#dc2626', marginBottom: 6 }}>
              Download &amp; Pasang Aplikasi RT (PWA)
            </div>
            <p style={{ fontSize: 13, lineHeight: 1.6, color: '#64748b', margin: 0 }}>
              Saat ini belum ada di App Store atau Play Store. Anda tetap bisa download/pasang DANAWARGA ke layar utama Android &amp; iPhone gratis tanpa file APK tidak resmi.{' '}
              <Link to="/download-aplikasi-rt/" style={{ color: '#dc2626', fontWeight: 700, textDecoration: 'none' }}>
                Lihat panduan lengkap →
              </Link>
            </p>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10, minWidth: 220, flex: '0 1 320px' }}>
            <button
              type="button"
              onClick={handleInstall}
              disabled={isStandalone}
              style={{
                border: '1px solid #e2e8f0',
                borderRadius: 16,
                padding: '12px',
                background: '#fff',
                color: '#0f172a',
                cursor: isStandalone ? 'default' : 'pointer',
                boxShadow: '0 8px 18px rgba(15, 23, 42, 0.06)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 10,
                textAlign: 'center',
                width: '100%',
              }}
            >
              <span
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 12,
                  background: '#ecfdf5',
                  color: '#16a34a',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" width="22" height="22" fill="currentColor">
                  <path d="M7.2 8.5h9.6a1 1 0 0 1 1 1v6.7a2.8 2.8 0 0 1-2.8 2.8h-.2v2a1 1 0 1 1-2 0v-2h-1.6v2a1 1 0 1 1-2 0v-2H9a2.8 2.8 0 0 1-2.8-2.8V9.5a1 1 0 0 1 1-1Zm-3 1.2a1 1 0 0 1 1 1v5a1 1 0 1 1-2 0v-5a1 1 0 0 1 1-1Zm15.6 0a1 1 0 0 1 1 1v5a1 1 0 1 1-2 0v-5a1 1 0 0 1 1-1ZM8.4 4.2a.7.7 0 0 1 1 .1l.9 1.2a6.4 6.4 0 0 1 3.4 0l.9-1.2a.7.7 0 1 1 1.1.8l-.8 1.1a5.1 5.1 0 0 1 2 1.7H7.1a5.1 5.1 0 0 1 2-1.7l-.8-1.1a.7.7 0 0 1 .1-.9ZM9.8 6.9a.7.7 0 1 0 0 1.4.7.7 0 0 0 0-1.4Zm4.4 0a.7.7 0 1 0 0 1.4.7.7 0 0 0 0-1.4Z" />
                </svg>
              </span>
              <span style={{ display: 'grid', gap: 1 }}>
                <span style={{ fontSize: 11, fontWeight: 900, letterSpacing: '.8px', textTransform: 'uppercase', color: '#64748b' }}>
                  {installPrompt ? 'Install' : 'Android'}
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={handleIOSGuide}
              disabled={isStandalone}
              style={{
                border: '1px solid #e2e8f0',
                borderRadius: 16,
                padding: '12px',
                background: '#fff',
                color: '#0f172a',
                cursor: isStandalone ? 'default' : 'pointer',
                boxShadow: '0 8px 18px rgba(15, 23, 42, 0.06)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 10,
                textAlign: 'center',
                width: '100%',
              }}
            >
              <span
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 12,
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 20,
                  flexShrink: 0,
                }}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" width="22" height="22" fill="currentColor">
                  <path d="M16.5 2.7c-.9.05-2 .63-2.64 1.42-.56.68-1.02 1.72-.87 2.68 1.02.08 2-.53 2.63-1.27.58-.68 1.06-1.72.88-2.83ZM18.7 8.6c-.89-1.05-2.13-1.67-3.36-1.67-1.14 0-1.67.54-2.53.54-.91 0-1.6-.53-2.57-.53-1.35 0-2.71.82-3.62 2.22-1.27 1.95-1.06 5.63 1 8.7.74 1.12 1.72 2.37 2.96 2.39 1.1.03 1.42-.72 2.9-.72 1.48 0 1.75.72 2.87.7 1.24-.02 2.24-1.25 2.97-2.37.83-1.26 1.16-2.5 1.18-2.56-.03-.01-2.28-.87-2.31-3.45-.02-2.15 1.7-3.36 1.78-3.45-.98-1.42-2.52-1.54-3.06-1.58Z" />
                </svg>
              </span>
              <span style={{ display: 'grid', gap: 1 }}>
                <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: '.8px', textTransform: 'uppercase', color: '#64748b' }}>
                  iOS
                </span>
              </span>
            </button>
          </div>
        </div>
      </section>

      <footer style={{ background: '#f8fafc', color: '#475569', padding: '28px 24px', borderTop: '1px solid #e2e8f0' }}>
        <div style={{ maxWidth: 980, margin: '0 auto', display: 'grid', justifyItems: 'center', gap: 18, textAlign: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <img src={LOGO_SRC} style={{ height: 32, width: 'auto', borderRadius: 6, flexShrink: 0 }} alt="Logo DANAWARGA" />
            <div style={{ fontWeight: 900, color: '#0f172a', fontSize: 20, letterSpacing: '-0.5px' }}>{BRAND_NAME}</div>
          </div>

          <div style={{ display: 'grid', justifyItems: 'center', gap: 14 }}>
            <div style={{ fontSize: 13, color: '#475569', lineHeight: 1.6, textAlign: 'center' }}>
              Kalau Danawarga membantu, bantu aku mengabarkan agar makin banyak yang terbantu.
            </div>
            <nav aria-label="Panduan dan artikel DANAWARGA" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '8px 14px', fontSize: 12, lineHeight: 1.6, maxWidth: 860 }}>
              <Link to="/aplikasi-iuran-kas-rt-rw/" style={{ color: '#475569', fontWeight: 600, textDecoration: 'none' }}>Aplikasi Iuran RT Gratis</Link>
              <Link to="/aplikasi-bendahara-rt-rw-terlengkap/" style={{ color: '#475569', fontWeight: 600, textDecoration: 'none' }}>Aplikasi Bendahara RT RW</Link>
              <Link to="/aplikasi-pengingat-tagihan-iuran-otomatis/" style={{ color: '#475569', fontWeight: 600, textDecoration: 'none' }}>Pengingat Tagihan Otomatis</Link>
              <Link to="/danaku-aplikasi-catatan-keuangan-pribadi/" style={{ color: '#475569', fontWeight: 600, textDecoration: 'none' }}>Catatan Keuangan Pribadi</Link>
              <Link to="/pencatatan-inventaris-barang-rt/" style={{ color: '#475569', fontWeight: 600, textDecoration: 'none' }}>Inventaris Barang RT</Link>
              <Link to="/aplikasi-rt-online-gratis/" style={{ color: '#475569', fontWeight: 600, textDecoration: 'none' }}>Aplikasi RT Online</Link>
              <Link to="/aplikasi-iuran-online/" style={{ color: '#475569', fontWeight: 600, textDecoration: 'none' }}>Aplikasi Iuran Online</Link>
              <Link to="/aplikasi-iuran-bulanan-warga/" style={{ color: '#475569', fontWeight: 600, textDecoration: 'none' }}>Aplikasi Iuran Bulanan</Link>
              <Link to="/aplikasi-iuran-anggota/" style={{ color: '#475569', fontWeight: 600, textDecoration: 'none' }}>Aplikasi Iuran Anggota</Link>
              <Link to="/download-aplikasi-rt/" style={{ color: '#475569', fontWeight: 600, textDecoration: 'none' }}>Download Aplikasi RT</Link>
              <Link to="/aplikasi-ipl-perumahan/" style={{ color: '#475569', fontWeight: 600, textDecoration: 'none' }}>Aplikasi IPL Perumahan</Link>
              <Link to="/aplikasi-kas-masjid-gratis/" style={{ color: '#475569', fontWeight: 600, textDecoration: 'none' }}>Aplikasi Kas Masjid</Link>
              <Link to="/aplikasi-koperasi-simpan-pinjam-gratis/" style={{ color: '#475569', fontWeight: 600, textDecoration: 'none' }}>Koperasi Simpan Pinjam</Link>
              <Link to="/aplikasi-kas-paguyuban-gratis/" style={{ color: '#475569', fontWeight: 600, textDecoration: 'none' }}>Aplikasi Kas Paguyuban</Link>
              <Link to="/contoh-laporan-kas-rt-bulanan/" style={{ color: '#475569', fontWeight: 600, textDecoration: 'none' }}>Contoh Laporan Kas RT</Link>
              <Link to="/aplikasi-kocok-arisan-online/" style={{ color: '#475569', fontWeight: 600, textDecoration: 'none' }}>Kocok Arisan Online</Link>
              <Link to="/contoh-pesan-tagih-iuran-rt-wa/" style={{ color: '#475569', fontWeight: 600, textDecoration: 'none' }}>Contoh Pesan Tagih Iuran</Link>
              <Link to="/aplikasi-manajemen-iuran-warga/" style={{ color: '#475569', fontWeight: 500, textDecoration: 'none' }}>Manajemen Iuran Warga</Link>
              <Link to="/aplikasi-iuran-lingkungan-digital/" style={{ color: '#475569', fontWeight: 500, textDecoration: 'none' }}>Iuran Lingkungan Digital</Link>
              <Link to="/iuran-jimpitan-rt-digital/" style={{ color: '#475569', fontWeight: 500, textDecoration: 'none' }}>Jimpitan RT Digital</Link>
              <Link to="/aplikasi-simpan-pinjam-warga/" style={{ color: '#475569', fontWeight: 500, textDecoration: 'none' }}>Simpan Pinjam Warga</Link>
              <Link to="/aplikasi-arisan-gratis/" style={{ color: '#475569', fontWeight: 500, textDecoration: 'none' }}>Aplikasi Arisan Gratis</Link>
              <Link to="/buku-kas-rt-excel/" style={{ color: '#475569', fontWeight: 500, textDecoration: 'none' }}>Buku Kas RT Excel</Link>
              <Link to="/aplikasi-kas-rt-vs-excel/" style={{ color: '#475569', fontWeight: 500, textDecoration: 'none' }}>Kas RT vs Excel</Link>
              <Link to="/panduan-migrasi-excel-ke-danawarga/" style={{ color: '#475569', fontWeight: 500, textDecoration: 'none' }}>Migrasi dari Excel</Link>
              <Link to="/aplikasi-android-pencatatan-kas-iuran-laporan-rt/" style={{ color: '#475569', fontWeight: 500, textDecoration: 'none' }}>Aplikasi Android Kas RT</Link>
              <Link to="/aplikasi-rt-pintar/" style={{ color: '#475569', fontWeight: 500, textDecoration: 'none' }}>Aplikasi RT Pintar</Link>
              <Link to="/aplikasi-data-warga-rt-digital/" style={{ color: '#475569', fontWeight: 500, textDecoration: 'none' }}>Data Warga RT</Link>
              <Link to="/sistem-informasi-manajemen-rt/" style={{ color: '#475569', fontWeight: 500, textDecoration: 'none' }}>Sistem Informasi RT</Link>
              <Link to="/aplikasi-rt-rw-resmi-indonesia/" style={{ color: '#475569', fontWeight: 500, textDecoration: 'none' }}>Aplikasi RT/RW Indonesia</Link>
              <Link to="/aplikasi-sapa-warga-rt-digital/" style={{ color: '#475569', fontWeight: 500, textDecoration: 'none' }}>Komunikasi RT Digital</Link>
              <Link to="/aplikasi-sayang-warga-rt-digital/" style={{ color: '#475569', fontWeight: 500, textDecoration: 'none' }}>Pendataan RT Digital</Link>
              <Link to="/apa-itu-danawarga/" style={{ color: '#475569', fontWeight: 500, textDecoration: 'none' }}>Apa Itu DANAWARGA?</Link>
              <Link to="/danawarga-bukan-aplikasi-pinjol/" style={{ color: '#475569', fontWeight: 500, textDecoration: 'none' }}>Bukan Aplikasi Pinjol</Link>
              <Link to="/about/" style={{ color: '#475569', fontWeight: 500, textDecoration: 'none' }}>Tentang Kami</Link>
              <Link to="/syarat-ketentuan/" style={{ color: '#475569', fontWeight: 500, textDecoration: 'none' }}>Syarat &amp; Ketentuan</Link>
            </nav>
            <div style={{ fontSize: 12, color: '#64748b', textAlign: 'center', lineHeight: 1.6 }}>
              <div>Proyek sosial nonkomersial untuk RT/RW dan komunitas di Indonesia</div>
              <div>{BRAND_COPYRIGHT}</div>
              <div>
                danawarga.id &bull;{' '}
                <a
                  href={YOUTUBE_CHANNEL_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: '#dc2626', fontWeight: 700, textDecoration: 'none' }}
                >
                  YouTube @dana-warga
                </a>
              </div>
            </div>
          </div>
        </div>
      </footer>

      {installNotice && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setInstallNotice(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 18,
            zIndex: 120,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 'min(420px, 100%)',
              background: '#fff',
              borderRadius: 24,
              padding: '22px 20px 18px',
              boxShadow: '0 24px 60px rgba(15, 23, 42, 0.24)',
              border: '1px solid #e2e8f0',
            }}
          >
            <div style={{ fontSize: 18, fontWeight: 900, color: '#0f172a', marginBottom: 10 }}>
              {installNotice.title}
            </div>
            <div style={{ fontSize: 14, lineHeight: 1.7, color: '#475569', marginBottom: 18 }}>
              {installNotice.body}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setInstallNotice(null)}
                style={{
                  border: 'none',
                  borderRadius: 999,
                  background: '#dc2626',
                  color: '#fff',
                  fontSize: 13,
                  fontWeight: 800,
                  padding: '11px 18px',
                  cursor: 'pointer',
                  boxShadow: '0 10px 22px rgba(220, 38, 38, 0.2)',
                }}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedShot && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Pratinjau ${selectedShot.title}`}
          onClick={() => setSelectedShot(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.85)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 18,
            gap: 12,
            zIndex: 140,
          }}
        >
          <div onClick={(e) => e.stopPropagation()} style={{ maxWidth: 'min(360px, 92vw)', width: '100%', textAlign: 'center' }}>
            <img
              src={selectedShot.src}
              alt={selectedShot.alt}
              style={{ width: '100%', maxHeight: '78vh', objectFit: 'contain', borderRadius: 20, border: '4px solid #fff', boxShadow: '0 24px 60px rgba(0,0,0,0.45)', background: '#fff' }}
            />
            <div style={{ color: '#fff', fontWeight: 800, fontSize: 15, marginTop: 10 }}>{selectedShot.title}</div>
            <div style={{ color: '#cbd5e1', fontSize: 12.5, marginTop: 2 }}>{selectedShot.desc}</div>
            <button
              type="button"
              onClick={() => setSelectedShot(null)}
              style={{ marginTop: 12, padding: '10px 24px', borderRadius: 999, border: 'none', background: '#fff', color: '#0f172a', fontWeight: 800, fontSize: 13, cursor: 'pointer' }}
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {selectedAudience && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedAudience(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(5px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 18,
            zIndex: 125,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 'min(460px, 100%)',
              background: '#fff',
              borderRadius: 24,
              padding: 24,
              boxShadow: '0 25px 60px rgba(15,23,42,0.28)',
              border: '1px solid #e2e8f0',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 14 }}>
              <div style={{ flexShrink: 0 }}>{selectedAudience.icon}</div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 11, fontWeight: 900, color: '#dc2626', textTransform: 'uppercase', letterSpacing: 0.8 }}>
                  Untuk Siapa?
                </div>
                <div style={{ fontSize: 20, fontWeight: 900, color: '#0f172a', lineHeight: 1.2 }}>
                  {selectedAudience.title}
                </div>
              </div>
            </div>

            <div style={{ color: '#475569', fontSize: 14, lineHeight: 1.75 }}>
              {selectedAudience.body}
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 16 }}>
              {selectedAudience.highlights.map(item => (
                <span key={item} style={{ padding: '6px 10px', borderRadius: 999, background: '#f8fafc', border: '1px solid #e2e8f0', color: '#475569', fontSize: 12, fontWeight: 800 }}>
                  {item}
                </span>
              ))}
            </div>

            <div style={{ display: 'grid', gap: 10, marginTop: 22 }}>
              <Link
                to={selectedAudience.href}
                onClick={() => setSelectedAudience(null)}
                style={{ display: 'block', textAlign: 'center', textDecoration: 'none', width: '100%', padding: 13, borderRadius: 12, background: '#dc2626', color: '#fff', fontWeight: 800, fontSize: 14 }}
              >
                Baca Panduan Lengkap →
              </Link>
              <button
                type="button"
                onClick={() => setSelectedAudience(null)}
                style={{ width: '100%', padding: 13, borderRadius: 12, border: 'none', background: '#f1f5f9', color: '#64748b', fontWeight: 800, cursor: 'pointer' }}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {showRegisterInfo && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setShowRegisterInfo(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.8)',
            backdropFilter: 'blur(5px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 18,
            zIndex: 130,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 380,
              background: '#fff',
              borderRadius: 24,
              padding: 24,
              boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)',
            }}
          >
            <div style={{ fontSize: 20, fontWeight: 900, color: '#0f172a', marginBottom: 10 }}>
              Pendaftaran Komunitas Baru
            </div>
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
              Jika Anda sudah terdaftar di komunitas, silakan langsung{' '}
              <Link
                to="/login"
                onClick={() => setShowRegisterInfo(false)}
                style={{ color: '#dc2626', fontWeight: 800, textDecoration: 'underline' }}
              >
                login
              </Link>{' '}
              menggunakan username dan password Anda.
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
                onClick={() => {
                  setShowRegisterInfo(false);
                  if (COMMUNITY_REGISTRATION_ENABLED) setShowRegisterTerms(true);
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
  );
}
