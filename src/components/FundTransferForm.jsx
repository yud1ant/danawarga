import { useMemo, useState } from 'react';
import CustomSelect from './CustomSelect';
import { fmt, todayStr } from '../utils';
import { bukanTitipan } from '../lib/saweran';
import { validateFundTransfer } from '../lib/fundTransfer';
import RupiahInput from './RupiahInput';

const newSubmissionId = () => (
  globalThis.crypto?.randomUUID?.()
  || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
);

export default function FundTransferForm({
  tenantId,
  funds = [],
  effectiveCashByFund = {},
  onSubmit,
  onClose,
}) {
  const fundOptions = useMemo(() => (
    (funds || [])
      .filter(fund => fund?.id && bukanTitipan(fund) && !String(fund?.nama || '').trim().toLowerCase().startsWith('arsip -'))
      .map(fund => ({
        id: fund.id,
        nama: fund.nama || fund.id,
        saldo: Number(fund.saldo) || 0,
        kasEfektif: Number(effectiveCashByFund[fund.id]) || 0,
      }))
      .sort((a, b) => String(a.nama).localeCompare(String(b.nama)))
  ), [effectiveCashByFund, funds]);

  const [form, setForm] = useState({
    sourceFundId: fundOptions[0]?.id || '',
    targetFundId: fundOptions[1]?.id || '',
    amount: '',
    date: todayStr(),
    reason: '',
    submissionId: newSubmissionId(),
  });
  const [submitting, setSubmitting] = useState(false);

  const sourceFund = fundOptions.find(fund => fund.id === form.sourceFundId);
  const targetFund = fundOptions.find(fund => fund.id === form.targetFundId);
  const targetOptions = fundOptions.filter(fund => fund.id !== form.sourceFundId);
  const amount = Number(form.amount) || 0;
  const sourceEffectiveCash = Number(sourceFund?.kasEfektif) || 0;
  const sourceAfter = sourceEffectiveCash - amount;
  const targetAfter = (Number(targetFund?.saldo) || 0) + amount;

  const update = (key, value) => setForm(current => {
    const next = { ...current, [key]: value };
    if (key === 'sourceFundId' && next.targetFundId === value) {
      next.targetFundId = fundOptions.find(fund => fund.id !== value)?.id || '';
    }
    return next;
  });

  const submit = async () => {
    const payload = { ...form, tenantId, sourceEffectiveCash };
    const validation = validateFundTransfer(payload);
    if (!validation.valid) return alert(validation.errors[0]);

    setSubmitting(true);
    try {
      await onSubmit(payload);
    } catch (error) {
      alert(error?.message || 'Transfer dana gagal disimpan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div data-sibuk={submitting}>
      <h2 style={{ fontSize: 16, fontWeight: 900, marginBottom: 6, color: '#0f172a' }}>
        Transfer Antar Kas
      </h2>
      <p style={{ margin: 0, fontSize: 12, color: '#64748b', lineHeight: 1.5 }}>
        Pindahkan kas efektif tanpa mengubah total dana komunitas.
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 16 }}>
        <CustomSelect
          label="Kas Asal"
          value={form.sourceFundId}
          options={fundOptions}
          placeholder="-- Pilih kas asal --"
          searchable
          searchPlaceholder="Cari kas asal..."
          onChange={value => update('sourceFundId', value)}
        />

        {sourceFund && (
          <div style={{ padding: '10px 12px', borderRadius: 8, background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
              <span style={{ color: '#64748b' }}>Saldo Buku</span>
              <b>{fmt(sourceFund.saldo)}</b>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, marginTop: 5 }}>
              <span style={{ color: '#64748b' }}>Kas Efektif Tersedia</span>
              <b style={{ color: '#047857' }}>{fmt(sourceEffectiveCash)}</b>
            </div>
          </div>
        )}

        <CustomSelect
          label="Kas Tujuan"
          value={form.targetFundId}
          options={targetOptions}
          placeholder="-- Pilih kas tujuan --"
          searchable
          searchPlaceholder="Cari kas tujuan..."
          onChange={value => update('targetFundId', value)}
        />

        <div className="field" style={{ margin: 0 }}>
          <label className="lbl">Nominal (Rp)</label>
          <RupiahInput
            inputMode="numeric"
            min="1"
            max={sourceEffectiveCash}
            value={form.amount}
            onChange={event => update('amount', event.target.value)}
            placeholder="0"
          />
        </div>

        {amount > 0 && sourceFund && targetFund && (
          <div style={{ padding: '10px 12px', borderRadius: 8, background: '#eff6ff', border: '1px solid #bfdbfe', fontSize: 12, lineHeight: 1.6 }}>
            <div><b>{sourceFund.nama}</b>: kas efektif menjadi {fmt(sourceAfter)}</div>
            <div><b>{targetFund.nama}</b>: saldo buku menjadi {fmt(targetAfter)}</div>
          </div>
        )}

        <div className="field" style={{ margin: 0 }}>
          <label className="lbl">Tanggal</label>
          <input type="date" value={form.date} onChange={event => update('date', event.target.value)} />
        </div>

        <div className="field" style={{ margin: 0 }}>
          <label className="lbl">Alasan / Keterangan</label>
          <textarea
            rows={3}
            value={form.reason}
            onChange={event => update('reason', event.target.value)}
            placeholder="Contoh: Pemindahan alokasi kas kegiatan"
          />
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 20 }}>
        <button type="button" className="btn-ghost" onClick={onClose} disabled={submitting}>Batal</button>
        <button
          type="button"
          className="btn-primary"
          onClick={submit}
          disabled={submitting || fundOptions.length < 2}
          style={{ opacity: submitting || fundOptions.length < 2 ? 0.55 : 1 }}
        >
          {submitting ? 'Memindahkan...' : 'Transfer'}
        </button>
      </div>
    </div>
  );
}
