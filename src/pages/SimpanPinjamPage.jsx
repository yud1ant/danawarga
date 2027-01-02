import { useSearchParams } from 'react-router-dom';
import SimpananPage from './SimpananPage';
import PinjamanPage from './PinjamanPage';
import InfoPrivat from '../components/InfoPrivat';
import { TabDaftar } from '../components/HalamanDaftar';
import { PerluKas } from '../components/StatusKas';
import useAppStore from '../store/appStore';
import { isPinjamanAktif } from '../lib/fiturKomunitas';
import '../components/simpin/SimpinAdmin.css';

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
      {pinjamanOn && (
        <div className="hd-kartu sim-pindah">
          <TabDaftar label="Simpan pinjam" nilai={activeTab} onPilih={setActiveTab} pilihan={[{ id: 'simpanan', label: 'Simpanan' }, { id: 'pinjaman', label: 'Pinjaman' }]} />
        </div>
      )}

      <InfoPrivat halaman="simpan_pinjam" />
      {/* Render the actual page based on tab */}
      <div>
        <PerluKas>{activeTab === 'simpanan' || !pinjamanOn ? <SimpananPage /> : <PinjamanPage />}</PerluKas>
      </div>
    </div>
  );
}
