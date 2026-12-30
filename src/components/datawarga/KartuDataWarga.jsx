import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { dataKeluargaSaya } from '../../lib/dataWargaRpc';
import { bacaPerlu, hitungPerlu, simpanPerlu } from '../../lib/perluLengkapi';

// Pemberitahuan di paling atas Home warga: muncul bila datanya belum diisi atau ada kolom baru, hilang setelah
// lengkap. Gayanya sama dengan pemberitahuan tugas admin di AppLayout.
export default function KartuDataWarga({ tenant, akun }) {
  const [perlu, setPerlu] = useState(() => bacaPerlu(tenant, akun));
  useEffect(() => {
    let hidup = true;
    dataKeluargaSaya(tenant).then(h => {
      if (!hidup || h.alasan === 'gagal') return; // sinyal putus: biarkan yang terakhir diketahui
      const p = hitungPerlu(h);
      simpanPerlu(tenant, akun, p);
      setPerlu(p);
    });
    return () => { hidup = false; };
  }, [tenant, akun]);
  if (!perlu) return null;
  return (
    <Link to="/data-warga" style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', marginBottom: 14, borderRadius: 14, border: '1px solid #fde68a', background: '#fffbeb', color: '#92400e', fontSize: 13, fontWeight: 700, textDecoration: 'none' }}>
      <span aria-hidden="true">📝</span>
      <span style={{ flex: 1 }}>{perlu.isi ? 'Lengkapi data keluarga Anda' : `Lengkapi data keluarga (${perlu.baru} baru)`}</span>
      <span style={{ fontWeight: 900, color: '#b45309' }}>{perlu.isi ? 'Isi' : 'Buka'} ›</span>
    </Link>
  );
}
