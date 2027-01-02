import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import useAuthStore from '../store/authStore';
import { fmt, fmtDate, fmtMonth, genMonths, getBulanAwalTagihan, isIuranMonthBilled, resolveIuranNominal, stripBatchMarker } from '../utils';
import { DEFAULT_JENIS_IURAN } from '../constants';
import CustomSelect from '../components/CustomSelect';
import InfoPrivat from '../components/InfoPrivat';
import StatusLaporan from '../components/StatusLaporan';
import { iuranMenunggu, kunciIuran } from '../lib/laporanSaya';

export default function IuranWargaPage() {
  const { txns, settings, wargaList, familyGroups, transferReports } = useAppStore(useShallow(s => ({ transferReports: s.transferReports, txns: s.txns, settings: s.settings, wargaList: s.wargaList, familyGroups: s.familyGroups })));
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const wargaData = wargaList?.find(w => (
    w.id === user?.warga_id
    || w.id === user?.id
    || (user?.account_id && w.account_id === user.account_id)
  ));
  const wargaId = wargaData?.id || user?.warga_id || user?.id;
  const ji = settings?.jenis_iuran || DEFAULT_JENIS_IURAN;
  const myFamily = (familyGroups || []).find(f =>
    f.admin_id === wargaId || (f.anggota || []).some(a => a.id === wargaId)
  );
  const isKepalaKeluarga = myFamily?.admin_id === wargaId;
  const kepalaKeluarga = myFamily ? wargaList.find(w => w.id === myFamily.admin_id) : null;
  const familyMembers = useMemo(() => (
    myFamily ? (myFamily.anggota || []).map(a => wargaList.find(w => w.id === a.id)).filter(Boolean) : []
  ), [myFamily, wargaList]);

  const currentYear = new Date().getFullYear();
  const bulanAwal = getBulanAwalTagihan(settings, [wargaData, ...familyMembers]);
  const startYear = parseInt(bulanAwal.split('-')[0]) || currentYear;
  const yearOptions = [];
  for (let y = currentYear; y >= Math.min(startYear, currentYear); y--) yearOptions.push(y);
  const [tahun, setTahun] = useState(currentYear);
  const [showMonthlyStatus, setShowMonthlyStatus] = useState(false);
  const [expandedMonths, setExpandedMonths] = useState({});

  const allMonths = genMonths(bulanAwal);
  const monthsInYear = useMemo(() => {
    return allMonths.filter(m => m.startsWith(String(tahun)));
  }, [allMonths, tahun]);

  const iuranStats = useMemo(() => {
    if (!wargaData) return [];

    const targets = isKepalaKeluarga
      ? [
          { warga: wargaData, scope: 'kepala' },
          ...familyMembers.filter(m => m.id !== wargaId).map(m => ({ warga: m, scope: 'anggota' }))
        ]
      : [{ warga: wargaData, scope: 'self' }];

    return targets.flatMap(({ warga, scope }) => {
      return ji.map(j => {
        const appliesToKk = j?.berlaku_kk !== false;
        const appliesToAnggota = j?.berlaku_anggota === true;

        if (scope === 'kepala' && !appliesToKk) return null;
        if (scope === 'anggota' && !appliesToAnggota) return null;
        if (scope === 'self' && myFamily && !isKepalaKeluarga) return null;

        const aktif = warga?.iuran?.[j.id]?.aktif !== false;
        const nominal = resolveIuranNominal(warga, j);
        const myTxns = txns.filter(t => t.jenis_txn === 'IURAN' && t.dana === j.fund_id && t.warga_id === warga.id);
        const myTxnsYear = myTxns.filter(t => t.bulan?.startsWith(String(tahun)));
        const paid = new Set(myTxns.map(t => t.bulan).filter(Boolean));
        // Bulan sebelum warga mulai ditagih tidak dihitung belum bayar.
        const ditagih = m => isIuranMonthBilled(warga, settings, m, j);
        const belum = aktif ? monthsInYear.filter(m => ditagih(m) && !paid.has(m)).length : 0;

        return {
          ...j,
          key: `${warga.id}__${j.id}`,
          aktif,
          scope,
          target_warga_id: warga.id,
          target_nama: warga.nama,
          nominal,
          myTxns,
          myTxnsYear,
          paid,
          ditagih,
          totalBayar: myTxnsYear.reduce((s, t) => s + t.jumlah, 0),
          belum
        };
      }).filter(Boolean);
    });
  }, [ji, wargaData, txns, wargaId, tahun, monthsInYear, myFamily, isKepalaKeluarga, familyMembers, settings]);

  const menunggu = useMemo(() => iuranMenunggu({ transferReports, txns }), [transferReports, txns]);
  const aktifStats = iuranStats.filter(s => s.aktif && s.nominal > 0);
  const visibleStats = iuranStats.filter(s => (
    (s.aktif && s.nominal > 0) || s.myTxnsYear.length > 0
  ));
  const showPayButton = aktifStats.length > 0;

  const myDonations = useMemo(() => (txns || [])
    .filter(txn => txn?.jenis === 'MASUK'
      && (txn?.warga_id === wargaId || txn?.metadata?.target_warga_id === wargaId)
      && (
        txn?.metadata?.kontribusi?.jenis === 'DONASI'
        || (txn?.jenis_txn === 'LAIN_LAIN' && txn?.dana === 'DONASI')
      ))
    .sort((a, b) => String(b.tanggal || '').localeCompare(String(a.tanggal || ''))), [txns, wargaId]);
  const totalDonations = myDonations.reduce((total, txn) => total + Number(txn.jumlah || 0), 0);
  const totalDonationsYear = myDonations
    .filter(txn => String(txn.tanggal || '').startsWith(String(tahun)))
    .reduce((total, txn) => total + Number(txn.jumlah || 0), 0);

  const isArisanStat = (item) => item?.is_arisan === true || String(item?.fund_id || item?.id || '').startsWith('FUND-');
  const totalBayarTahun = visibleStats
    .filter(i => !isArisanStat(i))
    .reduce((s, i) => s + i.totalBayar, 0);
  const totalKontribusiTahun = totalBayarTahun + totalDonationsYear;

  const toggleMonth = (month) => {
    setExpandedMonths(prev => ({ ...prev, [month]: !prev[month] }));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <InfoPrivat halaman="iuran" />
      <StatusLaporan />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, alignItems: 'center', marginBottom: 4 }}>
        <div style={{ marginBottom: -20 }}>
          <CustomSelect
            options={yearOptions.map(y => ({ id: y, nama: String(y) }))}
            value={tahun}
            onChange={val => setTahun(+val)}
            placeholder="Tahun"
          />
        </div>

        {showPayButton && (
          <button
            className="btn-success"
            onClick={() => navigate('/transaksi', { state: { openWizard: true } })}
            style={{ padding: '14px 10px', borderRadius: 16, fontSize: 14, fontWeight: 800, background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', border: 'none', boxShadow: '0 4px 12px rgba(16,185,129,0.2)', width: '100%' }}
          >
            Bayar
          </button>
        )}
      </div>

      {visibleStats.length > 0 && (
        <div className="card" style={{
          background: 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)',
          border: '1px solid #bbf7d0',
          padding: '12px 16px',
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          position: 'relative',
          overflow: 'hidden',
        }}>
          <div style={{ flex: 1, textAlign: 'left' }}>
            {totalKontribusiTahun > 0 ? <>
            <p style={{ fontSize: 12, color: '#15803d', lineHeight: 1.4, margin: 0, fontWeight: 700 }}>
              Terima kasih Anda telah berkontribusi ke <b>DANAWARGA {settings?.nama_komunitas}</b> sebesar:
            </p>
            <div style={{ fontSize: 18, fontWeight: 900, color: '#166534', margin: '2px 0' }}>
              {fmt(totalKontribusiTahun)}
            </div>
            <p style={{ fontSize: 10, color: '#166534', opacity: 0.8, fontWeight: 600, margin: 0 }}>
              Iuran: {fmt(totalBayarTahun)} · Donasi: {fmt(totalDonationsYear)} · Tahun {tahun}. Tidak termasuk arisan.
            </p>
            <p style={{ fontSize: 10, color: '#15803d', fontStyle: 'italic', marginTop: 4, fontWeight: 500 }}>
              "Semoga bermanfaat bagi kita semua. Amin."
            </p>
            </> : (
              <p style={{ fontSize: 13, color: '#15803d', lineHeight: 1.4, margin: 0, fontWeight: 700 }}>
                Belum ada pembayaran tercatat untuk tahun {tahun}.
              </p>
            )}
          </div>
        </div>
      )}

      {myDonations.length > 0 && (
        <div className="card" style={{ background: 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)', border: '1px solid #bfdbfe', padding: '14px 16px' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 12, fontWeight: 900, color: '#1d4ed8', textTransform: 'uppercase', letterSpacing: '0.7px' }}>Donasi Saya</div>
              <div style={{ fontSize: 22, fontWeight: 900, color: '#1e3a8a', marginTop: 4 }}>{fmt(totalDonations)}</div>
              <div style={{ fontSize: 11, color: '#1e40af', fontWeight: 700, marginTop: 3 }}>{myDonations.length} kali kontribusi</div>
            </div>
            <span aria-hidden="true" style={{ fontSize: 24 }}>♡</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 12 }}>
            {myDonations.map(txn => (
              <div key={txn.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '8px 10px', borderRadius: 9, background: 'rgba(255,255,255,0.7)' }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 11, color: '#1e3a8a', fontWeight: 700, overflowWrap: 'anywhere' }}>{fmtDate(txn.tanggal)} · {stripBatchMarker(txn.keterangan) || 'Donasi'}</div>
                </div>
                <span style={{ flexShrink: 0, fontSize: 11, fontWeight: 800, color: '#1d4ed8' }}>{fmt(txn.jumlah)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        {visibleStats.map((s, idx) => {
          const pairs = [
            ['#3b82f6', '#8b5cf6'], ['#10b981', '#3b82f6'],
            ['#f43f5e', '#fb923c'], ['#f59e0b', '#ef4444'],
          ];
          const [c1, c2] = s.warna ? [s.warna, s.warna] : pairs[idx % pairs.length];
          const monthsPaidCount = monthsInYear.filter(m => s.paid.has(m)).length;

          return (
            <div key={s.key} className="card" style={{
              background: `linear-gradient(135deg, ${c1}15 0%, ${c2 === c1 ? c1 : c2}25 100%)`,
              border: `1px solid ${c1}20`,
              padding: '16px 12px',
              borderRadius: 20,
              position: 'relative',
              overflow: 'hidden',
            }}>
              <div style={{ position: 'absolute', top: -10, right: -10, width: 50, height: 50, background: c1, opacity: 0.1, borderRadius: '50%', filter: 'blur(20px)' }} />
              <div style={{ position: 'relative', zIndex: 1 }}>
                <div style={{ fontSize: 9, fontWeight: 900, color: c1, textTransform: 'uppercase', letterSpacing: '1px' }}>{s.nama}</div>
                {s.scope !== 'kepala' && (
                  <div style={{ fontSize: 10, color: '#64748b', fontWeight: 700, marginTop: 4 }}>
                    {s.scope === 'anggota' ? s.target_nama : 'Akun Saya'}
                  </div>
                )}
                <div style={{ fontSize: 18, fontWeight: 900, color: '#0f172a', marginTop: 6, letterSpacing: '-0.5px' }}>{fmt(s.totalBayar)}</div>
                <div style={{ fontSize: 10, fontWeight: 700, color: c1, marginTop: 4, opacity: 0.9 }}>
                  {monthsPaidCount} bulan sudah dibayar
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {visibleStats.length === 0 && (
        <div className="card" style={{ padding: '34px 22px', textAlign: 'center', background: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)', border: '1px solid #e2e8f0' }}>
          <div style={{
            width: 58,
            height: 58,
            borderRadius: 18,
            background: '#eff6ff',
            color: '#2563eb',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 16px',
            fontSize: 28,
            boxShadow: '0 12px 24px rgba(37, 99, 235, 0.10)',
          }}>
            📋
          </div>
          <div style={{ fontSize: 17, fontWeight: 900, color: '#0f172a', marginBottom: 8 }}>
            Belum ada iuran yang wajib Anda bayar
          </div>
          <p style={{ fontSize: 13, color: '#64748b', lineHeight: 1.65, maxWidth: 430, margin: '0 auto' }}>
            {myFamily && !isKepalaKeluarga
              ? `Kewajiban iuran keluarga Anda kemungkinan ditagihkan lewat akun ${kepalaKeluarga?.nama || 'kepala keluarga'}, atau admin belum menetapkan jenis iuran untuk akun Anda.`
              : 'Kemungkinan akun Anda tidak memiliki kewajiban iuran, atau admin belum menetapkan jenis iuran untuk akun Anda.'}
          </p>
          <div style={{ marginTop: 18, padding: '12px 14px', borderRadius: 14, background: '#fff7ed', border: '1px solid #fed7aa', color: '#9a3412', fontSize: 12, lineHeight: 1.55, fontWeight: 700 }}>
            Jika Anda merasa wajib membayar iuran, atau ingin ikut berkontribusi, silakan hubungi admin/pengurus komunitas.
          </div>
        </div>
      )}

      {visibleStats.length > 0 && (
        <div className="card">
          <div className="sec-title" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: showMonthlyStatus ? 6 : 0 }}>
            <span>Status Iuran {tahun}</span>
            <button
              type="button"
              onClick={() => setShowMonthlyStatus(prev => !prev)}
              aria-expanded={showMonthlyStatus}
              style={{
                width: 34,
                height: 34,
                borderRadius: 12,
                border: '1px solid #fee2e2',
                background: '#fff',
                color: '#dc2626',
                fontSize: 20,
                fontWeight: 900,
                lineHeight: 1,
                boxShadow: '0 8px 18px rgba(220, 38, 38, 0.12)',
                cursor: 'pointer',
              }}
              title={showMonthlyStatus ? 'Sembunyikan detail iuran' : 'Tampilkan detail iuran'}
            >
              {showMonthlyStatus ? '^' : 'v'}
            </button>
          </div>
          {!showMonthlyStatus ? null : monthsInYear.length === 0 ? (
            <div className="empty">Tidak ada data iuran untuk tahun {tahun}</div>
          ) : (
            monthsInYear.map(m => {
              const applicableStats = iuranStats.filter(s => (
                (s.aktif && s.nominal > 0 && s.ditagih(m)) || s.paid.has(m)
              ));
              const paidStats = applicableStats.filter(s => s.paid.has(m));
              const unpaidStats = aktifStats.filter(s => s.ditagih(m) && !s.paid.has(m));
              const hasApplicableStats = applicableStats.length > 0;
              const isComplete = hasApplicableStats && unpaidStats.length === 0;
              const diperiksa = s => menunggu.has(kunciIuran(s.target_warga_id, s.fund_id, m));
              const belumCount = unpaidStats.filter(s => !diperiksa(s)).length;
              // Semua sisanya sedang diperiksa pengurus: jangan ditulis belum bayar.
              const hanyaMenunggu = unpaidStats.length > 0 && belumCount === 0;
              const isExpanded = !!expandedMonths[m];

              return (
                <div key={m} className="list-item" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <button
                    type="button"
                    onClick={() => toggleMonth(m)}
                    style={{ width: '100%', border: 'none', background: 'transparent', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, textAlign: 'left', cursor: 'pointer' }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 14, fontWeight: 800, color: '#0f172a' }}>{fmtMonth(m)}</div>
                      <div style={{ fontSize: 11, fontWeight: 700, color: isComplete ? '#15803d' : hanyaMenunggu ? '#1d4ed8' : '#dc2626', marginTop: 3 }}>
                        {hasApplicableStats ? `${paidStats.length}/${applicableStats.length} lunas` : 'Tidak ada tagihan'}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                      <span style={{ fontSize: 11, fontWeight: 800, color: isComplete ? '#15803d' : hanyaMenunggu ? '#1d4ed8' : '#b91c1c', background: isComplete ? '#dcfce7' : hanyaMenunggu ? '#dbeafe' : '#fee2e2', border: `1px solid ${isComplete ? '#bbf7d0' : hanyaMenunggu ? '#bfdbfe' : '#fecaca'}`, borderRadius: 999, padding: '5px 9px', whiteSpace: 'nowrap' }}>
                        {!hasApplicableStats ? 'Tidak ditagih' : isComplete ? 'Lunas' : hanyaMenunggu ? 'Diperiksa' : `${belumCount} belum`}
                      </span>
                      <span style={{ color: '#94a3b8', fontSize: 16, lineHeight: 1 }}>{isExpanded ? '^' : 'v'}</span>
                    </div>
                  </button>

                  {unpaidStats.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {unpaidStats.map(s => (
                        <span key={s.key} style={{ fontSize: 11, color: diperiksa(s) ? '#1d4ed8' : '#b91c1c', background: diperiksa(s) ? '#eff6ff' : '#fef2f2', border: `1px solid ${diperiksa(s) ? '#bfdbfe' : '#fecaca'}`, borderRadius: 999, padding: '5px 8px', fontWeight: 800, maxWidth: '100%', overflowWrap: 'anywhere' }}>
                          {s.nama.replace('Iuran ', '')}{diperiksa(s) ? ' · diperiksa' : ''}
                        </span>
                      ))}
                    </div>
                  )}

                  {isExpanded && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {paidStats.length > 0 ? paidStats.map(s => {
                        const t = s.myTxns.find(tx => tx.bulan === m);
                        return t ? (
                          <div key={s.key} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, background: '#f0fdf4', borderRadius: 10, padding: '8px 10px' }}>
                            <span style={{ fontSize: 11, color: '#15803d', lineHeight: 1.45 }}>
                              {s.nama}{s.scope === 'anggota' ? ` - ${s.target_nama}` : ''} - {fmtDate(t.tanggal)}{t.keterangan?.includes('[Transfer]') ? ' - Transfer' : ''}
                            </span>
                            <span style={{ fontSize: 11, fontWeight: 700, color: '#15803d' }}>{fmt(t.jumlah)}</span>
                          </div>
                        ) : null;
                      }) : (
                        <div style={{ background: '#f8fafc', borderRadius: 10, padding: '8px 10px', fontSize: 11, fontWeight: 700, color: '#64748b' }}>
                          {hanyaMenunggu ? 'Bukti sudah dikirim, menunggu diperiksa pengurus.' : 'Belum ada pembayaran tercatat untuk bulan ini.'}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
