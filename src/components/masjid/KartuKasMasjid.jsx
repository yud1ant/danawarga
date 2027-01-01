import { useNavigate } from 'react-router-dom';
import { fmt } from '../../utils';
import { danaMasjid, sudahPilihDana } from '../../lib/masjid';
import { bukanTitipan } from '../../lib/saweran';
import DanaMasjidSheet from './DanaMasjidSheet';
import { AngkaKas } from '../StatusKas';
import { useKasSiap } from '../../lib/kasSiap';

// Kartu kas di Home pengurus masjid.
export default function KartuKasMasjid({ funds, txns, settings, setModal }) {
  const navigate = useNavigate();
  const siap = useKasSiap();
  const dana = danaMasjid({ funds, txns, settings });
  const kecil = { padding: '11px 8px', borderRadius: 12, border: '1px solid #e2e8f0', background: '#f8fafc', color: '#0f172a', fontSize: 13, fontWeight: 800, cursor: 'pointer' };
  return (
    <div style={{ background: '#fff', border: '1px solid #f1f5f9', borderRadius: 20, padding: 16, boxShadow: '0 1px 2px rgba(15,23,42,.04)' }}>
      <div style={{ fontSize: 12, fontWeight: 800, color: '#64748b' }}>Saldo kas masjid</div>
      <div style={{ fontSize: 26, fontWeight: 900, color: '#0f172a', margin: '2px 0 8px' }}><AngkaKas>{fmt((funds || []).filter(bukanTitipan).reduce((sum, f) => sum + Number(f.saldo || 0), 0))}</AngkaKas></div>
      {dana.map(d => (
        <div key={d.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '7px 0', borderTop: '1px solid #f1f5f9', fontSize: 13 }}>
          <span style={{ color: '#475569', fontWeight: 600, minWidth: 0, overflowWrap: 'anywhere' }}>{d.nama}</span>
          <span style={{ fontWeight: 800, color: '#0f172a', whiteSpace: 'nowrap' }}>{siap ? fmt(d.saldo) : '…'}</span>
        </div>
      ))}
      <button type="button" onClick={() => setModal({ type: 'dana_masjid', content: <DanaMasjidSheet /> })} style={{ border: 'none', background: 'none', padding: '8px 0 12px', color: '#e11d48', fontSize: 13, fontWeight: 800, cursor: 'pointer' }}>
        {sudahPilihDana(dana) ? '+ Tambah dana' : '+ Pilih dana masjid'}
      </button>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <button type="button" className="btn-success btn-block" style={{ margin: 0, padding: '13px 6px', fontSize: 14 }} onClick={() => setModal({ type: 'lainlain' })}>+ Infaq / Donasi</button>
        <button type="button" className="btn-danger btn-block" style={{ margin: 0, padding: '13px 6px', fontSize: 14 }} onClick={() => setModal({ type: 'pengeluaran' })}>− Pengeluaran</button>
        <button type="button" style={kecil} onClick={() => navigate('/laporan?jenis=jumat')}>Laporan Jumat</button>
        <button type="button" style={kecil} onClick={() => navigate('/rencana-keuangan')}>Rencana</button>
        <button type="button" style={kecil} onClick={() => navigate('/lelang')}>Lelang Amal</button>
        <button type="button" style={kecil} onClick={() => navigate('/kurban')}>Patungan Kurban</button>
      </div>
    </div>
  );
}
