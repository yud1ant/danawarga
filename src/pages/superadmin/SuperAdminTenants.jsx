import { useMemo, useState } from 'react';
import { fmtDate } from '../../utils';
import useSuperadminOverview, { fmtNumber, fmtRelative } from './useSuperadminOverview';
import ResetAdminPasswordModal from './ResetAdminPasswordModal';

const SORTS = {
  terbaru: { label: 'Terbaru daftar', fn: (a, b) => Date.parse(b.created_at || 0) - Date.parse(a.created_at || 0) },
  aktif: { label: 'Aktivitas terakhir', fn: (a, b) => Date.parse(b.txn_terakhir || 0) - Date.parse(a.txn_terakhir || 0) },
  warga: { label: 'Jumlah warga', fn: (a, b) => (b.warga_total || 0) - (a.warga_total || 0) },
  nama: { label: 'Nama (A-Z)', fn: (a, b) => String(a.nama).localeCompare(String(b.nama), 'id') },
};

export default function SuperAdminTenants() {
  const { data, loading, error, reload } = useSuperadminOverview();
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('terbaru');
  const [resetTenant, setResetTenant] = useState(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = (data?.tenants || []).filter(t => !q || [t.nama, t.admin_nama, t.admin_username, t.admin_no_hp, t.id]
      .some(v => String(v || '').toLowerCase().includes(q)));
    return [...list].sort(SORTS[sort].fn);
  }, [data, search, sort]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 800, color: '#f8fafc', margin: 0 }}>Manajemen Komunitas</h1>
          <p style={{ fontSize: 13, color: '#94a3b8', marginTop: 4 }}>
            {data ? `${fmtNumber(data.tenants.length)} komunitas terdaftar di DANAWARGA.` : 'Daftar semua komunitas yang menggunakan DANAWARGA.'}
          </p>
        </div>
        <button onClick={reload} disabled={loading} style={{ background: 'rgba(255,255,255,.08)', color: '#e2e8f0', border: '1px solid rgba(255,255,255,.1)', borderRadius: 8, padding: '8px 12px', fontSize: 12, fontWeight: 600, cursor: loading ? 'wait' : 'pointer' }}>
          {loading ? 'Memuat...' : '↻ Muat ulang'}
        </button>
      </div>

      {error && (
        <div style={{ background: '#7f1d1d', border: '1px solid #dc2626', borderRadius: 8, padding: '10px 12px', fontSize: 13, color: '#fca5a5' }}>{error}</div>
      )}

      <div style={{ background: 'rgba(59,130,246,.1)', border: '1px solid rgba(59,130,246,.3)', borderRadius: 8, padding: '10px 12px', fontSize: 12, color: '#bfdbfe' }}>
        Reset password di sini khusus akun admin komunitas. Password warga tetap direset oleh admin komunitas masing-masing.
        Aksi bekukan komunitas masih disiapkan.
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <input
          type="text"
          placeholder="Cari komunitas, nama/username admin, atau no HP..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{ flex: '1 1 240px', padding: '10px 14px', borderRadius: 8, background: '#1e293b', border: '1px solid rgba(255,255,255,.1)', color: '#f8fafc', outline: 'none' }}
        />
        <select
          value={sort}
          onChange={e => setSort(e.target.value)}
          style={{ flex: '0 1 200px', padding: '10px 12px', borderRadius: 8, background: '#1e293b', border: '1px solid rgba(255,255,255,.1)', color: '#f8fafc' }}
        >
          {Object.entries(SORTS).map(([key, s]) => <option key={key} value={key}>Urut: {s.label}</option>)}
        </select>
      </div>

      <div style={{ background: '#1e293b', border: '1px solid rgba(255,255,255,.1)', borderRadius: 12, overflow: 'hidden' }}>
        {loading && !data && <div style={{ padding: 24, textAlign: 'center', color: '#94a3b8' }}>Memuat data komunitas...</div>}
        {data && filtered.length === 0 && <div style={{ padding: 24, textAlign: 'center', color: '#94a3b8' }}>Tidak ada komunitas yang cocok.</div>}
        {filtered.map(t => {
          const active = t.status === 'active';
          return (
            <div key={t.id} style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottom: '1px solid rgba(255,255,255,.05)', gap: 12 }}>
              <div style={{ flex: '1 1 240px', minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <div style={{ fontSize: 15, fontWeight: 700, color: '#f8fafc' }}>{t.nama}</div>
                  <span style={{ display: 'inline-block', padding: '2px 6px', borderRadius: 6, fontSize: 9, fontWeight: 700, background: active ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)', color: active ? '#34d399' : '#f87171', textTransform: 'uppercase' }}>
                    {t.status}
                  </span>
                  {t.jenis && <span style={{ fontSize: 10, color: '#64748b' }}>{t.jenis}</span>}
                </div>
                <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>
                  Admin: <span style={{ color: '#cbd5e1' }}>{t.admin_nama || '-'}</span>
                  {t.admin_username ? ` · @${t.admin_username}` : ''}
                  {t.admin_no_hp ? ` · ${t.admin_no_hp}` : ''}
                </div>
                <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                  Terdaftar: {t.created_at ? fmtDate(t.created_at) : '-'} · Kode: {t.id}
                </div>
                <button
                  onClick={() => setResetTenant(t)}
                  style={{ marginTop: 8, background: 'rgba(245,158,11,.15)', color: '#fbbf24', border: '1px solid rgba(245,158,11,.35)', borderRadius: 8, padding: '5px 10px', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
                >
                  🔑 Reset password admin
                </button>
              </div>

              <div style={{ display: 'flex', gap: 16, flexShrink: 0, textAlign: 'right' }}>
                <div>
                  <div style={{ fontSize: 16, fontWeight: 800, color: '#f8fafc' }}>{fmtNumber(t.warga_aktif)}</div>
                  <div style={{ fontSize: 10, color: '#64748b' }}>warga aktif</div>
                </div>
                <div>
                  <div style={{ fontSize: 16, fontWeight: 800, color: '#f8fafc' }}>{fmtNumber(t.txn_total)}</div>
                  <div style={{ fontSize: 10, color: '#64748b' }}>transaksi</div>
                </div>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: t.txn_30_hari > 0 ? '#34d399' : '#94a3b8', marginTop: 3 }}>{fmtRelative(t.txn_terakhir)}</div>
                  <div style={{ fontSize: 10, color: '#64748b' }}>aktivitas terakhir</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {resetTenant && <ResetAdminPasswordModal tenant={resetTenant} onClose={() => setResetTenant(null)} />}
    </div>
  );
}
