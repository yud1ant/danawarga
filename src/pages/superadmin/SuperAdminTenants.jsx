import { useState, useEffect } from 'react';
import useAppStore from '../../store/appStore';
import { fmtDate } from '../../utils';

export default function SuperAdminTenants() {
  const { communities } = useAppStore();
  const [tenants, setTenants] = useState([]);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!communities || communities.length === 0) {
      setTenants([]);
      return;
    }

    const list = communities.map(comm => {
      let commWarga = [];
      let commSettings = null;
      try {
        const rawWarga = localStorage.getItem(`dw_${comm.id}_warga`);
        if (rawWarga) commWarga = JSON.parse(rawWarga);
        
        const rawSettings = localStorage.getItem(`dw_${comm.id}_settings`);
        if (rawSettings) commSettings = JSON.parse(rawSettings);
      } catch (e) {
        console.error('Error parsing tenant data', e);
      }

      const adminUser = commWarga.find(w => (w.roles || []).includes('admin'));
      return {
        id: comm.id,
        nama_komunitas: commSettings?.nama_komunitas || comm.nama,
        admin: adminUser?.nama || '-',
        hp: adminUser?.hp || '-',
        warga_count: commWarga.length,
        tgl_daftar: adminUser?.created_at || new Date().toISOString(),
        status: comm.status || 'active'
      };
    });

    setTenants(list);
  }, [communities]);

  const filtered = tenants.filter(t => t.nama_komunitas.toLowerCase().includes(search.toLowerCase()) || t.admin.toLowerCase().includes(search.toLowerCase()));

  const [armedResetId, setArmedResetId] = useState(null);
  const [armedStatusId, setArmedStatusId] = useState(null);
  const [armedDeleteId, setArmedDeleteId] = useState(null);

  const handleDelete = (id) => {
    if (armedDeleteId !== id) {
      setArmedDeleteId(id);
      setTimeout(() => setArmedDeleteId(null), 3000);
      return;
    }

    try {
      const rawComms = localStorage.getItem('dw_communities');
      if (rawComms) {
        const commsList = JSON.parse(rawComms);
        const updatedComms = commsList.filter(c => c.id !== id);
        
        // Remove from storage
        localStorage.setItem('dw_communities', JSON.stringify(updatedComms));
        localStorage.removeItem(`dw_${id}_warga`);
        localStorage.removeItem(`dw_${id}_settings`);
        localStorage.removeItem(`dw_${id}_funds`);
        localStorage.removeItem(`dw_${id}_history`);
        
        // Update App state
        useAppStore.setState({ communities: updatedComms });
        setTenants(prev => prev.filter(t => t.id !== id));
      }
    } catch (e) {
      console.error('Gagal menghapus tenant', e);
    }
    setArmedDeleteId(null);
  };

  const handleToggleStatus = (id, currentStatus) => {
    if (armedStatusId !== id) {
      setArmedStatusId(id);
      setTimeout(() => setArmedStatusId(null), 3000);
      return;
    }

    const newStatus = currentStatus === 'active' ? 'suspended' : 'active';
    
    // Update local state
    setTenants(prev => prev.map(t => t.id === id ? { ...t, status: newStatus } : t));
    
    // Update permanent storage in dw_communities
    try {
      const rawComms = localStorage.getItem('dw_communities');
      if (rawComms) {
        const commsList = JSON.parse(rawComms);
        const updatedComms = commsList.map(c => c.id === id ? { ...c, status: newStatus } : c);
        localStorage.setItem('dw_communities', JSON.stringify(updatedComms));
        useAppStore.setState({ communities: updatedComms });
      }
    } catch (e) {
      console.error('Failed to save status', e);
    }
    
    setArmedStatusId(null);
  };

  const handleResetPass = (id) => {
    if (armedResetId !== id) {
      setArmedResetId(id);
      setTimeout(() => setArmedResetId(null), 3000);
      return;
    }

    try {
      const rawWarga = localStorage.getItem(`dw_${id}_warga`);
      if (rawWarga) {
        const wargaList = JSON.parse(rawWarga);
        const updatedWarga = wargaList.map(w => 
          (w.roles || []).includes('admin') ? { ...w, password: 'admin123' } : w
        );
        localStorage.setItem(`dw_${id}_warga`, JSON.stringify(updatedWarga));
        window.alert('Password admin berhasil direset menjadi: admin123');
      } else {
        window.alert('Data admin tidak ditemukan untuk tenant ini.');
      }
    } catch (e) {
      window.alert('Gagal mereset password: ' + e.message);
    }
    setArmedResetId(null);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <h1 style={{ fontSize: 24, fontWeight: 800, color: '#f8fafc', margin: 0 }}>Manajemen Komunitas</h1>
        <p style={{ fontSize: 13, color: '#94a3b8', marginTop: 4 }}>Daftar semua penyewa/komunitas yang menggunakan aplikasi DANAWARGA.</p>
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <input 
          type="text" 
          placeholder="Cari komunitas atau nama admin..." 
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{ flex: 1, padding: '10px 14px', borderRadius: 8, background: '#1e293b', border: '1px solid rgba(255,255,255,.1)', color: '#f8fafc', outline: 'none' }} 
        />
      </div>

      <div style={{ background: '#1e293b', border: '1px solid rgba(255,255,255,.1)', borderRadius: 12, overflow: 'hidden' }}>
        {filtered.length === 0 ? <div style={{ padding: 24, textAlign: 'center', color: '#94a3b8' }}>Tidak ada data komunitas</div> : 
          filtered.map(t => (
            <div key={t.id} style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', padding: '16px', borderBottom: '1px solid rgba(255,255,255,.05)', gap: 12 }}>
              <div style={{ flex: '1 1 200px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div style={{ fontSize: 15, fontWeight: 700, color: '#f8fafc' }}>{t.nama_komunitas}</div>
                  <span style={{ display: 'inline-block', padding: '2px 6px', borderRadius: 6, fontSize: 9, fontWeight: 700, background: t.status === 'active' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)', color: t.status === 'active' ? '#34d399' : '#f87171', textTransform: 'uppercase' }}>
                    {t.status}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>
                  Admin: <span style={{ color: '#cbd5e1' }}>{t.admin}</span> ({t.hp})
                </div>
                <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                  Terdaftar: {fmtDate(t.tgl_daftar)} · {t.warga_count} warga
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <button 
                  onClick={() => handleResetPass(t.id)} 
                  style={{ 
                    padding: '6px 12px', 
                    borderRadius: 6, 
                    fontSize: 12, 
                    fontWeight: 600, 
                    background: armedResetId === t.id ? '#dc2626' : 'rgba(255,255,255,.05)', 
                    color: armedResetId === t.id ? '#fff' : '#e2e8f0', 
                    border: armedResetId === t.id ? '1px solid #ef4444' : '1px solid rgba(255,255,255,.1)', 
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                >
                  {armedResetId === t.id ? '⚠️ Yakin Reset?' : '🔑 Reset Pass'}
                </button>
                <button 
                  onClick={() => handleToggleStatus(t.id, t.status)} 
                  style={{ 
                    padding: '6px 12px', 
                    borderRadius: 6, 
                    fontSize: 12, 
                    fontWeight: 600, 
                    background: armedStatusId === t.id ? '#dc2626' : (t.status === 'active' ? 'rgba(239, 68, 68, 0.2)' : 'rgba(16, 185, 129, 0.2)'), 
                    color: armedStatusId === t.id ? '#fff' : (t.status === 'active' ? '#fca5a5' : '#6ee7b7'), 
                    border: 'none', 
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                >
                  {armedStatusId === t.id ? '⚠️ Yakin?' : (t.status === 'active' ? '🚫 Suspend' : '✅ Activate')}
                </button>
                <button 
                  onClick={() => handleDelete(t.id)} 
                  style={{ 
                    padding: '6px 12px', 
                    borderRadius: 6, 
                    fontSize: 12, 
                    fontWeight: 600, 
                    background: armedDeleteId === t.id ? '#000' : 'rgba(239, 68, 68, 0.1)', 
                    color: armedDeleteId === t.id ? '#fff' : '#ef4444', 
                    border: '1px solid rgba(239, 68, 68, 0.2)', 
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                >
                  {armedDeleteId === t.id ? '🔥 Yakin Hapus?' : '🗑️'}
                </button>
              </div>
            </div>
          ))
        }
      </div>
    </div>
  );
}
