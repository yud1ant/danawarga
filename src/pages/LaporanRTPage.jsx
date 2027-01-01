import { useMemo, useState } from 'react';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import { fmt, fmtDate, fmtMonth, fmtNum } from '../utils';
import KembaliTutup from '../components/KembaliTutup';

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
  totalKas: <DashIcon bg="rgba(59, 130, 246, 0.10)" color="#2563eb"><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H19v14H6.5A2.5 2.5 0 0 1 4 16.5z" /><path d="M19 9h-4.5a2.5 2.5 0 0 0 0 5H19" /><circle cx="14.5" cy="11.5" r=".75" fill="currentColor" stroke="none" /></DashIcon>,
  tersedia: <DashIcon bg="rgba(16, 185, 129, 0.10)" color="#10b981"><path d="M12 16V6" /><path d="M8.5 9.5L12 6l3.5 3.5" /><path d="M5 18.5h14" /></DashIcon>,
  piutang: <DashIcon bg="rgba(239, 68, 68, 0.10)" color="#ef4444"><path d="M8 3h6l4 4v14H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" /><path d="M14 3v4h4" /><path d="M9 13h6" /></DashIcon>,
  cadangan: <DashIcon bg="rgba(245, 158, 11, 0.10)" color="#f59e0b"><path d="M12 3l7 3v5c0 4.5-2.7 7.7-7 10-4.3-2.3-7-5.5-7-10V6l7-3z" /></DashIcon>,
  lightbulb: <DashIcon size={22} bg="#fef3c7" color="#f59e0b"><path d="M9 18h6" /><path d="M10 22h4" /><path d="M8 14a6 6 0 1 1 8 0c-.8.8-1.4 1.8-1.7 3H9.7c-.3-1.2-.9-2.2-1.7-3z" /></DashIcon>,
  walletTitle: <DashIcon size={18} bg="#fee2e2" color="#dc2626"><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H19v14H6.5A2.5 2.5 0 0 1 4 16.5z" /><path d="M19 9h-4.5a2.5 2.5 0 0 0 0 5H19" /></DashIcon>,
  expenseTitle: <DashIcon size={18} bg="#ffedd5" color="#ea580c"><path d="M5 6h14" /><path d="M5 12h14" /><path d="M5 18h9" /><path d="M17 16l2 2 3-4" /></DashIcon>,
};

function getFundIcon(fund) {
  if (fund.id === 'SP') return <DashIcon size={18} bg="#f3e8ff" color="#7c3aed"><path d="M5 8h14v11H5z" /><path d="M8 8V6h8v2" /><path d="M9 12h6" /></DashIcon>;
  if (fund.id.includes('IURAN')) return <DashIcon size={18} bg="#fff7ed" color="#ea580c"><path d="M9 7h10M9 12h10M9 17h10" /><path d="M4.5 7l1.5 1.5L8 6.5" /><path d="M4.5 12l1.5 1.5L8 11.5" /><path d="M4.5 17l1.5 1.5L8 16.5" /></DashIcon>;
  return <DashIcon size={18} bg="#fef3c7" color="#d97706"><ellipse cx="12" cy="7" rx="6" ry="2.5" /><path d="M6 7v6c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5V7" /><path d="M6 11.5c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5" /></DashIcon>;
}

function getStatIcon(label) {
  if (label === 'Tercatat') return dashboardIcons.totalKas;
  if (label === 'Tersedia') return dashboardIcons.tersedia;
  if (label === 'Piutang') return dashboardIcons.piutang;
  if (label === 'Cadangan') return dashboardIcons.cadangan;
  return null;
}

const getExpenseTxnDate = (txn = {}) => String(txn.tanggal || txn.tgl || txn.date || txn.created_at || '');
const isCommunityExpense = (txn = {}) => {
  const ket = String(txn.keterangan || txn.ket || '');
  const isLoanDisbursement = /pencairan\s+pinjaman/i.test(ket);
  const isArisan = Boolean(txn.arisan_id || txn.metadata?.arisan || String(txn.dana || '').startsWith('FUND-AR'));
  return txn.jenis_txn === 'PENGELUARAN' && txn.dana !== 'SAWERAN' && !isLoanDisbursement && !isArisan;
};

