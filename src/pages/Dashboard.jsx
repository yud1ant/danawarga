import { useMemo, useState } from 'react';
import { useOutletContext, useNavigate } from 'react-router-dom';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import { fmt, fmtNum, todayStr } from '../utils';
import { getTalanganOutstanding } from '../lib/withdrawalLiquidity';
import { getRingkasanTunggakan } from '../lib/tunggakanPinjaman';
import TombolDataWarga from '../components/datawarga/TombolDataWarga';
import KembaliTutup from '../components/KembaliTutup';
import KasTunaiKartu from '../components/kas/KasTunaiKartu';
import { AngkaKas } from '../components/StatusKas';
import { useKasSiap } from '../lib/kasSiap';

function DashIcon({ children, size = 17, bg = '#fff1f2', color = '#dc2626' }) {
  return (
    <span
      style={{
        width: size + 16,
        height: size + 16,
        borderRadius: 10,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: bg,
        color,
        border: '1px solid rgba(255,255,255,0.7)',
        boxShadow: '0 6px 16px rgba(15,23,42,0.06)',
        flexShrink: 0,
      }}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" style={{ width: size, height: size }} aria-hidden="true">
        {children}
      </svg>
    </span>
  );
}

const dashboardIcons = {
  titleChart: <DashIcon size={18} bg="#eef2ff" color="#4f46e5"><path d="M5 19V9" /><path d="M12 19V5" /><path d="M19 19v-7" /></DashIcon>,
  statsTitle: <DashIcon size={18} bg="#eff6ff" color="#2563eb"><path d="M16.5 19a4.5 4.5 0 0 0-9 0" /><circle cx="12" cy="9" r="3" /><path d="M19 19a3.5 3.5 0 0 0-2.8-3.4" /><path d="M5 19a3.5 3.5 0 0 1 2.8-3.4" /></DashIcon>,
  totalKas: <DashIcon bg="rgba(59, 130, 246, 0.10)" color="#2563eb"><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H19v14H6.5A2.5 2.5 0 0 1 4 16.5z" /><path d="M19 9h-4.5a2.5 2.5 0 0 0 0 5H19" /><circle cx="14.5" cy="11.5" r=".75" fill="currentColor" stroke="none" /></DashIcon>,
  tersedia: <DashIcon bg="rgba(16, 185, 129, 0.10)" color="#10b981"><path d="M12 16V6" /><path d="M8.5 9.5L12 6l3.5 3.5" /><path d="M5 18.5h14" /></DashIcon>,
  piutang: <DashIcon bg="rgba(239, 68, 68, 0.10)" color="#ef4444"><path d="M8 3h6l4 4v14H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" /><path d="M14 3v4h4" /><path d="M9 13h6" /></DashIcon>,
  cadangan: <DashIcon bg="rgba(245, 158, 11, 0.10)" color="#f59e0b"><path d="M12 3l7 3v5c0 4.5-2.7 7.7-7 10-4.3-2.3-7-5.5-7-10V6l7-3z" /></DashIcon>,
  lightbulb: <DashIcon size={22} bg="#fef3c7" color="#f59e0b"><path d="M9 18h6" /><path d="M10 22h4" /><path d="M8 14a6 6 0 1 1 8 0c-.8.8-1.4 1.8-1.7 3H9.7c-.3-1.2-.9-2.2-1.7-3z" /></DashIcon>,
  walletTitle: <DashIcon size={18} bg="#fee2e2" color="#dc2626"><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H19v14H6.5A2.5 2.5 0 0 1 4 16.5z" /><path d="M19 9h-4.5a2.5 2.5 0 0 0 0 5H19" /></DashIcon>,
  loanTitle: <DashIcon size={18} bg="#ecfeff" color="#0891b2"><path d="M8 12l2.5 2.5a2 2 0 0 0 3 0L17 11" /><path d="M3.5 10.5l3-3a2.5 2.5 0 0 1 3.5 0l1 1" /><path d="M20.5 10.5l-3-3a2.5 2.5 0 0 0-3.5 0l-1 1" /></DashIcon>,
  totalWarga: <DashIcon bg="#eff6ff" color="#2563eb"><path d="M16.5 19a4.5 4.5 0 0 0-9 0" /><circle cx="12" cy="9" r="3" /></DashIcon>,
  totalKeluarga: <DashIcon bg="#ecfdf5" color="#10b981"><path d="M3 11.5L12 4l9 7.5" /><path d="M5 10.5V20h14v-9.5" /><path d="M9 20v-5h6v5" /></DashIcon>,
  kepalaKeluarga: <DashIcon bg="#fff7ed" color="#ea580c"><path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" /><path d="M6.5 20a5.5 5.5 0 0 1 11 0" /></DashIcon>,
  anggotaKeluarga: <DashIcon bg="#f5f3ff" color="#7c3aed"><path d="M16.5 19a4.5 4.5 0 0 0-9 0" /><circle cx="12" cy="9" r="3" /><path d="M19 19a3.5 3.5 0 0 0-2.8-3.4" /></DashIcon>,
  menunggu: <DashIcon bg="#fef3c7" color="#b45309"><circle cx="12" cy="12" r="8" /><path d="M12 8v4l2.5 2" /></DashIcon>,
  nonaktif: <DashIcon bg="#f1f5f9" color="#64748b"><circle cx="12" cy="9" r="3" /><path d="M7 19a5 5 0 0 1 10 0" /><path d="M4 4l16 16" /></DashIcon>,
  aktifIuran: <DashIcon bg="#fee2e2" color="#dc2626"><path d="M9 7h10M9 12h10M9 17h10" /><path d="M4.5 7l1.5 1.5L8 6.5" /><path d="M4.5 12l1.5 1.5L8 11.5" /><path d="M4.5 17l1.5 1.5L8 16.5" /></DashIcon>,
  aktifMenabung: <DashIcon bg="#fef3c7" color="#d97706"><ellipse cx="12" cy="7" rx="6" ry="2.5" /><path d="M6 7v6c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5V7" /><path d="M6 11.5c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5" /></DashIcon>,
};

