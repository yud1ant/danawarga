import { useMemo, useState } from 'react';
import { fmt } from '../utils';
import {
  getReservedTalanganByFund,
  getSpWithdrawalLiquidity,
  getTalanganCapacityByFund,
  getWithdrawalTalanganPlan,
  isTalanganSourceFund,
  validateTalanganPlan,
} from '../lib/withdrawalLiquidity';
import RupiahInput from './RupiahInput';

const toInput = (value) => (value ? String(Math.round(Number(value) || 0)) : '');

// Panel admin: pilih dompet penalang saat kas SP kurang untuk satu penarikan.
// Uang belum dipindahkan di sini; pemindahan terjadi saat bendahara mencairkan.
export default function TalanganPlanPanel({ withdrawal, fin, withdrawals, submitLabel = 'Setujui dengan Talangan', onSubmit, onCancel }) {
  const sp = getSpWithdrawalLiquidity(fin, withdrawals, withdrawal?.id);
  const jumlah = Number(withdrawal?.jumlah) || 0;
  const shortfall = Math.max(0, jumlah - sp.availableCash);
  const capacityByFund = useMemo(
    () => getTalanganCapacityByFund(fin, withdrawals, withdrawal?.id),
    [fin, withdrawals, withdrawal?.id],
  );
  const reservedByFund = useMemo(
    () => getReservedTalanganByFund(withdrawals, withdrawal?.id),
    [withdrawals, withdrawal?.id],
  );
  // Semua dompet yang boleh menalangi tetap ditampilkan, termasuk yang tersedianya 0,
  // supaya admin melihat posisi kas tiap dompet.
  const candidateFunds = (fin?.funds || []).filter(isTalanganSourceFund);
  const sourceFunds = candidateFunds.filter(fund => capacityByFund[fund.id] > 0);
  const totalCapacity = Object.values(capacityByFund).reduce((sum, amount) => sum + amount, 0);

  const [amounts, setAmounts] = useState(() => {
    const existing = getWithdrawalTalanganPlan(withdrawal);
    return Object.fromEntries(existing.map(item => [item.fund_id, toInput(item.jumlah)]));
  });

  const plan = sourceFunds
    .map(fund => ({ fund_id: fund.id, jumlah: Number(amounts[fund.id]) || 0 }))
    .filter(item => item.jumlah > 0);
  const check = validateTalanganPlan(plan, shortfall, capacityByFund, fin?.funds || []);
  const sisa = shortfall - check.total;

  // Isi otomatis: ambil dari dompet dengan batas terbesar dulu.
  const fillAutomatically = () => {
    let left = shortfall;
    const next = {};
    [...sourceFunds]
      .sort((a, b) => capacityByFund[b.id] - capacityByFund[a.id])
      .forEach(fund => {
        if (left <= 0) return;
        const take = Math.min(left, capacityByFund[fund.id]);
        next[fund.id] = toInput(take);
        left -= take;
      });
    setAmounts(next);
  };

  const canFill = totalCapacity >= shortfall;
  const fundList = (
    <>
      <div style={{ fontSize: 11, color: '#64748b', marginBottom: 6 }}>Tersedia = saldo − dipinjam warga − cadangan − talangan penarikan lain.</div>
      <div style={{ display: 'grid', gap: 6, marginBottom: 8 }}>
        {candidateFunds.length === 0 && (
          <div style={{ fontSize: 12, color: '#94a3b8' }}>Belum ada dompet yang boleh dipinjamkan.</div>
        )}
        {candidateFunds.map(fund => {
          const tersedia = capacityByFund[fund.id] || 0;
          const parts = [
            ['dipinjam', fin?.piutangByFund?.[fund.id]],
            ['cadangan', fin?.cadanganByFund?.[fund.id]],
            ['talangan lain', reservedByFund[fund.id]],
          ].filter(([, value]) => Number(value) > 0);
          return (
            <label key={fund.id} style={{ display: 'grid', gridTemplateColumns: '1fr 120px', gap: 8, alignItems: 'center', fontSize: 12, opacity: tersedia > 0 ? 1 : 0.55 }}>
              <span>
                <b style={{ color: '#0f172a' }}>{fund.nama}</b>
                <span style={{ display: 'block', fontSize: 11, fontWeight: 800, color: tersedia > 0 ? '#15803d' : '#94a3b8' }}>Tersedia {fmt(tersedia)}</span>
                <span style={{ display: 'block', fontSize: 10, color: '#94a3b8' }}>
                  Saldo {fmt(fund.saldo || 0)}{parts.map(([label, value]) => ` · ${label} ${fmt(value)}`).join('')}
                </span>
              </span>
              <RupiahInput
                inputMode="numeric"
                min="0"
                max={tersedia}
                value={amounts[fund.id] || ''}
                placeholder="0"
                disabled={!canFill || tersedia <= 0}
                onChange={e => setAmounts(prev => ({ ...prev, [fund.id]: e.target.value }))}
                style={{ padding: '8px', fontSize: 13, textAlign: 'right' }}
              />
            </label>
          );
        })}
      </div>
    </>
  );

  return (
    <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: 12, padding: 12, marginTop: 4 }}>
      <div style={{ fontSize: 11, fontWeight: 900, color: '#334155', textTransform: 'uppercase', marginBottom: 8 }}>Talangan dari Dompet Lain</div>
      <div style={{ display: 'grid', gap: 4, fontSize: 12, color: '#475569', marginBottom: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Penarikan</span><b>{fmt(jumlah)}</b></div>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Kas SP tersedia</span><b>{fmt(sp.availableCash)}</b></div>
        <div style={{ display: 'flex', justifyContent: 'space-between', color: '#b91c1c' }}><span>Kekurangan</span><b>{fmt(shortfall)}</b></div>
      </div>

      {shortfall <= 0 ? (
        <div style={{ fontSize: 12, color: '#15803d', marginBottom: 10 }}>Kas SP sudah cukup. Penarikan ini tidak perlu talangan.</div>
      ) : totalCapacity < shortfall ? (
        <>
          <div style={{ fontSize: 12, color: '#b91c1c', marginBottom: 10 }}>
            Dompet lain hanya bisa menalangi {fmt(totalCapacity)}. Penarikan ini belum bisa disetujui penuh.
          </div>
          {fundList}
        </>
      ) : (
        <>
          {fundList}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, marginBottom: 8 }}>
            <button type="button" className="btn-sm" style={{ background: '#fff', border: '1px solid #cbd5e1', borderRadius: 8, padding: '6px 10px', fontWeight: 700, color: '#334155' }} onClick={fillAutomatically}>
              Isi otomatis
            </button>
            <span style={{ fontWeight: 800, color: check.valid ? '#15803d' : '#b45309' }}>
              Total {fmt(check.total)} {check.valid ? '✓ pas' : sisa > 0 ? `· kurang ${fmt(sisa)}` : `· lebih ${fmt(-sisa)}`}
            </span>
          </div>
          {!check.valid && check.errors.filter(e => !e.startsWith('Total talangan')).map(error => (
            <div key={error} style={{ fontSize: 11, color: '#b91c1c', marginBottom: 4 }}>{error}</div>
          ))}
          <div style={{ fontSize: 11, color: '#64748b', marginBottom: 10, lineHeight: 1.5 }}>
            Uang baru pindah saat bendahara mencairkan. Talangan kembali otomatis dari angsuran pinjaman yang masuk ke SP.
          </div>
        </>
      )}

      <div style={{ display: 'flex', gap: 8 }}>
        <button type="button" className="btn-sm" style={{ flex: 1, background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10, fontWeight: 700, padding: '10px' }} onClick={onCancel}>Batal</button>
        <button
          type="button"
          className="btn-sm btn-success"
          style={{ flex: 1.5, borderRadius: 10, fontWeight: 700, padding: '10px', opacity: (shortfall <= 0 || check.valid) ? 1 : 0.5 }}
          disabled={!(shortfall <= 0 || check.valid)}
          onClick={() => onSubmit(shortfall <= 0 ? [] : check.items)}
        >
          {shortfall <= 0 ? '✓ Setujui' : submitLabel}
        </button>
      </div>
    </div>
  );
}