export default function LaporanRTPage() {
  const { funds, txns, settings, getFin } = useAppStore(useShallow(s => ({ funds: s.funds, txns: s.txns, settings: s.settings, getFin: s.getFin, loans: s.loans, withdrawals: s.withdrawals, arisans: s.arisans })));
  const fin = getFin();
  const displayFunds = fin.funds || funds;
  const spAktif = settings?.sp_aktif !== false;
  const punyaPinjamanBerjalan = fin.totalPiutang > 0 || fin.activeLoans.length > 0;
  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const [selectedExpenseMonth, setSelectedExpenseMonth] = useState(currentMonth);
  const expenseMonthOptions = useMemo(() => {
    const months = new Set([currentMonth]);
    (txns || []).forEach(txn => {
      const month = getExpenseTxnDate(txn).slice(0, 7);
      if (isCommunityExpense(txn) && /^\d{4}-\d{2}$/.test(month)) months.add(month);
    });
    return Array.from(months).sort((a, b) => b.localeCompare(a));
  }, [txns, currentMonth]);
  const monthlyExpenses = useMemo(() => (
    (txns || [])
      .filter(t => isCommunityExpense(t) && getExpenseTxnDate(t).startsWith(selectedExpenseMonth))
      .sort((a, b) => String(b.tanggal || b.tgl || b.created_at || '').localeCompare(String(a.tanggal || a.tgl || a.created_at || '')))
  ), [txns, selectedExpenseMonth]);
  const monthlyExpenseTotal = monthlyExpenses.reduce((sum, t) => sum + Number(t.jumlah || 0), 0);

  const statCards = [
    { label: 'Tercatat', value: fmtNum(fin.totalKas), color: '#3b82f6', icon: '💰', bg: 'rgba(59, 130, 246, 0.05)', sub: 'Semua dana' },
    ...(spAktif ? [
      { label: 'Tersedia', value: fmtNum(Math.max(0, fin.danaArsedia)), color: '#10b981', icon: '🔓', bg: 'rgba(16, 185, 129, 0.05)', sub: 'Bisa dipinjam' },
      { label: 'Piutang', value: fmtNum(fin.totalPiutang), color: '#ef4444', icon: '📝', bg: 'rgba(239, 68, 68, 0.05)', sub: fin.jumlahPeminjam + ' peminjam' },
      { label: 'Cadangan', value: fmtNum(fin.cadangan), color: '#f59e0b', icon: '🛡️', bg: 'rgba(245, 158, 11, 0.05)', sub: 'Total cadangan' },
    ] : punyaPinjamanBerjalan ? [
      { label: 'Piutang', value: fmtNum(fin.totalPiutang), color: '#ef4444', icon: '📝', bg: 'rgba(239, 68, 68, 0.05)', sub: fin.jumlahPeminjam + ' peminjam' },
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
  const [showMonthlyExpenses, setShowMonthlyExpenses] = useState(false);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      
      {/* ── Stat Grid ── */}
      <div>
        <h2 style={{ fontSize: 18, fontWeight: 900, color: '#0f172a', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 10, letterSpacing: '-0.5px' }}>
          {dashboardIcons.titleChart} Ringkasan Keuangan
        </h2>
        <div className="stat-grid" style={{ display: 'grid', gridTemplateColumns: statCards.length === 1 ? '1fr' : 'repeat(2, 1fr)', gap: 16 }}>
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
              
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10, position: 'relative', zIndex: 2 }}>
                <div style={{ width: 32, height: 32, borderRadius: 10, background: s.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16 }}>
                  {getStatIcon(s.label)}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <div style={{ fontSize: 10, fontWeight: 900, color: s.color, textTransform: 'uppercase', letterSpacing: '0.5px', background: s.bg, padding: '4px 8px', borderRadius: 8 }}>
                    {s.label}
                  </div>
                  <button 
                    onClick={() => setShowInfo(s.label)}
                    style={{ width: 22, height: 22, borderRadius: '50%', background: '#f1f5f9', border: '1px solid #cbd5e1', color: '#64748b', fontSize: 11, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', fontWeight: 900 }}
                    title="Klik untuk info"
                  >
                    ?
                  </button>
                </div>
              </div>
              <div style={{ fontSize: 20, fontWeight: 950, color: '#0f172a', letterSpacing: '-0.5px' }}>{s.value}</div>
              <div style={{ fontSize: 10, fontWeight: 600, color: '#94a3b8', marginTop: 4 }}>{s.sub}</div>
            </div>
          ))}
        </div>

        {/* Info Modal */}
        {showInfo && showInfo !== 'FUND_BALANCES' && (
          <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(4px)', zIndex: 1050, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
            <KembaliTutup onTutup={() => setShowInfo(null)} />
            <div style={{ background: '#fff', borderRadius: 24, padding: 24, width: '100%', maxWidth: 360, boxShadow: '0 20px 40px rgba(0,0,0,0.2)', position: 'relative' }}>
              <button onClick={() => setShowInfo(null)} style={{ position: 'absolute', top: 16, right: 16, width: 30, height: 30, borderRadius: '50%', background: '#f1f5f9', border: 'none', color: '#64748b', fontSize: 16, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✕</button>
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
        
        {/* ── Saldo Per Dana (Dompet) ── */}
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
                  {displayFunds.length} kas tersedia
                </div>
              </div>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#7c2d12', fontSize: 11, fontWeight: 900, background: '#facc15', border: '1px solid #eab308', borderRadius: 999, padding: '7px 10px', whiteSpace: 'nowrap', boxShadow: '0 6px 14px rgba(234,179,8,0.18)' }}>
                {showFundBalances ? 'Sembunyikan' : 'Lihat'}
              </span>
            </button>
            {showFundBalances && (() => {
              const debts = displayFunds.filter(f => f.saldo < 0);
              const richFunds = displayFunds.filter(f => f.saldo > 0 && f.id !== 'SP' && !f.is_arisan).sort((a, b) => b.saldo - a.saldo);
              const mainBailout = richFunds[0];
              const sortedFunds = [...displayFunds].sort((a, b) => b.saldo - a.saldo);

              return sortedFunds.map((f, i) => {
                const fundPiutang = fin.piutangByFund?.[f.id] || 0;
                const fundCadangan = fin.cadanganByFund?.[f.id] || 0;
                const fundCanLend = f.bisa_dipinjam !== false && !f.id.startsWith('FUND-');
                const fundCapacity = fin.loanCapacityByFund?.[f.id] || 0;
                const showFundDetail = fundPiutang > 0 || (fundCanLend && fundCadangan > 0);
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
        </div>

        {/* Pengeluaran bulanan */}
        <div style={{ gridColumn: '1 / -1' }}>
          <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <h2 style={{ fontSize: 18, fontWeight: 900, color: '#0f172a', margin: 0, display: 'flex', alignItems: 'center', gap: 10, letterSpacing: '-0.5px' }}>
              {dashboardIcons.expenseTitle} Pengeluaran Bulanan
            </h2>
            <select
              aria-label="Pilih bulan pengeluaran"
              value={selectedExpenseMonth}
              onChange={event => setSelectedExpenseMonth(event.target.value)}
              style={{ minWidth: 126, height: 38, padding: '7px 32px 7px 12px', border: '1px solid #fed7aa', borderRadius: 8, background: '#fff7ed', color: '#9a3412', fontSize: 12, fontWeight: 900, cursor: 'pointer' }}
            >
              {expenseMonthOptions.map(month => <option key={month} value={month}>{fmtMonth(month)}</option>)}
            </select>
          </div>
          <div className="card" style={{ padding: 8 }}>
            <button
              type="button"
              onClick={() => setShowMonthlyExpenses(prev => !prev)}
              style={{
                width: '100%',
                border: 'none',
                background: 'linear-gradient(135deg, #fff7ed 0%, #ffffff 58%, #fff1f2 100%)',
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
                  {fmtMonth(selectedExpenseMonth)} · {monthlyExpenses.length} transaksi
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
                <span style={{ fontSize: 14, fontWeight: 950, color: '#ea580c', whiteSpace: 'nowrap' }}>
                  {fmt(monthlyExpenseTotal)}
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', color: '#7c2d12', fontSize: 11, fontWeight: 900, background: '#facc15', border: '1px solid #eab308', borderRadius: 999, padding: '7px 10px', whiteSpace: 'nowrap', boxShadow: '0 6px 14px rgba(234,179,8,0.18)' }}>
                  {showMonthlyExpenses ? 'Sembunyikan' : 'Lihat'}
                </span>
              </div>
            </button>

            {showMonthlyExpenses && (
              <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column' }}>
                {monthlyExpenses.length === 0 ? (
                  <div style={{ padding: '22px 14px', textAlign: 'center', color: '#94a3b8', fontSize: 12, fontWeight: 700 }}>
                    Belum ada pengeluaran pada {fmtMonth(selectedExpenseMonth)}.
                  </div>
                ) : monthlyExpenses.map((item, idx) => {
                  const txnDate = String(item.tanggal || item.tgl || item.date || item.created_at || '').slice(0, 10);
                  const sourceFundName = funds.find(fund => fund.id === item.dana)?.nama || item.dana || 'Tidak tercatat';
                  return (
                    <div
                      key={item.id || `${txnDate}-${idx}`}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: 12,
                        padding: '13px 12px',
                        borderTop: idx === 0 ? 'none' : '1px solid #f1f5f9',
                      }}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: 13, fontWeight: 900, color: '#0f172a', lineHeight: 1.35 }}>
                          {item.keterangan || item.ket || 'Pengeluaran'}
                        </div>
                        <div style={{ fontSize: 11, color: '#64748b', fontWeight: 700, marginTop: 3, overflowWrap: 'anywhere' }}>
                          Sumber dana: {sourceFundName}
                        </div>
                        <div style={{ fontSize: 11, color: '#64748b', fontWeight: 700, marginTop: 3 }}>
                          {fmtDate(txnDate)}
                        </div>
                      </div>
                      <div style={{ fontSize: 13, fontWeight: 950, color: '#ea580c', whiteSpace: 'nowrap' }}>
                        {fmt(item.jumlah)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
