import TipsHalaman from '../components/TipsHalaman';
import { tipsTransaksi } from '../lib/tipsHalaman';
import { PESAN_METODE, metodeAwal, metodeSah } from '../lib/kasTunai';
import BarisCaraBayar from '../components/BarisCaraBayar';
import PilihCaraCair from '../components/kas/PilihCaraCair';
import { useState, useMemo, useEffect } from 'react';
import { useOutletContext, useLocation, useNavigate } from 'react-router-dom';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import useAuthStore from '../store/authStore';
import { fmt, fmtDate, fmtMonth, fmtTxnWhen, genMonths, resolveImageUrl, getEffectiveDawis, getUserEffectiveDawis, normalizeTxnMetadata, stripBatchMarker, todayStr } from '../utils';
import { uploadImage } from '../lib/mediaUpload';
import { DEFAULT_JENIS_IURAN } from '../constants';
import TransferPaymentPage from './TransferPaymentPage';
import { lewatPenjaga } from '../lib/penjagaPerubahan';
import { kabariWarga } from '../lib/kabarWarga';
import BelumAdaRekening from '../components/BelumAdaRekening';
import StatusLaporan from '../components/StatusLaporan';
import { adaTujuanBayar } from '../lib/tujuanBayar';
import CustomSelect from '../components/CustomSelect';
import ConfirmActionModal from '../components/ConfirmActionModal';
import { notifyApprovers } from '../lib/pushNotifications';
import { sync } from '../lib/supabaseSync';
import { DAWIS_COLLECTION_RPC_ENABLED, FUND_TRANSFER_ENABLED, IURAN_TRANSFER_RPC_ENABLED, MULTI_PAYMENT_RPC_ENABLED } from '../config/featureFlags';
import { finalizeIuranTransfer, isIuranOnlyTransferReport } from '../lib/iuranTransferRpc';
import { isMultiPaymentRpcEligible } from '../lib/multiPayment';
import { finalizeMultiPaymentReport } from '../lib/multiPaymentRpc';
import { isDawisBatchRpcEligible } from '../lib/dawisCollection';
import { finalizeDawisCollection } from '../lib/dawisCollectionRpc';
import { isFundTransferTransaction } from '../lib/fundTransfer';
import { supabase } from '../lib/supabase';
import { transactionSearchParams } from '../lib/transactionSearch';
import TalanganPlanPanel from '../components/TalanganPlanPanel';
import { getWithdrawalShortfall, getWithdrawalTalanganPlan } from '../lib/withdrawalLiquidity';
import KembaliTutup from '../components/KembaliTutup';
import BagikanBukti, { DialogBuktiSiap } from '../components/BagikanBukti';
import { siapkanBukti, sumberBukti } from '../lib/linkBukti';
import KembaliTutupForm from '../components/KembaliTutupForm';

const PER_PAGE = 10;
const isReportTxn = (txn, reportId) => (
  txn?.source_report_id === reportId
  || String(txn?.keterangan || '').includes(`[TR:${reportId}]`)
);
const hasReportTxn = (txns = [], reportId) => (txns || []).some(txn => isReportTxn(txn, reportId));
const normalizeTransferStatus = (status = '') => String(status || '').trim().toUpperCase().replace(/\s+/g, '_');
const isPendingTransfer = (status) => normalizeTransferStatus(status) === 'MENUNGGU_KONFIRMASI';
const isValidTenantId = (tenantId = '') => {
  const clean = String(tenantId || '').trim();
  return !!clean && clean !== 'default' && clean !== 'local';
};
const cleanPaymentLabel = (label = '') => stripBatchMarker(label)
  .replace(/\s*\[TR:[^\]]+\]/gi, '')
  .replace(/\s*\[Transfer\]/gi, '')
  .replace(/\s*\(\d+\s*bln\)/gi, '')
  .replace(/\s*-\s*Transfer$/i, '')
  .replace(/\s+/g, ' ')
  .trim();
const formatTransferKet = (label = '', bulan = null) => {
  const base = cleanPaymentLabel(label) || 'Pembayaran';
  const monthLabel = bulan ? fmtMonth(bulan) : '';
  const hasMonth = monthLabel && base.toLowerCase().includes(monthLabel.toLowerCase());
  return `${base}${monthLabel && !hasMonth ? ` ${monthLabel}` : ''} - Transfer`;
};
const displayTxnKet = (txn = {}) => {
  const raw = String(txn.keterangan || txn.catatan_admin || '').trim();
  if (!raw) return '-';
  const metadata = normalizeTxnMetadata(txn.metadata);
  if (metadata.entry_source === 'ADMIN_MANUAL') {
    const method = String(txn.metode || metadata.payment_method || metadata.payment?.metode || 'cash').toLowerCase();
    const methodLabel = method === 'transfer' ? 'Transfer' : 'Cash';
    const base = cleanPaymentLabel(raw)
      .replace(/\s*\[(Cash|Transfer)\]\s*$/i, '')
      .replace(/\s*-\s*(Cash|Transfer)\s*$/i, '')
      .trim();
    return `${base || 'Transaksi'} - ${methodLabel} - manual`;
  }
  const isTransfer = /\[Transfer\]/i.test(raw) || /\[TR:[^\]]+\]/i.test(raw) || !!txn.source_report_id;
  if (!isTransfer) return cleanPaymentLabel(raw) || raw;
  return formatTransferKet(raw, txn.bulan);
};
const getTransferReportId = (txn = {}) => {
  if (txn.source_report_id) return txn.source_report_id;
  const match = String(txn.keterangan || '').match(/\[TR:([^\]]+)\]/i);
  return match?.[1] || '';
};

// ── Pagination Component ──────────────────────────────────────
function Pagination({ page, totalPages, onPageChange, totalItems, perPage }) {
  if (totalPages <= 1) return null;
  const from = (page - 1) * perPage + 1;
  const to = Math.min(page * perPage, totalItems);
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', background: '#f8fafc', borderTop: '1px solid rgba(15,23,42,0.05)', borderRadius: '0 0 24px 24px' }}>
      <button className="btn-ghost btn-sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)} style={{ opacity: page <= 1 ? 0.4 : 1 }}>← Prev</button>
      <span style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>{from}–{to} dari {totalItems} · Hal {page}/{totalPages}</span>
      <button className="btn-ghost btn-sm" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)} style={{ opacity: page >= totalPages ? 0.4 : 1 }}>Next →</button>
    </div>
  );
}

// ── Period Filter Component ───────────────────────────────────
function PeriodFilter({ periodeFrom, periodeTo, onChange, startMonth, months: suppliedMonths }) {
  const mths = useMemo(
    () => suppliedMonths?.length ? suppliedMonths : genMonths(startMonth || '2024-01'),
    [startMonth, suppliedMonths]
  );
  const opts = mths.map(m => ({ id: m, nama: fmtMonth(m) }));
  const selectStyle = { width: '100%', minWidth: 0, height: 42, padding: '8px 10px', boxSizing: 'border-box', border: '1px solid #e2e8f0', borderRadius: 8, background: '#f8fafc', color: '#0f172a', fontSize: 13, fontWeight: 600 };

  return (
    <div role="group" aria-label="Periode transaksi" style={{ padding: '4px 0' }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', marginBottom: 6 }}>Periode</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)', alignItems: 'center', gap: 8 }}>
        <select aria-label="Bulan mulai" value={periodeFrom} onChange={event => onChange('from', event.target.value)} style={selectStyle}>
          {opts.map(option => <option key={option.id} value={option.id}>{option.nama}</option>)}
        </select>
        <span aria-hidden="true" style={{ color: '#94a3b8', fontSize: 16 }}>&rarr;</span>
        <select aria-label="Bulan sampai" value={periodeTo} onChange={event => onChange('to', event.target.value)} style={selectStyle}>
          {opts.filter(option => option.id >= periodeFrom).map(option => <option key={option.id} value={option.id}>{option.nama}</option>)}
        </select>
      </div>
    </div>
  );
}

// ── Summary Stats ─────────────────────────────────────────────
function PeriodSummary({ filtered }) {
  const cashFlowItems = filtered.filter(item => !isFundTransferTransaction(item));
  const totalMasuk = cashFlowItems.filter(i => i.jenis === 'MASUK').reduce((s, i) => s + i.jumlah, 0);
  const totalKeluar = cashFlowItems.filter(i => i.jenis === 'KELUAR').reduce((s, i) => s + i.jumlah, 0);
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 16px', fontSize: 11, color: '#64748b', fontWeight: 600, flexWrap: 'wrap', gap: 4 }}>
      <span>{filtered.length} transaksi</span>
      <span>
        <span style={{ color: '#16a34a' }}>▲ {fmt(totalMasuk)}</span>
        <span style={{ margin: '0 6px' }}>·</span>
        <span style={{ color: '#dc2626' }}>▼ {fmt(totalKeluar)}</span>
      </span>
    </div>
  );
}