function getFundIcon(fund) {
  if (fund.id === 'SP') return <DashIcon size={18} bg="#f3e8ff" color="#7c3aed"><path d="M5 8h14v11H5z" /><path d="M8 8V6h8v2" /><path d="M9 12h6" /></DashIcon>;
  if (fund.id.includes('IURAN')) return <DashIcon size={18} bg="#fff7ed" color="#ea580c"><path d="M9 7h10M9 12h10M9 17h10" /><path d="M4.5 7l1.5 1.5L8 6.5" /><path d="M4.5 12l1.5 1.5L8 11.5" /><path d="M4.5 17l1.5 1.5L8 16.5" /></DashIcon>;
  return <DashIcon size={18} bg="#fef3c7" color="#d97706"><ellipse cx="12" cy="7" rx="6" ry="2.5" /><path d="M6 7v6c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5V7" /><path d="M6 11.5c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5" /></DashIcon>;
}

export default function Dashboard() {
  const { isAdmin, isBendahara } = useOutletContext() || {};
  // Selector memuat SEMUA data yang dipakai getFin()/computeFin (funds, loans,
  // settings, txns, withdrawals, arisans), jadi angka saldo tetap ikut diperbarui
  // setiap data itu berubah; perubahan lain (toast, modal, dll.) tidak menggambar ulang.
  const store = useAppStore(useShallow(s => ({
    funds: s.funds,
    txns: s.txns,
    wargaList: s.wargaList,
    familyGroups: s.familyGroups,
    settings: s.settings,
    loans: s.loans,
    payments: s.payments,
    withdrawals: s.withdrawals,
    arisans: s.arisans,
    getFin: s.getFin,
  })));
  const kasSiap = useKasSiap();
  const navigate = useNavigate();
  const { funds, txns, wargaList = [], familyGroups = [], settings } = store;
  
  const fin = store.getFin();
  // Talangan SP antar dompet (SQL 15). Hanya informasi; angka kas efektif tidak berubah.
  const talangan = useMemo(() => getTalanganOutstanding(txns), [txns]);
  const showTalangan = (isAdmin || isBendahara) && talangan.total > 0;
  // Tunggakan cicilan (hanya admin & bendahara). Dihitung untuk tampilan; status pinjaman tidak diubah.
  const tunggakan = useMemo(
    () => getRingkasanTunggakan(store.loans || [], store.payments || [], todayStr()),
    [store.loans, store.payments],
  );
  const displayFunds = fin.funds || funds;
  const spAktif = settings?.sp_aktif !== false;
  // Simpanan saja (SQL 38): kartu pinjaman disembunyikan bila tidak ada pinjaman berjalan.
  const pinjamanOn = spAktif && settings?.pinjaman_aktif !== false;
  const sebutan = settings?.sebutan_anggota || 'Warga';
  const punyaPinjamanBerjalan = fin.totalPiutang > 0 || fin.activeLoans.length > 0;
  const tampilkanPinjamanAktif = pinjamanOn || punyaPinjamanBerjalan;

  // Fintech style stat cards
  const statCards = [
    { label: 'Tercatat', value: fmtNum(fin.totalKas), color: '#3b82f6', icon: dashboardIcons.totalKas, bg: 'rgba(59, 130, 246, 0.05)', sub: 'Semua dana' },
    ...(pinjamanOn ? [
      { label: 'Tersedia', value: fmtNum(Math.max(0, fin.danaArsedia)), color: '#10b981', icon: dashboardIcons.tersedia, bg: 'rgba(16, 185, 129, 0.05)', sub: 'Bisa dipinjam' },
      { label: 'Piutang', value: fmtNum(fin.totalPiutang), color: '#ef4444', icon: dashboardIcons.piutang, bg: 'rgba(239, 68, 68, 0.05)', sub: fin.jumlahPeminjam + ' peminjam' },
      { label: 'Cadangan', value: fmtNum(fin.cadangan), color: '#f59e0b', icon: dashboardIcons.cadangan, bg: 'rgba(245, 158, 11, 0.05)', sub: 'Total cadangan' },
    ] : punyaPinjamanBerjalan ? [
      { label: 'Piutang', value: fmtNum(fin.totalPiutang), color: '#ef4444', icon: dashboardIcons.piutang, bg: 'rgba(239, 68, 68, 0.05)', sub: fin.jumlahPeminjam + ' peminjam' },
    ] : []),
  ];

  const INFO_DESC = {
    Tercatat: 'Keseluruhan dana tercatat saat ini. Angka ini berisi berbagai sumber dana komunitas, termasuk kas, simpanan, dan dana yang sedang menjadi piutang.',
    Tersedia: 'Uang Kas yang statusnya bebas dan siap untuk dipinjamkan ke warga. Angka ini didapat dari (Total Kas dikurangi Dana Cadangan).',
    Piutang: 'Total keseluruhan uang kas yang saat ini sedang dipinjam oleh warga dan belum dikembalikan (masih aktif).',
    Cadangan: 'Uang kas yang sengaja ditahan/disisihkan dan TIDAK BOLEH dipakai untuk mendanai pinjaman warga.'
  };
  const FUND_BALANCE_TERMS = [
    { label: 'Saldo Buku', desc: 'Saldo tercatat aplikasi.' },
    { label: 'Piutang', desc: 'Dana yang sedang menjadi piutang.' },
    { label: 'Cadangan', desc: 'Dana yang ditahan.' },
    { label: 'Kas Efektif', desc: 'Kas setelah dikurangi piutang.' },
    { label: 'Batas Pinjaman', desc: 'Dana yang masih bisa dipinjamkan.' },
  ];
  const [showInfo, setShowInfo] = useState(null);
  const [showFundBalances, setShowFundBalances] = useState(false);
  const canSeeCommunityStats = isAdmin || isBendahara;
  const canSeeFinancialSummary = isAdmin || isBendahara;

  const communityStats = useMemo(() => {
    const allWarga = Array.isArray(wargaList) ? wargaList : [];
    const families = Array.isArray(familyGroups) ? familyGroups : [];
    const familyAdminIds = new Set(families.map(f => f.admin_id).filter(Boolean));
    const familyMemberIds = new Set(
      families.flatMap(f => (f.anggota || []).map(a => a.id)).filter(Boolean)
    );
    const anggotaIds = new Set([...familyMemberIds].filter(id => !familyAdminIds.has(id)));
    const activeIuranIds = new Set(
      (txns || [])
        .filter(t => t.jenis_txn === 'IURAN' && t.warga_id)
        .map(t => t.warga_id)
    );
    const activeMenabungIds = new Set(
      (txns || [])
        .filter(t => t.warga_id && (t.jenis_txn === 'SIMPANAN' || (t.dana === 'SP' && t.jenis === 'MASUK')))
        .map(t => t.warga_id)
    );

    // Statistik anggota (berlaku untuk semua jenis komunitas).
    const pendingStatuses = new Set(['pending_join', 'pending', 'rejected', 'ditolak']);
    const terdaftar = allWarga.filter(w => w && w.aktif !== false && !pendingStatuses.has(w.status)).length;
    const menunggu = allWarga.filter(w => w?.status === 'pending_join').length;
    const nonaktif = allWarga.filter(w => w && w.aktif === false && !pendingStatuses.has(w.status)).length;
    const main = [
      { label: `${sebutan} terdaftar`, value: terdaftar, sub: 'Aktif dan disetujui', icon: dashboardIcons.totalWarga, color: '#2563eb' },
      { label: 'Menunggu', value: menunggu, sub: 'Perlu disetujui admin', icon: dashboardIcons.menunggu, color: '#b45309' },
      { label: 'Nonaktif', value: nonaktif, sub: 'Dinonaktifkan admin', icon: dashboardIcons.nonaktif, color: '#64748b' },
      { label: 'Aktif Iuran', value: activeIuranIds.size, sub: 'Pernah bayar iuran', icon: dashboardIcons.aktifIuran, color: '#dc2626' },
      ...(spAktif ? [{ label: 'Aktif Menabung', value: activeMenabungIds.size, sub: 'Punya aktivitas tabungan', icon: dashboardIcons.aktifMenabung, color: '#d97706' }] : []),
    ];
    // Kartu Keluarga (KK) hanya untuk komunitas yang memang memakai data KK.
    const kk = families.length > 0 ? [
      { label: 'Jumlah KK', value: families.length, sub: 'Kartu keluarga', icon: dashboardIcons.totalKeluarga, color: '#10b981' },
      { label: 'Kepala KK', value: familyAdminIds.size, sub: 'Kepala tiap KK', icon: dashboardIcons.kepalaKeluarga, color: '#0f766e' },
      { label: 'Anggota KK', value: anggotaIds.size, sub: 'Selain kepala KK', icon: dashboardIcons.anggotaKeluarga, color: '#059669' },
    ] : [];
    return { main, kk };
  }, [wargaList, familyGroups, txns, spAktif, sebutan]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      
      {/* ── Stat Grid ── */}
      {canSeeFinancialSummary && (
        <div>
          <h2 style={{ fontSize: 18, fontWeight: 900, color: '#0f172a', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 10, letterSpacing: '-0.5px' }}>
            {dashboardIcons.titleChart} Ringkasan Keuangan
          </h2>
          <div className="stat-grid" style={{ display: 'grid', gridTemplateColumns: statCards.length === 1 ? '1fr' : 'repeat(2, minmax(0, 1fr))', gap: 16 }}>
            {statCards.map(s => (
              <div key={s.label} className="stat-card" style={{ 
                background: `linear-gradient(135deg, ${s.color}24 0%, rgba(255, 255, 255, 0.78) 50%, ${s.color}18 100%)`, 
                backdropFilter: 'blur(10px)', 
                WebkitBackdropFilter: 'blur(10px)',
                border: `1px solid ${s.color}33`, 
                borderRadius: 24,
                padding: '20px 16px',
                boxShadow: '0 8px 32px rgba(15, 23, 42, 0.05)',
                position: 'relative',
                overflow: 'hidden'
              }}>
                {/* Background Glow */}
                <div style={{ position: 'absolute', top: -10, right: -10, width: 60, height: 60, background: s.color, filter: 'blur(40px)', opacity: 0.15, pointerEvents: 'none' }}></div>
                <div className="stat-kepala" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10, position: 'relative', zIndex: 2 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {s.icon}
                  </div>
                  <div className="stat-kepala-kanan" style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6, minWidth: 0 }}>
                    <div className="stat-label" style={{ minWidth: 0, overflowWrap: 'anywhere', fontSize: 10, fontWeight: 900, color: s.color, textTransform: 'uppercase', letterSpacing: '0.5px', background: s.bg, padding: '4px 8px', borderRadius: 8 }}>
                      {s.label}
                    </div>
                    <button 
                      onClick={() => setShowInfo(s.label)}
                      style={{ width: 22, height: 22, flexShrink: 0, padding: 0, borderRadius: '50%', background: '#f1f5f9', border: '1px solid #cbd5e1', color: '#64748b', fontSize: 11, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', fontWeight: 900 }}
                      title="Klik untuk info"
                    >
                      ?
                    </button>
                  </div>
                </div>
                <div style={{ fontSize: 'clamp(16px, 5.2vw, 20px)', fontWeight: 950, color: '#0f172a', letterSpacing: '-0.5px' }}><AngkaKas>{s.value}</AngkaKas></div>
                <div style={{ fontSize: 10, fontWeight: 600, color: '#94a3b8', marginTop: 4 }}>{kasSiap ? s.sub : '…'}</div>
              </div>
            ))}
          </div>

          {/* Info Modal */}
          {showInfo && showInfo !== 'FUND_BALANCES' && (
            <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(4px)', zIndex: 1050, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
              <KembaliTutup onTutup={() => setShowInfo(null)} />
              <div style={{ background: '#fff', borderRadius: 24, padding: 24, width: '100%', maxWidth: 360, boxShadow: '0 20px 40px rgba(0,0,0,0.2)', position: 'relative' }}>
                <button onClick={() => setShowInfo(null)} style={{ position: 'absolute', top: 16, right: 16, width: 30, height: 30, borderRadius: '50%', background: '#f1f5f9', border: 'none', color: '#64748b', fontSize: 16, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }} aria-label="Tutup">×</button>
                <div style={{ marginBottom: 12 }}>{dashboardIcons.lightbulb}</div>
                <h3 style={{ fontSize: 18, fontWeight: 900, color: '#0f172a', marginBottom: 8, marginTop: 0 }}>Info: {showInfo}</h3>
                <p style={{ fontSize: 14, color: '#475569', lineHeight: 1.6, margin: 0 }}>
                  {INFO_DESC[showInfo]}
                </p>
                <button onClick={() => setShowInfo(null)} className="btn-primary" style={{ width: '100%', padding: 12, borderRadius: 12, marginTop: 24, fontSize: 14, fontWeight: 800 }}>
                  Mengerti
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {canSeeFinancialSummary && <KasTunaiKartu fin={fin} />}

      {showInfo === 'FUND_BALANCES' && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(4px)', zIndex: 1050, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <KembaliTutup onTutup={() => setShowInfo(null)} />
          <div style={{ background: '#fff', borderRadius: 24, padding: 22, width: '100%', maxWidth: 380, maxHeight: '78vh', overflowY: 'auto', boxShadow: '0 20px 40px rgba(0,0,0,0.2)', position: 'relative' }}>
            <button onClick={() => setShowInfo(null)} style={{ position: 'absolute', top: 16, right: 16, width: 30, height: 30, borderRadius: '50%', background: '#f1f5f9', border: 'none', color: '#64748b', fontSize: 16, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>x</button>
            <div style={{ marginBottom: 12 }}>{dashboardIcons.lightbulb}</div>
            <h3 style={{ fontSize: 18, fontWeight: 900, color: '#0f172a', marginBottom: 12, marginTop: 0 }}>Info: Rincian Dana</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {FUND_BALANCE_TERMS.map(term => (
                <div key={term.label} style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                  <div style={{ fontSize: 12, fontWeight: 900, color: '#0f172a', minWidth: 104 }}>{term.label}</div>
                  <div style={{ fontSize: 12, color: '#64748b', lineHeight: 1.35, textAlign: 'right' }}>{term.desc}</div>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 16, padding: 12, borderRadius: 14, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
              <h4 style={{ fontSize: 13, fontWeight: 900, color: '#0f172a', margin: '0 0 6px' }}>Sumber Dana Pinjaman</h4>
              <p style={{ fontSize: 12, color: '#475569', lineHeight: 1.45, margin: 0 }}>
                Aplikasi otomatis memakai dana yang punya <strong>Batas Pinjaman</strong>. Prioritasnya <strong>Simpan Pinjam</strong>; jika kurang, sisanya dari dana lain yang diizinkan. Cadangan, arisan, dan dana non-pinjaman tidak dipakai. Rincian pencairan dicatat per sumber dana.
              </p>
            </div>
            <button onClick={() => setShowInfo(null)} className="btn-primary" style={{ width: '100%', padding: 12, borderRadius: 12, marginTop: 24, fontSize: 14, fontWeight: 800 }}>
              Mengerti
            </button>
          </div>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 24 }}>
        
        {/* Saldo Per Dana (Dompet) */}
        <div>
          <h2 style={{ fontSize: 18, fontWeight: 900, color: '#0f172a', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 10, letterSpacing: '-0.5px' }}>
            {dashboardIcons.walletTitle} Rincian Dana
            <button
              onClick={() => setShowInfo('FUND_BALANCES')}
              style={{ width: 24, height: 24, borderRadius: '50%', background: '#f1f5f9', border: '1px solid #cbd5e1', color: '#64748b', fontSize: 12, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', fontWeight: 900 }}
              title="Info Rincian Dana"
            >
              ?
            </button>
          </h2>
          <div className="card" style={{ padding: 8 }}>
            <button
              type="button"
              onClick={() => setShowFundBalances(prev => !prev)}
              style={{
                width: '100%',
                border: 'none',
                background: 'linear-gradient(135deg, #fff1f2 0%, #ffffff 58%, #fff7ed 100%)',
                borderRadius: 18,
                padding: '14px 16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 900, color: '#0f172a' }}>
                  Daftar Dana
                </div>
                <div style={{ fontSize: 11, color: '#64748b', fontWeight: 700, marginTop: 2 }}>
                  {kasSiap ? `${displayFunds.length} dana tersedia` : <AngkaKas />}
                </div>
              </div>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#7c2d12', fontSize: 11, fontWeight: 900, background: '#facc15', border: '1px solid #eab308', borderRadius: 999, padding: '7px 10px', whiteSpace: 'nowrap', boxShadow: '0 6px 14px rgba(234,179,8,0.18)' }}>
                {showFundBalances ? 'Sembunyikan' : 'Lihat'}
              </span>
            </button>
            {showFundBalances && kasSiap && (() => {
              const debts = displayFunds.filter(f => f.saldo < 0);
              const richFunds = displayFunds.filter(f => f.saldo > 0 && f.id !== 'SP' && !f.is_arisan).sort((a, b) => b.saldo - a.saldo);
              const mainBailout = richFunds[0];
              const sortedFunds = [...displayFunds].sort((a, b) => b.saldo - a.saldo);

              return sortedFunds.map((f, i) => {
                const fundPiutang = fin.piutangByFund?.[f.id] || 0;
                const fundCadangan = fin.cadanganByFund?.[f.id] || 0;
                const fundCanLend = f.bisa_dipinjam !== false && !f.id.startsWith('FUND-');
                const fundCapacity = fin.loanCapacityByFund?.[f.id] || 0;
                const fundTalanganKeluar = showTalangan ? (talangan.byFund[f.id]?.sisa || 0) : 0;
                const spUtangTalangan = showTalangan && f.id === 'SP' ? talangan.total : 0;
                const showFundDetail = fundPiutang > 0 || (fundCanLend && fundCadangan > 0) || fundTalanganKeluar > 0 || spUtangTalangan > 0;
                const displaySaldo = fundPiutang > 0 ? Math.max(0, (f.saldo || 0) - fundPiutang) : f.saldo;

                return (
                  <div key={f.id} style={{ display: 'flex', flexDirection: 'column', padding: '16px', background: i % 2 === 0 ? 'transparent' : 'rgba(248,250,252,0.8)', borderRadius: 16 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 14, flex: 1 }}>
                        <div style={{ width: 44, height: 44, borderRadius: 14, background: '#fff', boxShadow: '0 4px 10px rgba(15,23,42,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          {getFundIcon(f)}
                        </div>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: 13, fontWeight: 900, color: '#0f172a', letterSpacing: '0.5px' }}>
                            {f.nama.replace(/^Dana\s+/i, '').replace(/^Arisan:\s+/i, 'ARISAN ').toUpperCase()}
                          </div>
                          {showFundDetail && null}
                          {f.saldo < 0 && <div style={{ fontSize: 10, fontWeight: 700, color: '#e11d48' }}>HUTANG TALANGAN</div>}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: 14, fontWeight: 900, color: displaySaldo >= 0 ? '#0f172a' : '#e11d48', letterSpacing: '-0.3px' }}>
                          {fmtNum(displaySaldo)}
                        </div>
                      </div>
                    </div>

                    {showFundDetail && (
                      <div style={{ marginTop: 12, padding: '10px 12px', background: 'rgba(124, 58, 237, 0.08)', borderRadius: 10, border: '1px dashed rgba(124, 58, 237, 0.22)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontWeight: 700, color: '#475569', marginBottom: 4 }}>
                          <span>Saldo Buku</span>
                          <span>{fmt(f.saldo || 0)}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontWeight: 700, color: '#ef4444', marginBottom: 4 }}>
                          <span>Piutang</span>
                          <span>- {fmt(fundPiutang)}</span>
                        </div>
                        {fundCanLend && fundCadangan > 0 && (
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontWeight: 700, color: '#d97706', marginBottom: 4 }}>
                            <span>Cadangan</span>
                            <span>- {fmt(fundCadangan)}</span>
                          </div>
                        )}
                        {f.id === 'SP' && fin.reservasiJP > 0 && (
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontWeight: 700, color: '#0f766e', marginBottom: 4 }}>
                            <span>Reservasi simpanan JP</span>
                            <span>- {fmt(fin.reservasiJP)}</span>
                          </div>
                        )}
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontWeight: 900, color: '#5b21b6', marginBottom: 4 }}>
                          <span>Kas Efektif</span>
                          <span>{fmt(displaySaldo)}</span>
                        </div>
                        {fundCanLend && (
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontWeight: 900, color: '#059669' }}>
                            <span>Batas Pinjaman</span>
                            <span>{fmt(fundCapacity)}</span>
                          </div>
                        )}
                        {fundTalanganKeluar > 0 && (
                          <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px dashed rgba(2,132,199,0.3)', fontSize: 11, fontWeight: 700, color: '#0369a1' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                              <span>Ditalangkan ke SP</span>
                              <span>{fmt(fundTalanganKeluar)}</span>
                            </div>
                            <div style={{ fontSize: 10, fontWeight: 600, color: '#64748b' }}>Kembali otomatis dari angsuran. Saldo milik kas ini: {fmt((f.saldo || 0) + fundTalanganKeluar)}</div>
                          </div>
                        )}
                        {spUtangTalangan > 0 && (
                          <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px dashed rgba(2,132,199,0.3)', fontSize: 11, fontWeight: 700, color: '#0369a1' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                              <span>Utang talangan</span>
                              <span>{fmt(spUtangTalangan)}</span>
                            </div>
                            <div style={{ fontSize: 10, fontWeight: 600, color: '#64748b' }}>
                              {Object.values(talangan.byFund).map(item => `${(displayFunds.find(x => x.id === item.fund_id)?.nama) || item.fund_id} ${fmt(item.sisa)}`).join(' · ')}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {f.id === mainBailout?.id && debts.length > 0 && (
                      <div style={{ marginTop: 12, padding: '10px 12px', background: 'rgba(59, 130, 246, 0.1)', borderRadius: 10, border: '1px dashed rgba(59, 130, 246, 0.3)' }}>
                        <div style={{ fontSize: 10, fontWeight: 800, color: '#3b82f6', marginBottom: 4 }}>PENGGUNAAN DANA (PIUTANG):</div>
                        {debts.map(d => (
                          <div key={d.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontWeight: 600, color: '#1e40af' }}>
                            <span>Untuk {d.nama.replace(/^Dana\s+/i, '')}</span>
                            <span>{fmt(Math.abs(d.saldo))}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              });
            })()}
            {funds.length === 0 && <div className="empty">Belum ada dana terdaftar</div>}
          </div>

          {isAdmin && <TombolDataWarga />}

          {canSeeCommunityStats && (
            <div style={{ marginTop: 18 }}>
              <h2 style={{ fontSize: 18, fontWeight: 900, color: '#0f172a', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 10, letterSpacing: '-0.5px' }}>
                {dashboardIcons.statsTitle} Statistik {sebutan}
              </h2>
              <div
                style={{
                  background: 'rgba(255, 255, 255, 0.82)',
                  backdropFilter: 'blur(10px)',
                  WebkitBackdropFilter: 'blur(10px)',
                  border: '1px solid rgba(255,255,255,0.78)',
                  borderRadius: 22,
                  padding: 12,
                  boxShadow: '0 8px 32px rgba(15, 23, 42, 0.05)',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(118px, 1fr))',
                  gap: 8,
                }}
              >
                {communityStats.main.map(stat => (
                  <div
                    key={stat.label}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 9,
                      minHeight: 54,
                      padding: '9px 10px',
                      borderRadius: 14,
                      background: `${stat.color}0d`,
                      border: `1px solid ${stat.color}18`,
                    }}
                  >
                    <div style={{ transform: 'scale(.78)', transformOrigin: 'center', margin: -4, flexShrink: 0 }}>
                      {stat.icon}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 22, lineHeight: 1, fontWeight: 950, color: '#0f172a', letterSpacing: '-0.5px' }}>{kasSiap ? fmtNum(stat.value) : '…'}</div>
                      <div style={{ fontSize: 10, fontWeight: 900, color: stat.color, textTransform: 'uppercase', letterSpacing: '0.4px', marginTop: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {stat.label}
                      </div>
                      <div style={{ fontSize: 10, fontWeight: 600, color: '#94a3b8', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {stat.sub}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              {communityStats.kk.length > 0 && (
                <>
                  <div style={{ fontSize: 12, fontWeight: 800, color: '#64748b', margin: '14px 4px 8px' }}>Kartu Keluarga (KK)</div>
              <div
                style={{
                  background: 'rgba(255, 255, 255, 0.82)',
                  backdropFilter: 'blur(10px)',
                  WebkitBackdropFilter: 'blur(10px)',
                  border: '1px solid rgba(255,255,255,0.78)',
                  borderRadius: 22,
                  padding: 12,
                  boxShadow: '0 8px 32px rgba(15, 23, 42, 0.05)',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(118px, 1fr))',
                  gap: 8,
                }}
              >
                {communityStats.kk.map(stat => (
                  <div
                    key={stat.label}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 9,
                      minHeight: 54,
                      padding: '9px 10px',
                      borderRadius: 14,
                      background: `${stat.color}0d`,
                      border: `1px solid ${stat.color}18`,
                    }}
                  >
                    <div style={{ transform: 'scale(.78)', transformOrigin: 'center', margin: -4, flexShrink: 0 }}>
                      {stat.icon}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 22, lineHeight: 1, fontWeight: 950, color: '#0f172a', letterSpacing: '-0.5px' }}>{kasSiap ? fmtNum(stat.value) : '…'}</div>
                      <div style={{ fontSize: 10, fontWeight: 900, color: stat.color, textTransform: 'uppercase', letterSpacing: '0.4px', marginTop: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {stat.label}
                      </div>
                      <div style={{ fontSize: 10, fontWeight: 600, color: '#94a3b8', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {stat.sub}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Tunggakan Cicilan - KHUSUS ADMIN & BENDAHARA */}
        {(isAdmin || isBendahara) && spAktif && (tunggakan.countPenunggak > 0 || fin.activeLoans.length > 0) && (
          <div>
            <h2 style={{ fontSize: 18, fontWeight: 900, color: '#0f172a', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 10, letterSpacing: '-0.5px' }}>
              ⚠️ Tunggakan Cicilan
            </h2>
            <div className="card" style={{ padding: 8 }}>
              {tunggakan.countPenunggak === 0 ? (
                <div className="empty" style={{ padding: '24px 20px', color: '#15803d' }}>✓ Semua cicilan lancar</div>
              ) : (
                <>
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8, padding: '12px 16px', background: '#fff7ed', borderRadius: 12 }}>
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 800, color: '#c2410c', textTransform: 'uppercase' }}>Total Tunggakan</div>
                      <div style={{ fontSize: 20, fontWeight: 900, color: '#c2410c' }}>{fmt(tunggakan.totalNominal)}</div>
                    </div>
                    <div style={{ textAlign: 'right', fontSize: 12, color: '#9a3412', fontWeight: 700, alignSelf: 'center' }}>
                      {tunggakan.countPenunggak} penunggak · {tunggakan.countPinjaman} pinjaman
                      {tunggakan.countLewatAkhir > 0 && <div style={{ fontSize: 11 }}>{tunggakan.countLewatAkhir} lewat jatuh tempo akhir</div>}
                    </div>
                  </div>
                  {tunggakan.warga.slice(0, 5).map(row => (
                    <div key={row.warga_id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '14px 16px', borderBottom: '1px solid rgba(15,23,42,0.04)' }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 14, fontWeight: 800, color: '#0f172a', overflowWrap: 'anywhere' }}>{row.nama || '-'}</div>
                        <div style={{ fontSize: 12, fontWeight: 600, color: '#b91c1c', marginTop: 2 }}>Nunggak {row.kali}× · {row.hariTerlambat} hari</div>
                      </div>
                      <span style={{ fontSize: 14, fontWeight: 900, color: '#b91c1c', flexShrink: 0 }}>{fmt(row.nominal)}</span>
                    </div>
                  ))}
                  <div style={{ padding: '14px 16px', textAlign: 'center', fontSize: 13, fontWeight: 800, color: '#e11d48', cursor: 'pointer' }} onClick={() => navigate('/simpan-pinjam')}>
                    {tunggakan.warga.length > 5 ? `Lihat Semua (${tunggakan.warga.length}) →` : 'Buka Simpan Pinjam →'}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* Active Loans Summary */}
        {canSeeFinancialSummary && tampilkanPinjamanAktif && (
          <div>
            <h2 style={{ fontSize: 18, fontWeight: 900, color: '#0f172a', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 10, letterSpacing: '-0.5px' }}>
              {dashboardIcons.loanTitle} Pinjaman Aktif
            </h2>
            <div className="card" style={{ padding: 8 }}>
              {fin.activeLoans.length === 0 ? (
                <div className="empty" style={{ padding: '60px 20px' }}>Tidak ada pinjaman aktif saat ini</div>
              ) : (
                <>
                  {fin.activeLoans.slice(0, 5).map(l => (
                    <div key={l.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px', borderBottom: '1px solid rgba(15,23,42,0.04)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                        <div style={{ width: 40, height: 40, borderRadius: '50%', background: '#e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, fontWeight: 900, color: '#475569', flexShrink: 0 }}>
                          {l.nama_peminjam.charAt(0)}
                        </div>
                        <div>
                          <div style={{ fontSize: 14, fontWeight: 800, color: '#0f172a' }}>{l.nama_peminjam}</div>
                          <div style={{ fontSize: 12, fontWeight: 600, color: '#64748b', marginTop: 2 }}>Sisa: <span style={{ color: '#0f172a' }}>{fmtNum(l.sisa)}</span></div>
                        </div>
                      </div>
                      <span className={`pill pill-${l.status === 'TERLAMBAT' ? 'red' : 'blue'}`}>{l.status}</span>
                    </div>
                  ))}
                  {fin.activeLoans.length > 5 && (
                    <div style={{ padding: '16px', textAlign: 'center', fontSize: 13, fontWeight: 800, color: '#e11d48', cursor: 'pointer', transition: 'all 0.3s' }} onClick={() => navigate('/pinjaman')}>
                      Lihat Semua ({fin.activeLoans.length}) →
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
