import { useEffect, useState } from 'react';
import { useOutletContext, useNavigate } from 'react-router-dom';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import useAuthStore from '../store/authStore';
import { fmt, isLoanAdminFeePaid, todayStr } from '../utils';
import KartuPinjamanModal from '../components/KartuPinjaman';
import { getKartuPinjaman } from '../lib/kartuPinjaman';
import { getSaldoTabunganGabungan } from '../lib/bukuTabungan';
import { KunciPinjamanPopup } from '../components/KunciPinjaman';
import { getStatusKunci } from '../lib/kunciPinjaman';
import { bungaJatuhTempo } from '../lib/bungaPinjaman';
import { readOnboardingFlags, writeOnboardingFlags } from '../lib/onboardingFlags';
import PinjamanAdmin from '../components/simpin/PinjamanAdmin';
import PinjamanWarga from '../components/simpin/PinjamanWarga';
import { SpLamaSheet } from '../components/OnboardingCard';

const BLOCKING_LOAN_STATUSES = ['PENDING', 'MENUNGGU_BENDAHARA', 'DISETUJUI', 'AKTIF', 'TERLAMBAT'];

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
  const [kartuWarga, setKartuWarga] = useState(null);
  const [kunciPopup, setKunciPopup] = useState(false);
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

  const realWargaId = user?.id || user?.warga_id;
  const kunciOf = (wargaId) => getStatusKunci({ loans, payments, unlocks: loanUnlocks, settings, wargaId, today });
  // Kunci pengajuan bagi warga yang sering telat (admin/bendahara tidak terkena).
  const kunciSaya = isWarga && !isAdmin && !isBendahara ? kunciOf(realWargaId) : null;
  const myLoans = isAdmin || isBendahara ? loans : loans.filter(l => l.warga_id === realWargaId);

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

  if (isAdmin || isBendahara) {
    return (
      <div className="sim">
        <PinjamanAdmin loans={loans} payments={payments} loanUnlocks={loanUnlocks} settings={settings} today={today} statuses={statuses} isAdmin={isAdmin} isBendahara={isBendahara} setModal={setModal} onKartu={setKartuWarga} />
        {/* Hanya untuk memindahkan pinjaman dari buku, jadi sengaja kecil dan di bawah daftar. */}
        {isAdmin && <button type="button" className="sim-lama" onClick={bukaCatatanLama}>{pindahBuku ? 'Catat tabungan atau pinjaman lama dari buku' : 'Catat pinjaman lama dari buku'}</button>}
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
      </div>
    );
  }

  const bayarAngsuran = l => {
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
  };
  const sedangDiperiksa = id => (transferReports || []).some(r => r.status === 'MENUNGGU_KONFIRMASI' && r.items?.some(it => it.meta?.loan_id === id));
  const adaPinjaman = myLoans.some(l => ['AKTIF', 'TERLAMBAT', 'LUNAS'].includes(l.status));
  const pengajuan = !isWarga ? null
    : isNonKK ? { teks: 'Pengajuan pinjaman keluarga hanya lewat kepala keluarga.' }
      : isSavingRestricted ? {
        teks: hasSavings
          ? `Saldo ${savingScopeLabel} sekarang ${fmt(mySaldo)}. Untuk mengajukan pinjaman, saldonya minimal ${fmt(minSaldo)}.`
          : `Pinjaman hanya untuk warga yang aktif menabung. Mulai menabung dulu di ${communityName}.`,
        tombol: 'Setor tabungan', onTekan: () => navigate('/transaksi', { state: { mode: 'tabungan' } }),
      }
        : blockingLoan ? { teks: 'Pengajuan baru bisa dibuat setelah pinjaman sebelumnya selesai atau tidak lagi dalam proses.' }
          : settings?.pinjaman_aktif === false ? { teks: 'Komunitas ini hanya membuka simpanan. Pengajuan pinjaman tidak tersedia.' }
            : { tombol: adaPinjaman ? 'Ajukan pinjaman baru' : 'Ajukan pinjaman', onTekan: () => (kunciSaya?.terkunci ? setKunciPopup(true) : setModal({ type: 'pinjaman_baru', saldoTabungan: mySaldo })) };

  return (
    <>
      <PinjamanWarga kartu={getKartuPinjaman(myLoans, payments, txns, realWargaId)} payments={payments} today={today} pengajuan={pengajuan}
        bisaBayar={!!isWarga} sedangDiperiksa={sedangDiperiksa} onBayar={bayarAngsuran} onBuka={id => setModal({ type: 'pinjaman_detail', id })} />
      <KunciPinjamanPopup status={kunciSaya} open={kunciPopup} onClose={() => setKunciPopup(false)} />
    </>
  );
}
