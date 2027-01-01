import { fmt, fmtTxnWhen, normalizeTxnMetadata, resolveImageUrl, stripBatchMarker } from '../utils';
import KembaliTutup from './KembaliTutup';
import BagikanBukti from './BagikanBukti';
import { sumberBukti } from '../lib/linkBukti';
import BarisCaraBayar from './BarisCaraBayar';

const getTransferReportId = (item = {}) => {
  if (item.source_report_id) return item.source_report_id;
  const match = String(item.keterangan || '').match(/\[TR:([^\]]+)\]/i);
  return match?.[1] || '';
};

export default function TxnDetailModal({ item, wName, onClose }) {
  if (!item) return null;
  
  // Deteksi apakah ini data dari tabel 'txns' atau 'withdrawals'
  const isWd = !!item.status; 
  const isIn = item.jenis === 'MASUK';
  const amount = item.jumlah;
  const txnMetadata = normalizeTxnMetadata(item.metadata);
  const rpcActor = txnMetadata.actor || null;
  const inputByName = item.created_by_name
    || rpcActor?.nama
    || (item.created_by ? wName?.(item.created_by) : '')
    || '-';
  const inputByRoles = Array.isArray(item.created_by_roles) && item.created_by_roles.length
    ? item.created_by_roles.join(', ')
    : (Array.isArray(rpcActor?.roles) ? rpcActor.roles.join(', ') : '');
  const dawisAudit = txnMetadata.dawisCollection || null;
  const bendaharaName = dawisAudit?.acceptedByName || inputByName;
  const bendaharaRoles = Array.isArray(dawisAudit?.acceptedByRoles) && dawisAudit.acceptedByRoles.length
    ? dawisAudit.acceptedByRoles.join(', ')
    : inputByRoles;
  const when = fmtTxnWhen(item.tanggal || item._date, item.created_at);
  const transferReportId = getTransferReportId(item);
  const buktiPublik = isWd ? null : sumberBukti({ ...item, metadata: txnMetadata });
  
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(6px)', zIndex: 1050, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <KembaliTutup onTutup={onClose} />
      <div className="card" style={{ width: '100%', maxWidth: 400, padding: 0, overflow: 'hidden', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)', animation: 'slideUp 0.3s ease-out' }}>
        <div style={{ padding: '20px 24px', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#fff' }}>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>Rincian Transaksi</h3>
          <button onClick={onClose} style={{ background: '#f1f5f9', border: 'none', borderRadius: '50%', width: 32, height: 32, cursor: 'pointer', fontSize: 18, color: '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>×</button>
        </div>

        <div style={{ padding: 24, maxHeight: '75vh', overflowY: 'auto', background: '#fff' }}>
          <div style={{ textAlign: 'center', marginBottom: 24 }}>
            <div style={{ fontSize: 12, color: '#64748b', marginBottom: 4, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 1 }}>Total Transaksi</div>
            <div style={{ fontSize: 28, fontWeight: 900, color: (isIn && !isWd) ? '#16a34a' : '#dc2626' }}>
              {((isIn && !isWd) ? '+' : '−') + fmt(amount)}
            </div>
            <div style={{ marginTop: 8 }}>
              <span className={`pill ${(isIn && !isWd) ? 'pill-green' : 'pill-red'}`} style={{ fontSize: 10, fontWeight: 800 }}>
                {isWd ? `PENARIKAN (${item.status})` : item.jenis_txn}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f8fafc', paddingBottom: 8 }}>
              <span style={{ fontSize: 12, color: '#64748b' }}>Tanggal</span>
              <span style={{ fontSize: 13, fontWeight: 700 }}>{when.main}</span>
            </div>
            {when.recorded && (
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f8fafc', paddingBottom: 8, gap: 12 }}>
                <span style={{ fontSize: 12, color: '#64748b' }}>Dicatat</span>
                <span style={{ fontSize: 13, fontWeight: 700, textAlign: 'right' }}>{when.recorded}</span>
              </div>
            )}

            <BarisCaraBayar item={item} />
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f8fafc', paddingBottom: 8, gap: 12 }}>
              <span style={{ fontSize: 12, color: '#64748b' }}>Diinput oleh</span>
              <span style={{ fontSize: 13, fontWeight: 700, color: '#1e293b', textAlign: 'right' }}>
                {dawisAudit ? (
                  <>
                    <span style={{ display: 'block' }}>Dawis: {dawisAudit.coordinatorName || '-'}</span>
                    <span style={{ display: 'block', fontSize: 10, color: '#94a3b8', fontWeight: 800, textTransform: 'uppercase', marginTop: 2 }}>
                      Dawis {dawisAudit.dawis || '-'}
                    </span>
                    <span style={{ display: 'block', marginTop: 8 }}>Diterima oleh: {bendaharaName || '-'}</span>
                    {bendaharaRoles && <span style={{ display: 'block', fontSize: 10, color: '#94a3b8', fontWeight: 800, textTransform: 'uppercase', marginTop: 2 }}>{bendaharaRoles}</span>}
                  </>
                ) : (
                  <>
                    {inputByName}
                    {inputByRoles && <span style={{ display: 'block', fontSize: 10, color: '#94a3b8', fontWeight: 800, textTransform: 'uppercase', marginTop: 2 }}>{inputByRoles}</span>}
                  </>
                )}
              </span>
            </div>

            {/* Rincian Alokasi (Jika ada) */}
            {item.allocation && item.allocation.length > 0 && (
              <div style={{ background: '#f8fafc', borderRadius: 12, padding: '12px', border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: 10, fontWeight: 800, color: '#64748b', marginBottom: 8, textTransform: 'uppercase' }}>📍 Alokasi Sumber Dana:</div>
                {item.allocation.map((al, idx) => (
                  <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                    <span style={{ color: '#475569' }}>• {al.nama}</span>
                    <span style={{ fontWeight: 700, color: '#1e293b' }}>{fmt(al.jumlah)}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Detail Bank (Jika ada) */}
            {item.metode === 'transfer' && item.no_rek && (
              <div style={{ background: '#eff6ff', borderRadius: 12, padding: '12px', border: '1px solid #dbeafe' }}>
                <div style={{ fontSize: 10, fontWeight: 800, color: '#1d4ed8', marginBottom: 4, textTransform: 'uppercase' }}>🏦 Rekening Tujuan:</div>
                <div style={{ fontSize: 14, fontWeight: 900, color: '#1e40af' }}>{item.bank} - {item.no_rek}</div>
                <div style={{ fontSize: 12, fontWeight: 600, color: '#1d4ed8' }}>a.n. {item.nama_rek}</div>
              </div>
            )}

            {transferReportId && (
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f8fafc', paddingBottom: 8, gap: 12 }}>
                <span style={{ fontSize: 12, color: '#64748b' }}>ID Laporan Transfer</span>
                <span style={{ fontSize: 12, fontWeight: 800, color: '#475569', fontFamily: 'monospace', textAlign: 'right' }}>{transferReportId}</span>
              </div>
            )}

            <div>
              <div style={{ fontSize: 12, color: '#64748b', marginBottom: 4 }}>Keterangan</div>
              <div style={{ fontSize: 13, fontWeight: 600, color: '#1e293b', background: '#f8fafc', padding: '12px', borderRadius: 10, border: '1px solid #f1f5f9' }}>
                {stripBatchMarker(item.keterangan || item.catatan_admin) || '-'}
              </div>
            </div>

            {item.bukti_admin && (
              <div style={{ marginTop: 8 }}>
                <div style={{ fontSize: 12, color: '#64748b', marginBottom: 8, fontWeight: 600 }}>📷 Bukti Pencairan (Admin)</div>
                <div style={{ borderRadius: 12, overflow: 'hidden', border: '2px solid #f1f5f9' }}>
                  <img src={resolveImageUrl(item.bukti_admin)} style={{ width: '100%', display: 'block' }} alt="Bukti Admin" />
                </div>
              </div>
            )}

            {item.bukti && (
              <div style={{ marginTop: 8 }}>
                <div style={{ fontSize: 12, color: '#64748b', marginBottom: 8, fontWeight: 600 }}>📷 Bukti Transaksi</div>
                <div style={{ borderRadius: 12, overflow: 'hidden', border: '2px solid #f1f5f9' }}>
                  <img src={resolveImageUrl(item.bukti)} style={{ width: '100%', display: 'block' }} alt="Bukti" />
                </div>
              </div>
            )}

            {buktiPublik && <BagikanBukti key={buktiPublik.ref} sumber={buktiPublik.sumber} refId={buktiPublik.ref} wargaId={item.warga_id} />}

            <button onClick={onClose} className="btn-block" style={{ marginTop: 8, background: '#f1f5f9', color: '#475569', fontWeight: 700, border: 'none', padding: '12px', borderRadius: 12, fontSize: 14 }}>Tutup</button>
          </div>
        </div>

        <div style={{ padding: '12px 24px', background: '#f8fafc', textAlign: 'center' }}>
          <div style={{ fontSize: 9, color: '#94a3b8', letterSpacing: 0.5 }}>ID: {item.id}</div>
        </div>
      </div>
      <style>{`
        @keyframes slideUp {
          from { transform: translateY(20px); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
      `}</style>
    </div>
  );
}
