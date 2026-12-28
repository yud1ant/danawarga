import { Link } from 'react-router-dom';
import useAppStore from '../../store/appStore';
import { tampilDataWarga } from '../../lib/fiturKomunitas';
import { labelMasjid } from '../../lib/masjid';
import './DataWarga.css';

// Jalan pintas admin di Dashboard, di bawah kartu Sapa warga.
export default function TombolDataWarga() {
  const settings = useAppStore(s => s.settings);
  if (!tampilDataWarga(settings, true)) return null;
  const siap = settings.data_warga_aktif === true;
  return (
    <Link to="/data-warga" className="dt-kartu" style={{ marginTop: 12 }}>
      <span><b>{labelMasjid('Data Warga', settings)}</b>{siap ? 'Data keluarga, statistik, dan unduh Excel.' : 'KK, anggota keluarga, dan statistik umur. Belum diatur, ketuk untuk mulai.'}</span>
      <i aria-hidden="true">›</i>
    </Link>
  );
}
