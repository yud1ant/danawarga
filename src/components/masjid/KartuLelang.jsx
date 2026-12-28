import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import useAppStore from '../../store/appStore';
import { fmt } from '../../utils';
import { ringkasLelang } from '../../lib/lelang';
import { daftarLelang } from '../../lib/lelangRpc';
import { BatangLelang } from './PilihBarang';

// Lelang yang sedang berjalan, di Home jamaah dan pengurus masjid. Kosong bila tidak ada.
export default function KartuLelang() {
  const tenant = useAppStore(s => s.activeCommunityId);
  const [hasil, setHasil] = useState({ tenant: '', lelang: [] });
  useEffect(() => {
    let hidup = true;
    daftarLelang(tenant).then(h => { if (hidup) setHasil({ tenant, lelang: h.ok ? h.lelang : [] }); });
    return () => { hidup = false; };
  }, [tenant]);
  if (hasil.tenant !== tenant) return null;
  return hasil.lelang.filter(l => !l.tutup).slice(0, 2).map(l => {
    const r = ringkasLelang(l);
    return (
      <Link key={l.id} to={`/lelang?buka=${l.kode}`} style={{ display: 'block', padding: 16, borderRadius: 20, background: '#fff', border: '1px solid #bbf7d0', color: 'inherit', textDecoration: 'none' }}>
        <span style={{ display: 'block', fontSize: 12, fontWeight: 800, color: '#15803d' }}>Lelang Amal</span>
        <span className="lel-baris"><strong style={{ fontSize: 15 }}>{l.judul}</strong><span aria-hidden="true" style={{ fontSize: 20, fontWeight: 900 }}>›</span></span>
        <BatangLelang target={r.target} sanggup={r.sanggup} terima={r.terima} />
        <span style={{ fontSize: 13, color: '#475569' }}>{r.lengkap ? 'Alhamdulillah, semua sudah disanggupi' : `Masih dicari ${fmt(r.kurang)}. Bisa ikut mulai 1 satuan.`}</span>
      </Link>
    );
  });
}
