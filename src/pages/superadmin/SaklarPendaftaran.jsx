import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { clearSuperadminSession, readSuperadminSession, superadminPendaftaran } from '../../lib/passwordAuth';

const PESAN_MAKS = 200;

// Kartu buka/tutup pendaftaran komunitas baru (SQL 47). Server memeriksa sesi superadmin.
export default function SaklarPendaftaran() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [pesan, setPesan] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);

  const terima = (hasil) => {
    setBusy(false);
    if (hasil?.unauthorized) {
      clearSuperadminSession();
      navigate('/superadmin/login', { replace: true });
      return;
    }
    if (!hasil?.ok) { setError(hasil?.error || 'Gagal memuat saklar pendaftaran.'); return; }
    setError('');
    setData(hasil);
    setPesan(hasil.pesan || '');
  };

  const kirim = (dibuka, isi) => superadminPendaftaran(readSuperadminSession()?.token || '', dibuka, isi);

  useEffect(() => {
    let batal = false;
    kirim(null, null).then(hasil => { if (!batal) terima(hasil); });
    return () => { batal = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const simpan = async (dibuka) => {
    setBusy(true);
    terima(await kirim(dibuka, pesan));
  };

  const ganti = () => {
    const tanya = data.dibuka
      ? 'Tutup pendaftaran komunitas baru?\n\nKomunitas yang sudah ada dan warga yang bergabung lewat undangan tidak terpengaruh.'
      : 'Buka lagi pendaftaran komunitas baru?';
    if (window.confirm(tanya)) simpan(!data.dibuka);
  };

  const dibuka = data?.dibuka === true;
  const pesanBerubah = !!data && pesan.trim() !== (data.pesan || '');

  return (
    <div style={{ background: '#ffffff', borderRadius: 24, padding: 28, boxShadow: '0 4px 20px rgba(0,0,0,.05)', border: '1px solid rgba(0,0,0,.05)' }}>
      <h3 style={{ fontSize: 18, fontWeight: 800, margin: '0 0 8px 0', color: '#1e293b' }}>Pendaftaran Komunitas Baru</h3>
      <p style={{ fontSize: 13, color: '#64748b', lineHeight: 1.6, margin: '0 0 16px' }}>
        Berlaku langsung, tanpa deploy. Komunitas yang sudah ada dan undangan warga tidak terpengaruh.
      </p>

      {error && <div role="alert" style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 10, padding: '10px 12px', fontSize: 13, color: '#b91c1c', marginBottom: 16 }}>{error}</div>}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'space-between', background: '#f8fafc', borderRadius: 14, padding: 16, marginBottom: 18 }}>
        <div>
          <div style={{ fontSize: 16, fontWeight: 800, color: !data ? '#64748b' : dibuka ? '#15803d' : '#b91c1c' }}>
            {!data ? (busy ? 'Memuat...' : 'Belum diketahui') : dibuka ? 'Sedang dibuka' : 'Sedang ditutup'}
          </div>
          {data?.diubah_at && (
            <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
              Terakhir diubah {new Date(data.diubah_at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={ganti}
          disabled={busy || !data}
          style={{ minHeight: 44, padding: '10px 18px', borderRadius: 12, border: 'none', fontSize: 14, fontWeight: 800, color: '#fff', background: dibuka ? '#dc2626' : '#15803d', opacity: busy || !data ? 0.55 : 1, cursor: busy || !data ? 'default' : 'pointer' }}
        >
          {dibuka || !data ? 'Tutup pendaftaran' : 'Buka pendaftaran'}
        </button>
      </div>

      <label htmlFor="pesan-pendaftaran" style={{ display: 'block', fontSize: 13, fontWeight: 700, color: '#475569', marginBottom: 6 }}>
        Pesan saat ditutup (boleh kosong)
      </label>
      <textarea
        id="pesan-pendaftaran"
        rows={2}
        maxLength={PESAN_MAKS}
        value={pesan}
        disabled={!data}
        onChange={e => setPesan(e.target.value)}
        placeholder="Contoh: Pendaftaran dibuka lagi tanggal 5 Januari."
        style={{ width: '100%', padding: 14, borderRadius: 12, border: '2px solid #e2e8f0', background: '#f8fafc', fontSize: 14, color: '#1e293b' }}
      />
      {pesanBerubah && !dibuka && (
        <button type="button" className="btn-primary" disabled={busy} onClick={() => simpan(false)} style={{ marginTop: 10, minHeight: 44, padding: '10px 18px' }}>
          Simpan pesan
        </button>
      )}
      {pesanBerubah && dibuka && (
        <div style={{ fontSize: 12, color: '#64748b', marginTop: 8 }}>Pesan ini ikut tersimpan saat pendaftaran ditutup.</div>
      )}
    </div>
  );
}
