import { useState, useEffect } from 'react';
import useAppStore from '../../store/appStore';
import { fmtDate } from '../../utils';

export default function SuperAdminDashboard() {
  const { platformDonations, communities } = useAppStore();
  const [tenants, setTenants] = useState([]);

  // Build tenant list from all registered communities
  useEffect(() => {
    if (!communities || communities.length === 0) {
      setTenants([]);
      return;
    }

    const list = communities.map(comm => {
      // Fetch isolated data directly from localStorage for each community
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
        warga_count: commWarga.length,
        tgl_daftar: adminUser?.created_at || new Date().toISOString(),
        status: 'active'
      };
    });

    setTenants(list);
  }, [communities]);

  const totalWarga = tenants.reduce((s, t) => s + t.warga_count, 0);
  const activeTenants = tenants.filter(t => t.status === 'active').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <h1 style={{ fontSize: 24, fontWeight: 800, color: '#f8fafc', margin: 0 }}>Dashboard</h1>
        <p style={{ fontSize: 13, color: '#94a3b8', marginTop: 4 }}>Ringkasan sistem SaaS DANAWARGA.</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
        <div style={{ background: '#1e293b', border: '1px solid rgba(255,255,255,.1)', borderRadius: 12, padding: 16 }}>
          <div style={{ fontSize: 12, color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase' }}>Total Komunitas</div>
          <div style={{ fontSize: 28, fontWeight: 800, color: '#f8fafc', marginTop: 4 }}>{tenants.length}</div>
          <div style={{ fontSize: 12, color: '#10b981', marginTop: 4 }}>{activeTenants} Aktif</div>
        </div>
        <div style={{ background: '#1e293b', border: '1px solid rgba(255,255,255,.1)', borderRadius: 12, padding: 16 }}>
          <div style={{ fontSize: 12, color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase' }}>Total Pengguna</div>
          <div style={{ fontSize: 28, fontWeight: 800, color: '#f8fafc', marginTop: 4 }}>{totalWarga}</div>
          <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>Tersebar di {tenants.length} tenant</div>
        </div>
        <div style={{ background: '#1e293b', border: '1px solid rgba(255,255,255,.1)', borderRadius: 12, padding: 16 }}>
          <div style={{ fontSize: 12, color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase' }}>Pendapatan SaaS</div>
          <div style={{ fontSize: 28, fontWeight: 800, color: '#fca5a5', marginTop: 4 }}>
            {new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(platformDonations.reduce((s, d) => s + d.nominal, 0))}
          </div>
          <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>Total dari {platformDonations.length} dukungan</div>
        </div>
      </div>

      <div style={{ background: '#1e293b', border: '1px solid rgba(255,255,255,.1)', borderRadius: 12, overflow: 'hidden', marginTop: 8 }}>
        <div style={{ padding: '16px', borderBottom: '1px solid rgba(255,255,255,.05)' }}>
          <h2 style={{ fontSize: 15, fontWeight: 700, color: '#f8fafc', margin: 0 }}>Pendaftar Terbaru</h2>
        </div>
        <div>
          {tenants.slice(0, 5).map(t => (
            <div key={t.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', borderBottom: '1px solid rgba(255,255,255,.05)' }}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 600, color: '#f8fafc' }}>{t.nama_komunitas}</div>
                <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>Admin: {t.admin} · {t.warga_count} warga</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 12, color: '#94a3b8' }}>{fmtDate(t.tgl_daftar)}</div>
                <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 12, fontSize: 10, fontWeight: 700, marginTop: 4, background: t.status === 'active' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)', color: t.status === 'active' ? '#34d399' : '#f87171', textTransform: 'uppercase' }}>
                  {t.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
