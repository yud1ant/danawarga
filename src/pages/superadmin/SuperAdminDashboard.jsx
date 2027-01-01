import { useEffect, useMemo, useState } from 'react';
import { fmtDate } from '../../utils';
import { rekapKota } from '../../lib/kotaIndonesia';
import { readSuperadminSession, superadminSapa } from '../../lib/passwordAuth';
import { rekapBingung } from '../../lib/sapaPendaftar';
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

// Asal komunitas per kota dan provinsi (SQL 63).
function AsalKomunitas({ tenants }) {
  const [cara, setCara] = useState('kota');
  const [semua, setSemua] = useState(false);
  const rekap = useMemo(() => rekapKota(tenants), [tenants]);
  const daftar = rekap[cara];
  const terbanyak = daftar[0]?.jumlah || 1;
  const tombol = aktif => ({ minHeight: 44, padding: '8px 14px', borderRadius: 8, border: '1px solid rgba(255,255,255,.15)', background: aktif ? '#dc2626' : 'rgba(255,255,255,.06)', color: aktif ? '#fff' : '#cbd5e1', fontSize: 12, fontWeight: 700, cursor: 'pointer' });
  return (
    <div style={card}>
      <h2 style={{ fontSize: 15, fontWeight: 700, color: '#f8fafc', margin: 0 }}>Asal Komunitas</h2>
      <div style={sub}>{fmtNumber(tenants.length - rekap.kosong)} sudah mengisi kota, {fmtNumber(rekap.kosong)} belum</div>
      <div style={{ display: 'flex', gap: 8, margin: '12px 0' }}>
        {[['kota', 'Per kota'], ['provinsi', 'Per provinsi']].map(([id, teks]) => (
          <button key={id} type="button" aria-pressed={cara === id} onClick={() => { setCara(id); setSemua(false); }} style={tombol(cara === id)}>{teks}</button>
        ))}
      </div>
      {daftar.length === 0 && <div style={sub}>Belum ada komunitas yang mengisi kota.</div>}
      {(semua ? daftar : daftar.slice(0, 10)).map(k => (
        <div key={k.nama} style={{ padding: '7px 0' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 13, color: '#f8fafc' }}>
            <span style={{ minWidth: 0 }}>{k.nama}{k.provinsi ? <span style={{ color: '#94a3b8' }}> · {k.provinsi}</span> : null}</span>
            <strong>{fmtNumber(k.jumlah)}</strong>
          </div>
          <div style={{ height: 6, borderRadius: 3, background: 'rgba(255,255,255,.08)', marginTop: 5 }}>
            <div style={{ width: `${(k.jumlah / terbanyak) * 100}%`, height: '100%', borderRadius: 3, background: '#f87171' }} />
          </div>
        </div>
      ))}
      {daftar.length > 10 && (
        <button type="button" onClick={() => setSemua(v => !v)} style={{ ...tombol(false), marginTop: 8 }}>{semua ? 'Tampilkan 10 teratas' : `Lihat semua (${fmtNumber(daftar.length)})`}</button>
      )}
    </div>
  );
}

// Langkah kartu Mulai yang membingungkan admin baru (SQL 71). Dihitung per komunitas, bukan per tekanan.
function RekapBingung({ waktu }) {
  const [hasil, setHasil] = useState(null);
  useEffect(() => {
    let batal = false;
    superadminSapa(readSuperadminSession()?.token || '').then(r => { if (!batal) setHasil(r); });
    return () => { batal = true; };
  }, [waktu]);
  if (!hasil) return null;
  const daftar = rekapBingung(hasil.bingung);
  return (
    <div style={card}>
      <h2 style={{ fontSize: 15, fontWeight: 700, color: '#f8fafc', margin: 0 }}>Langkah yang Membingungkan</h2>
      <div style={sub}>{hasil.ok !== true ? (hasil.missingRpc ? 'Belum siap: jalankan SQL 71 di Supabase dulu.' : hasil.error || 'Belum termuat.') : daftar.length ? 'Dari tautan "Bingung di langkah ini?" di kartu Mulai' : 'Belum ada yang menekan "Bingung di langkah ini?"'}</div>
      {daftar.map(b => (
        <div key={b.langkah} style={{ padding: '10px 0', borderTop: '1px solid rgba(255,255,255,.06)', marginTop: 6 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 13, color: '#f8fafc' }}>
            <span style={{ minWidth: 0 }}>{b.nama}</span><strong style={{ flexShrink: 0 }}>{fmtNumber(b.bingung)} bingung</strong>
          </div>
          <div style={sub}>{fmtNumber(b.dibuka)} membuka penjelasan · istilah {fmtNumber(b.istilah)} · harus isi apa {fmtNumber(b.isi)} · cuma mencoba {fmtNumber(b.coba)}</div>
        </div>
      ))}
    </div>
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
            Ringkasan sistem DANAWARGA{data?.generated_at ? ` · data per ${new Date(data.generated_at).toLocaleString('id-ID')}` : ''}.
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
          <div style={label}>Dukungan Diterima</div>
          <div style={{ ...big, color: '#fca5a5' }}>{loading && !data ? '…' : fmtRupiah(s.donasi_total)}</div>
          <div style={sub}>Total dari {fmtNumber(s.donasi_jumlah)} dukungan</div>
        </div>
      </div>

      <RekapBingung waktu={data?.generated_at} />

      {tenants.length > 0 && 'kota' in tenants[0] && <AsalKomunitas tenants={tenants} />}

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
