import { useSearchParams } from 'react-router-dom';
import SimpananPage from './SimpananPage';
import PinjamanPage from './PinjamanPage';
import InfoPrivat from '../components/InfoPrivat';
import { PerluKas } from '../components/StatusKas';
import useAppStore from '../store/appStore';
import { isPinjamanAktif } from '../lib/fiturKomunitas';

export default function SimpanPinjamPage() {
  // Pilihan tab disimpan di alamat, jadi muat ulang tidak kembali ke Simpanan.
  const [cari, setCari] = useSearchParams();
  const activeTab = cari.get('tab') === 'pinjaman' ? 'pinjaman' : 'simpanan';
  const setActiveTab = (tab) => setCari(prev => {
    const baru = new URLSearchParams(prev);
    if (tab === 'pinjaman') baru.set('tab', 'pinjaman'); else baru.delete('tab');
    return baru;
  }, { replace: true });
  const settings = useAppStore(s => s.settings);
  const pinjamanOn = isPinjamanAktif(settings);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Tab Switcher Internal (disembunyikan bila komunitas simpanan saja) */}
      {pinjamanOn && <div style={{ 
        display: 'flex', 
        background: '#fff', 
        padding: '6px', 
        borderRadius: '16px', 
        boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
        position: 'sticky',
        top: 'calc(64px + env(safe-area-inset-top, 0px))',
        zIndex: 5,
        gap: 6
      }}>
        <button 
          onClick={() => setActiveTab('simpanan')}
          style={{ 
            flex: 1, 
            padding: '10px', 
            borderRadius: '12px', 
            border: activeTab === 'simpanan' ? '1px solid #16a34a' : '1px solid #bbf7d0',
            background: activeTab === 'simpanan' ? 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)' : '#ecfdf5',
            color: activeTab === 'simpanan' ? '#fff' : '#15803d',
            fontSize: 13,
            fontWeight: 900,
            cursor: 'pointer',
            transition: 'all 0.3s',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            boxShadow: activeTab === 'simpanan' ? '0 10px 20px rgba(22, 163, 74, 0.22)' : 'none'
          }}
        >
          💰 Simpanan
        </button>
        <button 
          onClick={() => setActiveTab('pinjaman')}
          style={{ 
            flex: 1, 
            padding: '10px', 
            borderRadius: '12px', 
            border: activeTab === 'pinjaman' ? '1px solid #dc2626' : '1px solid #fecdd3',
            background: activeTab === 'pinjaman' ? 'linear-gradient(135deg, #dc2626 0%, #be123c 100%)' : '#fff1f2',
            color: activeTab === 'pinjaman' ? '#fff' : '#be123c',
            fontSize: 13,
            fontWeight: 900,
            cursor: 'pointer',
            transition: 'all 0.3s',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            boxShadow: activeTab === 'pinjaman' ? '0 10px 20px rgba(220, 38, 38, 0.22)' : 'none'
          }}
        >
          🤝 Pinjaman
        </button>
      </div>}

      <InfoPrivat halaman="simpan_pinjam" />
      {/* Render the actual page based on tab */}
      <div>
        <PerluKas>{activeTab === 'simpanan' || !pinjamanOn ? <SimpananPage /> : <PinjamanPage />}</PerluKas>
      </div>
    </div>
  );
}
