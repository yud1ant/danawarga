import { Link } from 'react-router-dom';
import useAppStore from '../../store/appStore';
import { labelMasjid } from '../../lib/masjid';
import './DataWarga.css';

// Jalan pintas admin di Dashboard, hanya untuk komunitas selain RT/RW (mis. Data Jamaah).
// RT/RW sudah punya ikon Data Warga di Home (jalanPintas), jadi kartunya tidak diulang di sini.
export default function TombolDataWarga() {
  const settings = useAppStore(s => s.settings);
  if (settings?.data_warga_aktif !== true || settings.jenis_komunitas === 'RT/RW') return null;
  return (
    <Link to="/data-warga" className="dt-kartu" style={{ marginTop: 12 }}>
      <span><b>{labelMasjid('Data Warga', settings)}</b>Data, statistik, dan unduh Excel.</span>
      <i aria-hidden="true">›</i>
    </Link>
  );
}
