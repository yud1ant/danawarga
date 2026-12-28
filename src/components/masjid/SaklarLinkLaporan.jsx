import { useState } from 'react';
import useAppStore from '../../store/appStore';
import { dataMasjid } from '../../lib/masjid';
import { simpanDataMasjid, useMasjidSiap } from '../../lib/masjidSimpan';

// Menyala secara bawaan. Langsung tersimpan saat ditekan.
export default function SaklarLinkLaporan() {
  const siap = useMasjidSiap();
  const nyala = useAppStore(s => dataMasjid(s.settings).link_laporan !== false);
  const setToast = useAppStore(s => s.setToast);
  const [sibuk, setSibuk] = useState(false);
  if (!siap) return null;
  const ganti = async () => {
    if (sibuk) return;
    setSibuk(true);
    const hasil = await simpanDataMasjid(m => ({ ...m, link_laporan: !nyala }));
    setSibuk(false);
    setToast(hasil.success ? `Link Laporan Jumat ${nyala ? 'dimatikan' : 'dinyalakan'}` : 'Belum tersimpan. Periksa sinyal lalu coba lagi.', hasil.success ? 'success' : 'error');
  };
  return (
    <button type="button" role="switch" aria-checked={nyala} disabled={sibuk} onClick={ganti}
      style={{ width: '100%', minHeight: 44, display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16, padding: '12px 14px', borderRadius: 12, border: '1px solid #e2e8f0', background: '#fff', textAlign: 'left', font: 'inherit', cursor: 'pointer' }}>
      <span style={{ flex: 1, minWidth: 0 }}>
        <b style={{ display: 'block', fontSize: 13, color: '#0f172a' }}>Link Laporan Jumat</b>
        <span style={{ fontSize: 12, lineHeight: 1.5, color: '#64748b' }}>Jamaah membuka laporan dari WA tanpa login. Nama donatur tidak ditampilkan. Jika dimatikan, semua link yang sudah dikirim ikut tidak bisa dibuka.</span>
      </span>
      <span aria-hidden="true" style={{ flex: 'none', width: 44, height: 26, borderRadius: 13, background: nyala ? '#15803d' : '#cbd5e1', position: 'relative', transition: 'background .15s' }}>
        <span style={{ position: 'absolute', top: 3, left: nyala ? 21 : 3, width: 20, height: 20, borderRadius: 10, background: '#fff', transition: 'left .15s' }} />
      </span>
    </button>
  );
}
