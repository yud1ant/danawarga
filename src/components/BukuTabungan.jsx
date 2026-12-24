import { useMemo, useState } from 'react';
import { fmt, fmtDate, fmtMonth, stripBatchMarker } from '../utils';
import { getBukuTabungan } from '../lib/bukuTabungan';
import TxnDetailModal from './TxnDetailModal';
import KembaliTutup from './KembaliTutup';

const dateOf = (value) => fmtDate(String(value || '').slice(0, 10));

const KeluargaBadge = () => (
  <span style={{ fontSize: 9, background: '#eff6ff', color: '#1d4ed8', padding: '2px 6px', borderRadius: 4, fontWeight: 800, border: '1px solid #dbeafe' }}>🏠 KELUARGA</span>
);

export function BukuTabunganSummary({ buku }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
      {[
        ['Total Setor', fmt(buku.totalSetor), `${buku.countSetor}×`, '#15803d'],
        ['Total Tarik', fmt(buku.totalTarik), `${buku.countTarik}×`, '#dc2626'],
        ['Saldo', fmt(buku.saldo), '', '#0f172a'],
      ].map(([label, value, count, color]) => (
        <div key={label} style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, padding: '10px 8px', minWidth: 0 }}>
          <div style={{ fontSize: 10, fontWeight: 800, color: '#64748b', textTransform: 'uppercase' }}>{label}</div>
          <div style={{ fontSize: 13, fontWeight: 900, color, overflowWrap: 'anywhere' }}>{value}</div>
          {count && <div style={{ fontSize: 10, color: '#94a3b8' }}>{count}</div>}
        </div>
      ))}
    </div>
  );
}

// Daftar buku tabungan: paling lama di atas, dengan saldo berjalan.
export function BukuTabunganList({ buku, onSelect }) {
  if (buku.rows.length === 0) return <div className="empty">Belum ada setoran atau penarikan</div>;
  return (
    <div>
      {buku.rows.map(({ txn, setor, tarik, saldo, keluarga }) => {
        const isOut = tarik > 0;
        return (
          <div
            key={txn.id}
            className="list-item"
            onClick={onSelect ? () => onSelect(txn) : undefined}
            style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, cursor: onSelect ? 'pointer' : 'default' }}
          >
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 11, color: '#64748b', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                {dateOf(txn.tanggal)}
                {keluarga && <KeluargaBadge />}
              </div>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#1e293b', marginTop: 2, overflowWrap: 'anywhere' }}>
                {stripBatchMarker(txn.keterangan) || (isOut ? 'Penarikan simpanan' : 'Setoran simpanan')}
              </div>
            </div>
            <div style={{ textAlign: 'right', flexShrink: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: isOut ? '#dc2626' : '#16a34a' }}>
                {isOut ? `−${fmt(tarik)}` : `+${fmt(setor)}`}
              </div>
              <div style={{ fontSize: 10, color: '#64748b', marginTop: 2 }}>Saldo {fmt(saldo)}</div>
            </div>
          </div>
        );
      })}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '12px 4px 4px', borderTop: '2px solid #e2e8f0', fontSize: 12, fontWeight: 800, color: '#334155' }}>
        <span>Jumlah</span>
        <span style={{ textAlign: 'right' }}>
          <span style={{ color: '#16a34a' }}>+{fmt(buku.totalSetor)}</span>
          {' · '}
          <span style={{ color: '#dc2626' }}>−{fmt(buku.totalTarik)}</span>
          {' = '}
          <span>{fmt(buku.saldo)}</span>
        </span>
      </div>
      {buku.totalMenunggu > 0 && (
        <div className="alert-w" style={{ fontSize: 11, margin: '10px 0 0' }}>
          ⏳ Penarikan menunggu pencairan: <b>{fmt(buku.totalMenunggu)}</b>. Belum mengurangi saldo buku.
        </div>
      )}
    </div>
  );
}

// Jendela buku tabungan satu warga (untuk admin dan bendahara).
export default function BukuTabunganModal({ warga, txns, withdrawals, wName, fundNames, sampaiBulan = '', onClose }) {
  const [selected, setSelected] = useState(null);
  const buku = useMemo(
    () => getBukuTabungan(txns, withdrawals, warga?.id, { sampaiBulan }),
    [txns, withdrawals, warga?.id, sampaiBulan],
  );
  if (!warga) return null;

  return (
    <>
      <div
        role="dialog"
        aria-label={`Buku tabungan ${warga.nama || ''}`}
        className="kartu-sheet-bg"
        style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(6px)', zIndex: 1000, display: 'flex', justifyContent: 'center' }}
      >
        <KembaliTutup onTutup={onClose} />
        <div
          className="card"
          style={{ width: '100%', maxWidth: 520, maxHeight: '100%', display: 'flex', flexDirection: 'column', padding: 0, overflow: 'hidden', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)', animation: 'slideUp 0.3s ease-out' }}
        >
          <div style={{ padding: '16px 20px', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, background: '#fff', flexShrink: 0 }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#15803d', textTransform: 'uppercase' }}>📒 Buku Tabungan</div>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, overflowWrap: 'anywhere' }}>{warga.nama || '-'}</h3>
              {sampaiBulan && <div style={{ fontSize: 11, color: '#64748b' }}>Sampai akhir {fmtMonth(sampaiBulan)}</div>}
            </div>
            <button type="button" aria-label="Tutup" onClick={onClose} style={{ background: '#f1f5f9', border: 'none', borderRadius: '50%', width: 32, height: 32, cursor: 'pointer', fontSize: 18, color: '#64748b', flexShrink: 0 }}>×</button>
          </div>
          <div style={{ padding: 16, flex: 1, minHeight: 0, overflowY: 'auto', background: '#fff', display: 'grid', gap: 12 }}>
            <BukuTabunganSummary buku={buku} />
            <BukuTabunganList buku={buku} onSelect={setSelected} />
          </div>
        </div>
      </div>
      <TxnDetailModal item={selected} wName={wName} fundNames={fundNames} onClose={() => setSelected(null)} />
    </>
  );
}
