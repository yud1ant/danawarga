import { isIuranAktif, isKasSaja, isPinjamanAktif } from '../lib/fiturKomunitas';
import { isMasjid } from '../lib/masjid';
import KartuKasMasjid from '../components/masjid/KartuKasMasjid';
import TombolInfaq from '../components/masjid/TombolInfaq';
import KartuKurban from '../components/masjid/KartuKurban';
import KenalanDataWarga from '../components/datawarga/KenalanDataWarga';
import KartuSaweran from '../components/saweran/KartuSaweran';
import { bukanTitipan } from '../lib/saweran';
import KartuLelang from '../components/masjid/KartuLelang';
import { Suspense, lazy, useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useOutletContext } from 'react-router-dom';
import useAdminMode from '../lib/useAdminMode';
import { getRingkasanTabungan } from '../lib/bukuTabungan';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import useAuthStore from '../store/authStore';
import { BRAND_NAME, DEFAULT_JENIS_IURAN } from '../constants';
import OnboardingCard from '../components/OnboardingCard';
import PengingatSaya from '../components/PengingatSaya';
import StatusLaporan from '../components/StatusLaporan';
import { iuranMenunggu, kunciIuran } from '../lib/laporanSaya';
import AjakanPasangIos from '../components/AjakanPasangIos';
import SapaWargaCard from '../components/SapaWargaCard';
import JalanPintasHome from '../components/JalanPintasHome';
import KartuTutorial from '../components/KartuTutorial';
import { findUserWarga, fmt, fmtMonth, getArisanHistoryMonth, getIuranStartMonth, resolveImageUrl, resolveIuranNominal } from '../utils';
import KembaliTutup from '../components/KembaliTutup';
import { adaTujuanBayar, ajakanTransfer } from '../lib/tujuanBayar';
import { susunGambarHome } from '../lib/gambarHome';
import { AngkaKas } from '../components/StatusKas';
import { useKasSiap } from '../lib/kasSiap';

// Daftar kota baru diunduh bila ajakannya memang perlu tampil.
const KartuKota = lazy(() => import('../components/KartuKota'));
const KartuRekening = lazy(() => import('../components/KartuRekening'));

const gabung = isi => {
  const teks = isi.length > 2 ? `${isi.slice(0, -1).join(', ')}, dan ${isi.at(-1)}` : isi.join(' dan ');
  return teks.charAt(0).toUpperCase() + teks.slice(1);
};

