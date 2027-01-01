// Menyapa pendaftar lewat WhatsApp (SQL 71). Pesannya hanya disiapkan; superadmin sendiri yang mengirim.
import { useState } from 'react';
import { linkKirimWa } from '../../lib/linkBukti';
import { JAWABAN_SAPA, pesanSapa } from '../../lib/sapaPendaftar';
import { fmtDate } from '../../utils';

const dasar = { minHeight: 44, borderRadius: 8, padding: '8px 12px', fontSize: 12, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', textDecoration: 'none' };
const abu = { ...dasar, background: 'rgba(203,213,225,.12)', color: '#cbd5e1', border: '1px solid rgba(203,213,225,.35)' };

export default function KontakPendaftar({ tenant, onUbah }) {
  const [hapus, setHapus] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [error, setError] = useState('');
  const { wa, disapa_at: disapa, jawaban } = tenant.kontak;
  const ubah = async (aksi, nilai = '') => {
    if (sibuk) return;
    setSibuk(true); setError('');
    const pesan = await onUbah(tenant.id, aksi, nilai);
    setSibuk(false);
    if (pesan) setError(pesan); else setHapus(false);
  };

  return (
    <div style={{ marginTop: 10, padding: 10, borderRadius: 10, background: 'rgba(16,185,129,.08)', border: '1px solid rgba(16,185,129,.3)' }}>
      <div style={{ fontSize: 12, color: '#cbd5e1' }}>
        WhatsApp: <strong style={{ color: '#f8fafc' }}>+{wa}</strong>{disapa ? ` · disapa ${fmtDate(disapa)}` : ' · belum disapa'}
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
        <a href={linkKirimWa(wa, pesanSapa(tenant))} target="_blank" rel="noopener noreferrer" style={{ ...dasar, background: '#15803d', color: '#fff', border: '1px solid #15803d' }}>Sapa lewat WA</a>
        {!hapus && <button type="button" disabled={sibuk} onClick={() => setHapus(true)} style={abu}>Hapus nomor</button>}
        {hapus && <>
          <button type="button" disabled={sibuk} onClick={() => ubah('hapus')} style={{ ...dasar, background: '#dc2626', color: '#fff', border: '1px solid #dc2626' }}>Ya, hapus nomornya</button>
          <button type="button" disabled={sibuk} onClick={() => setHapus(false)} style={abu}>Batal</button>
        </>}
      </div>
      <div style={{ fontSize: 12, color: '#94a3b8', margin: '10px 0 6px' }}>Sudah disapa? Tandai jawabannya:</div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {JAWABAN_SAPA.map(([id, teks]) => {
          const on = jawaban === id;
          return <button key={id} type="button" aria-pressed={on} disabled={sibuk} onClick={() => ubah(on ? 'batal' : 'sapa', on ? '' : id)} style={{ ...abu, ...(on ? { background: '#f8fafc', color: '#0f172a' } : {}) }}>{teks}</button>;
        })}
      </div>
      {error && <div role="alert" style={{ fontSize: 12, color: '#fca5a5', marginTop: 8 }}>{error}</div>}
    </div>
  );
}
