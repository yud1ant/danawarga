import { useMemo, useState } from 'react';
import { fmt, todayStr } from '../utils';
import { bukanTitipan } from '../lib/saweran';
import { validateFundTransfer } from '../lib/fundTransfer';
import HalamanForm, { Angka, Kolom, Salah } from './HalamanForm';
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
  const [error, setError] = useState('');

  const sourceFund = fundOptions.find(fund => fund.id === form.sourceFundId);
  const targetFund = fundOptions.find(fund => fund.id === form.targetFundId);
  const targetOptions = fundOptions.filter(fund => fund.id !== form.sourceFundId);
  const amount = Number(form.amount) || 0;
  const sourceEffectiveCash = Number(sourceFund?.kasEfektif) || 0;
  const sourceAfter = sourceEffectiveCash - amount;
  const targetAfter = (Number(targetFund?.saldo) || 0) + amount;

  const update = (key, value) => { setError(''); setForm(current => {
    const next = { ...current, [key]: value };
    if (key === 'sourceFundId' && next.targetFundId === value) {
      next.targetFundId = fundOptions.find(fund => fund.id !== value)?.id || '';
    }
    return next;
  }); };

  const submit = async () => {
    const payload = { ...form, tenantId, sourceEffectiveCash };
    const validation = validateFundTransfer(payload);
    if (!validation.valid) return setError(validation.errors[0]);

    setSubmitting(true);
    try {
      await onSubmit(payload);
    } catch (gagal) {
      setError(gagal?.message || 'Uang belum berpindah. Coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  const melebihi = amount > sourceEffectiveCash;
  const beda = sourceFund && sourceFund.saldo !== sourceEffectiveCash;
  const siap = fundOptions.length >= 2 && amount > 0 && !melebihi && form.date;
  const pilihKas = (key, options) => id => (
    <select id={id} value={form[key]} onChange={event => update(key, event.target.value)}>{options.map(kas => <option key={kas.id} value={kas.id}>{kas.nama}</option>)}</select>
  );

  return (
    <div className="hf-bungkus" data-sibuk={submitting}>
      <HalamanForm
        judul="Pindah uang antar kas" ket="Jumlah semua uang tidak berubah"
        kaki={<>
          <div><small>Yang dipindah</small><b>{fmt(amount)}</b></div>
          <button type="button" className="hd-buat" disabled={submitting || !siap} onClick={submit}>{submitting ? 'Memindahkan...' : 'Pindahkan'}</button>
        </>}
      >
        {fundOptions.length < 2 ? <p className="hf-ingat">Butuh sedikitnya dua kas untuk memindahkan uang.</p> : <>
          <section className="hf-kartu">
            <Kolom label="Dari kas" ket={`Bisa dipindah ${fmt(sourceEffectiveCash)}.${beda ? ` Saldo buku ${fmt(sourceFund.saldo)}.` : ''}`}>{pilihKas('sourceFundId', fundOptions)}</Kolom>
            <Kolom label="Ke kas" ket={targetFund ? `Saldo sekarang ${fmt(targetFund.saldo)}.` : ''}>{pilihKas('targetFundId', targetOptions)}</Kolom>
            <Kolom label="Jumlah" salah={melebihi ? `Paling banyak ${fmt(sourceEffectiveCash)}.` : ''}>{id => <RupiahInput id={id} className="hf-besar" value={form.amount} onChange={event => update('amount', event.target.value)} placeholder="0" />}</Kolom>
          </section>
          {amount > 0 && !melebihi && sourceFund && targetFund && (
            <section className="hf-kartu"><Angka baris={[
              [`Saldo ${sourceFund.nama} menjadi`, fmt(sourceFund.saldo - amount)],
              beda && [`Yang masih bisa dipindah dari ${sourceFund.nama}`, fmt(sourceAfter)],
              [`Saldo ${targetFund.nama} menjadi`, fmt(targetAfter)],
            ]} /></section>
          )}
          <section className="hf-kartu">
            <Kolom label="Tanggal">{id => <input id={id} type="date" value={form.date} onChange={event => update('date', event.target.value)} />}</Kolom>
            <Kolom label="Alasan">{id => <textarea id={id} rows={2} value={form.reason} onChange={event => update('reason', event.target.value)} placeholder="Contoh: bantuan warga sakit" />}</Kolom>
          </section>
          <Salah>{error}</Salah>
        </>}
      </HalamanForm>
    </div>
  );
}
