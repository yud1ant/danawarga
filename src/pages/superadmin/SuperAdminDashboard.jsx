import { fmtDate } from '../../utils';
import useSuperadminOverview, { fmtNumber, fmtRupiah, fmtRelative } from './useSuperadminOverview';

const card = { background: '#1e293b', border: '1px solid rgba(255,255,255,.1)', borderRadius: 12, padding: 16 };
const label = { fontSize: 12, color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase' };
const big = { fontSize: 28, fontWeight: 800, color: '#f8fafc', marginTop: 4 };
const sub = { fontSize: 12, color: '#94a3b8', marginTop: 4 };

function StatusBadge({ status }) {
  const active = status === 'active';
  return (
    <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 12, fontSize: 10, fontWeight: 700, marginTop: 4, background: active ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)', color: active ? '#34d399' : '#f87171', textTransform: 'uppercase' }}>
      {status}
    </span>
  );
}

export default function SuperAdminDashboard() {
  const { data, loading, error, reload } = useSuperadminOverview();
  const s = data?.summary || {};
  const tenants = data?.tenants || [];
  const aktifTerbaru = [...tenants]
    .filter(t => t.txn_terakhir)
    .sort((a, b) => Date.parse(b.txn_terakhir) - Date.parse(a.txn_terakhir))
    .slice(0, 5);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 800, color: '#f8fafc', margin: 0 }}>Dashboard</h1>
          <p style={{ fontSize: 13, color: '#94a3b8', marginTop: 4 }}>
            Ringkasan sistem SaaS DANAWARGA{data?.generated_at ? ` · data per ${new Date(data.generated_at).toLocaleString('id-ID')}` : ''}.
          </p>
        </div>
        <button onClick={reload} disabled={loading} style={{ background: 'rgba(255,255,255,.08)', color: '#e2e8f0', border: '1px solid rgba(255,255,255,.1)', borderRadius: 8, padding: '8px 12px', fontSize: 12, fontWeight: 600, cursor: loading ? 'wait' : 'pointer' }}>
          {loading ? 'Memuat...' : '↻ Muat ulang'}
        </button>
      </div>

      {error && (
        <div style={{ background: '#7f1d1d', border: '1px solid #dc2626', borderRadius: 8, padding: '10px 12px', fontSize: 13, color: '#fca5a5' }}>{error}</div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
        <div style={card}>
          <div style={label}>Total Komunitas</div>
          <div style={big}>{loading && !data ? '…' : fmtNumber(s.komunitas)}</div>
          <div style={{ ...sub, color: '#10b981' }}>{fmtNumber(s.komunitas_aktif_30)} aktif bertransaksi 30 hari</div>
          <div style={sub}>{fmtNumber(s.komunitas_tanpa_warga)} belum punya warga</div>
        </div>
        <div style={card}>
          <div style={label}>Total Pengguna</div>
          <div style={big}>{loading && !data ? '…' : fmtNumber(s.akun)}</div>
          <div style={sub}>{fmtNumber(s.warga_aktif)} keanggotaan aktif dari {fmtNumber(s.warga_total)} data warga</div>
        </div>
        <div style={card}>
          <div style={label}>Transaksi</div>
          <div style={big}>{loading && !data ? '…' : fmtNumber(s.transaksi_total)}</div>
          <div style={sub}>{fmtNumber(s.transaksi_30_hari)} dalam 30 hari terakhir</div>
        </div>
        <div style={card}>
          <div style={label}>Pendapatan SaaS</div>
          <div style={{ ...big, color: '#fca5a5' }}>{loading && !data ? '…' : fmtRupiah(s.donasi_total)}</div>
          <div style={sub}>Total dari {fmtNumber(s.donasi_jumlah)} dukungan</div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 12 }}>
        <div style={{ ...card, padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: 16, borderBottom: '1px solid rgba(255,255,255,.05)' }}>
            <h2 style={{ fontSize: 15, fontWeight: 700, color: '#f8fafc', margin: 0 }}>Pendaftar Terbaru</h2>
          </div>
          {tenants.length === 0 && !loading && <div style={{ padding: 16, fontSize: 13, color: '#94a3b8' }}>Belum ada komunitas.</div>}
          {tenants.slice(0, 5).map(t => (
            <div key={t.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', borderBottom: '1px solid rgba(255,255,255,.05)', gap: 8 }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 600, color: '#f8fafc', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.nama}</div>
                <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>Admin: {t.admin_nama || '-'} · {fmtNumber(t.warga_total)} warga</div>
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <div style={{ fontSize: 12, color: '#94a3b8' }}>{t.created_at ? fmtDate(t.created_at) : '-'}</div>
                <StatusBadge status={t.status} />
              </div>
            </div>
          ))}
        </div>

        <div style={{ ...card, padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: 16, borderBottom: '1px solid rgba(255,255,255,.05)' }}>
            <h2 style={{ fontSize: 15, fontWeight: 700, color: '#f8fafc', margin: 0 }}>Aktivitas Terakhir</h2>
          </div>
          {aktifTerbaru.length === 0 && !loading && <div style={{ padding: 16, fontSize: 13, color: '#94a3b8' }}>Belum ada transaksi.</div>}
          {aktifTerbaru.map(t => (
            <div key={t.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', borderBottom: '1px solid rgba(255,255,255,.05)', gap: 8 }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 600, color: '#f8fafc', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.nama}</div>
                <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>{fmtNumber(t.txn_30_hari)} transaksi 30 hari · {fmtNumber(t.txn_total)} total</div>
              </div>
              <div style={{ fontSize: 12, color: '#cbd5e1', flexShrink: 0 }}>{fmtRelative(t.txn_terakhir)}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