function HomeIcon({ children, size = 18, bg = '#eef2ff', color = '#4f46e5' }) {
  return (
    <span
      style={{
        width: size + 14,
        height: size + 14,
        borderRadius: 12,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: bg,
        color,
        flexShrink: 0,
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

function HomeMiniStat({ icon, label, value, tone = 'rose', valueColor = '#0f172a', children }) {
  const toneMap = {
    rose: { bg: '#fff1f2', border: '#fecdd3', iconBg: '#ffe4e6', iconColor: '#e11d48' },
    blue: { bg: '#eff6ff', border: '#bfdbfe', iconBg: '#dbeafe', iconColor: '#2563eb' },
    green: { bg: '#f0fdf4', border: '#bbf7d0', iconBg: '#dcfce7', iconColor: '#16a34a' },
    amber: { bg: '#fffbeb', border: '#fde68a', iconBg: '#fef3c7', iconColor: '#ca8a04' },
  };
  const colors = toneMap[tone] || toneMap.rose;

  return (
    <div
      style={{
        minWidth: 0,
        background: `linear-gradient(135deg, ${colors.bg} 0%, #ffffff 100%)`,
        border: `1px solid ${colors.border}`,
        borderRadius: 16,
        padding: '11px 12px',
        display: 'flex',
        alignItems: 'center',
        gap: 9,
        boxShadow: '0 8px 20px rgba(15,23,42,0.04)',
      }}
    >
      <HomeIcon size={15} bg={colors.iconBg} color={colors.iconColor}>
        {icon}
      </HomeIcon>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ fontSize: 10, color: '#64748b', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '.35px', marginBottom: 3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {label}
        </div>
        {children || (
          <div style={{ fontSize: 13, color: valueColor, fontWeight: 950, lineHeight: 1.2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {value}
          </div>
        )}
      </div>
    </div>
  );
}

function QrisPreviewModal({ open, imageUrl, bankName, accountNumber, onClose }) {
  useEffect(() => {
    if (!open) return undefined;

    const previousOverflow = document.body.style.overflow;
    const handleKeyDown = event => {
      if (event.key === 'Escape') onClose();
    };

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose, open]);

  if (!open || !imageUrl || typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="presentation"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10000,
        display: 'grid',
        placeItems: 'center',
        padding: 16,
        background: 'rgba(15, 23, 42, 0.72)',
        backdropFilter: 'blur(6px)',
      }}
    >
      <KembaliTutup onTutup={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="qris-preview-title"
        onClick={event => event.stopPropagation()}
        style={{
          position: 'relative',
          width: 'min(92vw, 480px)',
          maxHeight: 'calc(100dvh - 32px)',
          overflow: 'auto',
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: 8,
          boxShadow: '0 28px 80px rgba(15, 23, 42, 0.38)',
        }}
      >
        <div style={{ padding: '18px 56px 12px 18px', borderBottom: '1px solid #e2e8f0' }}>
          <div id="qris-preview-title" style={{ color: '#0f172a', fontSize: 16, fontWeight: 900 }}>
            QRIS Pembayaran
          </div>
          {(bankName || accountNumber) && (
            <div style={{ marginTop: 4, color: '#64748b', fontSize: 12, fontWeight: 700 }}>
              {[bankName, accountNumber].filter(Boolean).join(' - ')}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup QRIS"
          title="Tutup"
          style={{
            position: 'absolute',
            top: 12,
            right: 12,
            width: 36,
            height: 36,
            display: 'grid',
            placeItems: 'center',
            border: '1px solid #e2e8f0',
            borderRadius: '50%',
            background: '#f8fafc',
            color: '#475569',
            cursor: 'pointer',
            fontSize: 24,
            lineHeight: 1,
          }}
        >
          ×
        </button>

        <div style={{ padding: 14, background: '#ffffff' }}>
          <img
            src={imageUrl}
            alt="QRIS pembayaran iuran"
            style={{
              display: 'block',
              width: '100%',
              maxHeight: 'calc(100dvh - 150px)',
              objectFit: 'contain',
              background: '#ffffff',
            }}
          />
        </div>
      </div>
    </div>,
    document.body,
  );
}

const normalizeSlide = slide => {
  if (typeof slide === 'string') return { url: slide, media: null, caption: '' };
  return { 
    url: slide?.media?.url || slide?.url || '', 
    media: slide?.media || null,
    caption: slide?.caption || '' 
  };
};

export default function HomePage() {
  const { transferReports,
    settings,
    txns,
    loans,
    withdrawals,
    wargaList,
    familyGroups,
    arisans,
    activeCommunityId,
    funds,
    setModal,
  } = useAppStore(useShallow(s => ({ transferReports: s.transferReports,
    settings: s.settings,
    txns: s.txns,
    loans: s.loans,
    withdrawals: s.withdrawals,
    wargaList: s.wargaList,
    familyGroups: s.familyGroups,
    arisans: s.arisans,
    activeCommunityId: s.activeCommunityId,
    funds: s.funds,
    setModal: s.setModal,
  })));
  const user = useAuthStore(s => s.user);
  const navigate = useNavigate();
  const [slideIdx, setSlideIdx] = useState(0);
  const [showPaymentInfo, setShowPaymentInfo] = useState(false);
  const [showQrisPreview, setShowQrisPreview] = useState(false);
  const fotoKomunitas = (settings?.slideshow_images || []).map(normalizeSlide).filter(s => s.url);
  const pengumuman = settings?.pengumuman || [];
  const showLegacyPengumuman = settings?.show_legacy_home_pengumuman === true;
  const namaKomunitas = settings?.nama_komunitas || BRAND_NAME;
  const roles = user?.roles || [];
  const { effectiveMode: outletMode, jumlahSurat } = useOutletContext() || {};
  const isAdminMode = useAdminMode(roles);
  const slides = susunGambarHome({ foto: fotoKomunitas, admin: isAdminMode, setelanSiap: settings?.tenant_id === activeCommunityId });
  const slideTampil = slides[slideIdx] ? slideIdx : 0;
  const currentSlide = slides[slideTampil];
  // Ikut mode aktif: pengurus yang juga warga (SQL 31) dapat tombol bayar saat di mode warga.
  const kasSaja = isKasSaja(settings);
  // tenant_id hanya ada setelah pengaturan dari server termuat, jadi ajakan tidak muncul sekejap saat memuat.
  const perluKota = settings?.tenant_id === activeCommunityId && !String(settings?.kota_komunitas || '').trim();
  // Satu ajakan saja sekaligus: kota dulu, baru rekening.
  const perluRekening = settings?.tenant_id === activeCommunityId && !perluKota && !adaTujuanBayar(settings);
  const modeWarga = outletMode
    ? outletMode === 'warga' && roles.includes('warga')
    : roles.includes('warga') && !roles.some(r => ['admin', 'bendahara', 'koordinator'].includes(r));
  const showPaymentQuickAction = modeWarga && !kasSaja;
  // Hanya sebut yang dipakai komunitas ini.
  const isiBayar = [isIuranAktif(settings) && 'Iuran', settings?.sp_aktif !== false && 'tabungan', isPinjamanAktif(settings) && 'cicilan'].filter(Boolean);
  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const kasSiap = useKasSiap();
  const homeFinanceSummary = useMemo(() => {
    if (!showPaymentQuickAction) return null;

    const currentWarga = findUserWarga(user, wargaList, activeCommunityId);
    const wargaId = currentWarga?.id || user?.warga_id || user?.id || '';
    if (!wargaId) return null;

    const totalTabungan = getRingkasanTabungan(txns, withdrawals, wargaId).tercatat;

    const sisaPinjaman = (loans || [])
      .filter(l => l.warga_id === wargaId && ['AKTIF', 'TERLAMBAT'].includes(l.status))
      .reduce((sum, l) => sum + Math.max(0, Number(l.sisa || 0)), 0);

    const ji = settings?.jenis_iuran || DEFAULT_JENIS_IURAN;
    const isArisanIuran = item => item?.is_arisan === true || String(item?.fund_id || item?.id || '').startsWith('FUND-');
    const nonArisanFundIds = new Set((ji || []).filter(j => !isArisanIuran(j)).map(j => j.fund_id).filter(Boolean));
    const myFamily = (familyGroups || []).find(f =>
      f.admin_id === wargaId || (f.anggota || []).some(a => a.id === wargaId)
    );
    const isKepalaKeluarga = myFamily?.admin_id === wargaId;
    const familyMembers = myFamily
      ? (myFamily.anggota || []).map(a => (wargaList || []).find(w => w.id === a.id)).filter(Boolean)
      : [];
    const iuranTargets = currentWarga
      ? (
          isKepalaKeluarga
            ? [
                { warga: currentWarga, scope: 'kepala' },
                ...familyMembers.filter(m => m.id !== wargaId).map(m => ({ warga: m, scope: 'anggota' }))
              ]
            : [{ warga: currentWarga, scope: 'self' }]
        )
      : [];
    const activeNonArisanObligations = iuranTargets.flatMap(({ warga, scope }) => (
      (ji || []).map(j => {
        if (isArisanIuran(j)) return null;
        const appliesToKk = j?.berlaku_kk !== false;
        const appliesToAnggota = j?.berlaku_anggota === true;
        if (scope === 'kepala' && !appliesToKk) return null;
        if (scope === 'anggota' && !appliesToAnggota) return null;
        if (scope === 'self' && myFamily && !isKepalaKeluarga) return null;
        if (warga?.iuran?.[j.id]?.aktif === false) return null;
        if (resolveIuranNominal(warga, j) <= 0) return null;
        if (currentMonth < getIuranStartMonth(warga, settings, j)) return null;
        return { ...j, target_warga_id: warga.id };
      }).filter(Boolean)
    ));

    const targetIds = new Set(iuranTargets.map(t => t.warga?.id).filter(Boolean));
    const totalIuranTerbayar = (txns || [])
      .filter(t =>
        t.jenis_txn === 'IURAN' &&
        targetIds.has(t.warga_id) &&
        nonArisanFundIds.has(t.dana) &&
        !t.arisan_id &&
        !t.metadata?.arisan
      )
      .reduce((sum, t) => sum + Number(t.jumlah || 0), 0);

    const paidThisMonth = activeNonArisanObligations.filter(item => (
      (txns || []).some(t =>
        t.jenis_txn === 'IURAN' &&
        t.dana === item.fund_id &&
        t.warga_id === item.target_warga_id &&
        t.bulan === currentMonth
      )
    )).length;
    // Yang buktinya sedang diperiksa bukan lunas, tetapi warganya tidak perlu membayar lagi.
    const menunggu = iuranMenunggu({ transferReports, txns });
    const pendingThisMonth = activeNonArisanObligations.filter(item => (
      menunggu.has(kunciIuran(item.target_warga_id, item.fund_id, currentMonth))
      && !(txns || []).some(t => t.jenis_txn === 'IURAN' && t.dana === item.fund_id && t.warga_id === item.target_warga_id && t.bulan === currentMonth)
    )).length;
    const monthStatus = activeNonArisanObligations.length === 0
      ? 'Tidak ada'
      : paidThisMonth >= activeNonArisanObligations.length ? 'Lunas'
        : pendingThisMonth > 0 && paidThisMonth + pendingThisMonth >= activeNonArisanObligations.length ? 'Diperiksa' : 'Belum Lunas';

    return {
      totalTabungan,
      sisaPinjaman,
      totalIuranTerbayar,
      // Sebelum transaksi datang belum bisa dikatakan belum lunas.
      monthStatus: kasSiap ? monthStatus : 'Memuat…',
    };
  }, [showPaymentQuickAction, kasSiap, user, wargaList, activeCommunityId, txns, withdrawals, loans, settings, familyGroups, transferReports, currentMonth]);
  const arisanWinnerSummary = useMemo(() => {
    // Kartu hanya untuk komunitas yang memakai fitur arisan dan punya arisan.
    if (!showPaymentQuickAction || settings?.arisan_aktif === false) return null;

    const allArisans = (arisans || [])
      .filter(a => a && a.status !== 'DELETED')
      .sort((a, b) => String(b.updated_at || b.created_at || b.round_started_at || '').localeCompare(String(a.updated_at || a.created_at || a.round_started_at || '')));
    const arisanWithCurrentWinner = allArisans.find(a =>
      (a.history || []).some(h => getArisanHistoryMonth(h) === currentMonth)
    );
    const selectedArisan = arisanWithCurrentWinner || allArisans[0] || null;
    if (!selectedArisan) return null;

    const currentWinners = (selectedArisan.history || [])
      .filter(h => getArisanHistoryMonth(h) === currentMonth)
      .filter(h => h?.winner_id)
      .sort((a, b) => Number(a.winner_order || a.period_no || 0) - Number(b.winner_order || b.period_no || 0))
      .map(h => wargaList.find(w => w.id === h.winner_id)?.nama || 'Pemenang');

    return {
      title: selectedArisan.nama || 'Arisan',
      month: currentMonth,
      winners: currentWinners,
      statusText: currentWinners.length > 0 ? '' : 'Belum dikocok',
    };
  }, [showPaymentQuickAction, settings?.arisan_aktif, arisans, wargaList, currentMonth]);

  useEffect(() => {
    if (slides.length <= 1) return undefined;
    const t = setInterval(() => setSlideIdx(i => (i + 1) % slides.length), 3000);
    return () => clearInterval(t);
  }, [slides.length]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* Kartu sambutan ringkas (satu baris). Di HP avatar sudah ada di header, jadi di sini hanya tampil di layar lebar. */}
      <div style={{
        background: 'linear-gradient(135deg, #e11d48 0%, #f43f5e 100%)',
        borderRadius: 16,
        padding: '10px 14px',
        color: '#fff',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        boxShadow: '0 10px 24px -10px rgba(225,29,72,0.45)',
        position: 'relative',
        overflow: 'hidden',
        border: '1px solid rgba(255,255,255,0.2)'
      }}>
        <div style={{ position: 'absolute', top: -40, right: -20, width: 120, height: 120, background: 'rgba(255,255,255,0.3)', borderRadius: '50%', filter: 'blur(40px)', opacity: 0.7 }}></div>
        <div className="hidden md:flex" style={{ width: 44, height: 44, borderRadius: 14, overflow: 'hidden', flexShrink: 0, border: '1px solid rgba(255,255,255,0.3)', position: 'relative', zIndex: 1 }}>
          <img src={user?.foto ? resolveImageUrl(user.foto, 'thumb') : '/avatar.png'} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="Avatar" />
        </div>
        <div style={{ position: 'relative', zIndex: 1, minWidth: 0, display: 'flex', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.88)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '1px' }}>
            Selamat datang,
          </span>
          <span style={{ fontSize: 15, fontWeight: 800, letterSpacing: '0.3px', textTransform: 'uppercase', lineHeight: 1.2 }}>
            {user?.nama || 'Pengguna'}
          </span>
        </div>
      </div>

      {/* Gambar: selalu tepat di bawah sapaan, di semua jenis komunitas. */}
      <div style={{ position: 'relative', borderRadius: 12, overflow: 'hidden', aspectRatio: '16/7' }}>
        {currentSlide.ajakan ? (
          <button type="button" onClick={() => navigate('/settings?tab=slideshow')} style={{ display: 'block', width: '100%', height: '100%', padding: 0, border: 'none', background: 'none', cursor: 'pointer' }}>
            <img src={currentSlide.url} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} alt={currentSlide.alt} />
          </button>
        ) : (
          <img src={currentSlide.bawaan ? currentSlide.url : resolveImageUrl(currentSlide.media || currentSlide.url)} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} alt={currentSlide.alt || currentSlide.caption || 'Slideshow'} />
        )}
        {currentSlide.caption && (
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: `34px 14px ${slides.length > 1 ? 28 : 14}px`, background: 'linear-gradient(180deg, rgba(15,23,42,0) 0%, rgba(15,23,42,.72) 100%)', color: '#fff' }}>
            <div style={{ fontSize: 13, fontWeight: 800, lineHeight: 1.4, textShadow: '0 1px 8px rgba(0,0,0,.45)' }}>
              {currentSlide.caption}
            </div>
          </div>
        )}
        {slides.length > 1 && (
          <div style={{ position: 'absolute', bottom: 8, left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: 4, pointerEvents: 'none' }}>
            {slides.map((_, i) => <div key={i} style={{ width: i === slideTampil ? 16 : 6, height: 6, borderRadius: 3, background: currentSlide.ajakan ? '#be123c' : '#fff', opacity: i === slideTampil ? 1 : 0.5, transition: 'all .3s' }} />)}
          </div>
        )}
      </div>

      {isAdminMode && <OnboardingCard />}

      {/* Kas saja (mis. infaq masjid): catat masuk/keluar langsung dari beranda. */}
      {isMasjid(settings) && (isAdminMode || outletMode === 'bendahara') && <><KartuKasMasjid funds={funds} txns={txns} settings={settings} setModal={setModal} /><KartuLelang /><KartuKurban /></>}
      {kasSaja && !isMasjid(settings) && isAdminMode && (
        <div style={{ background: '#fff', border: '1px solid #f1f5f9', borderRadius: 20, padding: 16, boxShadow: '0 1px 2px rgba(15,23,42,.04)' }}>
          <div style={{ fontSize: 12, fontWeight: 800, color: '#64748b' }}>Saldo kas</div>
          <div style={{ fontSize: 26, fontWeight: 900, color: '#0f172a', margin: '2px 0 12px' }}>
            <AngkaKas>{fmt((funds || []).filter(bukanTitipan).reduce((sum, f) => sum + Number(f.saldo || 0), 0))}</AngkaKas>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button type="button" className="btn-success btn-block" style={{ margin: 0, padding: '13px 8px', fontSize: 14 }} onClick={() => setModal({ type: 'lainlain' })}>+ Pemasukan</button>
            <button type="button" className="btn-danger btn-block" style={{ margin: 0, padding: '13px 8px', fontSize: 14 }} onClick={() => setModal({ type: 'pengeluaran' })}>− Pengeluaran</button>
          </div>
          <button type="button" onClick={() => navigate('/laporan')} style={{ marginTop: 10, width: '100%', padding: 10, borderRadius: 12, border: '1px solid #e2e8f0', background: '#f8fafc', color: '#334155', fontSize: 13, fontWeight: 800, cursor: 'pointer' }}>
            Lihat laporan kas ›
          </button>
        </div>
      )}

      {!modeWarga && outletMode && outletMode !== 'warga' && <KartuSaweran pengurus={isAdminMode || outletMode === 'bendahara'} />}
      {!modeWarga && outletMode && outletMode !== 'warga' && <JalanPintasHome settings={settings} mode={outletMode} jumlahSurat={jumlahSurat} />}
      {isAdminMode && !modeWarga && perluKota && <Suspense fallback={null}><KartuKota key={activeCommunityId} komunitas={activeCommunityId} /></Suspense>}
      {isAdminMode && !modeWarga && perluRekening && <Suspense fallback={null}><KartuRekening key={activeCommunityId} komunitas={activeCommunityId} /></Suspense>}
      <AjakanPasangIos />
      {isAdminMode && !modeWarga && <KenalanDataWarga />}
      {!modeWarga && (isAdminMode || outletMode === 'bendahara') && <SapaWargaCard />}
      {!modeWarga && <KartuTutorial />}

      {showPaymentQuickAction && (
        <>
        <PengingatSaya />
        <StatusLaporan />
        <button
          type="button"
          onClick={() => setShowPaymentInfo(true)}
          style={{
            width: '100%',
            border: '1px solid #047857',
            background: '#047857',
            borderRadius: 20,
            padding: '15px 16px',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            textAlign: 'left',
            cursor: 'pointer',
            boxShadow: '0 12px 26px rgba(4,120,87,0.24)',
          }}
        >
          <HomeIcon size={18} bg="rgba(255,255,255,0.16)" color="#ffffff">
            <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H19v14H6.5A2.5 2.5 0 0 1 4 16.5z" />
            <path d="M19 9h-4.5a2.5 2.5 0 0 0 0 5H19" />
            <path d="M8 12h3" />
          </HomeIcon>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 14, fontWeight: 900, color: '#ffffff' }}>Bayar / Setor</div>
            <div style={{ fontSize: 12, color: '#d1fae5', lineHeight: 1.45, marginTop: 2 }}>{isiBayar.length ? `${gabung(isiBayar)}${isiBayar.length > 1 ? ' dalam satu laporan' : ''}` : 'Kirim laporan pembayaran'}</div>
          </div>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#7c2d12', fontSize: 11, fontWeight: 900, background: '#facc15', border: '1px solid #eab308', borderRadius: 999, padding: '7px 10px', whiteSpace: 'nowrap', boxShadow: '0 6px 14px rgba(234,179,8,0.18)' }}>Buka ›</span>
        </button>
        {homeFinanceSummary && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: -2 }}>
            {(settings?.sp_aktif !== false || homeFinanceSummary.totalTabungan > 0) && (
            <HomeMiniStat
              label="Tabungan Saya"
              value={kasSiap ? fmt(homeFinanceSummary.totalTabungan) : 'Memuat…'}
              tone="rose"
              icon={<><path d="M4 7h16v11H4z" /><path d="M7 10h5" /><path d="M7 14h2" /><path d="M16 11v3" /></>}
            />
            )}
            {(isPinjamanAktif(settings) || homeFinanceSummary.sisaPinjaman > 0) && (
            <HomeMiniStat
              label="Sisa Pinjaman"
              value={homeFinanceSummary.sisaPinjaman > 0 ? fmt(homeFinanceSummary.sisaPinjaman) : kasSiap ? 'Tidak ada' : 'Memuat…'}
              tone="amber"
              valueColor={homeFinanceSummary.sisaPinjaman > 0 ? '#92400e' : '#64748b'}
              icon={<><path d="M8 6h8a3 3 0 0 1 0 6H9a3 3 0 0 0 0 6h8" /><path d="M12 4v16" /></>}
            />
            )}
            <HomeMiniStat
              label="Iuran Terbayar"
              value={kasSiap ? fmt(homeFinanceSummary.totalIuranTerbayar) : 'Memuat…'}
              tone="blue"
              icon={<><path d="M5 12l4 4L19 6" /><path d="M4 20h16" /></>}
            />
            <HomeMiniStat
              label="Iuran Bulan Ini"
              tone={homeFinanceSummary.monthStatus === 'Lunas' ? 'green' : 'rose'}
              icon={<><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M8 3v4" /><path d="M16 3v4" /><path d="M4 10h16" /></>}
            >
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  width: 'fit-content',
                  maxWidth: '100%',
                  borderRadius: 999,
                  padding: '3px 8px',
                  fontSize: 10,
                  fontWeight: 950,
                  color: !kasSiap ? '#64748b' : homeFinanceSummary.monthStatus === 'Lunas' ? '#166534' : homeFinanceSummary.monthStatus === 'Diperiksa' ? '#1d4ed8' : '#be123c',
                  background: !kasSiap ? '#f1f5f9' : homeFinanceSummary.monthStatus === 'Lunas' ? '#dcfce7' : homeFinanceSummary.monthStatus === 'Diperiksa' ? '#dbeafe' : '#ffe4e6',
                  border: `1px solid ${!kasSiap ? '#e2e8f0' : homeFinanceSummary.monthStatus === 'Lunas' ? '#bbf7d0' : homeFinanceSummary.monthStatus === 'Diperiksa' ? '#bfdbfe' : '#fecdd3'}`,
                  whiteSpace: 'nowrap',
                }}
              >
                {homeFinanceSummary.monthStatus}
              </span>
            </HomeMiniStat>
          </div>
        )}
        {isMasjid(settings) && <><TombolInfaq settings={settings} /><KartuLelang /><KartuKurban /></>}
        <KartuSaweran />
        <JalanPintasHome settings={settings} jumlahSurat={jumlahSurat} />
        <KartuTutorial />
        <SapaWargaCard />

        {arisanWinnerSummary && (
          <button
            type="button"
            onClick={() => navigate('/arisan')}
            style={{
              width: '100%',
              border: '1px solid #fecdd3',
              background: 'linear-gradient(135deg, #fff1f2 0%, #ffffff 58%, #fff7ed 100%)',
              borderRadius: 20,
              padding: '15px 16px',
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              textAlign: 'left',
              cursor: 'pointer',
              boxShadow: '0 10px 24px rgba(225,29,72,0.08)',
            }}
          >
            <HomeIcon size={18} bg="#ffe4e6" color="#e11d48">
              <path d="M12 3l2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 15.4 7.2 18l.9-5.4-3.9-3.8 5.4-.8L12 3z" />
            </HomeIcon>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 900, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Pemenang Arisan<span className="hide-narrow"> Bulan Ini</span></div>
              <div style={{ fontSize: 11, color: '#64748b', fontWeight: 800, marginTop: 2 }}>
                {fmtMonth(arisanWinnerSummary.month)} · {arisanWinnerSummary.title}
              </div>
              {arisanWinnerSummary.winners.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 3, marginTop: 7 }}>
                  {arisanWinnerSummary.winners.slice(0, 3).map((winner, idx) => (
                    <div key={`${winner}-${idx}`} style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                      <span style={{ width: 18, height: 18, borderRadius: 999, background: '#eff6ff', color: '#2563eb', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 900, flexShrink: 0 }}>{idx + 1}</span>
                      <span style={{ fontSize: 12, color: '#0f172a', fontWeight: 850, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{winner}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ fontSize: 12, color: '#e11d48', fontWeight: 900, marginTop: 6 }}>{arisanWinnerSummary.statusText}</div>
              )}
            </div>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#7c2d12', fontSize: 11, fontWeight: 900, background: '#facc15', border: '1px solid #eab308', borderRadius: 999, padding: '7px 10px', whiteSpace: 'nowrap', boxShadow: '0 6px 14px rgba(234,179,8,0.18)' }}>Buka ›</span>
          </button>
        )}
        </>
      )}

      {modeWarga && !showPaymentQuickAction && <>{isMasjid(settings) && <><TombolInfaq settings={settings} /><KartuLelang /><KartuKurban /></>}<KartuSaweran /><JalanPintasHome settings={settings} jumlahSurat={jumlahSurat} /><KartuTutorial /></>}

      {showPaymentInfo && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(4px)', zIndex: 1200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }} onClick={() => setShowPaymentInfo(false)}>
          <KembaliTutup onTutup={() => setShowPaymentInfo(false)} />
          <div className="card" style={{ width: '100%', maxWidth: 380, padding: 20, borderRadius: 22, boxShadow: '0 20px 45px rgba(15,23,42,0.18)' }} onClick={e => e.stopPropagation()}>
            <div style={{ width: 50, height: 50, borderRadius: 18, background: '#eff6ff', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}>
              <HomeIcon size={20} bg="transparent" color="#2563eb">
                <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H19v14H6.5A2.5 2.5 0 0 1 4 16.5z" />
                <path d="M19 9h-4.5a2.5 2.5 0 0 0 0 5H19" />
              </HomeIcon>
            </div>
            <h2 style={{ fontSize: 18, fontWeight: 900, color: '#0f172a', margin: '0 0 8px' }}>Bayar / Setor Sekaligus</h2>
            <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.65, margin: '0 0 16px' }}>
              Pilih yang mau dibayar{isiBayar.length ? `: ${gabung(isiBayar).toLowerCase()}` : ''}. {isiBayar.length > 1 ? 'Boleh beberapa sekaligus dalam satu laporan transfer.' : 'Lalu kirim bukti transfernya ke pengurus.'}
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <button type="button" className="btn-ghost" onClick={() => setShowPaymentInfo(false)}>Batal</button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  setShowPaymentInfo(false);
                  navigate('/transaksi', { state: { openWizard: true, mode: 'multi' } });
                }}
              >
                Lanjut
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pengumuman */}
      {pengumuman.length > 0 && !showLegacyPengumuman && (
        <div className="card" style={{ padding: 0, overflow: 'hidden', border: '1px solid #e2e8f0', boxShadow: '0 12px 30px rgba(15,23,42,0.05)' }}>
          <div style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, background: 'linear-gradient(135deg, #fff1f2 0%, #ffffff 60%, #eff6ff 100%)', borderBottom: '1px solid #f1f5f9' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <HomeIcon size={16} bg="#ffe4e6" color="#e11d48">
                <path d="M4 13v-2l13-5v12L4 13z" />
                <path d="M6 13l1.5 6h3L9 14" />
                <path d="M18 9.5a3 3 0 0 1 0 5" />
              </HomeIcon>
              <div>
                <div style={{ fontSize: 12, fontWeight: 900, color: '#0f172a', letterSpacing: '.4px', textTransform: 'uppercase' }}>Info DANAWARGA</div>
              </div>
            </div>
          </div>
          <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
            {pengumuman.map((p, i) => (
              <div key={i} style={{ padding: 14, borderRadius: 16, background: i === 0 ? '#fff7f7' : '#f8fafc', border: `1px solid ${i === 0 ? '#fecdd3' : '#e2e8f0'}` }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontWeight: 900, fontSize: 13, color: '#0f172a', marginBottom: 5, lineHeight: 1.35 }}>{p.judul}</div>
                    <div style={{ fontSize: 13, color: '#475569', lineHeight: 1.65, whiteSpace: 'pre-line' }}>{p.isi}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {showLegacyPengumuman && pengumuman.length > 0 && (
        <div className="card">
          <div className="sec-title">📢 Info DANAWARGA</div>
          {pengumuman.map((p, i) => (
            <div key={i} style={{ padding: '12px 14px', borderTop: i > 0 ? '1px solid #f1f5f9' : 'none' }}>
              <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 4 }}>{p.judul}</div>
              <div style={{ fontSize: 13, color: '#475569', lineHeight: 1.6 }}>{p.isi}</div>
            </div>
          ))}
        </div>
      )}

      {/* Rekening Pembayaran */}
      {settings?.rek_aktif && (
        <div className="card">
          <div className="sec-title" style={{ display: 'flex', alignItems: 'center', gap: 6, background: '#f8fafc' }}>
             <HomeIcon size={15} bg="#eff6ff" color="#2563eb">
               <rect x="3" y="6" width="18" height="12" rx="2" />
               <path d="M3 10h18" />
               <path d="M7 15h4" />
             </HomeIcon>
             {isMasjid(settings) ? 'Info Transfer Infaq' : 'Info Pembayaran Iuran'}
          </div>
          <div style={{ padding: 20 }}>
             <div style={{ display: 'flex', gap: 16, alignItems: 'center', background: '#f8fafc', padding: 16, borderRadius: 16, border: '1px solid #e2e8f0' }}>
                <div style={{ flex: 1 }}>
                   <div style={{ fontSize: 11, color: '#64748b', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '1px', marginBottom: 4 }}>Transfer Bank {settings?.rek_bank}</div>
                   <div style={{ fontSize: 20, fontWeight: 900, color: '#0f172a', letterSpacing: '1px', marginBottom: 2 }}>{settings?.rek_nomor || '-'}</div>
                   <div style={{ fontSize: 13, color: '#475569', fontWeight: 600 }}>A/N {settings?.rek_nama || '-'}</div>
                </div>
                {settings?.qris_image && (
                  <button
                    type="button"
                    onClick={() => setShowQrisPreview(true)}
                    aria-label="Perbesar QRIS pembayaran"
                    title="Perbesar QRIS"
                    style={{
                      position: 'relative',
                      width: 80,
                      height: 80,
                      flexShrink: 0,
                      background: '#fff',
                      borderRadius: 8,
                      padding: 4,
                      border: '1px solid #cbd5e1',
                      boxShadow: '0 4px 10px rgba(0,0,0,0.05)',
                      cursor: 'zoom-in',
                      overflow: 'hidden',
                    }}
                  >
                     <img src={resolveImageUrl(settings.qris_image, 'thumb')} style={{ width: '100%', height: '100%', objectFit: 'contain' }} alt="QRIS" />
                    <span
                      aria-hidden="true"
                      style={{
                        position: 'absolute',
                        right: 4,
                        bottom: 4,
                        width: 22,
                        height: 22,
                        display: 'grid',
                        placeItems: 'center',
                        borderRadius: '50%',
                        background: '#2563eb',
                        color: '#ffffff',
                        boxShadow: '0 3px 8px rgba(37, 99, 235, 0.3)',
                      }}
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" style={{ width: 13, height: 13 }}>
                        <circle cx="11" cy="11" r="6" />
                        <path d="m16 16 4 4M11 8v6M8 11h6" />
                      </svg>
                    </span>
                  </button>
                )}
             </div>
             <div style={{ fontSize: 12, color: '#64748b', marginTop: 12, lineHeight: 1.5, textAlign: 'center' }}>
               {isMasjid(settings) && settings?.iuran_aktif === false ? (
                 <>Untuk infaq dan donasi: {ajakanTransfer(settings) || 'tujuan transfer belum diisi pengurus.'} {modeWarga ? 'Kirim bukti transfernya lewat tombol Infaq / Donasi.' : 'Jamaah mengirim buktinya lewat tombol Infaq / Donasi di Home.'}</>
               ) : (
                 <>
                   {ajakanTransfer(settings) || 'Tujuan transfer belum diisi pengurus.'}
                   {ajakanTransfer(settings) && (showPaymentQuickAction
                     ? <><br />Lalu buka <b>Bayar / Setor</b>, pilih tagihannya, dan tekan <b>Sudah Transfer, Upload Bukti</b>.</>
                     : !modeWarga && <><br />Warga mengirim bukti transfernya lewat <b>Bayar / Setor</b> di Home mereka.</>)}
                 </>
               )}
             </div>
          </div>
        </div>
      )}

      {/* Quick info */}
      {fotoKomunitas.length === 0 && pengumuman.length === 0 && (
        <div className="card" style={{ padding: 20, textAlign: 'center' }}>
          <div style={{ fontSize: 32, fontWeight: 900, color: '#dc2626', marginBottom: 8 }}>DW</div>
          <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 6 }}>Selamat Datang di {namaKomunitas}</div>
          <div style={{ fontSize: 13, color: '#64748b', lineHeight: 1.7 }}>
            Kelola keuangan komunitas Anda dengan mudah dan transparan.
            {isAdminMode && <><br/><span style={{color:'#dc2626',fontWeight:600}}>Tip: Buka Settings untuk mengatur slideshow dan pengumuman.</span></>}
          </div>
         </div>
       )}

      <QrisPreviewModal
        open={showQrisPreview}
        imageUrl={resolveImageUrl(settings?.qris_image)}
        bankName={settings?.rek_bank}
        accountNumber={settings?.rek_nomor}
        onClose={() => setShowQrisPreview(false)}
      />
     </div>
  );
}
