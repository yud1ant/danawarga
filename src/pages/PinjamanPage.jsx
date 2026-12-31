import { useEffect, useState } from 'react';
import { useOutletContext, useNavigate } from 'react-router-dom';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import useAuthStore from '../store/authStore';
import { fmt, fmtDate, isLoanAdminFeePaid, todayStr } from '../utils';
import KartuPinjamanModal, { KartuPinjamanContent, TunggakanBadge } from '../components/KartuPinjaman';
import { getRingkasanTunggakan, getTanggalTampilPinjaman, getTunggakan } from '../lib/tunggakanPinjaman';
import { getKartuPinjaman, getRekapPinjamanPerWarga } from '../lib/kartuPinjaman';
import { getSaldoTabunganGabungan } from '../lib/bukuTabungan';
import { KunciBadge, KunciPinjamanPopup } from '../components/KunciPinjaman';
import { getStatusKunci, getWargaTerkunci } from '../lib/kunciPinjaman';
import { bungaJatuhTempo, sisaBunga } from '../lib/bungaPinjaman';
import { readOnboardingFlags, writeOnboardingFlags } from '../lib/onboardingFlags';
import { SpLamaSheet } from '../components/OnboardingCard';

const PILL_CLS = {
  PENDING: 'pill pill-yellow', MENUNGGU_BENDAHARA: 'pill pill-blue',
  DISETUJUI: 'pill pill-blue', AKTIF: 'pill pill-green',
  TERLAMBAT: 'pill pill-red', LUNAS: 'pill pill-gray', DITOLAK: 'pill pill-gray',
};

const BLOCKING_LOAN_STATUSES = ['PENDING', 'MENUNGGU_BENDAHARA', 'DISETUJUI', 'AKTIF', 'TERLAMBAT'];
const PAGE_SIZE = 10;

