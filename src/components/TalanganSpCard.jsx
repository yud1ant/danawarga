import { useMemo, useState } from 'react';
import { fmt, fmtDate } from '../utils';
import { getTalanganAgeDays, getTalanganHistory, getTalanganOutstanding } from '../lib/withdrawalLiquidity';
import RupiahInput from './RupiahInput';

const OLD_AFTER_DAYS = 90;

// Laporan pengurus: talangan SP antar dompet, sisa per dompet, riwayat,
// dan pelunasan manual (admin) untuk kasus pinjaman macet.
export default function TalanganSpCard({ txns, funds, withdrawals, kasSp, isAdmin, onLunasi }) {
  const outstanding = useMemo(() => getTalanganOutstanding(txns), [txns]);
  const history = useMemo(() => getTalanganHistory(txns), [txns]);
  const [lunasiFund, setLunasiFund] = useState(null);
  const [nominal, setNominal] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [today] = useState(() => new Date());

  if (!history.length) return null;

  const fundName = (id) => (funds || []).find(f => f.id === id)?.nama || id;
  const wdName = (id) => {
    const wd = (withdrawals || []).find(w => w.id === id);
    return wd?.nama_penarik || wd?.nama || '';
  };
  const rows = Object.values(outstanding.byFund);

  const submit = async () => {
    const amount = Math.round(Number(nominal) || 0);
    if (!lunasiFund || amount <= 0) return;
    if (!window.confirm(`Lunasi talangan ${fmt(amount)} dari kas SP ke ${fundName(lunasiFund)}?`)) return;
    setBusy(true);
    setMessage('');
    const result = await onLunasi(lunasiFund, amount);
    setBusy(false);
    if (result?.success) {
      setLunasiFund(null);
      setNominal('');
      setMessage('Pelunasan talangan tersimpan.');
    } else {
      setMessage(result?.msg || 'Pelunasan gagal.');
    }
  };

  return (
    <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
      <div style={{ padding: '10px 14px', background: '#f0f9ff', borderLeft: '4px solid #0284c7', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ fontWeight: 900, fontSize: 13, color: '#0369a1' }}>🤝 TALANGAN ANTAR DANA</div>
        <div style={{ fontSize: 12, fontWeight: 800, color: outstanding.total > 0 ? '#b45309' : '#15803d' }}>
          {outstanding.total > 0 ? `Belum kembali ${fmt(outstanding.total)}` : 'Lunas'}
        </div>
      </div>
      <div style={{ padding: '10px 14px', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ fontSize: 11, color: '#64748b', lineHeight: 1.5 }}>
          Dompet lain menalangi SP saat kas SP kurang untuk penarikan simpanan. Talangan kembali otomatis dari angsuran pinjaman yang masuk ke SP.
        </div>

        {rows.map(row => {
          const age = getTalanganAgeDays(row.tertua, today);
          return (
            <div key={row.fund_id} style={{ border: '1px solid #e0f2fe', borderRadius: 10, padding: '8px 10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                <span style={{ fontWeight: 700, color: '#0f172a' }}>SP berutang ke {fundName(row.fund_id)}</span>
                <span style={{ fontWeight: 800, color: '#b45309' }}>{fmt(row.sisa)}</span>
              </div>
              <div style={{ fontSize: 10, color: age >= OLD_AFTER_DAYS ? '#b91c1c' : '#94a3b8', marginTop: 2 }}>
                Sejak {fmtDate(row.tertua)} · {age} hari{age >= OLD_AFTER_DAYS ? ' · sudah lama belum kembali' : ''}
              </div>
              {isAdmin && lunasiFund !== row.fund_id && (
                <button type="button" className="btn-sm" style={{ marginTop: 6, background: '#fff', border: '1px solid #7dd3fc', color: '#0369a1', borderRadius: 8, fontWeight: 700, padding: '5px 10px' }}
                  onClick={() => { setLunasiFund(row.fund_id); setNominal(String(Math.round(Math.min(row.sisa, Math.max(0, kasSp))))); setMessage(''); }}>
                  Lunasi manual
                </button>
              )}
              {isAdmin && lunasiFund === row.fund_id && (
                <div style={{ marginTop: 8, display: 'grid', gap: 6 }}>
                  <div style={{ fontSize: 11, color: '#64748b' }}>Diambil dari kas SP (tersedia {fmt(kasSp)}), termasuk setoran tabungan.</div>
                  <RupiahInput inputMode="numeric" min="0" value={nominal} onChange={e => setNominal(e.target.value)} style={{ padding: 8, fontSize: 13, textAlign: 'right' }} />
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="btn-sm" style={{ flex: 1, background: '#fff', border: '1px solid #e2e8f0', borderRadius: 8, fontWeight: 700, padding: 8 }} onClick={() => setLunasiFund(null)} disabled={busy}>Batal</button>
                    <button type="button" className="btn-sm btn-success" style={{ flex: 1.5, borderRadius: 8, fontWeight: 700, padding: 8 }} onClick={submit} disabled={busy || !(Number(nominal) > 0)}>
                      {busy ? 'Memproses...' : 'Lunasi'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
        {message && <div style={{ fontSize: 11, color: '#0369a1' }}>{message}</div>}

        <div style={{ fontSize: 10, fontWeight: 800, color: '#64748b', textTransform: 'uppercase', marginTop: 4 }}>Riwayat</div>
        {history.slice(0, 20).map(item => (
          <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 11, padding: '3px 0', borderBottom: '1px dashed #f1f5f9' }}>
            <div style={{ flex: 1 }}>
              <div style={{ color: '#475569', fontWeight: 600 }}>
                {item.kind === 'TALANGAN'
                  ? `${fundName(item.fund_id)} → SP${wdName(item.withdrawal_id) ? ` (penarikan ${wdName(item.withdrawal_id)})` : ''}`
                  : `SP → ${fundName(item.fund_id)} (${item.mode === 'MANUAL' ? 'pelunasan manual' : 'dari angsuran'})`}
              </div>
              <div style={{ color: '#94a3b8', fontSize: 10 }}>{fmtDate(item.tanggal)}</div>
            </div>
            <span style={{ fontWeight: 800, color: item.kind === 'TALANGAN' ? '#b45309' : '#15803d', whiteSpace: 'nowrap' }}>{fmt(item.jumlah)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
