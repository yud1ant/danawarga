import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { clearSuperadminSession, readSuperadminSession, superadminNonaktif } from '../../lib/passwordAuth';
import { fmtNumber } from './useSuperadminOverview';

const ALASAN_MAKS = 200;
const jumlah = (list, kolom) => list.reduce((n, t) => n + (Number(t[kolom]) || 0), 0);
const tombol = { flex: 1, minHeight: 48, border: 'none', borderRadius: 10, fontSize: 14, fontWeight: 800, color: '#fff', cursor: 'pointer' };

// Konfirmasi menonaktifkan / mengaktifkan lagi komunitas (SQL 52).
export default function NonaktifkanModal({ nonaktif, tenants, masihDipakai, onClose, onSelesai }) {
  const navigate = useNavigate();
  const [alasan, setAlasan] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const dipakai = nonaktif ? tenants.filter(masihDipakai) : [];

  const kirim = async () => {
    setBusy(true);
    setError('');
    const hasil = await superadminNonaktif(readSuperadminSession()?.token || '', tenants.map(t => t.id), nonaktif, alasan.trim());
    setBusy(false);
    if (hasil?.unauthorized) {
      clearSuperadminSession();
      navigate('/superadmin/login', { replace: true });
      return;
    }
    if (!hasil?.ok) { setError(hasil?.error || 'Gagal memproses.'); return; }
    onSelesai(hasil);
  };

  return (
    <div onClick={busy ? undefined : onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(2,6,23,.75)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, zIndex: 1000 }}>
      <div role="dialog" aria-modal="true" aria-labelledby="judul-nonaktif" onClick={e => e.stopPropagation()}
        style={{ width: '100%', maxWidth: 440, maxHeight: '90vh', overflowY: 'auto', background: '#0f172a', border: '1px solid rgba(255,255,255,.12)', borderRadius: 14, padding: 18, color: '#e2e8f0' }}>
        <h2 id="judul-nonaktif" style={{ fontSize: 17, fontWeight: 800, color: '#f8fafc', margin: 0 }}>
          {nonaktif ? 'Nonaktifkan' : 'Aktifkan lagi'} {fmtNumber(tenants.length)} komunitas?
        </h2>
        <p style={{ fontSize: 13, lineHeight: 1.55, color: '#cbd5e1', margin: '8px 0 12px' }}>
          {nonaktif
            ? 'Anggotanya tidak bisa membuka komunitas ini lagi. Data tidak dihapus, dan akun mereka tetap bisa dipakai di komunitas lain.'
            : 'Anggotanya bisa membuka komunitas ini lagi. Data sama seperti sebelum dinonaktifkan.'}
        </p>
        <ul style={{ listStyle: 'none', margin: 0, padding: '4px 12px', maxHeight: 200, overflowY: 'auto', background: '#1e293b', borderRadius: 10 }}>
          {tenants.map(t => (
            <li key={t.id} style={{ padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,.06)', fontSize: 13 }}>
              <div style={{ fontWeight: 700, color: '#f8fafc', overflowWrap: 'anywhere' }}>{t.nama}</div>
              <div style={{ fontSize: 12, color: '#94a3b8' }}>{fmtNumber(t.warga_total)} warga · {fmtNumber(t.txn_total)} transaksi</div>
            </li>
          ))}
        </ul>
        <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 8 }}>
          Total {fmtNumber(jumlah(tenants, 'warga_total'))} warga dan {fmtNumber(jumlah(tenants, 'txn_total'))} transaksi.
        </div>
        {dipakai.length > 0 && (
          <div role="alert" style={{ marginTop: 12, background: '#7f1d1d', border: '1px solid #dc2626', borderRadius: 8, padding: '10px 12px', fontSize: 13, lineHeight: 1.5, color: '#fecaca' }}>
            Masih ada transaksi dalam 30 hari terakhir: {dipakai.map(t => t.nama).join(', ')}.
          </div>
        )}
        {nonaktif && (
          <>
            <label htmlFor="alasan-nonaktif" style={{ display: 'block', fontSize: 13, fontWeight: 700, color: '#cbd5e1', margin: '14px 0 6px' }}>Alasan (boleh kosong, dilihat anggotanya)</label>
            <textarea id="alasan-nonaktif" rows={2} maxLength={ALASAN_MAKS} value={alasan} disabled={busy} onChange={e => setAlasan(e.target.value)}
              placeholder="Contoh: Komunitas uji coba yang sudah lama tidak dipakai."
              style={{ width: '100%', padding: 12, borderRadius: 10, border: '1px solid rgba(255,255,255,.15)', background: '#1e293b', color: '#f8fafc', fontSize: 16 }} />
          </>
        )}
        {error && <div role="alert" style={{ marginTop: 12, background: '#7f1d1d', border: '1px solid #dc2626', borderRadius: 8, padding: '10px 12px', fontSize: 13, color: '#fca5a5' }}>{error}</div>}
        <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
          <button type="button" onClick={onClose} disabled={busy} style={{ ...tombol, background: 'rgba(255,255,255,.12)' }}>Batal</button>
          <button type="button" onClick={kirim} disabled={busy} style={{ ...tombol, background: nonaktif ? '#dc2626' : '#15803d', opacity: busy ? .6 : 1 }}>
            {busy ? 'Memproses...' : nonaktif ? 'Nonaktifkan' : 'Aktifkan lagi'}
          </button>
        </div>
      </div>
    </div>
  );
}
