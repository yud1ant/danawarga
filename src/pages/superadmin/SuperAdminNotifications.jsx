import { useState } from 'react';
import useAppStore from '../../store/appStore';
import { fmtDate } from '../../utils';
import CustomSelect from '../../components/CustomSelect';

export default function SuperAdminNotifications() {
  const { adminNotifs, addBroadcast } = useAppStore();
  const [tab, setTab] = useState('BROADCAST');
  const [broadcast, setBroadcast] = useState({ judul: '', pesan: '', tipe: 'info', target: 'all' });
  const [loading, setLoading] = useState(false);

  const handleKirim = () => {
    if (!broadcast.judul || !broadcast.pesan) return alert('Judul dan pesan wajib diisi');
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      addBroadcast(broadcast.judul, broadcast.pesan, broadcast.tipe, broadcast.target);
      alert('Pengumuman berhasil dikirim dan akan muncul di layar pengguna!');
      setBroadcast({ judul: '', pesan: '', tipe: 'info', target: 'all' });
    }, 500);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <h1 style={{ fontSize: 24, fontWeight: 800, color: '#f8fafc', margin: 0 }}>Pusat Pengumuman</h1>
        <p style={{ fontSize: 13, color: '#94a3b8', marginTop: 4 }}>Kirim pop-up ke pengguna dan pantau notifikasi sistem.</p>
      </div>

      <div style={{ display: 'flex', gap: 8, borderBottom: '1px solid rgba(255,255,255,.1)', paddingBottom: 10 }}>
        <button onClick={() => setTab('BROADCAST')} style={{ padding: '8px 16px', borderRadius: 8, background: tab === 'BROADCAST' ? '#dc2626' : 'transparent', color: tab === 'BROADCAST' ? '#fff' : '#94a3b8', border: 'none', cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>
          Kirim Pengumuman Pop-up
        </button>
        <button onClick={() => setTab('MASUK')} style={{ padding: '8px 16px', borderRadius: 8, background: tab === 'MASUK' ? '#dc2626' : 'transparent', color: tab === 'MASUK' ? '#fff' : '#94a3b8', border: 'none', cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>
          Notifikasi Masuk
        </button>
      </div>

      {tab === 'BROADCAST' && (
        <div style={{ background: '#1e293b', border: '1px solid rgba(255,255,255,.1)', borderRadius: 12, padding: 20 }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, color: '#f8fafc', marginBottom: 6 }}>Kirim Pengumuman Global</h2>
          <p style={{ fontSize: 12, color: '#94a3b8', marginBottom: 16 }}>Pesan ini akan muncul sebagai Pop-up / Alert di layar seluruh (atau sebagian) pengguna DANAWARGA.</p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, marginBottom: 16 }}>
            <CustomSelect 
              label="Target Penerima"
              options={[
                { id: 'all', nama: 'Semua Pengguna (Admin, Bendahara, Warga)' },
                { id: 'admin_only', nama: 'Hanya Admin Komunitas (Pengurus)' }
              ]}
              value={broadcast.target}
              onChange={val => setBroadcast({...broadcast, target: val})}
              dark={true}
            />
            <CustomSelect 
              label="Tipe Pesan"
              options={[
                { id: 'info', nama: 'Info / Pemberitahuan Umum' },
                { id: 'warning', nama: 'Peringatan / Maintenance' },
                { id: 'success', nama: 'Pembaruan Fitur / Kabar Baik' }
              ]}
              value={broadcast.tipe}
              onChange={val => setBroadcast({...broadcast, tipe: val})}
              dark={true}
            />
          </div>

          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#94a3b8', marginBottom: 6 }}>Judul Pengumuman</label>
            <input 
              placeholder="Cth: Jadwal Maintenance Server"
              value={broadcast.judul} onChange={e => setBroadcast({...broadcast, judul: e.target.value})}
              style={{ width: '100%', padding: '10px 14px', borderRadius: 8, background: '#0f172a', border: '1px solid rgba(255,255,255,.1)', color: '#f8fafc', outline: 'none', fontSize: 14 }} 
            />
          </div>

          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#94a3b8', marginBottom: 6 }}>Isi Pesan</label>
            <textarea 
              placeholder="Ketik isi pengumuman di sini..."
              value={broadcast.pesan} onChange={e => setBroadcast({...broadcast, pesan: e.target.value})} rows={4}
              style={{ width: '100%', padding: '10px 14px', borderRadius: 8, background: '#0f172a', border: '1px solid rgba(255,255,255,.1)', color: '#f8fafc', outline: 'none', fontSize: 14, resize: 'vertical' }} 
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button onClick={handleKirim} disabled={loading} style={{ background: '#dc2626', color: '#fff', padding: '12px 24px', borderRadius: 8, fontSize: 14, fontWeight: 700, border: 'none', cursor: 'pointer' }}>
              {loading ? 'Mengirim...' : '🚀 Kirim Pop-up Sekarang'}
            </button>
          </div>
        </div>
      )}

      {tab === 'MASUK' && (
        <div style={{ background: '#1e293b', border: '1px solid rgba(255,255,255,.1)', borderRadius: 12, overflow: 'hidden' }}>
          {adminNotifs.length === 0 ? (
            <div style={{ padding: 20, textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>Belum ada notifikasi masuk.</div>
          ) : adminNotifs.map((n, i) => (
            <div key={n.id} style={{ padding: '16px', borderBottom: i === adminNotifs.length - 1 ? 'none' : '1px solid rgba(255,255,255,.05)', display: 'flex', alignItems: 'center', gap: 12, background: n.isNew ? 'rgba(59, 130, 246, 0.05)' : 'transparent' }}>
              <div style={{ fontSize: 24 }}>🎉</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14, fontWeight: n.isNew ? 700 : 500, color: '#f8fafc' }}>{n.judul}</div>
                <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>{fmtDate(n.waktu)}</div>
              </div>
              {n.isNew && <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#3b82f6' }} />}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
