import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import useAppStore from '../../store/appStore';
import { ringkasKurban, sisaSlot } from '../../lib/kurban';
import { daftarKurban } from '../../lib/kurbanRpc';
import { KotakSlot } from './PilihSlot';

// Kurban yang pendaftarannya masih buka, di Home jamaah dan pengurus masjid. Kosong bila tidak ada.
export default function KartuKurban() {
  const tenant = useAppStore(s => s.activeCommunityId);
  const [hasil, setHasil] = useState({ tenant: '', kurban: [] });
  useEffect(() => {
    let hidup = true;
    daftarKurban(tenant).then(h => { if (hidup) setHasil({ tenant, kurban: h.ok ? h.kurban : [] }); });
    return () => { hidup = false; };
  }, [tenant]);
  if (hasil.tenant !== tenant) return null;
  return hasil.kurban.filter(k => !k.tutup).slice(0, 1).map(k => {
    const r = ringkasKurban(k);
    const h = k.hewan.find(x => sisaSlot(x) > 0);
    return (
      <Link key={k.id} to={`/kurban?buka=${k.kode}`} style={{ display: 'block', padding: 16, borderRadius: 20, background: '#fff', border: '1px solid #bbf7d0', color: 'inherit', textDecoration: 'none' }}>
        <span style={{ display: 'block', fontSize: 12, fontWeight: 800, color: '#15803d' }}>Patungan Kurban</span>
        <span className="lel-baris"><strong style={{ fontSize: 15 }}>{k.judul}</strong><span aria-hidden="true" style={{ fontSize: 20, fontWeight: 900 }}>›</span></span>
        {h && <KotakSlot hewan={h} />}
        <span style={{ fontSize: 13, color: '#475569' }}>{h ? `${h.nama}: terisi ${h.terisi} dari ${h.slot}, sisa ${sisaSlot(h)} slot${r.sisa > sisaSlot(h) ? `. Hewan lain masih ada ${r.sisa - sisaSlot(h)} slot.` : ''}` : 'Alhamdulillah, semua slot sudah terisi'}</span>
      </Link>
    );
  });
}