// ── Transaction Detail Modal ──────────────────────────────────
function IuranFundFilter({ value, options = [], onChange, periodBasis, onPeriodBasisChange }) {
  if (!options.length) return null;
  const showPeriodBasis = !!onPeriodBasisChange;
  return (
    <div style={{ display: 'flex', alignItems: showPeriodBasis ? 'flex-end' : 'center', gap: showPeriodBasis ? 14 : 10, flexWrap: showPeriodBasis ? 'wrap' : 'nowrap', overflowX: showPeriodBasis ? 'visible' : 'auto', padding: '0 4px 2px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
        <span style={{ flex: '0 0 auto', fontSize: 11, fontWeight: 900, color: '#64748b', textTransform: 'uppercase' }}>Jenis Iuran</span>
        <select
          className="inp"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          style={{ flex: showPeriodBasis ? '0 1 260px' : '0 0 auto', width: showPeriodBasis ? 'min(260px, 62vw)' : 'min(260px, 70vw)', height: 38, padding: '0 12px', fontSize: 13, fontWeight: 800, borderRadius: 999 }}
        >
          <option value="SEMUA">Semua Jenis</option>
          {options.map(option => (
            <option key={option.id} value={option.id}>{option.nama}</option>
          ))}
        </select>
      </div>
      {showPeriodBasis && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <span style={{ flex: '0 0 auto', fontSize: 11, fontWeight: 900, color: '#64748b', textTransform: 'uppercase' }}>Dasar Periode</span>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', minWidth: 236, padding: 3, border: '1px solid #e2e8f0', borderRadius: 11, background: '#f8fafc' }}>
            {[
              { id: 'PAYMENT', label: 'Bulan Pembayaran' },
              { id: 'IURAN', label: 'Bulan Iuran' },
            ].map(option => {
              const active = periodBasis === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => onPeriodBasisChange(option.id)}
                  style={{ minHeight: 32, padding: '5px 9px', border: 'none', borderRadius: 8, background: active ? '#fff' : 'transparent', color: active ? '#be123c' : '#64748b', boxShadow: active ? '0 1px 4px rgba(15,23,42,0.12)' : 'none', fontSize: 11, fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap' }}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function TxnDetailModal({ item, wName, fundNames, onClose, isAdmin }) {
  if (!item) return null;
  const isIn = item.jenis === 'MASUK';
  const amount = item.jumlah;
  const txnMetadata = normalizeTxnMetadata(item.metadata);
  const rpcActor = txnMetadata.actor || null;
  const inputByName = item.created_by_name
    || rpcActor?.nama
    || (item.created_by ? wName(item.created_by) : '')
    || '-';
  const inputByRoles = Array.isArray(item.created_by_roles) && item.created_by_roles.length
    ? item.created_by_roles.join(', ')
    : (Array.isArray(rpcActor?.roles) ? rpcActor.roles.join(', ') : '');
  const dawisAudit = txnMetadata.dawisCollection || null;
  const arisanMeta = txnMetadata.arisan || null;
  const bendaharaName = dawisAudit?.acceptedByName || inputByName;
  const bendaharaRoles = Array.isArray(dawisAudit?.acceptedByRoles) && dawisAudit.acceptedByRoles.length
    ? dawisAudit.acceptedByRoles.join(', ')
    : inputByRoles;
  const when = fmtTxnWhen(item.tanggal || item._date, item.created_at);
  const transferReportId = getTransferReportId(item);
  const fundTransfer = txnMetadata.fund_transfer || null;
  const buktiPublik = sumberBukti({ ...item, metadata: txnMetadata });
  
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(4px)', zIndex: 1050, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <KembaliTutup onTutup={onClose} />
      <div className="card" style={{ width: '100%', maxWidth: 400, padding: 0, overflow: 'hidden', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' }}>
        <div style={{ padding: '20px 24px', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>Rincian Transaksi</h3>
          <button onClick={onClose} style={{ background: '#f1f5f9', border: 'none', borderRadius: '50%', width: 32, height: 32, cursor: 'pointer', fontSize: 18, color: '#64748b' }}>×</button>
        </div>

        <div style={{ padding: 24, maxHeight: '70vh', overflowY: 'auto' }}>
          <div style={{ textAlign: 'center', marginBottom: 24 }}>
            <div style={{ fontSize: 12, color: '#64748b', marginBottom: 4, fontWeight: 600, textTransform: 'uppercase' }}>Nominal Transaksi</div>
            <div style={{ fontSize: 28, fontWeight: 900, color: isIn ? '#16a34a' : '#dc2626' }}>
              {(isIn ? '+' : '−') + fmt(amount)}
            </div>
            <div style={{ marginTop: 8 }}><span className={`pill ${isIn ? 'pill-green' : 'pill-red'}`}>{item.jenis_txn}</span></div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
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
            {item.warga_id && (
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f8fafc', paddingBottom: 8 }}>
                <span style={{ fontSize: 12, color: '#64748b' }}>Pihak Terkait</span>
                <span style={{ fontSize: 13, fontWeight: 700 }}>{wName(item.warga_id)}</span>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f8fafc', paddingBottom: 8 }}>
              <span style={{ fontSize: 12, color: '#64748b' }}>Sumber Dana</span>
              <span style={{ fontSize: 13, fontWeight: 700 }}>{fundNames[item.dana] || item.dana}</span>
            </div>
            <BarisCaraBayar item={item} />
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f8fafc', paddingBottom: 8, gap: 12 }}>
              <span style={{ fontSize: 12, color: '#64748b' }}>Diinput oleh</span>
              <span style={{ fontSize: 13, fontWeight: 700, textAlign: 'right' }}>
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
            {item.bulan && (
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f8fafc', paddingBottom: 8 }}>
                <span style={{ fontSize: 12, color: '#64748b' }}>Untuk Bulan</span>
                <span style={{ fontSize: 13, fontWeight: 700 }}>{fmtMonth(item.bulan)}</span>
              </div>
            )}
            {arisanMeta?.slots > 1 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f8fafc', paddingBottom: 8, gap: 12 }}>
                <span style={{ fontSize: 12, color: '#64748b' }}>Slot/nama arisan</span>
                <span style={{ fontSize: 13, fontWeight: 700, textAlign: 'right' }}>{fmt(arisanMeta.nominal_per_slot || 0)} x {arisanMeta.slots} slot/nama</span>
              </div>
            )}
            {transferReportId && (
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f8fafc', paddingBottom: 8, gap: 12 }}>
                <span style={{ fontSize: 12, color: '#64748b' }}>ID Laporan Transfer</span>
                <span style={{ fontSize: 12, fontWeight: 800, color: '#475569', fontFamily: 'monospace', textAlign: 'right' }}>{transferReportId}</span>
              </div>
            )}
            {fundTransfer?.id && (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f8fafc', paddingBottom: 8, gap: 12 }}>
                  <span style={{ fontSize: 12, color: '#64748b' }}>Pasangan Kas</span>
                  <span style={{ fontSize: 13, fontWeight: 700, textAlign: 'right' }}>{fundTransfer.counterpart_fund_name || fundNames[fundTransfer.counterpart_fund_id] || fundTransfer.counterpart_fund_id}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f8fafc', paddingBottom: 8, gap: 12 }}>
                  <span style={{ fontSize: 12, color: '#64748b' }}>ID Transfer Dana</span>
                  <span style={{ fontSize: 11, fontWeight: 800, color: '#475569', fontFamily: 'monospace', textAlign: 'right', overflowWrap: 'anywhere' }}>{fundTransfer.id}</span>
                </div>
              </>
            )}
            <div>
              <div style={{ fontSize: 12, color: '#64748b', marginBottom: 4 }}>Keterangan</div>
              <div style={{ fontSize: 13, fontWeight: 600, color: '#1e293b', background: '#f8fafc', padding: '10px 12px', borderRadius: 8 }}>{displayTxnKet(item)}</div>
            </div>

            {item.bukti && (
              <div style={{ marginTop: 8 }}>
                <div style={{ fontSize: 12, color: '#64748b', marginBottom: 8, fontWeight: 600 }}>📷 Bukti Transaksi</div>
                <div style={{ borderRadius: 12, overflow: 'hidden', border: '2px solid #f1f5f9' }}>
                  <img src={resolveImageUrl(item.bukti)} style={{ width: '100%', display: 'block' }} alt="Bukti" />
                </div>
              </div>
            )}
            
            {buktiPublik && <BagikanBukti key={buktiPublik.ref} sumber={buktiPublik.sumber} refId={buktiPublik.ref} wargaId={item.warga_id} />}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}>
              {isAdmin && item._type === 'txn' && (
                <button
                  disabled
                  className="btn-block"
                  style={{ background: '#f8fafc', color: '#94a3b8', fontWeight: 800, border: '1px solid #e2e8f0', padding: '12px', borderRadius: 12, fontSize: 14, cursor: 'not-allowed', opacity: 0.75 }}
                  title="Koreksi nominal dinonaktifkan untuk menjaga keamanan data"
                >
                  Koreksi Nominal
                </button>
              )}
              <button onClick={onClose} className="btn-block" style={{ background: '#f1f5f9', color: '#475569', fontWeight: 700, border: 'none', padding: '12px', borderRadius: 12, fontSize: 14 }}>Tutup Detail</button>
            </div>
          </div>
        </div>

        <div style={{ padding: '16px 24px', background: '#f8fafc', textAlign: 'center' }}>
          <div style={{ fontSize: 10, color: '#94a3b8' }}>ID Transaksi: {item.id}</div>
        </div>
      </div>
    </div>
  );
}

// ── Transfer Detail Modal (For Admin Verification) ────────────
function TransferDetailModal({ report, loans = [], onApprove, onReject, onClose }) {
  const loanById = useMemo(() => new Map((loans || []).map(loan => [loan.id, loan])), [loans]);
  if (!report) return null;
  const getItemMonths = (item = {}) => {
    const rawMonths = item.meta?.bulan;
    if (Array.isArray(rawMonths)) return rawMonths.filter(Boolean);
    return rawMonths ? [rawMonths] : [];
  };
  const getItemTypeLabel = (item = {}) => {
    if (item.jenis === 'iuran') return 'Iuran';
    if (item.jenis === 'angsuran') return 'Angsuran';
    if (item.jenis === 'biaya_admin') return 'Biaya Admin';
    if (item.jenis === 'bunga') return 'Bunga Pinjaman';
    if (item.jenis === 'simpanan') return 'Tabungan Pribadi';
    if (item.jenis === 'tabungan_keluarga') return 'Kas Keluarga';
    if (item.jenis === 'simpanan_goal') return 'Kantong Impian';
    if (item.jenis === 'arisan') return 'Arisan';
    if (item.jenis === 'donasi') return item.meta?.income_category?.name || 'Donasi';
    return 'Pembayaran';
  };
  const getItemDetails = (item = {}) => {
    const details = [];
    const months = getItemMonths(item);
    if (months.length > 0) details.push(`Bulan: ${months.map(month => fmtMonth(month)).join(', ')}`);
    if (item.meta?.target_nama) details.push(`Untuk: ${item.meta.target_nama}`);
    if (item.jenis === 'donasi' && item.meta?.dana_nama) details.push(`Masuk ke dana: ${item.meta.dana_nama}`);
    if (item.jenis === 'angsuran') {
      const loan = loanById.get(item.meta?.loan_id);
      if (loan) {
        details.push(`Pinjaman: ${loan.tujuan || 'Pinjaman'}`);
        details.push(`Sisa sebelum approve: ${fmt(Number(loan.sisa) || 0)}`);
      }
      if (item.meta?.max) details.push(`Maks bayar: ${fmt(item.meta.max)}`);
    }
    if (item.jenis === 'biaya_admin' || item.jenis === 'bunga') {
      const loan = loanById.get(item.meta?.loan_id);
      if (loan) details.push(`Terkait: ${loan.tujuan || 'Pinjaman'}`);
    }
    if (item.jenis === 'simpanan' && item.meta?.target_warga_id) details.push(`Target ID: ${item.meta.target_warga_id}`);
    if (item.jenis === 'simpanan_goal' && item.meta?.goal_id) details.push(`Goal ID: ${item.meta.goal_id}`);
    return details;
  };
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(4px)', zIndex: 1100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <KembaliTutup onTutup={onClose} />
      <div className="card" style={{ width: '100%', maxWidth: 400, padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800 }}>Verifikasi Transfer</h3>
          <button onClick={onClose} style={{ background: '#f1f5f9', border: 'none', borderRadius: '50%', width: 28, height: 28 }}>×</button>
        </div>
        <div style={{ padding: 20, maxHeight: '75vh', overflowY: 'auto' }}>
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 11, color: '#64748b', fontWeight: 700, textTransform: 'uppercase', marginBottom: 4 }}>Pengirim</div>
            <div style={{ fontSize: 14, fontWeight: 800 }}>{report.nama}</div>
            <div style={{ fontSize: 11, color: '#94a3b8' }}>ID Warga: {report.warga_id}</div>
          </div>

          <div style={{ background: '#f8fafc', borderRadius: 12, padding: 16, marginBottom: 16 }}>
            <div style={{ fontSize: 11, color: '#64748b', fontWeight: 700, marginBottom: 8 }}>RINCIAN PEMBAYARAN</div>
            {(report.items || []).map((it, idx) => {
              const months = getItemMonths(it);
              const details = getItemDetails(it);
              return (
              <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 12, marginBottom: 10, paddingBottom: 10, borderBottom: idx === (report.items || []).length - 1 ? 'none' : '1px solid #e2e8f0' }}>
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', padding: '2px 7px', borderRadius: 999, background: '#e0f2fe', color: '#0369a1', fontSize: 9, fontWeight: 900, textTransform: 'uppercase', marginBottom: 5 }}>
                    {getItemTypeLabel(it)}
                  </span>
                  <span style={{ display: 'block', fontWeight: 800, color: '#1e293b', lineHeight: 1.35 }}>{months.length ? cleanPaymentLabel(it.label) : it.label}</span>
                  {details.map(detail => (
                    <span key={detail} style={{ display: 'block', fontSize: 10, color: '#64748b', marginTop: 2, lineHeight: 1.35 }}>
                      {detail}
                    </span>
                  ))}
                </span>
                <span style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{fmt(it.nominal)}</span>
              </div>
              );
            })}
            <div style={{ borderTop: '1px dashed #cbd5e1', marginTop: 8, paddingTop: 8, display: 'flex', justifyContent: 'space-between', fontSize: 14, fontWeight: 800 }}>
              <span>TOTAL</span>
              <span style={{ color: '#1d4ed8' }}>{fmt(report.total)}</span>
            </div>
          </div>

          <div style={{ marginBottom: 16 }}>
            <p style={{ margin: '0 0 12px', fontSize: 12, lineHeight: 1.5, color: '#475569' }}>
              <b>Cocokkan</b> nominal dan tanggalnya dengan uang yang masuk di rekening atau QRIS. Setelah disetujui, pembayaran langsung tercatat, jadi tidak perlu dicatat lagi lewat Dana Masuk.
            </p>
            <div style={{ fontSize: 11, color: '#64748b', fontWeight: 700, marginBottom: 8 }}>📷 BUKTI TRANSFER</div>
            <div style={{ borderRadius: 12, overflow: 'hidden', border: '2px solid #e2e8f0' }}>
              <img src={resolveImageUrl(report.bukti)} style={{ width: '100%', display: 'block' }} />
            </div>
          </div>
        </div>
        <div style={{ padding: 16, background: '#f8fafc', display: 'grid', gridTemplateColumns: '2fr 3fr', gap: 12 }}>
          <button className="btn-danger" onClick={() => onReject(report.id)}>Tolak</button>
          <button className="btn-success" onClick={() => onApprove(report)}>Setujui & catat</button>
        </div>
      </div>
    </div>
  );
}

export default function TransaksiPage() {
  const { txns, funds, loans, wargaList, withdrawals, transferReports, dawisCollections, familyGroups,
    settings, setModal, activeCommunityId,
    setTransferReports, approveWithdrawal, rejectWithdrawal, cairkanWithdrawal, getFin,
    setDawisCollections, submitDawisCollectionBatch, acceptDawisCollectionBatch, rejectDawisCollectionBatch, markDawisCollectionRead, deleteTxn } = useAppStore(useShallow(s => ({ txns: s.txns, funds: s.funds, loans: s.loans, wargaList: s.wargaList, withdrawals: s.withdrawals, transferReports: s.transferReports, dawisCollections: s.dawisCollections, familyGroups: s.familyGroups, settings: s.settings, setModal: s.setModal, activeCommunityId: s.activeCommunityId, setTransferReports: s.setTransferReports, approveWithdrawal: s.approveWithdrawal, rejectWithdrawal: s.rejectWithdrawal, cairkanWithdrawal: s.cairkanWithdrawal, getFin: s.getFin, setDawisCollections: s.setDawisCollections, submitDawisCollectionBatch: s.submitDawisCollectionBatch, acceptDawisCollectionBatch: s.acceptDawisCollectionBatch, rejectDawisCollectionBatch: s.rejectDawisCollectionBatch, markDawisCollectionRead: s.markDawisCollectionRead, deleteTxn: s.deleteTxn, arisans: s.arisans })));
  const { user } = useAuthStore();
  const coordinatorDawis = getUserEffectiveDawis(user, wargaList, familyGroups, activeCommunityId);
  const spAktif = settings?.sp_aktif !== false;
  
  const { isAdmin, isBendahara, isKoordinator: isKolektor, isWarga, isPenabung } = useOutletContext() || {};
  const [confirmDialog, setConfirmDialog] = useState(null);
  const requestTransactionConfirm = (message = 'Apakah Anda sudah yakin data transaksi ini benar dan siap diproses?', onConfirm) => {
    if (!(isAdmin || isBendahara || isKolektor)) return onConfirm?.();
    setConfirmDialog({ message, onConfirm });
  };
  const closeConfirmDialog = () => setConfirmDialog(null);
  const runConfirmedAction = async () => {
    const action = confirmDialog?.onConfirm;
    closeConfirmDialog();
    try {
      await action?.();
    } catch (error) {
      alert(error?.message || 'Transaksi gagal diproses.');
    }
  };
  const loc = useLocation();

  const getLocalMonth = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  const nowMonth = getLocalMonth();
  const transactionStartMonth = useMemo(() => {
    const months = (txns || [])
      .map(t => (t.tanggal || t._date || t.created_at || '').slice(0, 7))
      .filter(Boolean)
      .sort();
    return months[0] || [settings?.iuran_mulai || nowMonth, nowMonth].sort()[0];
  }, [nowMonth, settings?.iuran_mulai, txns]);
  const [tipe, setTipe] = useState('SEMUA');
  const [iuranFundFilter, setIuranFundFilter] = useState('SEMUA');
  const [iuranPeriodBasis, setIuranPeriodBasis] = useState('PAYMENT');
  const [periodeFrom, setPeriodeFrom] = useState(nowMonth);
  const [periodeTo, setPeriodeTo] = useState(nowMonth);
  const [page, setPage] = useState(1);
  const [searchText, setSearchText] = useState('');
  const [searchAllPeriods, setSearchAllPeriods] = useState(false);
  const [searchResult, setSearchResult] = useState(null);
  const searchActive = Boolean((isAdmin || isBendahara) && searchText.trim());
  const searchKey = JSON.stringify(transactionSearchParams({
    tenantId: activeCommunityId, query: searchText, allPeriods: searchAllPeriods,
    from: periodeFrom, to: periodeTo, type: tipe, fundId: iuranFundFilter,
    basis: iuranPeriodBasis, page, pageSize: PER_PAGE,
  }));
  useEffect(() => {
    if (!searchActive) return;
    let cancelled = false;
    const params = JSON.parse(searchKey);
    if (params.p_query.length < 2 || !isValidTenantId(params.p_tenant_id)) return;
    const timer = setTimeout(async () => {
      try {
        const { data, error } = await supabase.rpc('search_community_transactions', params);
        if (error) throw error;
        if (!data || !Array.isArray(data.rows)) throw new Error('Hasil pencarian tidak valid.');
        if (!cancelled) setSearchResult({ key: searchKey, data });
      } catch (error) {
        if (!cancelled) setSearchResult({ key: searchKey, error:
          error?.code === 'PGRST202' || error?.code === '42883'
            ? 'Pencarian belum aktif. Jalankan SQL supabase-transaction-search.sql terlebih dahulu.'
            : 'Pencarian gagal. Periksa koneksi, lalu ulangi pencarian.' });
      }
    }, 350);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [searchActive, searchKey]);
  const currentSearch = searchResult?.key === searchKey ? searchResult : null;
  const searchMessage = searchText.trim().length < 2 ? 'Ketik minimal 2 karakter.'
    : !isValidTenantId(activeCommunityId) ? 'Pilih komunitas terlebih dahulu.'
    : currentSearch?.error || (!currentSearch ? 'Mencari transaksi...' : '');
  const [tolakWdId, setTolakWdId] = useState(null);
  const [tolakTrId, setTolakTrId] = useState(null);
  const [tolakAlasan, setTolakAlasan] = useState('');
  const [selectedTxn, setSelectedTxn] = useState(null);
  const [selectedTr, setSelectedTr] = useState(null);
  const [buktiWdUpload, setBuktiWdUpload] = useState({});
  const [caraWd, setCaraWd] = useState({}); // tunai/transfer per penarikan
  const [showWizard, setShowWizard] = useState(!!(loc.state?.openWizard || loc.state?.mode) || new URLSearchParams(loc.search).get('buka') === 'laporan');
  const navigate = useNavigate();
  // Perintah "buka formulir" ikut dilepas, supaya muat ulang tidak membukanya lagi.
  const tutupWizard = () => {
    setShowWizard(false);
    const cari = new URLSearchParams(loc.search);
    if (!loc.state?.openWizard && !loc.state?.mode && !cari.has('buka')) return;
    cari.delete('buka');
    const { openWizard: _buka, mode: _mode, ...sisa } = loc.state || {};
    navigate({ pathname: loc.pathname, search: cari.toString() }, { replace: true, state: Object.keys(sisa).length ? sisa : null });
  };
  const [dawisDepositForm, setDawisDepositForm] = useState(null);
  const [selectedDawisProof, setSelectedDawisProof] = useState(null);
  const [selectedDawisHistory, setSelectedDawisHistory] = useState(null);
  const [showAllDawisDraftItems, setShowAllDawisDraftItems] = useState(false);
  const [showDawisHistorySection, setShowDawisHistorySection] = useState(false);
  const [expandedDawisBatchIds, setExpandedDawisBatchIds] = useState({});

  // Mark reports as read when Warga visits the page
  useEffect(() => {
    if (isWarga || isPenabung) {
      const myWargaId = user?.warga_id || user?.id;
      const unread = (transferReports || []).filter(r => r.warga_id === myWargaId && r.read === false && !isPendingTransfer(r.status));
      if (unread.length > 0) {
        setTransferReports(prev => prev.map(r => (r.warga_id === myWargaId && !isPendingTransfer(r.status)) ? { ...r, read: true } : r));
      }
    }
  }, [isWarga, isPenabung, transferReports, user, setTransferReports]);

  useEffect(() => {
    if (!isKolektor && tipe !== 'IURAN' && iuranFundFilter !== 'SEMUA') {
      setIuranFundFilter('SEMUA');
    }
  }, [isKolektor, tipe, iuranFundFilter]);

  const allFundNames = Object.fromEntries([...funds.map(f => [f.id, f.nama]), ['SP', 'Simpan Pinjam']]);
  const wName = id => wargaList.find(w => w.id === id)?.nama || '-';
  const JENIS_LABEL = {
    IURAN: 'Iuran',
    SIMPANAN: 'Simpanan',
    PENGELUARAN: 'Pengeluaran',
    PENARIKAN: 'Penarikan',
    ANGSURAN: 'Angsuran',
    LAIN_LAIN: 'Lain-Lain',
    SALDO_AWAL: 'Saldo Awal',
    PENYESUAIAN_REKONSILIASI: 'Penyesuaian Saldo',
    TRANSFER_ANTAR_DANA: 'Transfer Antar Kas',
  };
  const TIPES = ['SEMUA', 'IURAN', ...(isWarga || isPenabung ? [] : ['PENGELUARAN']), 'SIMPANAN', 'ANGSURAN', 'PENARIKAN', 'LAIN_LAIN', ...(isWarga || isPenabung ? ['PENGELUARAN'] : []), 'SALDO_AWAL', 'PENYESUAIAN_REKONSILIASI', 'TRANSFER_ANTAR_DANA'];

  const handlePeriodChange = (key, val) => {
    if (key === 'from') { setPeriodeFrom(val); if (val > periodeTo) setPeriodeTo(val); }
    else { setPeriodeTo(val); if (val < periodeFrom) setPeriodeFrom(val); }
    setPage(1);
  };

  const handleTypeChange = (nextType) => {
    setTipe(nextType);
    if (nextType !== 'IURAN') {
      setIuranPeriodBasis('PAYMENT');
      if (periodeFrom > nowMonth || periodeTo > nowMonth) {
        setPeriodeFrom(nowMonth);
        setPeriodeTo(nowMonth);
      }
    }
    setPage(1);
  };

  const handleIuranPeriodBasisChange = (nextBasis) => {
    setIuranPeriodBasis(nextBasis);
    if (nextBasis === 'PAYMENT' && (periodeFrom > nowMonth || periodeTo > nowMonth)) {
      setPeriodeFrom(nowMonth);
      setPeriodeTo(nowMonth);
    }
    setPage(1);
  };

  // ── Filter by period ──────────────────────────────────────
  const allItems = useMemo(() => [
    ...txns.map(t => ({ ...t, _type: 'txn', _date: t.tanggal, _sortKey: t.created_at || t.id })),
  ].sort((a, b) => {
    // 1. Prioritas Tanggal (YYYY-MM-DD)
    const dateComp = b._date.localeCompare(a._date);
    if (dateComp !== 0) return dateComp;
    
    // 2. Penentu (Tie-breaker): Samakan format pembanding
    // Jika salah satu pake ISO (2026-...) dan satu lagi pake ID (lw7x...), 
    // kita bersihkan pembandingnya biar adil.
    const getVal = (v) => v.includes('T') ? v : '0000-00-00'; // Utamakan yang ada stempel waktunya
    const valB = getVal(b._sortKey);
    const valA = getVal(a._sortKey);
    
    if (valB !== valA) return valB.localeCompare(valA);
    return b._sortKey.localeCompare(a._sortKey);
  }), [txns]);

  const iuranPeriodMonths = useMemo(() => {
    const months = new Set(genMonths(settings?.iuran_mulai || transactionStartMonth));
    allItems
      .filter(item => item.jenis_txn === 'IURAN' && /^\d{4}-\d{2}$/.test(String(item.bulan || '')))
      .forEach(item => months.add(item.bulan));
    return Array.from(months).sort((a, b) => b.localeCompare(a));
  }, [allItems, settings?.iuran_mulai, transactionStartMonth]);

  const periodFiltered = useMemo(() => {
    const useIuranMonth = tipe === 'IURAN' && iuranPeriodBasis === 'IURAN';
    return allItems.filter(i => {
      const m = useIuranMonth ? i.bulan : i._date?.slice(0, 7);
      return m >= periodeFrom && m <= periodeTo;
    });
  }, [allItems, periodeFrom, periodeTo, tipe, iuranPeriodBasis]);

  const iuranFundOptions = useMemo(() => {
    const byId = new Map();
    (settings?.jenis_iuran || []).forEach(item => {
      const id = item.fund_id || item.id;
      if (id) byId.set(id, { id, nama: item.nama || allFundNames[id] || id });
    });
    allItems
      .filter(item => item.jenis_txn === 'IURAN' && item.dana)
      .forEach(item => {
        if (!byId.has(item.dana)) byId.set(item.dana, { id: item.dana, nama: allFundNames[item.dana] || item.dana });
      });
    return Array.from(byId.values()).sort((a, b) => String(a.nama).localeCompare(String(b.nama)));
  }, [settings?.jenis_iuran, allItems, allFundNames]);

  const applyIuranFundFilter = (items = []) => (
    tipe === 'IURAN' && iuranFundFilter !== 'SEMUA'
      ? items.filter(item => item.jenis_txn === 'IURAN' && item.dana === iuranFundFilter)
      : items
  );

  const filtered = useMemo(() => {
    const byType = tipe === 'SEMUA' ? periodFiltered : periodFiltered.filter(i => i.jenis_txn === tipe);
    return applyIuranFundFilter(byType);
  }, [periodFiltered, tipe, iuranFundFilter]);

  const resultCount = searchActive ? Number(currentSearch?.data?.total || 0) : filtered.length;
  const totalPages = Math.max(1, Math.ceil(resultCount / PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const paged = searchActive
    ? (currentSearch?.data?.rows || []).map(item => ({ ...item, _type: 'txn', _date: item.tanggal }))
    : filtered.slice((safePage - 1) * PER_PAGE, safePage * PER_PAGE);

  const [talanganWdId, setTalanganWdId] = useState(null);
  const pendingWd = (isAdmin || isBendahara)
    ? withdrawals.filter(w => w.status === 'PENDING' || w.status === 'DISETUJUI')
    : [];
  const pendingTr = (transferReports || []).filter(r => isPendingTransfer(r.status) && !hasReportTxn(txns, r.id));
  const duplicateIuranGroups = useMemo(() => {
    const groups = new Map();
    (txns || [])
      .filter(t => t.jenis_txn === 'IURAN' && t.warga_id && t.dana && t.bulan)
      .forEach(t => {
        const key = `${t.warga_id}__${t.dana}__${t.bulan}`;
        groups.set(key, [...(groups.get(key) || []), t]);
      });
    return Array.from(groups.values())
      .filter(rows => rows.length > 1)
      .map(rows => {
        const sorted = [...rows].sort((a, b) => String(a.created_at || a.tanggal || a.id || '').localeCompare(String(b.created_at || b.tanggal || b.id || '')));
        return { keep: sorted[0], remove: sorted.slice(1), rows: sorted };
      });
  }, [txns]);
  const duplicateIuranCount = duplicateIuranGroups.reduce((sum, group) => sum + group.remove.length, 0);
  const cleanupDuplicateIuran = (targetGroup = null) => {
    const groups = targetGroup ? [targetGroup] : duplicateIuranGroups;
    const removable = groups.flatMap(group => group.remove);
    if (!removable.length) return;
    requestTransactionConfirm(`Hapus ${removable.length} transaksi iuran duplikat? Saldo kas akan otomatis dikurangi sesuai transaksi yang dihapus.`, () => {
      removable.forEach(txn => deleteTxn(txn.id));
    });
  };
  const myDawisDraft = (dawisCollections || []).find(batch => batch.status === 'draft' && batch.dawis === coordinatorDawis);
  const getDawisItemOfficialKey = (item = {}) => {
    const itemType = item.itemType || 'iuran';
    const txnType = itemType === 'lain_lain' ? 'LAIN_LAIN' : 'IURAN';
    const dana = itemType === 'lain_lain' ? 'LL' : item.dana;
    const bulan = (itemType === 'iuran' || itemType === 'arisan') ? (item.bulan || '') : '';
    return `${txnType}__${item.warga_id || ''}__${dana || ''}__${bulan}__${Number(item.jumlah || 0)}`;
  };
  const getDawisTxnOfficialKey = (txn = {}) => (
    `${txn.jenis_txn || ''}__${txn.warga_id || ''}__${txn.dana || ''}__${txn.bulan || ''}__${Number(txn.jumlah || 0)}`
  );
  const storedDawisHistory = (dawisCollections || [])
    .filter(batch => batch.dawis === coordinatorDawis && ['submitted', 'accepted', 'rejected'].includes(batch.status))
    .sort((a, b) => String(b.submittedAt || b.acceptedAt || b.rejectedAt || b.updated_at || '').localeCompare(String(a.submittedAt || a.acceptedAt || a.rejectedAt || a.updated_at || '')));
  const dawisOfficialIndex = (() => {
    const keys = new Set();
    const itemIds = new Set();
    const recoveredByBatch = new Map();

    (txns || []).forEach(txn => {
      const audit = normalizeTxnMetadata(txn.metadata).dawisCollection || null;
      if (!audit) return;
      if (audit.dawis && coordinatorDawis && audit.dawis !== coordinatorDawis) return;

      keys.add(getDawisTxnOfficialKey(txn));
      if (audit.itemId) itemIds.add(audit.itemId);

      const batchId = audit.batchId || `recovered_${txn.created_at || txn.tanggal || txn.id}`;
      const current = recoveredByBatch.get(batchId) || {
        id: batchId,
        dawis: audit.dawis || coordinatorDawis,
        coordinatorId: audit.coordinatorId || '',
        coordinatorName: audit.coordinatorName || '',
        depositorName: audit.depositorName || '',
        paymentMethod: audit.paymentMethod || 'cash',
        paymentProof: txn.bukti || '',
        status: 'accepted',
        acceptedAt: audit.acceptedAt || txn.created_at || txn.tanggal || '',
        acceptedBy: audit.acceptedByName || '',
        transactionIds: [],
        items: [],
        updated_at: audit.acceptedAt || txn.created_at || txn.tanggal || '',
        recoveredFromTransactions: true,
      };
      current.transactionIds.push(txn.id);
      current.items.push({
        id: audit.itemId || txn.id,
        itemType: txn.jenis_txn === 'LAIN_LAIN' ? 'lain_lain' : (txn.arisan_id || txn.metadata?.arisan ? 'arisan' : 'iuran'),
        warga_id: txn.warga_id || null,
        dana: txn.dana,
        bulan: txn.bulan || null,
        jumlah: Number(txn.jumlah || 0),
        ket: txn.keterangan || '',
        label: txn.keterangan || '',
        arisan_id: txn.arisan_id || txn.metadata?.arisan?.arisan_id || null,
        arisan_nama: txn.metadata?.arisan?.arisan_nama || '',
        round_no: txn.round_no || txn.metadata?.arisan?.round_no || null,
        metadata: txn.metadata || null,
        tgl: txn.tanggal || '',
        status: 'accepted',
      });
      recoveredByBatch.set(batchId, current);
    });

    return { keys, itemIds, recoveredByBatch };
  })();
  const isDawisBatchOfficiallyRecorded = (batch = {}) => {
    const items = Array.isArray(batch.items) ? batch.items : [];
    if (!items.length) return false;
    return items.every(item => (
      (item.id && dawisOfficialIndex.itemIds.has(item.id))
      || dawisOfficialIndex.keys.has(getDawisItemOfficialKey(item))
    ));
  };
  const pendingDawisBatches = (dawisCollections || []).filter(batch => (
    batch.status === 'submitted' && !isDawisBatchOfficiallyRecorded(batch)
  ));
  const isDawisDraftItemRecorded = (item = {}) => (
    (item.id && dawisOfficialIndex.itemIds.has(item.id))
    || dawisOfficialIndex.keys.has(getDawisItemOfficialKey(item))
  );
  const myDawisDraftItems = (myDawisDraft?.items || []).filter(item => !isDawisDraftItemRecorded(item));
  const myDawisDraftView = myDawisDraft ? { ...myDawisDraft, items: myDawisDraftItems } : null;
  const hiddenDawisDraftCount = Math.max(0, (myDawisDraft?.items || []).length - myDawisDraftItems.length);
  const recoveredDawisHistory = Array.from(dawisOfficialIndex.recoveredByBatch.values())
    .filter(batch => batch.dawis === coordinatorDawis);
  const recoveredDawisHistoryById = new Map(recoveredDawisHistory.map(batch => [batch.id, batch]));
  const mergedStoredDawisHistory = storedDawisHistory.map(batch => {
    const recovered = recoveredDawisHistoryById.get(batch.id);
    if (!recovered || batch.status === 'accepted') return batch;
    return {
      ...batch,
      status: 'accepted',
      acceptedAt: recovered.acceptedAt || batch.acceptedAt,
      acceptedBy: recovered.acceptedBy || batch.acceptedBy,
      transactionIds: recovered.transactionIds?.length ? recovered.transactionIds : batch.transactionIds,
      items: recovered.items?.length ? recovered.items : batch.items,
      recoveredFromTransactions: true,
    };
  });
  const extraRecoveredDawisHistory = recoveredDawisHistory.filter(batch => !storedDawisHistory.some(item => item.id === batch.id));
  const myDawisHistory = [...mergedStoredDawisHistory, ...extraRecoveredDawisHistory]
    .sort((a, b) => String(b.submittedAt || b.acceptedAt || b.rejectedAt || b.updated_at || '').localeCompare(String(a.submittedAt || a.acceptedAt || a.rejectedAt || a.updated_at || '')));
  const batchTotal = (batch) => (batch?.items || []).reduce((sum, item) => sum + Number(item.jumlah || 0), 0);
  const batchMemberCount = (batch) => new Set((batch?.items || []).map(item => item.warga_id).filter(Boolean)).size;
  const dawisItemTitle = (item) => {
    const itemType = item.itemType || 'iuran';
    if (itemType === 'lain_lain') return item.ket || item.label || 'Penerimaan lain-lain';
    if (itemType === 'arisan') return item.ket || item.label || `Setoran Arisan: ${item.arisan_nama || '-'}`;
    return wName(item.warga_id);
  };
  const dawisItemMeta = (item) => {
    const itemType = item.itemType || 'iuran';
    const danaName = allFundNames[item.dana] || item.dana;
    if (itemType === 'lain_lain') return `Lain-lain · ${fmt(item.jumlah)}`;
    if (itemType === 'arisan') return `${wName(item.warga_id)} · ${danaName} · ${fmt(item.jumlah)}`;
    return `${fmtMonth(item.bulan)} · ${danaName} · ${fmt(item.jumlah)}`;
  };
  const submitMyDawisBatch = () => {
    if (!myDawisDraft || !(myDawisDraftItems || []).length) return alert('Belum ada Kas Dawis yang siap disetor.');
    if (hiddenDawisDraftCount > 0) {
      setDawisCollections(list => list.map(batch => batch.id === myDawisDraft.id ? {
        ...batch,
        items: myDawisDraftItems,
        updated_at: new Date().toISOString(),
      } : batch));
    }
    setDawisDepositForm({
      batchId: myDawisDraft.id,
      paymentMethod: metodeAwal(settings),
      depositorName: user?.nama || myDawisDraft.coordinatorName || '',
      paymentProof: '',
      submitting: false,
    });
  };
  const confirmDawisDeposit = () => {
    if (!dawisDepositForm || !myDawisDraftView || !(myDawisDraftView.items || []).length) return;
    const paymentMethod = dawisDepositForm.paymentMethod;
    if (!metodeSah(paymentMethod)) return alert('Pilih dulu metode setoran: Cash, QRIS, atau Transfer.');
    const depositorName = String(dawisDepositForm.depositorName || '').trim();
    if (!depositorName) return alert('Nama penyetor wajib diisi.');
    if (paymentMethod !== 'cash' && !dawisDepositForm.paymentProof) return alert('Upload bukti setoran untuk QRIS/Transfer.');
    const result = submitDawisCollectionBatch(dawisDepositForm.batchId, {
      paymentMethod,
      depositorName,
      paymentProof: paymentMethod === 'cash' ? '' : dawisDepositForm.paymentProof,
    });
    if (!result?.success) alert(result?.msg || 'Gagal mengirim setoran Kas Dawis.');
    if (result?.success) {
      notifyApprovers({
        tenantId: activeCommunityId,
        sender: user,
        roles: ['admin', 'bendahara'],
        title: 'Setoran Kas Dawis Baru',
        body: `${depositorName} mengirim setoran Kas Dawis untuk diterima bendahara.`,
        url: '/transaksi',
      });
      setDawisDepositForm(null);
    }
  };
  const acceptDawisBatch = async (batch) => {
    const receiver = window.prompt('Nama penerima/bendahara', user?.nama || 'Bendahara') || '';
    const confirmed = window.confirm([
      'Terima setoran Kas Dawis ini?',
      '',
      `Dawis: ${batch.dawis}`,
      `Item: ${(batch.items || []).length}`,
      `Warga: ${batchMemberCount(batch)}`,
      `Total: ${fmt(batchTotal(batch))}`,
    ].join('\n'));
    if (!confirmed) return;

    if (DAWIS_COLLECTION_RPC_ENABLED && isDawisBatchRpcEligible(batch)) {
      try {
        const store = useAppStore.getState();
        await finalizeDawisCollection({
          tenantId: activeCommunityId,
          batch,
          date: todayStr(),
          receiverName: receiver,
          actor: {
            id: user?.account_id || user?.warga_id || user?.id || '',
            nama: user?.nama || user?.name || '',
            roles: user?.roles || [],
          },
        });
        await store.refreshCommunityFromCloud(activeCommunityId);
        store.setToast('Setoran Kas Dawis diterima dan masuk kas resmi.', 'success');
      } catch (error) {
        alert(error?.message || 'Gagal menerima setoran Kas Dawis.');
      }
      return;
    }

    const result = acceptDawisCollectionBatch(batch.id, receiver);
    if (!result?.success) alert(result?.msg || 'Gagal menerima setoran Kas Dawis.');
  };
  const rejectDawisBatch = (batch) => {
    const reason = window.prompt('Alasan penolakan setoran Kas Dawis', '') || '';
    const result = rejectDawisCollectionBatch(batch.id, reason);
    if (!result?.success) alert(result?.msg || 'Gagal menolak setoran Kas Dawis.');
  };
  const openDawisHistory = (batch) => {
    setSelectedDawisHistory(batch);
    if (batch?.status === 'rejected' && !batch.coordinatorReadAt) {
      markDawisCollectionRead(batch.id);
    }
  };
  const toggleDawisHistory = (batch) => {
    if (!batch?.id) return;
    setExpandedDawisBatchIds(prev => ({ ...prev, [batch.id]: !prev[batch.id] }));
    if (batch.status === 'rejected' && !batch.coordinatorReadAt) {
      markDawisCollectionRead(batch.id);
    }
  };
  const reportHasSpItem = report => (report?.items || []).some(it => ['simpanan', 'tabungan_keluarga', 'simpanan_goal', 'angsuran', 'biaya_admin', 'bunga'].includes(it.jenis));
  const userWargaId = user?.warga_id || user?.id;
  const myFamily = (familyGroups || []).find(f =>
    f.admin_id === userWargaId || (f.anggota || []).some(a => a.id === userWargaId)
  );
  const isKepalaKeluarga = myFamily?.admin_id === userWargaId;
  const familyMemberIds = isKepalaKeluarga
    ? (myFamily?.anggota || []).filter(a => a.id !== userWargaId && a.status === 'active' && !a.hidden).map(a => a.id)
    : [];
  
  const processApproveTr = async (r) => {
    if (!spAktif && reportHasSpItem(r)) {
      alert('Modul Simpan Pinjam sedang nonaktif.');
      return;
    }
    const now = todayStr();
    const store = useAppStore.getState();
    const latestReport = (store.transferReports || []).find(item => item.id === r.id);
    if (!latestReport || !isPendingTransfer(latestReport.status)) {
      alert('Bukti transfer ini sudah diproses atau statusnya sudah berubah.');
      return;
    }
    const reportTenantId = isValidTenantId(latestReport.tenant_id)
      ? latestReport.tenant_id
      : (isValidTenantId(activeCommunityId) ? activeCommunityId : '');
    if (!reportTenantId) {
      alert('Tenant laporan transfer belum valid. Jangan approve dulu; pindahkan tenant_id laporan dari default ke komunitas yang benar.');
      return;
    }
    if (reportTenantId !== activeCommunityId) {
      alert('Laporan berasal dari komunitas lain. Buka komunitas tersebut sebelum melakukan approval.');
      return;
    }

    // Angsuran selalu lewat server (satu transaksi), walau flag Multi Payment mati.
    const adaAngsuran = (latestReport.items || []).some(item => item?.jenis === 'angsuran');
    if ((MULTI_PAYMENT_RPC_ENABLED || adaAngsuran) && isMultiPaymentRpcEligible(latestReport)) {
      await finalizeMultiPaymentReport({
        tenantId: reportTenantId,
        report: latestReport,
        date: now,
        actor: {
          id: user?.account_id || user?.warga_id || user?.id || '',
          nama: user?.nama || user?.name || '',
          roles: user?.roles || [],
        },
      });
      await store.refreshCommunityFromCloud(reportTenantId);
      return;
    }

    if (IURAN_TRANSFER_RPC_ENABLED && isIuranOnlyTransferReport(latestReport)) {
      const reportMarker = `[TR:${latestReport.id}]`;
      const rows = (latestReport.items || []).flatMap((item, itemIndex) => {
        const months = Array.isArray(item.meta?.bulan) ? item.meta.bulan : [];
        const targetMonths = months.length > 0 ? months : [null];
        const amountPerMonth = Number(item.nominal || 0) / targetMonths.length;
        const fundId = item.meta?.dana || item.meta?.fund_id || 'LL';
        const wargaId = item.meta?.target_warga_id || latestReport.warga_id;
        const arisanMetadata = item.meta?.arisan_id ? {
          arisan: {
            arisan_id: item.meta.arisan_id,
            arisan_nama: item.meta.arisan_nama || '',
            round_no: item.meta.round_no || null,
            fund_id: fundId,
            jenis_iuran_id: item.meta.jenis_iuran_id || item.meta.jenis_id,
            slots: item.meta.slots || null,
            nominal_per_slot: item.meta.nominal_per_slot || null,
          },
        } : {};

        return targetMonths.map((month, monthIndex) => ({
          row_key: `${itemIndex}-${monthIndex}`,
          fund_id: fundId,
          warga_id: wargaId,
          amount: amountPerMonth,
          month,
          description: `${formatTransferKet(item.label, month)} ${reportMarker}`,
          arisan_id: item.meta?.arisan_id || null,
          round_no: item.meta?.round_no || null,
          metadata: arisanMetadata,
        }));
      });

      await finalizeIuranTransfer({
        tenantId: reportTenantId,
        reportId: latestReport.id,
        date: now,
        rows,
        actor: {
          id: user?.account_id || user?.warga_id || user?.id || '',
          nama: user?.nama || user?.name || '',
          roles: user?.roles || [],
        },
      });
      await store.refreshCommunityFromCloud(reportTenantId);
      return;
    }

    const processedPatch = { tenant_id: reportTenantId, status: 'DIPROSES', diproses_at: now, read: false };

    const claim = await sync.claimTransferReport?.(r.id, reportTenantId);
    if (!claim?.success) {
      if (claim?.reason === 'already_processed') {
        alert('Laporan ini sudah diproses oleh admin/bendahara lain. Silakan refresh data.');
      } else {
        alert('Gagal mengunci laporan transfer. Transaksi tidak dibuat agar tidak terjadi duplikat.');
      }
      return;
    }

    if (hasReportTxn(store.txns || [], r.id)) {
      store.updateTransferReport?.(r.id, processedPatch);
      return;
    }
    store.updateTransferReport?.(r.id, processedPatch);
    const reportMarker = `[TR:${r.id}]`;
    const txnOptions = { source_report_id: r.id, tenant_id: reportTenantId };
    const addTransferTxn = (jenisTxn, dana, jumlah, ket, wargaId, jenisSimpanan = 'reguler', bulan = null, extraOptions = {}) => {
      const existingTxns = useAppStore.getState().txns || [];
      if (jenisTxn === 'IURAN' && bulan && existingTxns.some(txn => (
        txn.jenis_txn === 'IURAN'
        && txn.dana === dana
        && txn.warga_id === wargaId
        && txn.bulan === bulan
      ))) return null;
      return store.addTxn(jenisTxn, dana, jumlah, `${ket} ${reportMarker}`, now, wargaId, jenisSimpanan, bulan, r.bukti, { ...txnOptions, ...extraOptions });
    };
    
    // ── Bagian 1: Proses Pinjaman (Pokok + Admin) ──
    const angsurItems = (r.items || []).filter(it => it.jenis === 'angsuran');
    const adminItems = (r.items || []).filter(it => it.jenis === 'biaya_admin');
    const bungaItems = (r.items || []).filter(it => it.jenis === 'bunga');

    angsurItems.forEach(angsurItem => {
      const loanId = angsurItem.meta?.loan_id;
      const loan = loans.find(l => l.id === loanId);
      if (loan) {
        const adminItem = adminItems.find(it => it.meta?.loan_id === loanId)
          || (angsurItems.length === 1 && adminItems.length === 1 ? adminItems[0] : null);
        const bungaItem = bungaItems.find(it => it.meta?.loan_id === loanId);
        store.addPayment(loan.id, angsurItem.nominal, adminItem?.nominal || 0, now, 'transfer', r.bukti, { tenant_id: reportTenantId, bunga: Number(bungaItem?.nominal) || 0 });
      }
    });

    // ── Bagian 2: Proses Item Lainnya via addTxn (agar saldo fund terupdate) ──
    (r.items || []).forEach(it => {
      if (it.jenis === 'angsuran' || it.jenis === 'biaya_admin' || it.jenis === 'bunga') return;
      
      if (it.jenis === 'iuran') {
        const bulanList = it.meta?.bulan || [];
        const nomPerBulan = bulanList.length > 0 ? it.nominal / bulanList.length : it.nominal;
        const targetWargaId = it.meta?.target_warga_id || r.warga_id;
        const arisanOptions = it.meta?.arisan_id ? {
          arisan_id: it.meta.arisan_id,
          round_no: it.meta.round_no || null,
          metadata: {
            arisan: {
              arisan_id: it.meta.arisan_id,
              arisan_nama: it.meta.arisan_nama || '',
              round_no: it.meta.round_no || null,
              fund_id: it.meta.dana,
              jenis_iuran_id: it.meta.jenis_iuran_id || it.meta.jenis_id,
              slots: it.meta.slots || null,
              nominal_per_slot: it.meta.nominal_per_slot || null,
            },
          },
        } : {};
        bulanList.forEach(bulan => {
          addTransferTxn('IURAN', it.meta.dana, nomPerBulan, formatTransferKet(it.label, bulan), targetWargaId, 'reguler', bulan, arisanOptions);
        });
        if (bulanList.length === 0) {
          addTransferTxn('IURAN', it.meta?.dana || 'LL', it.nominal, formatTransferKet(it.label), targetWargaId, 'reguler', null, arisanOptions);
        }
      } else if (it.jenis === 'simpanan') {
        const targetId = it.meta?.target_warga_id || r.warga_id;
        addTransferTxn('SIMPANAN', 'SP', it.nominal, formatTransferKet(it.label || 'Setoran Simpanan'), targetId);
      } else if (it.jenis === 'tabungan_keluarga') {
        addTransferTxn('SIMPANAN', 'SP', it.nominal, formatTransferKet(it.label), r.warga_id, 'keluarga');
      } else if (it.jenis === 'simpanan_goal') {
        const goalId = it.meta?.goal_id || 'reguler';
        addTransferTxn('SIMPANAN', 'SP', it.nominal, formatTransferKet(it.label), r.warga_id, goalId);
      } else if (it.jenis === 'arisan') {
        // Setoran arisan via transfer → masuk ke fund FUND-{arisan_id}
        const arisanFundId = `FUND-${it.meta?.arisan_id}`;
        const bulan = it.meta?.bulan || r.submitted_at?.slice(0, 7) || now.slice(0, 7);
        addTransferTxn('IURAN', arisanFundId, it.nominal, formatTransferKet(it.label, bulan), r.warga_id, 'reguler', bulan, {
          arisan_id: it.meta?.arisan_id || null,
          round_no: it.meta?.round_no || null,
          metadata: {
            arisan: {
              arisan_id: it.meta?.arisan_id || null,
              arisan_nama: it.meta?.arisan_nama || '',
              round_no: it.meta?.round_no || null,
              fund_id: arisanFundId,
              jenis_iuran_id: it.meta?.jenis_iuran_id || null,
              slots: it.meta?.slots || null,
              nominal_per_slot: it.meta?.nominal_per_slot || null,
            },
          },
        });
      } else if (it.jenis === 'donasi') {
        addTransferTxn('LAIN_LAIN', 'DONASI', it.nominal, formatTransferKet('Donasi: ' + it.label), r.warga_id, 'reguler', null, {
          metadata: {
            kontribusi: {
              jenis: 'DONASI',
              metode: 'TRANSFER',
              status: 'TERVERIFIKASI',
              diverifikasi_pada: now,
            },
          },
        });
      }
    });

    store.updateTransferReport?.(r.id, processedPatch);

  };

  // Setelah disetujui: tawarkan kirim bukti ke WA. Hanya muncul bila server memastikan setorannya
  // sudah tercatat; bila belum/gagal, bukti tetap bisa dibagikan dari Rincian Transaksi.
  const [buktiSiap, setBuktiSiap] = useState(null);
  const tawarkanBukti = async (r) => {
    const komunitas = useAppStore.getState().activeCommunityId;
    const bukti = await siapkanBukti({ sumber: 'TR', ref: r.id, tenantId: komunitas, wargaId: r.warga_id, wargaList, coba: 4 });
    // Link bukti boleh dimatikan di Setting; statusnya tetap dipastikan di server sebelum warga dikabari.
    if (bukti.teks || bukti.alasan === 'mati') kabariWarga('transfer_dicatat', { tenantId: komunitas, wargaId: r.warga_id, id: r.id });
    if (bukti.teks && useAppStore.getState().activeCommunityId === komunitas) setBuktiSiap({ id: r.id, nama: wargaList.find(w => w.id === r.warga_id)?.nama || r.nama || '', ...bukti });
  };

  // Alasan kosong tetap ditulis, supaya warga melihatnya sebagai penolakan, bukan draf yang belum dikirim.
  const tolakTransfer = () => {
    const r = (transferReports || []).find(x => x.id === tolakTrId);
    setTransferReports(p => p.map(x => x.id === tolakTrId ? { ...x, status: 'DRAFT', catatan_admin: tolakAlasan.trim() || 'Pengurus tidak menuliskan alasan', read: false } : x));
    if (r) kabariWarga('transfer_ditolak', { tenantId: r.tenant_id || useAppStore.getState().activeCommunityId, wargaId: r.warga_id, id: r.id });
    setTolakTrId(null);
    setTolakAlasan('');
  };

  const handleApproveTr = (r) => {
    if (!spAktif && reportHasSpItem(r)) {
      alert('Modul Simpan Pinjam sedang nonaktif.');
      return;
    }
    requestTransactionConfirm('Apakah Anda sudah yakin bukti transfer ini benar dan siap diproses menjadi transaksi?', async () => {
      await processApproveTr(r);
      tawarkanBukti(r);
    });
  };

  const dawisHistoryModal = selectedDawisHistory && (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(4px)', zIndex: 1100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '18px 16px' }}>
      <KembaliTutup onTutup={() => setSelectedDawisHistory(null)} />
      <div className="card" style={{ width: '100%', maxWidth: 460, maxHeight: '82vh', padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: '14px 18px', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flex: '0 0 auto' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 900 }}>Detail Setoran Kas Dawis</h3>
            <div style={{ fontSize: 11, color: '#64748b', fontWeight: 800, marginTop: 3 }}>
              {selectedDawisHistory.status === 'accepted' ? 'Diterima' : selectedDawisHistory.status === 'rejected' ? 'Ditolak' : 'Menunggu'} · {String(selectedDawisHistory.paymentMethod || 'cash').toUpperCase()}
            </div>
          </div>
          <button onClick={() => setSelectedDawisHistory(null)} style={{ background: '#f1f5f9', border: 'none', borderRadius: '50%', width: 28, height: 28 }}>×</button>
        </div>
        <div style={{ padding: 14, display: 'grid', gap: 10, overflowY: 'auto', minHeight: 0 }}>
          {selectedDawisHistory.status === 'rejected' && (
            <div style={{ padding: 12, borderRadius: 12, background: '#fff1f2', border: '1px solid #fecdd3' }}>
              <div style={{ fontSize: 11, fontWeight: 900, color: '#be123c', marginBottom: 5 }}>Alasan Penolakan</div>
              <div style={{ fontSize: 13, fontWeight: 800, color: '#7f1d1d', lineHeight: 1.5 }}>{selectedDawisHistory.rejectReason || 'Tidak ada alasan tertulis.'}</div>
              <div style={{ fontSize: 10, color: '#9f1239', marginTop: 6 }}>Ditolak oleh {selectedDawisHistory.rejectedBy || 'Bendahara'}{selectedDawisHistory.rejectedAt ? ` · ${fmtDate(selectedDawisHistory.rejectedAt)}` : ''}</div>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: 12, borderRadius: 12, background: '#f8fafc', fontSize: 13, fontWeight: 900 }}>
            <span>Total Setoran</span>
            <span>{fmt(batchTotal(selectedDawisHistory))}</span>
          </div>
          <div style={{ display: 'grid', gap: 8 }}>
            {(selectedDawisHistory.items || []).map(item => (
              <div key={item.id || `${item.warga_id}-${item.dana}-${item.bulan}`} style={{ padding: 10, border: '1px solid #e2e8f0', borderRadius: 12 }}>
                <div style={{ fontSize: 12, fontWeight: 900 }}>{dawisItemTitle(item)}</div>
                <div style={{ fontSize: 11, color: '#64748b', marginTop: 3 }}>{dawisItemMeta(item)}</div>
              </div>
            ))}
          </div>
          {selectedDawisHistory.paymentProof && (
            <button type="button" className="btn-ghost btn-block" onClick={() => setSelectedDawisProof(selectedDawisHistory.paymentProof)}>Lihat Bukti Setoran</button>
          )}
        </div>
      </div>
    </div>
  );

  const dawisProofModal = selectedDawisProof && (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(4px)', zIndex: 1100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <KembaliTutup onTutup={() => setSelectedDawisProof(null)} />
      <div className="card" style={{ width: '100%', maxWidth: 420, padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800 }}>Bukti Setoran Kas Dawis</h3>
          <button onClick={() => setSelectedDawisProof(null)} style={{ background: '#f1f5f9', border: 'none', borderRadius: '50%', width: 28, height: 28 }}>×</button>
        </div>
        <div style={{ padding: 16 }}>
          <img src={resolveImageUrl(selectedDawisProof)} style={{ width: '100%', display: 'block', borderRadius: 12, border: '1px solid #e2e8f0' }} alt="Bukti setoran" />
        </div>
      </div>
    </div>
  );

  // Warga & Penabung view
  if (isWarga || isPenabung) {
    if (showWizard) {
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <button className="btn-ghost btn-block" onClick={() => lewatPenjaga(tutupWizard)} style={{ textAlign: 'left', padding: '10px 0', marginTop: 12 }}>← Kembali ke Riwayat</button>
          <TransferPaymentPage />
        </div>
      );
    }

    const myWargaId = user?.warga_id || user?.id;
    const myFiltered = allItems.filter(i => {
      if (i.warga_id === myWargaId) return true;
      if (!isKepalaKeluarga) return false;
      return i.jenis_txn === 'IURAN' && familyMemberIds.includes(i.warga_id);
    });
    const myPeriodFiltered = myFiltered.filter(i => {
      const m = i._date?.slice(0, 7);
      return m >= periodeFrom && m <= periodeTo;
    });
    const myFilteredByTypeBase = tipe === 'SEMUA' ? myPeriodFiltered : myPeriodFiltered.filter(i => i.jenis_txn === tipe);
    const myFilteredByType = applyIuranFundFilter(myFilteredByTypeBase);
    
    const myTotalPages = Math.max(1, Math.ceil(myFilteredByType.length / PER_PAGE));
    const mySafePage = Math.min(page, myTotalPages);
    const myPaged = myFilteredByType.slice((mySafePage - 1) * PER_PAGE, mySafePage * PER_PAGE);

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <button className="btn-success btn-block" onClick={() => setShowWizard(true)}>
          💳 Lapor Bayar / Transfer
        </button>
        <StatusLaporan onLihat={() => setShowWizard(true)} />
        
        <PeriodFilter periodeFrom={periodeFrom} periodeTo={periodeTo} onChange={handlePeriodChange} startMonth={transactionStartMonth} />
        
        <div className="chips">
          {TIPES.map(s => <button key={s} className={'chip' + (tipe === s ? ' active' : '')} onClick={() => { setTipe(s); setPage(1); }}>{s === 'SEMUA' ? 'Semua' : JENIS_LABEL[s] || s}</button>)}
        </div>
        {tipe === 'IURAN' && (
          <IuranFundFilter value={iuranFundFilter} options={iuranFundOptions} onChange={(value) => { setIuranFundFilter(value); setPage(1); }} />
        )}

        <PeriodSummary filtered={myFilteredByType} />

        <div className="card">
          <div className="sec-title">{isKepalaKeluarga ? 'Riwayat Transaksi Saya & Keluarga' : 'Riwayat Transaksi Saya'}</div>
          {myFilteredByType.length === 0 ? <div className="empty">Belum ada riwayat transaksi di periode ini</div> :
            <>
              {myPaged.map(item => {
                const isIn = item.jenis === 'MASUK';
                const isFamilyItem = item.warga_id && item.warga_id !== myWargaId;
                return (
                  <div key={item.id} className="list-item" onClick={() => setSelectedTxn(item)} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: '#1e293b' }}>{displayTxnKet(item)}</div>
                      <div style={{ fontSize: 11, color: '#64748b', marginTop: 3, display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '4px 8px' }}>
                        <span>{fmtDate(item._date)}</span>
                        <span>·</span>
                        <span>{allFundNames[item.dana] || item.dana}{item.bulan ? ' · ' + fmtMonth(item.bulan) : ''}</span>
                        {isFamilyItem && <span style={{ color: '#4338ca', fontWeight: 800 }}>Keluarga: {wName(item.warga_id)}</span>}
                        {item.jenis_txn === 'SIMPANAN' && (
                          item.jenis_simpanan === 'keluarga' 
                            ? <span style={{ fontSize: 9, background: '#eff6ff', color: '#1d4ed8', padding: '1px 6px', borderRadius: 4, fontWeight: 800, border: '1px solid #dbeafe' }}>🏠 KELUARGA</span>
                            : <span style={{ fontSize: 9, background: '#f0fdf4', color: '#16a34a', padding: '1px 6px', borderRadius: 4, fontWeight: 800, border: '1px solid #dcfce7' }}>🔒 PRIBADI</span>
                        )}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: 13, fontWeight: 700, color: isIn ? '#16a34a' : '#dc2626', whiteSpace: 'nowrap' }}>
                        {(isIn ? '+' : '−') + fmt(item.jumlah)}
                      </span>
                      <span style={{ color: '#cbd5e1', fontSize: 14 }}>›</span>
                    </div>
                  </div>
                );
              })}
              <Pagination page={mySafePage} totalPages={myTotalPages} onPageChange={setPage} totalItems={myFilteredByType.length} perPage={PER_PAGE} />
            </>
          }
        </div>
        <TxnDetailModal item={selectedTxn} wName={wName} fundNames={allFundNames} onClose={() => setSelectedTxn(null)} />
      </div>
    );
  }

  // Kolektor view — only own dawis iuran
  if (isKolektor) {
    const dawisIds = new Set(wargaList.filter(w => getEffectiveDawis(w, familyGroups, wargaList) === coordinatorDawis).map(w => w.id));
    const dawisAll = txns.filter(t => (t.jenis_txn === 'IURAN' || t.jenis_txn === 'LAIN_LAIN') && dawisIds.has(t.warga_id));
    const dawisPeriodFiltered = dawisAll.filter(t => { const m = t.tanggal?.slice(0, 7); return m >= periodeFrom && m <= periodeTo; });
    const dawisFiltered = iuranFundFilter !== 'SEMUA'
      ? dawisPeriodFiltered.filter(t => t.jenis_txn === 'IURAN' && t.dana === iuranFundFilter)
      : dawisPeriodFiltered;
    const dawisPages = Math.max(1, Math.ceil(dawisFiltered.length / PER_PAGE));
    const dawisSafePage = Math.min(page, dawisPages);
    const dawisPaged = dawisFiltered.slice((dawisSafePage - 1) * PER_PAGE, dawisSafePage * PER_PAGE);

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <button className="btn-success btn-block" onClick={() => setModal({ type: 'masuk_pilih' })}>+ Dana Masuk</button>
        <div className="card">
          <div className="sec-title" style={{ background: '#f0fdf4', color: '#15803d' }}>Kas Dawis Belum Disetor</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 12 }}>
            <div style={{ background: '#f8fafc', borderRadius: 12, padding: 12 }}>
              <div style={{ fontSize: 10, color: '#64748b', fontWeight: 800 }}>TOTAL</div>
              <div style={{ fontSize: 18, fontWeight: 900 }}>{fmt(batchTotal(myDawisDraftView))}</div>
            </div>
            <div style={{ background: '#f8fafc', borderRadius: 12, padding: 12 }}>
              <div style={{ fontSize: 10, color: '#64748b', fontWeight: 800 }}>ITEM</div>
              <div style={{ fontSize: 18, fontWeight: 900 }}>{myDawisDraftView?.items?.length || 0}</div>
            </div>
          </div>
          {hiddenDawisDraftCount > 0 && (
            <div style={{ padding: '10px 12px', borderRadius: 12, background: '#eff6ff', color: '#1d4ed8', fontSize: 11, fontWeight: 800, lineHeight: 1.5, marginBottom: 10 }}>
              {hiddenDawisDraftCount} item disembunyikan karena sudah tercatat di kas resmi.
            </div>
          )}
          {(myDawisDraftView?.items || []).length > 0 ? (
            <>
              {(showAllDawisDraftItems ? (myDawisDraftView.items || []) : (myDawisDraftView.items || []).slice(0, 5)).map(item => (
                <div key={item.id} className="list-item">
                  <div style={{ fontSize: 13, fontWeight: 700 }}>{dawisItemTitle(item)}</div>
                  <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>{dawisItemMeta(item)}</div>
                </div>
              ))}
              {(myDawisDraftView.items || []).length > 5 && (
                <button
                  type="button"
                  className="btn-ghost btn-block"
                  style={{ marginBottom: 8 }}
                  onClick={() => setShowAllDawisDraftItems(v => !v)}
                >
                  {showAllDawisDraftItems ? 'Ringkas' : `Lihat ${myDawisDraftView.items.length - 5} item lainnya`}
                </button>
              )}
              <button className="btn-primary btn-block" onClick={submitMyDawisBatch}>Setor ke Bendahara</button>
            </>
          ) : (
            <div className="empty">Belum ada uang cash yang dikolek ke Kas Dawis.</div>
          )}
        </div>
        {myDawisHistory.length > 0 && (
          <div className="card">
            <button
              type="button"
              className="sec-title"
              onClick={() => setShowDawisHistorySection(v => !v)}
              style={{
                width: '100%',
                border: 0,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 10,
                cursor: 'pointer',
                background: '#f0fdf4',
                color: '#15803d',
                textAlign: 'left',
                borderBottom: showDawisHistorySection ? '1px solid rgba(15, 23, 42, 0.03)' : 0,
                borderRadius: showDawisHistorySection ? '24px 24px 0 0' : 24,
              }}
            >
              <span>Histori Setoran Kas Dawis</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, fontWeight: 900, color: '#15803d' }}>
                <span style={{ minWidth: 22, height: 22, borderRadius: 999, background: '#dcfce7', color: '#15803d', display: 'grid', placeItems: 'center', padding: '0 7px' }}>
                  {myDawisHistory.length}
                </span>
                <span style={{ width: 24, height: 24, borderRadius: '50%', background: '#dcfce7', color: '#15803d', display: 'grid', placeItems: 'center', fontSize: 12 }}>
                  {showDawisHistorySection ? '^' : 'v'}
                </span>
              </span>
            </button>
            {showDawisHistorySection && myDawisHistory.map(batch => (
              <div key={batch.id} className="list-item">
                <button
                  type="button"
                  onClick={() => toggleDawisHistory(batch)}
                  style={{ width: '100%', border: 0, background: 'transparent', padding: 0, display: 'flex', justifyContent: 'space-between', gap: 10, textAlign: 'left', cursor: 'pointer' }}
                >
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 800 }}>{batch.status === 'accepted' ? 'Diterima' : batch.status === 'rejected' ? 'Ditolak' : 'Menunggu'} · {String(batch.paymentMethod || 'cash').toUpperCase()}</div>
                    <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>{batch.items?.length || 0} item · {batchMemberCount(batch)} warga</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ fontSize: 13, fontWeight: 900 }}>{fmt(batchTotal(batch))}</div>
                    <div style={{ width: 24, height: 24, borderRadius: '50%', background: '#f1f5f9', display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 900 }}>
                      {expandedDawisBatchIds[batch.id] ? '^' : 'v'}
                    </div>
                  </div>
                </button>
                {expandedDawisBatchIds[batch.id] && (
                  <div style={{ background: '#f8fafc', borderRadius: 12, padding: 10, marginTop: 10 }}>
                    {(batch.items || []).slice(0, 5).map(item => (
                      <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 11, color: '#475569', padding: '3px 0' }}>
                        <span>{dawisItemTitle(item)} Â· {dawisItemMeta(item)}</span>
                        <strong>{fmt(item.jumlah)}</strong>
                      </div>
                    ))}
                    {(batch.items || []).length > 5 && (
                      <div style={{ fontSize: 11, color: '#64748b', fontWeight: 800, padding: '6px 0 2px' }}>
                        +{batch.items.length - 5} item lainnya
                      </div>
                    )}
                    <button
                      type="button"
                      className="btn-ghost btn-block"
                      style={{ marginTop: 8, padding: '8px 10px', fontSize: 12 }}
                      onClick={() => openDawisHistory(batch)}
                    >
                      Lihat Detail
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
        {dawisDepositForm && myDawisDraftView && (
          <div className="modal-overlay" data-sibuk={Boolean(dawisDepositForm.submitting)} style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)', zIndex: 1050, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
            <KembaliTutupForm onTutup={() => setDawisDepositForm(null)} />
            <div className="card" style={{ width: '100%', maxWidth: 420, padding: 20, borderRadius: 20 }}>
              <div style={{ fontSize: 16, fontWeight: 900, marginBottom: 4 }}>Setor Kas Dawis ke Bendahara</div>
              <div style={{ fontSize: 12, color: '#64748b', marginBottom: 14 }}>
                Dawis {myDawisDraftView.dawis} · {(myDawisDraftView.items || []).length} item · {fmt(batchTotal(myDawisDraftView))}
              </div>

              <label className="lbl">Nama penyetor</label>
              <input
                className="inp"
                value={dawisDepositForm.depositorName}
                onChange={(e) => setDawisDepositForm(form => ({ ...form, depositorName: e.target.value }))}
                placeholder="Nama yang menyerahkan setoran"
                style={{ marginBottom: 12 }}
              />

              <label className="lbl">Metode setoran</label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 14 }}>
                {['cash', 'qris', 'transfer'].map(method => (
                  <button
                    key={method}
                    type="button"
                    className={dawisDepositForm.paymentMethod === method ? 'btn-primary' : 'btn-ghost'}
                    onClick={() => setDawisDepositForm(form => ({ ...form, paymentMethod: method, paymentProof: method === 'cash' ? '' : form.paymentProof }))}
                    style={{ padding: '10px 6px', fontSize: 12, textTransform: 'uppercase' }}
                  >
                    {method}
                  </button>
                ))}
              </div>

              {dawisDepositForm.paymentMethod && dawisDepositForm.paymentMethod !== 'cash' && (
                <>
                  {!adaTujuanBayar(settings) && <BelumAdaRekening />}
                  {settings?.qris_image && dawisDepositForm.paymentMethod === 'qris' && (
                    <div style={{ marginBottom: 12, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                      <div style={{ fontSize: 12, fontWeight: 800, color: '#64748b', marginBottom: 6 }}>QRIS Bendahara</div>
                      <img src={resolveImageUrl(settings.qris_image)} style={{ display: 'block', width: 'min(180px, 100%)', maxHeight: 180, objectFit: 'contain', borderRadius: 10, border: '1px solid #e2e8f0' }} alt="QRIS" />
                    </div>
                  )}
                  {settings?.rek_aktif && settings?.rek_nomor && dawisDepositForm.paymentMethod === 'transfer' && (
                    <div style={{ background: '#eff6ff', borderRadius: 10, padding: 12, marginBottom: 12 }}>
                      <div style={{ fontSize: 11, fontWeight: 800, color: '#1d4ed8', marginBottom: 4 }}>Rekening Bendahara</div>
                      <div style={{ fontSize: 13, fontWeight: 900 }}>{settings.rek_bank}</div>
                      <div style={{ fontSize: 16, fontWeight: 900, letterSpacing: 1 }}>{settings.rek_nomor}</div>
                      <div style={{ fontSize: 12, color: '#64748b' }}>a.n. {settings.rek_nama}</div>
                    </div>
                  )}
                  {dawisDepositForm.paymentProof && (
                    <img src={resolveImageUrl(dawisDepositForm.paymentProof, 'thumb')} style={{ width: '100%', maxHeight: 180, objectFit: 'cover', borderRadius: 10, marginBottom: 10, border: '1px solid #e2e8f0' }} alt="Bukti setoran" />
                  )}
                  <label style={{ display: 'block', border: '2px dashed #e2e8f0', borderRadius: 12, padding: 16, textAlign: 'center', cursor: 'pointer', marginBottom: 12 }}>
                    <div style={{ fontSize: 13, color: '#64748b', fontWeight: 800 }}>{dawisDepositForm.paymentProof ? 'Ganti bukti setoran' : 'Upload bukti setoran'}</div>
                    <input type="file" accept="image/*" style={{ display: 'none' }} onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setDawisDepositForm(form => ({ ...form, submitting: true }));
                      try {
                        const media = await uploadImage(file, { folder: 'danawarga/bukti', maxW: 1000, maxH: 1000 });
                        setDawisDepositForm(form => ({ ...form, paymentProof: media, submitting: false }));
                      } catch {
                        setDawisDepositForm(form => ({ ...form, submitting: false }));
                        alert('Gagal mengupload bukti');
                      }
                    }} />
                  </label>
                </>
              )}

              <button className="btn-primary btn-block" disabled={dawisDepositForm.submitting} onClick={confirmDawisDeposit}>
                {dawisDepositForm.submitting ? 'Mengupload...' : 'Kirim ke Bendahara'}
              </button>
              <button className="btn-ghost btn-block" style={{ marginTop: 8 }} onClick={() => setDawisDepositForm(null)}>Batal</button>
            </div>
          </div>
        )}
        {dawisHistoryModal}
        {dawisProofModal}
        <PeriodFilter periodeFrom={periodeFrom} periodeTo={periodeTo} onChange={handlePeriodChange} startMonth={transactionStartMonth} />
        <IuranFundFilter value={iuranFundFilter} options={iuranFundOptions} onChange={(value) => { setIuranFundFilter(value); setPage(1); }} />
        <div className="card">
          {dawisFiltered.length === 0 ? <div className="empty">Belum ada riwayat iuran di periode ini</div> :
            <>
              {dawisPaged.map(t => (
                <div key={t.id} className="list-item" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>{wName(t.warga_id)}</div>
                    <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>{fmtDate(t.tanggal)} · {allFundNames[t.dana] || t.dana}{t.bulan ? ' · ' + fmtMonth(t.bulan) : ''}</div>
                  </div>
                  <span style={{ fontSize: 13, fontWeight: 700, color: '#16a34a' }}>+{fmt(t.jumlah)}</span>
                </div>
              ))}
              <Pagination page={dawisSafePage} totalPages={dawisPages} onPageChange={setPage} totalItems={dawisFiltered.length} perPage={PER_PAGE} />
            </>
          }
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'grid', gridTemplateColumns: FUND_TRANSFER_ENABLED && (isAdmin || isBendahara) ? 'repeat(3, minmax(0, 1fr))' : '1fr 1fr', gap: 10 }}>
        <button className="btn-success btn-block" style={{ padding: '14px 10px', fontSize: 13 }} onClick={() => setModal({ type: 'masuk_pilih' })}>+ Dana Masuk</button>
        {(isAdmin || isBendahara) && <button className="btn-danger btn-block" style={{ padding: '14px 10px', fontSize: 13 }} onClick={() => setModal({ type: 'pengeluaran' })}>− Dana Keluar</button>}
        {FUND_TRANSFER_ENABLED && (isAdmin || isBendahara) && (
          <button className="btn-primary btn-block" style={{ padding: '14px 8px', fontSize: 12, fontWeight: 800, background: '#2563eb', borderColor: '#2563eb', color: '#fff' }} onClick={() => setModal({ type: 'transfer_dana_admin' })}>
            Transfer Antar Kas
          </button>
        )}
      </div>
      {(isAdmin || isBendahara) && <TipsHalaman halaman="transaksi" judul="Mau mencatat apa?" isi={tipsTransaksi(settings)} tombol="Catat uang masuk" onTombol={() => setModal({ type: 'masuk_pilih' })} />}

      {/* Period Filter */}
      <PeriodFilter
        periodeFrom={periodeFrom}
        periodeTo={periodeTo}
        onChange={handlePeriodChange}
        startMonth={transactionStartMonth}
        months={tipe === 'IURAN' && iuranPeriodBasis === 'IURAN' ? iuranPeriodMonths : undefined}
      />

      {/* Duplicate iuran cleanup */}
      {(isAdmin || isBendahara) && duplicateIuranGroups.length > 0 && (
        <div className="card" style={{ border: '1px solid #fecaca', background: '#fff7f7' }}>
          <div className="sec-title" style={{ background: '#fef2f2', color: '#b91c1c' }}>
            Duplikat Iuran Terdeteksi ({duplicateIuranCount})
          </div>
          <div style={{ padding: '0 16px 12px', fontSize: 12, color: '#7f1d1d', lineHeight: 1.5 }}>
            Sistem menemukan iuran warga untuk bulan dan kas yang sama lebih dari satu kali. Hapus duplikat akan menyisakan transaksi pertama dan mengurangi saldo kas sesuai transaksi yang dibuang.
          </div>
          {duplicateIuranGroups.slice(0, 5).map(group => {
            const item = group.keep;
            return (
              <div key={`${item.warga_id}-${item.dana}-${item.bulan}`} className="list-item" style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 800 }}>{wName(item.warga_id)} · {fmtMonth(item.bulan)}</div>
                  <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>{allFundNames[item.dana] || item.dana} · {group.rows.length} transaksi · hapus {group.remove.length}</div>
                </div>
                <button className="btn-danger btn-sm" onClick={() => cleanupDuplicateIuran(group)}>Hapus Duplikat</button>
              </div>
            );
          })}
          {duplicateIuranGroups.length > 1 && (
            <button className="btn-danger btn-block" style={{ marginTop: 10 }} onClick={() => cleanupDuplicateIuran()}>
              Hapus Semua Duplikat
            </button>
          )}
        </div>
      )}

      {/* Pending Kas Dawis */}
      {pendingDawisBatches.length > 0 && (isAdmin || isBendahara) && (
        <div className="card">
          <div className="sec-title" style={{ background: '#f0fdf4', color: '#15803d' }}>Kas Dawis Menunggu Konfirmasi ({pendingDawisBatches.length})</div>
          {pendingDawisBatches.map(batch => (
            <div key={batch.id} className="list-item">
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, marginBottom: 10 }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 800 }}>Dawis {batch.dawis} · {batch.coordinatorName || 'Koordinator'}</div>
                  <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                    {(batch.items || []).length} item · {batchMemberCount(batch)} warga · {String(batch.paymentMethod || 'cash').toUpperCase()}
                  </div>
                  {batch.depositorName && <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>Penyetor: {batch.depositorName}</div>}
                </div>
                <div style={{ fontSize: 15, fontWeight: 900, color: '#15803d' }}>{fmt(batchTotal(batch))}</div>
              </div>
              {batch.paymentProof && (
                <button type="button" onClick={() => setSelectedDawisProof(batch.paymentProof)} style={{ width: '100%', border: '1px solid #bfdbfe', background: '#eff6ff', borderRadius: 12, padding: 8, marginBottom: 10, textAlign: 'left', cursor: 'pointer' }}>
                  <img src={resolveImageUrl(batch.paymentProof, 'thumb')} style={{ width: 72, height: 54, objectFit: 'cover', borderRadius: 8, marginRight: 10, verticalAlign: 'middle', border: '1px solid #dbeafe' }} alt="Bukti setoran" />
                  <span style={{ fontSize: 12, fontWeight: 800, color: '#1d4ed8' }}>Lihat bukti setoran</span>
                </button>
              )}
              <div style={{ background: '#f8fafc', borderRadius: 12, padding: 10, marginBottom: 10 }}>
                {(expandedDawisBatchIds[batch.id] ? (batch.items || []) : (batch.items || []).slice(0, 5)).map(item => (
                  <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 11, color: '#475569', padding: '3px 0' }}>
                    <span>{dawisItemTitle(item)} · {item.itemType === 'iuran' || !item.itemType ? fmtMonth(item.bulan) : (allFundNames[item.dana] || item.dana)}</span>
                    <strong>{fmt(item.jumlah)}</strong>
                  </div>
                ))}
                {(batch.items || []).length > 5 && (
                  <button
                    type="button"
                    onClick={() => setExpandedDawisBatchIds(prev => ({ ...prev, [batch.id]: !prev[batch.id] }))}
                    style={{ width: '100%', border: 0, background: 'transparent', color: '#2563eb', fontSize: 11, fontWeight: 900, padding: '8px 0 2px', cursor: 'pointer' }}
                  >
                    {expandedDawisBatchIds[batch.id] ? 'Ringkas' : `Lihat ${batch.items.length - 5} item lainnya`}
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn-sm btn-success" style={{ flex: 1 }} onClick={() => acceptDawisBatch(batch)}>Terima</button>
                <button className="btn-sm" style={{ flex: 1, background: '#fff1f2', color: '#be123c', border: '1px solid #fecdd3' }} onClick={() => rejectDawisBatch(batch)}>Tolak</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pending Transfer Reports */}
      {pendingTr.length > 0 && (
        <div className="card">
          <div className="sec-title" style={{ background: '#eff6ff', color: '#1d4ed8' }}>📲 Bukti Transfer Menunggu Konfirmasi ({pendingTr.length})</div>
          {pendingTr.map(r => (
            <div key={r.id} className="list-item">
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700 }}>{r.nama}</div>
                  <div style={{ fontSize: 11, color: '#64748b' }}>{fmtDate(r.submitted_at?.slice(0, 10))} · {r.items?.length} item</div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#1d4ed8', marginTop: 2 }}>{fmt(r.total)}</div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button className="btn-sm btn-block" style={{ background: '#f1f5f9', color: '#64748b', fontWeight: 800 }} onClick={() => setSelectedTr(r)}>Lihat Detail & Bukti Transfer</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pending Withdrawals */}
      {pendingWd.length > 0 && (() => {
        const wdFin = getFin();
        const fundName = (id) => (wdFin.funds || []).find(f => f.id === id)?.nama || id;
        const renderPlanSummary = (w) => {
          const plan = getWithdrawalTalanganPlan(w);
          if (!plan.length) return null;
          return (
            <div style={{ background: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: 12, padding: '10px 12px', marginBottom: 10 }}>
              <div style={{ fontSize: 10, fontWeight: 800, color: '#0369a1', marginBottom: 6, textTransform: 'uppercase' }}>🤝 Ditalangi dari kas lain:</div>
              {plan.map(item => (
                <div key={item.fund_id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 2 }}>
                  <span style={{ color: '#475569' }}>• {fundName(item.fund_id)}</span>
                  <span style={{ fontWeight: 700, color: '#0f172a' }}>{fmt(item.jumlah)}</span>
                </div>
              ))}
              <div style={{ fontSize: 10, color: '#64748b', marginTop: 4 }}>Kembali otomatis dari angsuran pinjaman yang masuk ke SP.</div>
            </div>
          );
        };
        return (
        <div className="card">
          <div className="sec-title" style={{ background: '#fefce8', color: '#854d0e' }}>⏳ Pengajuan Penarikan ({pendingWd.length})</div>
          {pendingWd.map(w => (
            <div key={w.id} className="list-item" style={{ borderBottom: '1px solid #f1f5f9' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700 }}>{w.nama_penarik || w.nama}</div>
                  <div style={{ fontSize: 11, color: '#64748b' }}>{fmtDate(w.tanggal)}</div>
                  <div style={{ fontSize: 16, fontWeight: 900, color: '#dc2626', marginTop: 4 }}>{fmt(w.jumlah)}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span style={{ fontSize: 10, padding: '3px 8px', borderRadius: 8, fontWeight: 800, background: w.metode === 'transfer' ? '#eff6ff' : '#f0fdf4', color: w.metode === 'transfer' ? '#1d4ed8' : '#15803d', textTransform: 'uppercase', border: '1px solid currentColor' }}>
                    {w.metode === 'transfer' ? '🏦 Transfer' : '💵 Cash'}
                  </span>
                </div>
              </div>

              {/* Rincian Alokasi Dana Keluarga */}
              {w.allocation && w.allocation.length > 0 && (
                <div style={{ background: '#f8fafc', borderRadius: 12, padding: '10px 12px', marginBottom: 10, border: '1px solid #e2e8f0' }}>
                   <div style={{ fontSize: 10, fontWeight: 800, color: '#64748b', marginBottom: 6, textTransform: 'uppercase' }}>📍 Alokasi Sumber Dana:</div>
                   {w.allocation.map((al, idx) => (
                     <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                        <span style={{ color: '#475569' }}>• {al.nama}</span>
                        <span style={{ fontWeight: 700, color: '#1e293b' }}>{fmt(al.jumlah)}</span>
                     </div>
                   ))}
                </div>
              )}

              {/* Detail Rekening (Hanya Jika Transfer) */}
              {w.metode === 'transfer' && (
                <div style={{ background: '#eff6ff', borderRadius: 12, padding: '10px 12px', marginBottom: 10, border: '1px solid #dbeafe' }}>
                  <div style={{ fontSize: 10, fontWeight: 800, color: '#1d4ed8', marginBottom: 4, textTransform: 'uppercase' }}>🏦 Rekening Tujuan:</div>
                  <div style={{ fontSize: 14, fontWeight: 900, color: '#1e40af' }}>{w.bank} - {w.no_rek}</div>
                  <div style={{ fontSize: 12, fontWeight: 600, color: '#1d4ed8' }}>a.n. {w.nama_rek}</div>
                </div>
              )}

              {renderPlanSummary(w)}

              {/* Keterangan */}
              {w.keterangan && (
                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 10, fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase' }}>Keperluan:</div>
                  <div style={{ fontSize: 13, color: '#475569', fontStyle: 'italic' }}>"{w.keterangan}"</div>
                </div>
              )}

              {talanganWdId === w.id && isAdmin && ['PENDING', 'DISETUJUI'].includes(w.status) ? (
                <TalanganPlanPanel
                  withdrawal={w}
                  fin={wdFin}
                  withdrawals={withdrawals}
                  submitLabel={w.status === 'PENDING' ? 'Setujui dengan Talangan' : 'Simpan Talangan'}
                  onCancel={() => setTalanganWdId(null)}
                  onSubmit={(plan) => requestTransactionConfirm(
                    plan.length
                      ? `Setujui penarikan ini dengan talangan ${plan.map(item => `${fundName(item.fund_id)} ${fmt(item.jumlah)}`).join(' + ')}? Uang baru dipindahkan saat bendahara mencairkan.`
                      : 'Apakah Anda sudah yakin pengajuan penarikan ini benar dan siap disetujui?',
                    () => { if (approveWithdrawal(w.id, plan)?.success) setTalanganWdId(null); },
                  )}
                />
              ) : (
              <div style={{ display: 'flex', gap: 8 }}>
                {w.status === 'PENDING' && isAdmin ? (
                  <>
                    <button className="btn-sm" style={{ flex: 1, background: '#fff1f2', color: '#be123c', border: '1px solid #fecdd3', borderRadius: 10, fontWeight: 700, padding: '10px' }} onClick={() => setTolakWdId(w.id)}>Tolak</button>
                    <button className="btn-sm btn-success" style={{ flex: 1.5, borderRadius: 10, fontWeight: 700, padding: '10px' }} onClick={() => (
                      getWithdrawalShortfall(wdFin, withdrawals, w) > 0
                        ? setTalanganWdId(w.id)
                        : requestTransactionConfirm('Apakah Anda sudah yakin pengajuan penarikan ini benar dan siap disetujui?', () => approveWithdrawal(w.id))
                    )}>
                      {getWithdrawalShortfall(wdFin, withdrawals, w) > 0 ? '✓ Setujui + Talangan' : '✓ Setujui'}
                    </button>
                  </>
                ) : w.status === 'PENDING' && isBendahara ? (
                  <div style={{ flex: 1, background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, padding: 12 }}>
                    <div style={{ fontSize: 11, fontWeight: 900, color: '#64748b', textTransform: 'uppercase', marginBottom: 4 }}>Menunggu Approval Admin</div>
                    <div style={{ fontSize: 12, color: '#475569', lineHeight: 1.5 }}>
                      Pengajuan ini sudah masuk, tapi belum bisa dicairkan sebelum disetujui admin.
                    </div>
                  </div>
                ) : w.status === 'DISETUJUI' && isAdmin ? (
                  <div style={{ flex: 1, background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 12, padding: 12 }}>
                    <div style={{ fontSize: 11, fontWeight: 900, color: '#1d4ed8', textTransform: 'uppercase', marginBottom: 4 }}>Menunggu Pencairan Bendahara</div>
                    <div style={{ fontSize: 12, color: '#475569', lineHeight: 1.5 }}>
                      Pengajuan sudah disetujui. Bendahara perlu upload bukti dan konfirmasi pencairan.
                    </div>
                    {getWithdrawalShortfall(wdFin, withdrawals, w) > 0 && !getWithdrawalTalanganPlan(w).length && (
                      <div style={{ fontSize: 12, color: '#b45309', marginTop: 6, lineHeight: 1.5 }}>
                        Kas SP sekarang kurang {fmt(getWithdrawalShortfall(wdFin, withdrawals, w))}. Atur talangan supaya bisa dicairkan.
                      </div>
                    )}
                    {(getWithdrawalShortfall(wdFin, withdrawals, w) > 0 || getWithdrawalTalanganPlan(w).length > 0) && (
                      <button className="btn-sm" style={{ marginTop: 8, background: '#fff', border: '1px solid #93c5fd', color: '#1d4ed8', borderRadius: 8, fontWeight: 700, padding: '6px 10px' }} onClick={() => setTalanganWdId(w.id)}>
                        {getWithdrawalTalanganPlan(w).length ? 'Ubah Talangan' : 'Atur Talangan'}
                      </button>
                    )}
                  </div>
                ) : w.status === 'DISETUJUI' && isBendahara ? (
                  <div style={{ flex: 1 }}>
                    <PilihCaraCair value={caraWd[w.id]} onChange={metode => setCaraWd(p => ({ ...p, [w.id]: metode }))} diminta={w.metode} />
                    <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 12, padding: 12, marginBottom: 8 }}>
                      <div style={{ fontSize: 11, fontWeight: 800, color: '#92400e', marginBottom: 8, textTransform: 'uppercase' }}>📸 Upload Bukti Pencairan:</div>
                      <input 
                        type="file" 
                        accept="image/*"
                        onChange={async (e) => {
                          const file = e.target.files[0];
                          if (file) {
                            try {
                              const media = await uploadImage(file, { folder: 'danawarga/bukti', maxW: 1000, maxH: 1000 });
                              setBuktiWdUpload(p => ({ ...p, [w.id]: media }));
                            } catch { alert('Gagal mengupload bukti'); }
                          }
                        }}
                        style={{ fontSize: 11, width: '100%' }}
                      />
                      {buktiWdUpload[w.id] && (
                        <div style={{ marginTop: 8, borderRadius: 8, overflow: 'hidden', border: '1px solid #fde68a' }}>
                          <img src={resolveImageUrl(buktiWdUpload[w.id], 'thumb')} style={{ width: '100%', height: 60, objectFit: 'cover' }} alt="Preview" />
                        </div>
                      )}
                    </div>
                    <button 
                      className="btn-sm btn-success" 
                      style={{ width: '100%', borderRadius: 10, fontWeight: 800, padding: '12px', opacity: buktiWdUpload[w.id] ? 1 : 0.5 }} 
                      disabled={!buktiWdUpload[w.id]}
                      onClick={() => {
                        const cara = caraWd[w.id];
                        if (!metodeSah(cara)) return alert(PESAN_METODE);
                        requestTransactionConfirm('Apakah Anda sudah yakin pencairan penarikan ini benar dan siap disimpan?', async () => {
                          // Penarikan dengan talangan diproses di server (async).
                          const result = await cairkanWithdrawal(w.id, buktiWdUpload[w.id], cara);
                          if (result?.success === false) return;
                          setBuktiWdUpload(p => { const n = { ...p }; delete n[w.id]; return n; });
                        });
                      }}
                    >
                      💸 Konfirmasi Pencairan Dana
                    </button>
                  </div>
                ) : null}
              </div>
              )}
            </div>
          ))}
        </div>
        );
      })()}

      {/* Tolak WD modal */}
      {tolakWdId && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.5)', zIndex: 1050, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <KembaliTutupForm onTutup={() => { setTolakWdId(null); setTolakAlasan(''); }} />
          <div style={{ background: '#fff', borderRadius: 16, padding: 20, width: '100%', maxWidth: 360 }}>
            <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 12 }}>⛔ Tolak Penarikan</div>
            <textarea value={tolakAlasan} onChange={e => setTolakAlasan(e.target.value)} placeholder="Alasan penolakan..." rows={3} style={{ width: '100%', padding: '8px', border: '1px solid #e2e8f0', borderRadius: 8, fontSize: 13, fontFamily: 'inherit', boxSizing: 'border-box' }} />
            <div className="g2" style={{ marginTop: 12 }}>
              <button className="btn-ghost" onClick={() => { setTolakWdId(null); setTolakAlasan(''); }}>Batal</button>
              <button className="btn-primary" style={{ background: '#dc2626' }} onClick={() => { rejectWithdrawal(tolakWdId, tolakAlasan); setTolakWdId(null); setTolakAlasan(''); }}>Tolak</button>
            </div>
          </div>
        </div>
      )}

      {/* Tolak TR modal */}
      {tolakTrId && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.5)', zIndex: 1050, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <KembaliTutupForm onTutup={() => { setTolakTrId(null); setTolakAlasan(''); }} />
          <div style={{ background: '#fff', borderRadius: 16, padding: 20, width: '100%', maxWidth: 360 }}>
            <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 12 }}>⛔ Tolak Transfer</div>
            <textarea value={tolakAlasan} onChange={e => setTolakAlasan(e.target.value)} placeholder="Alasan penolakan..." rows={3} style={{ width: '100%', padding: '8px', border: '1px solid #e2e8f0', borderRadius: 8, fontSize: 13, fontFamily: 'inherit', boxSizing: 'border-box' }} />
            <div className="g2" style={{ marginTop: 12 }}>
              <button className="btn-ghost" onClick={() => { setTolakTrId(null); setTolakAlasan(''); }}>Batal</button>
              <button className="btn-primary" style={{ background: '#dc2626' }} onClick={tolakTransfer}>Tolak</button>
            </div>
          </div>
        </div>
      )}

      {/* Transfer Detail Modal */}
      <TransferDetailModal 
        report={selectedTr} 
        loans={loans}
        onClose={() => setSelectedTr(null)} 
        onReject={id => { setTolakTrId(id); setSelectedTr(null); }}
        onApprove={r => { handleApproveTr(r); setSelectedTr(null); }}
      />
      {selectedDawisHistory && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(4px)', zIndex: 1100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '18px 16px' }}>
          <KembaliTutup onTutup={() => setSelectedDawisHistory(null)} />
          <div className="card" style={{ width: '100%', maxWidth: 460, maxHeight: '82vh', padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            <div style={{ padding: '14px 18px', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flex: '0 0 auto' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 15, fontWeight: 900 }}>Detail Setoran Kas Dawis</h3>
                <div style={{ fontSize: 11, color: '#64748b', fontWeight: 800, marginTop: 3 }}>
                  {selectedDawisHistory.status === 'accepted' ? 'Diterima' : selectedDawisHistory.status === 'rejected' ? 'Ditolak' : 'Menunggu'} · {String(selectedDawisHistory.paymentMethod || 'cash').toUpperCase()}
                </div>
              </div>
              <button onClick={() => setSelectedDawisHistory(null)} style={{ background: '#f1f5f9', border: 'none', borderRadius: '50%', width: 28, height: 28 }}>×</button>
            </div>
            <div style={{ padding: 14, display: 'grid', gap: 10, overflowY: 'auto', minHeight: 0 }}>
              {selectedDawisHistory.status === 'rejected' && (
                <div style={{ padding: 12, borderRadius: 12, background: '#fff1f2', border: '1px solid #fecdd3' }}>
                  <div style={{ fontSize: 11, fontWeight: 900, color: '#be123c', marginBottom: 5 }}>Alasan Penolakan</div>
                  <div style={{ fontSize: 13, fontWeight: 800, color: '#7f1d1d', lineHeight: 1.5 }}>{selectedDawisHistory.rejectReason || 'Tidak ada alasan tertulis.'}</div>
                  <div style={{ fontSize: 10, color: '#9f1239', marginTop: 6 }}>Ditolak oleh {selectedDawisHistory.rejectedBy || 'Bendahara'}{selectedDawisHistory.rejectedAt ? ` · ${fmtDate(selectedDawisHistory.rejectedAt)}` : ''}</div>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: 12, borderRadius: 12, background: '#f8fafc', fontSize: 13, fontWeight: 900 }}>
                <span>Total Setoran</span>
                <span>{fmt(batchTotal(selectedDawisHistory))}</span>
              </div>
              <div style={{ display: 'grid', gap: 8 }}>
                {(selectedDawisHistory.items || []).map(item => (
                  <div key={item.id || `${item.warga_id}-${item.dana}-${item.bulan}`} style={{ padding: 10, border: '1px solid #e2e8f0', borderRadius: 12 }}>
                    <div style={{ fontSize: 12, fontWeight: 900 }}>{dawisItemTitle(item)}</div>
                    <div style={{ fontSize: 11, color: '#64748b', marginTop: 3 }}>{dawisItemMeta(item)}</div>
                  </div>
                ))}
              </div>
              {selectedDawisHistory.paymentProof && (
                <button type="button" className="btn-ghost btn-block" onClick={() => setSelectedDawisProof(selectedDawisHistory.paymentProof)}>Lihat Bukti Setoran</button>
              )}
            </div>
          </div>
        </div>
      )}
      {selectedDawisProof && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(4px)', zIndex: 1100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <KembaliTutup onTutup={() => setSelectedDawisProof(null)} />
          <div className="card" style={{ width: '100%', maxWidth: 420, padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800 }}>Bukti Setoran Kas Dawis</h3>
              <button onClick={() => setSelectedDawisProof(null)} style={{ background: '#f1f5f9', border: 'none', borderRadius: '50%', width: 28, height: 28 }}>×</button>
            </div>
            <div style={{ padding: 16 }}>
              <img src={resolveImageUrl(selectedDawisProof)} style={{ width: '100%', display: 'block', borderRadius: 12, border: '1px solid #e2e8f0' }} alt="Bukti setoran" />
            </div>
          </div>
        </div>
      )}
      {buktiSiap && <DialogBuktiSiap key={buktiSiap.id} bukti={buktiSiap} onTutup={() => setBuktiSiap(null)} />}

      <ConfirmActionModal
        open={!!confirmDialog}
        title="Cek Sebelum Proses"
        message={confirmDialog?.message}
        onCancel={closeConfirmDialog}
        onConfirm={runConfirmedAction}
      />

      {/* Transaction Detail Modal */}
      <TxnDetailModal 
        item={selectedTxn} 
        wName={wName} 
        fundNames={allFundNames} 
        onClose={() => setSelectedTxn(null)} 
        isAdmin={isAdmin}
      />

      {/* Filter chips */}
      <div className="chips">
        {TIPES.map(s => <button key={s} className={'chip' + (tipe === s ? ' active' : '')} onClick={() => handleTypeChange(s)}>{s === 'SEMUA' ? 'Semua' : JENIS_LABEL[s] || s}</button>)}
      </div>
      {tipe === 'IURAN' && (
        <IuranFundFilter
          value={iuranFundFilter}
          options={iuranFundOptions}
          onChange={(value) => { setIuranFundFilter(value); setPage(1); }}
          periodBasis={iuranPeriodBasis}
          onPeriodBasisChange={handleIuranPeriodBasisChange}
        />
      )}

      {(isAdmin || isBendahara) && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'end' }}>
          <label style={{ flex: '1 1 240px', minWidth: 0, fontSize: 12, color: '#64748b', fontWeight: 700 }}>
            Cari Transaksi
            <input type="search" aria-label="Cari nama warga atau keterangan" placeholder="Nama warga atau keterangan" maxLength={120} value={searchText}
              onChange={event => { setSearchText(event.target.value); setPage(1); }}
              style={{ display: 'block', width: '100%', boxSizing: 'border-box', marginTop: 6 }} />
          </label>
          <label style={{ flex: '0 1 200px', fontSize: 12, color: '#64748b', fontWeight: 700 }}>
            Cakupan Pencarian
            <select value={searchAllPeriods ? 'ALL' : 'PERIOD'} onChange={event => { setSearchAllPeriods(event.target.value === 'ALL'); setPage(1); }} style={{ display: 'block', width: '100%', marginTop: 6 }}>
              <option value="PERIOD">Periode terpilih</option>
              <option value="ALL">Semua periode</option>
            </select>
          </label>
        </div>
      )}

      {/* Period Summary */}
      {searchActive ? (
        <div role="status" style={{ padding: '8px 12px', fontSize: 12, color: '#64748b', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
          <span>{searchMessage || `${resultCount} transaksi ditemukan`} · {searchAllPeriods ? 'Semua periode' : `${fmtMonth(periodeFrom)} - ${fmtMonth(periodeTo)}`}</span>
          {currentSearch?.data && <span>Masuk: {fmt(Number(currentSearch.data.total_masuk))} · Keluar: {fmt(Number(currentSearch.data.total_keluar))}</span>}
        </div>
      ) : <PeriodSummary filtered={filtered} />}

      {/* Transaction list */}
      <div className="card">
        {searchActive && searchMessage ? <div className="empty">{searchMessage}</div> : resultCount === 0 ? <div className="empty">{searchActive ? 'Tidak ada transaksi yang cocok dengan pencarian dan filter ini' : 'Tidak ada transaksi di periode ini'}</div> :
          <>
            {paged.map(item => {
              const isIn = item.jenis === 'MASUK';
              const subtitle = fmtDate(item._date) + ' · ' + (allFundNames[item.dana] || item.dana) + (item.warga_id ? ' · ' + (item.search_warga_name || wName(item.warga_id)) : '');
              return (
                <div key={item.id} className="list-item" onClick={() => setSelectedTxn(item)} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 500 }}>{displayTxnKet(item)}</div>
                    {item.talangan && (
                      <div style={{ fontSize: 10, fontWeight: 800, color: item.talangan.type === 'BAILOUT' ? '#e11d48' : '#3b82f6', marginTop: 2, textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: 4 }}>
                        {item.talangan.type === 'BAILOUT' ? '🛡️ Ditalangi Oleh:' : '🔄 Pelunasan Ke:'} 
                        <span style={{ background: item.talangan.type === 'BAILOUT' ? '#fef2f2' : '#eff6ff', padding: '1px 6px', borderRadius: 4 }}>{item.talangan.source}</span>
                      </div>
                    )}
                    <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>{subtitle}</div>
                  </div>
                  <div style={{ textAlign: 'right', display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: isIn ? '#16a34a' : '#dc2626', whiteSpace: 'nowrap' }}>
                      {(isIn ? '+' : '−') + fmt(item.jumlah)}
                    </span>
                    <span style={{ color: '#cbd5e1', fontSize: 14 }}>›</span>
                  </div>
                </div>
              );
            })}
            <Pagination page={safePage} totalPages={totalPages} onPageChange={setPage} totalItems={resultCount} perPage={PER_PAGE} />
          </>
        }
      </div>
    </div>
  );
}
