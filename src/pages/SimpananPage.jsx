import { useState } from 'react';
import { useOutletContext, useNavigate } from 'react-router-dom';
import { isFamilySavingsEnabled } from '../lib/familySavings';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import useAuthStore from '../store/authStore';
import TxnDetailModal from '../components/TxnDetailModal';
import SimpananAdmin from '../components/simpin/SimpananAdmin';
import SimpananWarga from '../components/simpin/SimpananWarga';
import BukuTabunganModal from '../components/BukuTabungan';
import { getBukuTabungan, getRingkasanTabungan, penarikanMenyangkut } from '../lib/bukuTabungan';
import { ADMIN_MULTI_PAYMENT_ENABLED } from '../config/featureFlags';

export default function SimpananPage() {
  const navigate = useNavigate();
  const { txns, withdrawals, wargaList, setModal, settings, familyGroups, funds, communities, activeCommunityId } = useAppStore(useShallow(s => ({ txns: s.txns, withdrawals: s.withdrawals, wargaList: s.wargaList, setModal: s.setModal, settings: s.settings, familyGroups: s.familyGroups, funds: s.funds, communities: s.communities, activeCommunityId: s.activeCommunityId })));
  const { user } = useAuthStore();
  const [selectedItem, setSelectedItem] = useState(null);
  const [bukuWarga, setBukuWarga] = useState(null);
  const { isAdmin, isBendahara } = useOutletContext() || {};
  const canManageSimpanan = isAdmin || isBendahara;
  const activeCommunity = (communities || []).find((community) => community.id === activeCommunityId);
  const rawCommunityName = String(settings?.nama_komunitas || '').trim();
  const communityName = rawCommunityName && rawCommunityName.toUpperCase() !== 'DANAWARGA'
    ? rawCommunityName
    : activeCommunity?.nama || 'komunitas ini';

  if (settings?.sp_aktif === false) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20, padding: '20px 0' }}>
        <div className="card" style={{ padding: '60px 24px', textAlign: 'center', background: 'linear-gradient(135deg, #fff 0%, #f8fafc 100%)', position: 'relative', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', top: -20, right: -20, fontSize: 120, opacity: 0.05 }}>🏦</div>
          <div style={{ fontSize: 64, marginBottom: 24, filter: 'drop-shadow(0 10px 15px rgba(0,0,0,0.1))' }}>🏦</div>
          <h2 style={{ fontSize: 22, fontWeight: 900, color: '#0f172a', marginBottom: 12 }}>Modul Simpan Pinjam</h2>
          
          {isAdmin ? (
            <>
              <p style={{ fontSize: 14, color: '#64748b', lineHeight: 1.6, maxWidth: 300, margin: '0 auto 24px' }}>
                Kelola dana simpanan dan pinjaman warga secara otomatis, transparan, dan profesional dalam satu aplikasi.
              </p>
              <div className="alert-i" style={{ fontSize: 12, marginBottom: 24, textAlign: 'left', background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1e40af' }}>
                <strong>Tip Admin:</strong> Anda belum mengaktifkan modul ini. Aktifkan melalui menu Pengaturan untuk mulai menggunakan fitur ini.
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
                Fitur ini belum aktif di komunitas <strong>{communityName}</strong>. Dengan <strong>Simpan Pinjam komunitas</strong>, Anda bisa menikmati fasilitas finansial modern langsung dari aplikasi:
              </p>
              <div style={{ textAlign: 'left', background: '#f8fafc', padding: 20, borderRadius: 20, border: '1px solid #e2e8f0', marginBottom: 20 }}>
                <div style={{ fontSize: 13, marginBottom: 10, display: 'flex', gap: 10 }}><span>💎</span> <b>Tabungan Pribadi & Keluarga:</b> Pisahkan tabungan pribadi atau gabung dengan akun keluarga.</div>
                <div style={{ fontSize: 13, marginBottom: 10, display: 'flex', gap: 10 }}><span>💳</span> <b>Pembayaran Online:</b> Setor iuran dan tabungan bisa dilakukan secara online maupun offline, sesuai kebiasaan komunitas.</div>
                <div style={{ fontSize: 13, marginBottom: 10, display: 'flex', gap: 10 }}><span>📱</span> <b>Penarikan Dana Online:</b> Tarik dana simpanan bisa diajukan secara online maupun diproses offline, sesuai alur komunitas.</div>
                <div style={{ fontSize: 13, display: 'flex', gap: 10 }}><span>⚡</span> <b>Pinjaman Darurat:</b> Solusi dana cepat untuk kebutuhan mendesak warga.</div>
              </div>
              <p style={{ fontSize: 12, color: '#64748b', lineHeight: 1.6, margin: '0 0 12px' }}>
                Modul Simpan Pinjam juga dapat diatur atau disesuaikan dengan kebutuhan serta kebijakan komunitas <strong>{communityName}</strong>.
              </p>
              <p style={{ fontSize: 12, color: '#94a3b8', fontStyle: 'italic' }}>
                Tertarik menggunakan fitur ini? Silakan hubungi <b>Admin/Pengurus</b> komunitas Anda untuk mengaktifkan modul Simpan Pinjam.
              </p>
            </>
          )}
        </div>

        {/* Feature Highlights for Admin */}
        {isAdmin && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="card" style={{ padding: 16 }}>
               <div style={{ fontSize: 20, marginBottom: 8 }}>📈</div>
               <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 4 }}>Bunga & Biaya</div>
               <div style={{ fontSize: 11, color: '#64748b' }}>Atur bagi hasil atau biaya admin secara otomatis.</div>
            </div>
            <div className="card" style={{ padding: 16 }}>
               <div style={{ fontSize: 20, marginBottom: 8 }}>📑</div>
               <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 4 }}>Laporan Otomatis</div>
               <div style={{ fontSize: 11, color: '#64748b' }}>Rekap simpanan dan sisa piutang warga tanpa ribet.</div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Warga view
  if (!canManageSimpanan) {
    const wargaId = user?.warga_id || user?.id;
    
    // Angka dari buku tabungan yang sama dengan Mutasi di bawah dan rekap admin.
    const tabungan = getRingkasanTabungan(txns, withdrawals, wargaId);
    const saldoPribadi = tabungan.pribadi;
    const myFamily = familyGroups.find(f => f.anggota.some(a => a.id === wargaId));
    const wargaData = wargaList.find(w => w.id === wargaId);
    const namaTabungan = wargaData?.nama_tabungan || '';
    const targetNominal = wargaData?.target_nominal || 0;
    const pendingWd = withdrawals.find(w => w.status === 'PENDING' && penarikanMenyangkut(w, wargaId));

    const pengajuan = withdrawals
      .filter(w => w.warga_id === wargaId && w.status !== 'APPROVED')
      .sort((a, b) => String(b.tanggal || b.created_at || '').localeCompare(String(a.tanggal || a.created_at || '')) || String(b.id || '').localeCompare(String(a.id || '')));

    return (
      <>
        <SimpananWarga
          tabungan={tabungan} buku={getBukuTabungan(txns, withdrawals, wargaId)} pengajuan={pengajuan} menunggu={pendingWd}
          target={targetNominal} nama={namaTabungan} komunitas={communityName}
          punyaKeluarga={!!myFamily} ajakKeluarga={!myFamily && isFamilySavingsEnabled(settings)}
          onSetor={() => navigate('/transaksi', { state: { mode: 'tabungan' } })}
          onTarik={() => setModal({ type: 'tarik_simpanan', saldo: saldoPribadi })}
          onKeluarga={() => navigate('/keluarga')}
          onBuka={setSelectedItem}
        />
        <TxnDetailModal 
          item={selectedItem} 
          wName={id => wargaList.find(w => w.id === id)?.nama || '-'} 
          fundNames={Object.fromEntries([...(funds || []).map(f => [f.id, f.nama]), ['SP', 'Simpan Pinjam']])}
          onClose={() => setSelectedItem(null)} 
        />
      </>
    );
  }

  // Admin view — rekap simpanan semua warga
  const rekapSimpanan = wargaList.map(w => {
    const totalMasuk = txns.filter(t => t.dana === 'SP' && t.warga_id === w.id && t.jenis_txn === 'SIMPANAN' && t.jenis === 'MASUK').reduce((s, t) => s + t.jumlah, 0);
    const totalTarik = txns.filter(t => t.dana === 'SP' && t.warga_id === w.id && t.jenis_txn === 'PENARIKAN').reduce((s, t) => s + t.jumlah, 0);
    return { ...w, totalMasuk, totalTarik, saldo: totalMasuk - totalTarik };
  }).filter(w => w.saldo > 0 || w.totalMasuk > 0).sort((a, b) => b.saldo - a.saldo);
  const totalSaldoSimpanan = rekapSimpanan.reduce((total, warga) => total + warga.saldo, 0);

  return (
    <>
      {/* Satu pintu: setoran tabungan admin/bendahara lewat Multi Payment (form lama bila flag mati). */}
      <SimpananAdmin
        rekap={rekapSimpanan}
        total={totalSaldoSimpanan}
        menunggu={withdrawals.filter(w => w.status === 'PENDING')}
        onSetor={() => setModal({ type: ADMIN_MULTI_PAYMENT_ENABLED ? 'multi_admin' : 'simpanan' })}
        onTarik={() => setModal({ type: 'tarik_atas_nama' })}
        onBuka={setBukuWarga}
      />
      <BukuTabunganModal
        warga={bukuWarga}
        txns={txns}
        withdrawals={withdrawals}
        wName={id => wargaList.find(w => w.id === id)?.nama || '-'}
        fundNames={Object.fromEntries([...(funds || []).map(f => [f.id, f.nama]), ['SP', 'Simpan Pinjam']])}
        onClose={() => setBukuWarga(null)}
      />
    </>
  );
}


