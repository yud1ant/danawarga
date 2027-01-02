import { useState } from 'react';
import { createPortal } from 'react-dom';
import useAppStore from '../store/appStore';
import useAuthStore from '../store/authStore';
import KembaliTutup from './KembaliTutup';
import { copyText } from '../lib/inviteLink';
import { linkKirimWa, siapkanBukti } from '../lib/linkBukti';

// Tombol kirim: tautan biasa (bukan window.open) supaya tidak diblokir browser HP.
export function TombolKirimBukti({ teks, nomor, garis = false }) {
  const [tersalin, setTersalin] = useState(false);
  if (garis) return (
    <div className="hf-kirim">
      <a className="hd-garis" href={linkKirimWa(nomor, teks)} target="_blank" rel="noopener noreferrer">Kirim bukti lewat WhatsApp</a>
      <button type="button" className="hf-taut" data-salin onClick={async () => setTersalin(await copyText(teks))}>{tersalin ? 'Teks tersalin' : 'Salin teksnya'}</button>
    </div>
  );
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
      <button type="button" className="btn-ghost" style={{ minHeight: 46, margin: 0 }} onClick={async () => setTersalin(await copyText(teks))}>
        {tersalin ? '✓ Tersalin' : 'Salin teks'}
      </button>
      <a className="btn-success" style={{ minHeight: 46, margin: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none', boxSizing: 'border-box', borderRadius: 12, fontWeight: 700, fontSize: 14 }}
        href={linkKirimWa(nomor, teks)} target="_blank" rel="noopener noreferrer">Kirim WA</a>
    </div>
  );
}

// Muncul setelah pengurus menyetujui transfer warga.
export function DialogBuktiSiap({ bukti, onTutup }) {
  return createPortal(
    <div style={{ position: 'fixed', inset: 0, zIndex: 1050, background: 'rgba(15,23,42,.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 18 }} onClick={onTutup}>
      <KembaliTutup onTutup={onTutup} />
      <div role="dialog" aria-modal="true" aria-labelledby="bukti-siap-judul" onClick={e => e.stopPropagation()}
        style={{ width: '100%', maxWidth: 380, maxHeight: '88dvh', overflowY: 'auto', background: '#fff', borderRadius: 18, padding: 20, boxSizing: 'border-box' }}>
        <h3 id="bukti-siap-judul" style={{ margin: 0, fontSize: 17, fontWeight: 800, color: '#0f172a' }}>Transfer sudah dicatat</h3>
        <p style={{ margin: '4px 0 12px', fontSize: 14, lineHeight: 1.5, color: '#475569' }}>Kirim buktinya ke {bukti.nama || 'warga'}?{bukti.nomor ? '' : ' Nomor HP belum terisi, jadi pilih kontaknya di WhatsApp.'}</p>
        <div style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontSize: 13, lineHeight: 1.5, color: '#334155', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, padding: 12, marginBottom: 12 }}>{bukti.teks}</div>
        <TombolKirimBukti teks={bukti.teks} nomor={bukti.nomor} />
        <button type="button" className="btn-ghost btn-block" style={{ marginTop: 10, minHeight: 46 }} onClick={onTutup}>Selesai</button>
      </div>
    </div>,
    document.body,
  );
}

// Dipakai di Rincian Transaksi. wargaId = penyetor.
export default function BagikanBukti({ sumber, refId, wargaId }) {
  const tenantId = useAppStore(s => s.activeCommunityId);
  const user = useAuthStore(s => s.user);
  const laporanSaya = useAppStore(s => sumber === 'TR' && (s.transferReports || []).some(r => r.id === refId && r.warga_id === (user?.warga_id || user?.id)));
  const [memuat, setMemuat] = useState(false);
  const [bukti, setBukti] = useState(null);

  const buat = async () => {
    setMemuat(true);
    setBukti(await siapkanBukti({ sumber, ref: refId, tenantId, wargaId, wargaList: useAppStore.getState().wargaList }));
    setMemuat(false);
  };

  // Server tetap yang memutuskan; ini hanya supaya tombolnya tidak tampil sia-sia.
  const boleh = (user?.roles || []).some(r => r === 'admin' || r === 'bendahara') || wargaId === (user?.warga_id || user?.id) || laporanSaya;
  if (!boleh) return null;

  if (bukti?.teks) return <TombolKirimBukti teks={bukti.teks} nomor={bukti.nomor} />;
  return (
    <div>
      <button type="button" className="btn-success btn-block" style={{ margin: 0, minHeight: 46 }} disabled={memuat} onClick={buat}>
        {memuat ? 'Menyiapkan…' : sumber === 'ARISAN' ? 'Bagikan bukti pencairan' : 'Bagikan bukti setoran'}
      </button>
      {bukti?.pesan && <div role="status" style={{ marginTop: 6, fontSize: 13, lineHeight: 1.5, color: '#b45309' }}>{bukti.pesan}</div>}
    </div>
  );
}
