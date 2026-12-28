import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import useAppStore from '../../store/appStore';
import { dataKeluargaSaya } from '../../lib/dataWargaRpc';
import './DataWarga.css';

// Pengingat di Home warga: muncul bila datanya belum diisi atau ada kolom baru, hilang setelah lengkap.
export default function KartuDataWarga() {
  const tenant = useAppStore(s => s.activeCommunityId);
  const [perlu, setPerlu] = useState(null);
  useEffect(() => {
    let hidup = true;
    // Hanya jumlahnya yang disimpan di sini, isian keluarganya tidak.
    dataKeluargaSaya(tenant).then(h => { if (hidup) setPerlu(h.ok && h.aktif && h.warga_id ? { tenant, isi: !h.keluarga, baru: h.baru } : null); });
    return () => { hidup = false; };
  }, [tenant]);
  if (perlu?.tenant !== tenant || (!perlu.isi && !perlu.baru)) return null;
  return (
    <Link to="/data-warga" className="dt-kartu">
      <span><b>Lengkapi data keluarga</b>{perlu.isi ? 'Untuk keperluan administrasi. Hanya bisa dilihat admin dan keluarga Anda.' : `Ada ${perlu.baru} data baru yang perlu diisi.`}</span>
      <i aria-hidden="true">›</i>
    </Link>
  );
}
