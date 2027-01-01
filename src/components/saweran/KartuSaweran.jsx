import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import useAppStore from '../../store/appStore';
import { fmt } from '../../utils';
import { namaKeperluan, persenSaweran } from '../../lib/saweran';
import { daftarSaweran } from '../../lib/saweranRpc';
import './Saweran.css';

// Saweran yang sedang berjalan, di Home semua anggota. Pengurus juga diberi tahu yang menunggu diperiksa.
// Kosong bila tidak ada.
export default function KartuSaweran({ pengurus = false }) {
  const tenant = useAppStore(s => s.activeCommunityId);
  const [hasil, setHasil] = useState({ tenant: '', saweran: [] });
  useEffect(() => {
    let hidup = true;
    daftarSaweran(tenant).then(h => { if (hidup) setHasil({ tenant, saweran: h.ok ? h.saweran : [] }); });
    return () => { hidup = false; };
  }, [tenant]);
  if (hasil.tenant !== tenant) return null;
  const usulan = pengurus ? hasil.saweran.filter(s => s.status === 'usulan').length : 0;
  const bukti = pengurus ? hasil.saweran.filter(s => s.status === 'jalan').reduce((n, s) => n + s.ikut.filter(i => i.keadaan === 'menunggu').length, 0) : 0;
  return (
    <>
      {(usulan > 0 || bukti > 0) && (
        <Link to="/saweran" className="saw-kartu" style={{ borderColor: '#fde68a', background: '#fffbeb' }}>
          <strong style={{ fontSize: 14, color: '#92400e' }}>Saweran: {[usulan && `${usulan} usulan`, bukti && `${bukti} bukti transfer`].filter(Boolean).join(' dan ')} menunggu diperiksa ›</strong>
        </Link>
      )}
      {hasil.saweran.filter(s => s.status === 'jalan' && !s.tutup).slice(0, 2).map(s => {
        const persen = persenSaweran(s);
        return (
          <Link key={s.id} to={`/saweran?buka=${s.id}`} className="saw-kartu">
            <span className="saw-label">Saweran · {namaKeperluan(s.keperluan)}</span>
            <strong style={{ display: 'flex', justifyContent: 'space-between', gap: 12, margin: '8px 0 2px', fontSize: 15, color: '#0f172a', overflowWrap: 'anywhere' }}>Untuk {s.untuk}<span aria-hidden="true">›</span></strong>
            {persen !== null && <div className="saw-batang"><i style={{ width: `${persen}%` }} /></div>}
            <span className="saw-ket">{s.penyumbang > 0 ? <>Terkumpul <b>{fmt(s.terkumpul)}</b> dari {s.penyumbang} orang</> : 'Belum ada yang ikut. Seikhlasnya, boleh berapa saja.'}</span>
          </Link>
        );
      })}
    </>
  );
}