export default function PinjamanPage() {
  const { loans, payments, setModal, settings, transferReports, txns, familyGroups,
    activeCommunityId, communities, muatPinjamanBilaPerlu, loanUnlocks, bukaKunciPinjaman } = useAppStore(useShallow(s => ({ loans: s.loans, payments: s.payments, setModal: s.setModal, settings: s.settings, transferReports: s.transferReports, txns: s.txns, familyGroups: s.familyGroups, activeCommunityId: s.activeCommunityId, communities: s.communities, muatPinjamanBilaPerlu: s.muatPinjamanBilaPerlu, loanUnlocks: s.loanUnlocks, bukaKunciPinjaman: s.bukaKunciPinjaman })));
  const { user } = useAuthStore();
  const { isAdmin, isBendahara, isWarga } = useOutletContext() || {};
  const navigate = useNavigate();
  // Yang memindahkan simpan pinjam lewat kartu "Mulai di sini" kembali ke lembar yang sama, supaya uangnya ikut dihitung ulang.
  const pindahBuku = readOnboardingFlags(activeCommunityId).sp === 'lama';
  const bukaCatatanLama = () => setModal(pindahBuku
    ? { type: 'onboarding_sp_lama', data: { navigate }, content: <SpLamaSheet onDone={patch => writeOnboardingFlags(activeCommunityId, patch)} /> }
    : { type: 'pinjaman_awal_info' });
  const [fs, setFs] = useState('SEMUA');
  const [loanPage, setLoanPage] = useState(1);
  const [viewMode, setViewMode] = useState('pinjaman');
  const [kartuWarga, setKartuWarga] = useState(null);
  const [kunciPopup, setKunciPopup] = useState(false);
  const [cariWarga, setCariWarga] = useState('');
  const [wargaPage, setWargaPage] = useState(1);
  const activeCommunity = (communities || []).find((community) => community.id === activeCommunityId);
  const rawCommunityName = String(settings?.nama_komunitas || '').trim();
  const communityName = rawCommunityName && rawCommunityName.toUpperCase() !== 'DANAWARGA'
    ? rawCommunityName
    : activeCommunity?.nama || 'komunitas ini';

  useEffect(() => {
    if (!activeCommunityId) return;
    // Hanya bila data di HP belum baru saja dimuat. Perubahan dari HP lain masuk lewat realtime.
    muatPinjamanBilaPerlu(activeCommunityId).catch(err => {
      console.warn('[Supabase] Refresh pinjaman gagal:', err);
    });
  }, [activeCommunityId, muatPinjamanBilaPerlu]);

  if (settings?.sp_aktif === false) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20, padding: '20px 0' }}>
        <div className="card" style={{ padding: '60px 24px', textAlign: 'center', background: 'linear-gradient(135deg, #fff 0%, #f8fafc 100%)', position: 'relative', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', top: -20, right: -20, fontSize: 120, opacity: 0.05 }}>🤝</div>
          <div style={{ fontSize: 64, marginBottom: 24, filter: 'drop-shadow(0 10px 15px rgba(0,0,0,0.1))' }}>🤝</div>
          <h2 style={{ fontSize: 22, fontWeight: 900, color: '#0f172a', marginBottom: 12 }}>Fasilitas Pinjaman Warga</h2>
          
          {isAdmin ? (
            <>
              <p style={{ fontSize: 14, color: '#64748b', lineHeight: 1.6, maxWidth: 300, margin: '0 auto 24px' }}>
                Bantu ekonomi warga dengan fasilitas pinjaman yang terukur. Pantau sisa angsuran, jatuh tempo, dan riwayat kredit warga secara otomatis.
              </p>
              <div className="alert-i" style={{ fontSize: 12, marginBottom: 24, textAlign: 'left', background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1e40af' }}>
                <strong>Info Modul:</strong> Aktifkan fitur ini di Pengaturan untuk mulai menerima pengajuan pinjaman dari warga.
              </div>
              <button 
                onClick={() => navigate('/settings')}
                className="btn-primary" 
                style={{ padding: '12px 32px', borderRadius: 100, fontSize: 14, fontWeight: 800 }}
              >
                ⚙️ Aktifkan di Pengaturan
              </button>
            </>
          ) : (
            <>
              <p style={{ fontSize: 14, color: '#64748b', lineHeight: 1.6, maxWidth: 300, margin: '0 auto 20px' }}>
                Fitur ini belum aktif di komunitas <strong>{communityName}</strong>. Nikmati kemudahan finansial berbasis komunitas dengan fitur <strong>Pinjaman komunitas</strong>:
              </p>
              <div style={{ textAlign: 'left', background: '#f8fafc', padding: 20, borderRadius: 20, border: '1px solid #e2e8f0', marginBottom: 20 }}>
                <div style={{ fontSize: 13, marginBottom: 10, display: 'flex', gap: 10 }}><span>📊</span> <b>Simulasi Pinjaman:</b> Hitung cicilan secara transparan sebelum mengajukan.</div>
                <div style={{ fontSize: 13, marginBottom: 10, display: 'flex', gap: 10 }}><span>🚀</span> <b>Pengajuan Online:</b> Ajukan pinjaman tanpa perlu berkas fisik yang rumit.</div>
                <div style={{ fontSize: 13, marginBottom: 10, display: 'flex', gap: 10 }}><span>🤝</span> <b>Dana Gotong Royong:</b> Dari warga, oleh warga, untuk warga.</div>
              </div>
              <p style={{ fontSize: 12, color: '#94a3b8', fontStyle: 'italic' }}>
                Butuh fasilitas pinjaman ini? Silakan hubungi <b>Admin/Pengurus</b> komunitas Anda untuk mengaktifkan modul Pinjaman.
              </p>
            </>
          )}
        </div>

        {/* Admin Teaser Highlights */}
        {isAdmin && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="card" style={{ padding: 16 }}>
               <div style={{ fontSize: 20, marginBottom: 8 }}>✅</div>
               <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 4 }}>Approval Berjenjang</div>
               <div style={{ fontSize: 11, color: '#64748b' }}>Sistem persetujuan dari Admin hingga Bendahara.</div>
            </div>
            <div className="card" style={{ padding: 16 }}>
               <div style={{ fontSize: 20, marginBottom: 8 }}>📉</div>
               <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 4 }}>Otomatisasi Sisa Hutang</div>
               <div style={{ fontSize: 11, color: '#64748b' }}>Saldo hutang berkurang otomatis setiap kali warga bayar angsuran.</div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // NUNGGAK bukan status di database: dihitung dari jadwal cicilan (lib/tunggakanPinjaman).
  // Status TERLAMBAT tidak pernah diisi aplikasi, jadi filternya diganti NUNGGAK.
  const statuses = isBendahara
    ? (settings?.approval_2tahap
      ? ['SEMUA', 'MENUNGGU_BENDAHARA', 'DISETUJUI', 'AKTIF', 'NUNGGAK', 'LUNAS', 'DITOLAK']
      : ['SEMUA', 'PENDING', 'DISETUJUI', 'AKTIF', 'NUNGGAK', 'LUNAS', 'DITOLAK'])
    : ['SEMUA', 'PENDING', 'DISETUJUI', 'AKTIF', 'NUNGGAK', 'LUNAS', 'DITOLAK'];
  const today = todayStr();
  const tunggakanOf = (loan) => getTunggakan(loan, payments, today);

  const realWargaId = user?.id || user?.warga_id;
  const kunciOf = (wargaId) => getStatusKunci({ loans, payments, unlocks: loanUnlocks, settings, wargaId, today });
  // Kunci pengajuan bagi warga yang sering telat (admin/bendahara tidak terkena).
  const kunciSaya = isWarga && !isAdmin && !isBendahara ? kunciOf(realWargaId) : null;
  const myLoans = isAdmin || isBendahara ? loans : loans.filter(l => l.warga_id === realWargaId);
  const filtered = myLoans
    .filter(l => fs === 'SEMUA' || (fs === 'NUNGGAK' ? tunggakanOf(l).nunggak : l.status === fs))
    .sort((a, b) => {
      const d = (b.tanggal || '').localeCompare(a.tanggal || '');
      if (d !== 0) return d;
      return (b.created_at || b.id || '').localeCompare(a.created_at || a.id || '');
    });
  const totalLoanPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safeLoanPage = Math.min(loanPage, totalLoanPages);
  const pagedLoans = filtered.slice((safeLoanPage - 1) * PAGE_SIZE, safeLoanPage * PAGE_SIZE);

  // Cek Status Kepala Keluarga (KK)
  const myFamily = familyGroups.find(f => f.anggota.some(a => a.id === realWargaId));
  const isKK = myFamily && myFamily.admin_id === realWargaId;
  // HANYA blokir jika dia punya grup keluarga tapi BUKAN admin/KK grup tersebut
  const isNonKK = myFamily && !isKK && !isAdmin && !isBendahara; 

  // Check savings requirement. Kepala keluarga memakai saldo gabungan keluarga.
  const savingScopeIds = isKK
    ? (myFamily.anggota || []).filter(a => a.status === 'active').map(a => a.id)
    : [realWargaId];
  const savingScope = new Set(savingScopeIds);
  // Saldo tabungan untuk syarat pinjaman: setoran simpanan dikurangi penarikan (rumus buku tabungan).
  // Angsuran dan pencairan pinjaman tidak dihitung sebagai tabungan.
  const mySaldo = getSaldoTabunganGabungan(txns, savingScopeIds);

  const minSaldo = settings?.pinjaman_min_saldo || 0;
  const feePersen = settings?.admin_fee_persen || 0;
  const calcAdminFee = (loan) => {
    if (!settings?.admin_fee_aktif) return 0;
    const baseFee = Number(loan?.admin_fee) || 0;
    if (baseFee > 0 && loan?.admin_fee_lunas !== true) return baseFee;

    const isInitialLoan = loan?.is_initial_loan === true
      || /pinjaman sebelum sistem/i.test(loan?.tujuan || '')
      || /migrasi pinjaman awal/i.test(loan?.keterangan || '');
    const hasAdminPayment = isLoanAdminFeePaid(loan, payments, txns);

    if (!isInitialLoan || hasAdminPayment) return 0;
    const calculated = Math.round((Number(loan?.jumlah) || 0) * ((settings?.admin_fee_persen || 0) / 100));
    return Math.max(calculated, Number(settings?.admin_fee_minimal) || 0);
  };
  const hasSavings = txns.some(t => savingScope.has(t.warga_id) && t.jenis_txn === 'SIMPANAN' && t.dana === 'SP');
  const isSavingRestricted = settings?.syarat_pinjaman_menabung && (!hasSavings || mySaldo < minSaldo) && !isAdmin;
  const savingScopeLabel = isKK ? 'keluarga Anda' : 'tabungan Anda';
  const blockingLoan = settings?.pinjaman_boleh_aktif_ganda === false
    ? loans.find(l => l.warga_id === realWargaId && BLOCKING_LOAN_STATUSES.includes(l.status))
    : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {isWarga && (
        isNonKK ? (
          <div className="card" style={{ 
            padding: '30px 24px', 
            textAlign: 'center', 
            background: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)', 
            border: '1px solid #e2e8f0',
            position: 'relative',
            overflow: 'hidden',
            boxShadow: '0 10px 25px -5px rgba(0,0,0,0.02)'
          }}>
            <div style={{ position: 'absolute', top: -10, right: -10, fontSize: 80, opacity: 0.03, transform: 'rotate(15deg)' }}>🛡️</div>
            <div style={{ fontSize: 48, marginBottom: 16, filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.1))' }}>🛡️</div>
            <h3 style={{ fontSize: 16, fontWeight: 900, color: '#1e293b', marginBottom: 8 }}>Akses Pinjaman Terpusat</h3>
            <p style={{ fontSize: 13, color: '#64748b', lineHeight: 1.6, maxWidth: 280, margin: '0 auto 24px' }}>
              Demi keamanan finansial keluarga, fitur pengajuan pinjaman hanya dapat diakses secara eksklusif oleh <b>Kepala Keluarga</b>.
            </p>
            <button className="btn-primary btn-block" disabled style={{ background: '#cbd5e1', borderColor: '#cbd5e1', color: '#64748b', cursor: 'not-allowed', borderRadius: 100, fontSize: 13, fontWeight: 800 }}>
              🔒 Fitur Khusus Kepala Keluarga
            </button>
            <div style={{ marginTop: 16, fontSize: 10, color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 1 }}>
              Sistem Keamanan Terintegrasi
            </div>
          </div>
        ) : isSavingRestricted ? (
          <div className="card" style={{ background: 'linear-gradient(135deg, #fefce8 0%, #fef9c3 100%)', border: '1px solid #fde047', padding: '16px 20px', textAlign: 'center' }}>
            <div style={{ fontSize: 32, marginBottom: 12 }}>🔒</div>
            <div style={{ fontSize: 14, fontWeight: 800, color: '#854d0e', marginBottom: 6 }}>Fasilitas Pinjaman Terbatas</div>
            <div style={{ fontSize: 12, color: '#713f12', lineHeight: 1.6, marginBottom: 16 }}>
              {!hasSavings ? (
                <>Ups! Fasilitas pinjaman hanya tersedia untuk warga yang aktif menabung. Yuk, mulai menabung dulu di komunitas {communityName} untuk menikmati layanan ini! 😊</>
              ) : (
                <>
                  Wah, sisa saldo {savingScopeLabel} sekarang <strong>{fmt(mySaldo)}</strong>. 
                  Untuk bisa mengajukan pinjaman, minimal saldo {savingScopeLabel} harus <strong>{fmt(minSaldo)}</strong>. 
                  Yuk, tambah tabunganmu sedikit lagi! 💪
                </>
              )}
            </div>
            <button className="btn-primary" onClick={() => navigate('/transaksi', { state: { mode: 'tabungan' } })} style={{ background: '#ca8a04', borderColor: '#ca8a04' }}>
              💰 Setor Tabungan
            </button>
          </div>
        ) : blockingLoan ? (
          <div className="card" style={{ background: '#fff7ed', border: '1px solid #fed7aa', padding: '16px 20px', textAlign: 'center' }}>
            <div style={{ fontSize: 32, marginBottom: 12 }}>...</div>
            <div style={{ fontSize: 14, fontWeight: 800, color: '#9a3412', marginBottom: 6 }}>Masih Ada Pinjaman Berjalan</div>
            <div style={{ fontSize: 12, color: '#9a3412', lineHeight: 1.6 }}>
              Pengajuan baru bisa dibuat setelah pinjaman sebelumnya selesai atau tidak lagi dalam proses.
            </div>
          </div>
        ) : settings?.pinjaman_aktif === false ? (
          <div style={{ fontSize: 12, color: '#64748b', textAlign: 'center', padding: 12, background: '#f8fafc', borderRadius: 12 }}>
            Komunitas ini hanya membuka simpanan. Pengajuan pinjaman tidak tersedia.
          </div>
        ) : (
          <button className="btn-primary btn-block" onClick={() => (kunciSaya?.terkunci ? setKunciPopup(true) : setModal({ type: 'pinjaman_baru', saldoTabungan: mySaldo }))}>+ Ajukan Pinjaman</button>
        )
      )}

      {isAdmin && settings?.pinjaman_aktif !== false && (
        <button className="btn-primary btn-block" onClick={() => setModal({ type: 'pinjaman_atas_nama' })}>
          + Ajukan Pinjaman Atas Nama Warga
        </button>
      )}

      {/* Saklar tampilan (admin/bendahara) */}
      {(isAdmin || isBendahara) && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, background: '#f1f5f9', padding: 4, borderRadius: 12 }}>
          {[['pinjaman', 'Per Pinjaman'], ['warga', 'Per Warga']].map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => setViewMode(mode)}
              style={{ border: 'none', borderRadius: 10, padding: '8px', fontSize: 12, fontWeight: 800, cursor: 'pointer', background: viewMode === mode ? '#fff' : 'transparent', color: viewMode === mode ? '#b91c1c' : '#64748b', boxShadow: viewMode === mode ? '0 1px 3px rgba(15,23,42,0.12)' : 'none' }}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {/* Kartu pinjaman milik warga sendiri */}
      {isWarga && !isAdmin && !isBendahara && myLoans.length > 0 && (
        <div className="card">
          <div className="sec-title">🤝 Kartu Pinjaman Saya</div>
          <div style={{ padding: '4px 0' }}>
            <KartuPinjamanContent
              kartu={getKartuPinjaman(myLoans, payments, txns, realWargaId)}
              payments={payments}
              today={today}
              onOpenLoan={id => setModal({ type: 'pinjaman_detail', id })}
            />
          </div>
        </div>
      )}

      {/* Filter chips */}
      <div className="chips">
        {statuses.map(s => (
          <button
            key={s}
            className={'chip' + (fs === s ? ' active' : '')}
            onClick={() => {
              setFs(s);
              setLoanPage(1);
              setWargaPage(1);
            }}
          >
            {s}
          </button>
        ))}
      </div>

      {(isAdmin || isBendahara) && viewMode === 'warga' ? (() => {
        const rekap = getRekapPinjamanPerWarga(loans, fs === 'NUNGGAK' ? 'SEMUA' : fs);
        const tunggakan = getRingkasanTunggakan(loans, payments, today);
        const tunggakanByWarga = new Map(tunggakan.warga.map(row => [row.warga_id, row]));
        const terkunciByWarga = getWargaTerkunci({ loans, payments, unlocks: loanUnlocks, settings, today });
        const baseRows = fs === 'NUNGGAK'
          ? rekap.rows.filter(row => tunggakanByWarga.has(row.warga_id))
            .sort((a, b) => tunggakanByWarga.get(b.warga_id).nominal - tunggakanByWarga.get(a.warga_id).nominal)
          : rekap.rows;
        const keyword = cariWarga.trim().toLowerCase();
        const rows = keyword ? baseRows.filter(row => row.nama.toLowerCase().includes(keyword)) : baseRows;
        const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
        const page = Math.min(wargaPage, totalPages);
        const pagedRows = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
        return (
          <div className="card">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8, marginBottom: 10 }}>
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, padding: '10px 12px', minWidth: 0 }}>
                <div style={{ fontSize: 10, fontWeight: 800, color: '#64748b', textTransform: 'uppercase' }}>Total Pernah Dipinjam</div>
                <div style={{ fontSize: 15, fontWeight: 900, overflowWrap: 'anywhere' }}>{fmt(rekap.ringkasan.totalDipinjam)}</div>
                <div style={{ fontSize: 10, color: '#94a3b8' }}>{rekap.ringkasan.countDipinjam} pinjaman</div>
              </div>
              <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 12, padding: '10px 12px', minWidth: 0 }}>
                <div style={{ fontSize: 10, fontWeight: 800, color: '#b91c1c', textTransform: 'uppercase' }}>Sisa Pinjaman Aktif</div>
                <div style={{ fontSize: 15, fontWeight: 900, color: '#b91c1c', overflowWrap: 'anywhere' }}>{fmt(rekap.ringkasan.totalSisa)}</div>
                <div style={{ fontSize: 10, color: '#94a3b8' }}>{rekap.ringkasan.countAktif} pinjaman · {rekap.ringkasan.countPeminjamAktif} peminjam</div>
              </div>
              <div
                role="button"
                tabIndex={0}
                title="Tampilkan yang nunggak"
                onClick={() => { setFs('NUNGGAK'); setWargaPage(1); setLoanPage(1); }}
                onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setFs('NUNGGAK'); setWargaPage(1); setLoanPage(1); } }}
                style={{ background: tunggakan.countPenunggak > 0 ? '#fff7ed' : '#f0fdf4', border: `1px solid ${tunggakan.countPenunggak > 0 ? '#fed7aa' : '#bbf7d0'}`, borderRadius: 12, padding: '10px 12px', minWidth: 0, cursor: 'pointer' }}
              >
                <div style={{ fontSize: 10, fontWeight: 800, color: tunggakan.countPenunggak > 0 ? '#c2410c' : '#15803d', textTransform: 'uppercase' }}>Tunggakan</div>
                <div style={{ fontSize: 15, fontWeight: 900, color: tunggakan.countPenunggak > 0 ? '#c2410c' : '#15803d', overflowWrap: 'anywhere' }}>{fmt(tunggakan.totalNominal)}</div>
                <div style={{ fontSize: 10, color: '#94a3b8' }}>{tunggakan.countPenunggak > 0 ? `${tunggakan.countPenunggak} penunggak · ${tunggakan.countPinjaman} pinjaman` : 'Semua lancar'}</div>
              </div>
            </div>
            <input
              type="search"
              value={cariWarga}
              placeholder="Cari nama warga..."
              onChange={e => { setCariWarga(e.target.value); setWargaPage(1); }}
              style={{ width: '100%', padding: '9px 12px', fontSize: 13, marginBottom: 6 }}
            />
            {rows.length === 0 ? <div className="empty">Tidak ada data</div> : pagedRows.map(row => (
              <div
                key={row.warga_id}
                className="list-item"
                role="button"
                tabIndex={0}
                title="Lihat kartu pinjaman"
                onClick={() => setKartuWarga(row)}
                onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setKartuWarga(row); } }}
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, cursor: 'pointer' }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, overflowWrap: 'anywhere' }}>{row.nama || '-'}</div>
                  <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                    {row.countPinjaman} pinjaman · {row.countAktif} aktif · {row.countLunas} lunas{row.countDitolak > 0 ? ` · ${row.countDitolak} ditolak` : ''}
                  </div>
                  <div style={{ fontSize: 11, color: '#94a3b8' }}>Total dipinjam {fmt(row.totalDipinjam)}</div>
                  {tunggakanByWarga.has(row.warga_id) && (
                    <TunggakanBadge tunggakan={{ nunggak: true, ...tunggakanByWarga.get(row.warga_id) }} style={{ marginTop: 4 }} />
                  )}
                  <KunciBadge status={terkunciByWarga.get(row.warga_id)} style={{ marginTop: 4, marginLeft: tunggakanByWarga.has(row.warga_id) ? 4 : 0 }} />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                  <span style={{ fontSize: 13, fontWeight: 800, color: row.totalSisa > 0 ? '#dc2626' : '#15803d' }}>
                    {row.totalSisa > 0 ? `Sisa ${fmt(row.totalSisa)}` : 'Lunas ✓'}
                  </span>
                  <span style={{ color: '#cbd5e1', fontSize: 14 }}>›</span>
                </div>
              </div>
            ))}
            {totalPages > 1 && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: 8, alignItems: 'center', padding: '12px 0 2px' }}>
                <button className="btn-sm btn-ghost" disabled={page <= 1} onClick={() => setWargaPage(Math.max(1, page - 1))} style={{ opacity: page <= 1 ? 0.45 : 1 }}>Sebelumnya</button>
                <div style={{ fontSize: 12, fontWeight: 800, color: '#64748b', whiteSpace: 'nowrap' }}>{page} / {totalPages}</div>
                <button className="btn-sm btn-ghost" disabled={page >= totalPages} onClick={() => setWargaPage(Math.min(totalPages, page + 1))} style={{ opacity: page >= totalPages ? 0.45 : 1 }}>Berikutnya</button>
              </div>
            )}
          </div>
        );
      })() : (
      /* Loan list */
      <div className="card">
        {filtered.length === 0 ? <div className="empty">Tidak ada data</div> : (
          <>
          {pagedLoans.map(l => {
            const pct = l.jumlah > 0 ? Math.round((l.jumlah - l.sisa) / l.jumlah * 100) : 100;
            const isAktif = ['AKTIF', 'TERLAMBAT'].includes(l.status);
            const canApproveInitial = l.status === 'PENDING' && (isAdmin || (!settings?.approval_2tahap && isBendahara));
            const canApproveSecond = settings?.approval_2tahap && isBendahara && l.status === 'MENUNGGU_BENDAHARA';
            const canDisburse = l.status === 'DISETUJUI' && (settings?.approval_2tahap ? isBendahara : (isAdmin || isBendahara));
            return (
              <div key={l.id} className="list-item">
                <div style={{ cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 }}
                  onClick={() => setModal({ type: 'pinjaman_detail', id: l.id })}>
                  <div>
                    {(isAdmin || isBendahara) && <div style={{ fontSize: 13, fontWeight: 700 }}>{l.nama_peminjam}</div>}
                    <div style={{ fontSize: 12, color: '#64748b', marginTop: (isAdmin || isBendahara) ? 2 : 0 }}>{getTanggalTampilPinjaman(l).label} {fmtDate(getTanggalTampilPinjaman(l).tanggal)} | {fmt(l.jumlah)}</div>
                    <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>{l.tujuan}</div>
                    {l.alasan_tolak && <div style={{ fontSize: 11, color: '#b91c1c', marginTop: 2, fontStyle: 'italic' }}>Ditolak: {l.alasan_tolak}</div>}
                  </div>
                  <span className={PILL_CLS[l.status] || 'pill pill-gray'}>{l.status}</span>
                </div>

                {['AKTIF', 'TERLAMBAT', 'LUNAS'].includes(l.status) && (
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: '#94a3b8', marginBottom: 3 }}>
                      <span>Terbayar {pct}%</span>
                      <span>{l.status === 'LUNAS' ? 'Lunas ✓' : 'Sisa ' + fmt(l.sisa) + (sisaBunga(l) > 0 ? ` + bunga ${fmt(sisaBunga(l))}` : '')}</span>
                    </div>
                    <div className="progress-bar">
                      <div style={{ height: '100%', width: pct + '%', background: l.status === 'TERLAMBAT' ? '#dc2626' : l.status === 'LUNAS' ? '#16a34a' : '#2563eb', borderRadius: 2 }} />
                    </div>
                  </div>
                )}

                <TunggakanBadge tunggakan={tunggakanOf(l)} style={{ marginTop: 6 }} />

                {/* Admin/Bendahara action: Go to detail first */}
                {canApproveInitial || canApproveSecond ? (
                  <button 
                    className="btn-primary btn-block" 
                    style={{ marginTop: 8, background: '#1e293b', fontSize: 12, fontWeight: 700 }}
                    onClick={e => { e.stopPropagation(); setModal({ type: 'pinjaman_detail', id: l.id }); }}
                  >
                    🔍 Lihat Detail & Approval
                  </button>
                ) : null}

                {/* Cairkan pinjaman */}
                {canDisburse && (
                  <button style={{ marginTop: 8, width: '100%', padding: '7px', borderRadius: 8, border: 'none', background: '#15803d', color: '#fff', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}
                    onClick={e => { e.stopPropagation(); setModal({ type: 'pinjaman_cairkan', id: l.id }); }}>💸 Cairkan Pinjaman</button>
                )}

                {/* Warga bayar angsuran */}
                {isWarga && l.status === 'AKTIF' && (
                  <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
                    {(() => {
                      const hasPendingPayment = transferReports.some(r => 
                        r.status === 'MENUNGGU_KONFIRMASI' && 
                        r.items?.some(it => it.meta?.loan_id === l.id)
                      );

                      if (hasPendingPayment) {
                        return (
                          <div style={{ flex: 1, padding: '8px', borderRadius: 8, background: '#fef3c7', color: '#92400e', fontSize: 11, fontWeight: 700, textAlign: 'center', border: '1px solid #fcd34d' }}>
                            ⏳ Menunggu Verifikasi Pembayaran
                          </div>
                        );
                      }

                      return (
                        <button style={{ flex: 1, padding: '8px', borderRadius: 8, border: 'none', background: '#dc2626', color: '#fff', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}
                          onClick={e => { 
                            e.stopPropagation(); 
                            // Hitung nilai per angsuran
                            const isRestructured = Boolean(l.restructured_at) || /Restruktur pembayaran/i.test(l.keterangan || '');
                            const nominalAngsuran = l.jenis_pelunasan === 'angsur' 
                              ? Math.ceil((isRestructured ? l.sisa : l.jumlah) / Math.max(1, l.jumlah_cicilan || 1)) 
                              : l.sisa;
                            const pokokBayar = Math.min(nominalAngsuran, l.sisa);
                            
                            // Hitung Biaya Admin (hanya jika pelunasan/pembayaran terakhir)
                            const isFinal = pokokBayar >= l.sisa;
                            const effectiveAdminFee = calcAdminFee(l);
                            const adminFee = isFinal ? effectiveAdminFee : 0;

                             const paymentItems = [
                               { 
                                 jenis: 'angsuran', 
                                 label: `Pokok Angsuran: ${l.tujuan || 'Pinjaman'}`, 
                                 nominal: pokokBayar, 
                                 meta: { 
                                   loan_id: l.id, 
                                   min: 1,
                                   max: l.sisa,
                                   adminFeeFull: effectiveAdminFee
                                 } 
                               }
                             ];
                            
                             const bungaBayar = bungaJatuhTempo(l, pokokBayar);
                             if (bungaBayar > 0) {
                               paymentItems.push({ jenis: 'bunga', label: `Bunga: ${l.tujuan || 'Pinjaman'}`, nominal: bungaBayar, meta: { loan_id: l.id } });
                             }
                             if (adminFee > 0) {
                               paymentItems.push({ jenis: 'biaya_admin', label: `Biaya Admin (${feePersen}%)`, nominal: adminFee, meta: { loan_id: l.id } });
                             }
 
                             setModal({ 
                               type: 'bayar_transfer', 
                               items: paymentItems,
                               total: pokokBayar + adminFee + bungaBayar,
                               min: 1,
                               max: l.sisa
                             }); 
                          }}>💳 Bayar Angsuran</button>
                      );
                    })()}
                  </div>
                )}
                {isWarga && !isAktif && ['LUNAS', 'DISETUJUI', 'DITOLAK'].includes(l.status) && (
                  <button style={{ marginTop: 8, width: '100%', padding: '8px', borderRadius: 8, border: '1px solid #e2e8f0', background: '#fff', color: '#374151', fontWeight: 600, fontSize: 12, cursor: 'pointer' }}
                    onClick={e => { e.stopPropagation(); setModal({ type: 'pinjaman_detail', id: l.id }); }}>Lihat Detail</button>
                )}

                {/* Warga PENDING: Tidak ada tombol aksi agar data terkunci saat review Admin */}
              </div>
            );
          })}
          {totalLoanPages > 1 && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: 8, alignItems: 'center', padding: '12px 0 2px' }}>
              <button className="btn-sm btn-ghost" disabled={safeLoanPage <= 1} onClick={() => setLoanPage(p => Math.max(1, p - 1))} style={{ opacity: safeLoanPage <= 1 ? 0.45 : 1 }}>
                Sebelumnya
              </button>
              <div style={{ fontSize: 12, fontWeight: 800, color: '#64748b', whiteSpace: 'nowrap' }}>
                {safeLoanPage} / {totalLoanPages}
              </div>
              <button className="btn-sm btn-ghost" disabled={safeLoanPage >= totalLoanPages} onClick={() => setLoanPage(p => Math.min(totalLoanPages, p + 1))} style={{ opacity: safeLoanPage >= totalLoanPages ? 0.45 : 1 }}>
                Berikutnya
              </button>
            </div>
          )}
          </>
        )}
      </div>
      )}

      {/* Hanya untuk memindahkan pinjaman dari buku, jadi sengaja kecil dan di bawah daftar. */}
      {isAdmin && (
        <button
          type="button"
          onClick={bukaCatatanLama}
          style={{ alignSelf: 'center', display: 'block', margin: '0 auto', padding: '12px 16px', minHeight: 44, border: 'none', background: 'transparent', color: '#64748b', fontSize: 12, fontWeight: 600, textDecoration: 'underline', textUnderlineOffset: 3, cursor: 'pointer' }}
        >
          {pindahBuku ? 'Catat tabungan atau pinjaman lama dari buku' : 'Catat pinjaman lama dari buku'}
        </button>
      )}

      <KartuPinjamanModal
        warga={kartuWarga}
        loans={loans}
        payments={payments}
        txns={txns}
        today={today}
        kunci={kartuWarga ? kunciOf(kartuWarga.warga_id || kartuWarga.id) : null}
        canBukaKunci={isAdmin}
        onBukaKunci={alasan => bukaKunciPinjaman(kartuWarga?.warga_id || kartuWarga?.id, alasan)}
        onOpenLoan={id => setModal({ type: 'pinjaman_detail', id })}
        onClose={() => setKartuWarga(null)}
      />
      <KunciPinjamanPopup status={kunciSaya} open={kunciPopup} onClose={() => setKunciPopup(false)} />
    </div>
  );
}
