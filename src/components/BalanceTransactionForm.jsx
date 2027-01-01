import { useMemo, useState } from 'react';
import CustomSelect from './CustomSelect';
import { fmt, todayStr } from '../utils';
import {
  BALANCE_DIRECTIONS,
  BALANCE_TRANSACTION_TYPES,
  isOpeningBalanceSubmissionBlocked,
  validateBalanceTransaction,
} from '../lib/financialBalanceTransactions';
import RupiahInput from './RupiahInput';
import TempatUang from './kas/TempatUang';
import { bukanTitipan } from '../lib/saweran';
import { tempatSah } from '../lib/pindahBuku';

const newSubmissionId = () => (
  globalThis.crypto?.randomUUID?.()
  || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
);

export default function BalanceTransactionForm({
  mode,
  tenantId,
  funds = [],
  settings = {},
  transactions = [],
  initialFundId = '',
  initialDate = '',
  tanyaTempat = false,
  onSubmit,
  onClose,
}) {
  const isOpening = mode === BALANCE_TRANSACTION_TYPES.OPENING;
  const fundOptions = useMemo(() => {
    const byId = new Map();
    (settings?.jenis_iuran || []).forEach(item => {
      const id = item?.fund_id || item?.id;
      if (id) byId.set(id, { id, nama: item?.nama || id });
    });
    (funds || []).forEach(fund => {
      const inactiveSystemFund = fund.id === 'SP' && settings?.sp_aktif !== true;
      const archived = String(fund?.nama || '').trim().toLowerCase().startsWith('arsip -');
      if (!fund?.id || !bukanTitipan(fund) || inactiveSystemFund || archived) return;
      const existing = byId.get(fund.id);
      byId.set(fund.id, {
        id: fund.id,
        nama: fund.nama || existing?.nama || fund.id,
        saldo: Number(fund.saldo) || 0,
      });
    });
    return Array.from(byId.values()).sort((a, b) => String(a.nama).localeCompare(String(b.nama)));
  }, [funds, settings?.jenis_iuran, settings?.sp_aktif]);

  const [form, setForm] = useState({
    fundId: (initialFundId && fundOptions.some(option => option.id === initialFundId) ? initialFundId : fundOptions[0]?.id) || '',
    amount: '',
    date: initialDate || todayStr(),
    direction: BALANCE_DIRECTIONS.IN,
    reason: isOpening ? 'Migrasi saldo awal' : '',
    submissionId: newSubmissionId(),
  });
  const [submitting, setSubmitting] = useState(false);
  const [tempat, setTempat] = useState(null); // null = belum ditanya uangnya tunai atau di bank
  const [acknowledgedMode, setAcknowledgedMode] = useState(null);
  const [confirmedMode, setConfirmedMode] = useState(null);

  const selectedFund = fundOptions.find(option => option.id === form.fundId);
  const existingOpening = (transactions || []).find(txn => (
    txn?.tenant_id === tenantId
    && txn?.dana === form.fundId
    && txn?.jenis_txn === BALANCE_TRANSACTION_TYPES.OPENING
  ));
  const openingSubmissionBlocked = isOpeningBalanceSubmissionBlocked(mode, existingOpening);

  const update = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const submit = async (tempatUang = null) => {
    if (confirmedMode !== mode || submitting) return;
    const payload = {
      ...form,
      tenantId,
      transactionType: mode,
      direction: isOpening ? BALANCE_DIRECTIONS.IN : form.direction,
      currentBalance: Number(selectedFund?.saldo) || 0,
    };
    const validation = validateBalanceTransaction(payload, transactions);
    if (!validation.valid) return alert(validation.errors[0]);

    if (tanyaTempat && form.fundId !== 'SP' && !tempatUang) return setTempat({ tunai: '', bank: '' });

    setSubmitting(true);
    try {
      await onSubmit(tempatUang ? { ...payload, tempatUang } : payload);
    } catch (error) {
      alert(error?.message || 'Transaksi saldo gagal disimpan.');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedMode !== mode) {
    return (
      <div>
        <h2 style={{ fontSize: 16, fontWeight: 900, color: '#92400e', marginBottom: 12 }}>
          {isOpening ? 'Periksa Sebelum Mengisi Saldo Awal' : 'Periksa Sebelum Menyesuaikan Saldo'}
        </h2>
        <div role="note" style={{ padding: 14, borderRadius: 8, border: '1px solid #fcd34d', background: '#fffbeb', color: '#78350f', fontSize: 13, lineHeight: 1.6 }}>
          <strong>Khusus pencatatan awal atau koreksi hasil rekonsiliasi, bukan transaksi rutin.</strong>
          <p style={{ margin: '10px 0' }}>
            {isOpening
              ? 'Saldo Awal menambah saldo kas dan tercatat sebagai transaksi. Gunakan hanya untuk saldo pembuka yang belum pernah dicatat, bukan untuk mengisi ulang saldo yang sudah ada.'
              : 'Penyesuaian Saldo menambah atau mengurangi saldo kas sesuai arah dan nominal yang diisi, bukan mengganti saldo akhir. Gunakan hanya untuk selisih yang sudah diperiksa dengan catatan kas atau rekening.'}
          </p>
          <p style={{ margin: 0 }}>Jika saldo belum terlihat berubah setelah transaksi, periksa riwayat dan muat ulang terlebih dahulu. Jangan input ulang agar tidak tercatat ganda.</p>
        </div>
        <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, margin: '18px 0', fontSize: 13, lineHeight: 1.5, cursor: 'pointer' }}>
          <input type="checkbox" checked={acknowledgedMode === mode} onChange={event => setAcknowledgedMode(event.target.checked ? mode : null)} style={{ marginTop: 3, flexShrink: 0 }} />
          <span>Saya sudah memeriksa catatan dan memahami bahwa penyimpanan akan mengubah saldo kas.</span>
        </label>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <button type="button" className="btn-ghost" style={{ flex: 1 }} onClick={onClose}>Batal</button>
          <button type="button" className="btn-primary" disabled={acknowledgedMode !== mode} style={{ flex: 1, opacity: acknowledgedMode === mode ? 1 : 0.45 }} onClick={() => { if (acknowledgedMode === mode) setConfirmedMode(mode); }}>Lanjutkan</button>
        </div>
      </div>
    );
  }

  if (tempat) {
    const total = Number(form.amount) || 0;
    const sah = tempatSah(total, tempat);
    return (
      <div data-sibuk={submitting}>
        <h2 style={{ fontSize: 17, fontWeight: 900, color: '#0f172a', lineHeight: 1.35 }}>Uangnya sekarang di mana?</h2>
        <p style={{ fontSize: 14, color: '#475569', margin: '4px 0 14px', lineHeight: 1.5 }}>{selectedFund?.nama || form.fundId}, saldo {fmt(total)}</p>
        <TempatUang total={total} nilai={tempat} onChange={setTempat} idAwalan="saldo-awal" />
        <button type="button" className="btn-primary btn-block" style={{ marginTop: 16, opacity: sah && !submitting ? 1 : 0.5 }} disabled={!sah || submitting} onClick={() => submit({ tunai: Number(tempat.tunai), bank: Number(tempat.bank) })}>
          {submitting ? 'Menyimpan...' : 'Simpan'}
        </button>
        <button type="button" className="btn-ghost btn-block" style={{ marginTop: 8 }} disabled={submitting} onClick={() => submit({ nanti: true })}>Simpan saldo, atur tempatnya nanti</button>
        <button type="button" className="btn-ghost btn-block" style={{ marginTop: 8 }} disabled={submitting} onClick={() => setTempat(null)}>Kembali</button>
        <p style={{ fontSize: 12, color: '#64748b', lineHeight: 1.5, marginTop: 10 }}>Setelah diisi, Kas &amp; Bank aktif di Dashboard. Setiap uang masuk dan keluar akan ditanya tunai atau transfer.</p>
      </div>
    );
  }

  return (
    <div data-sibuk={submitting}>
      <h2 style={{ fontSize: 16, fontWeight: 900, marginBottom: 6, color: '#0f172a' }}>
        {isOpening ? 'Saldo Awal' : 'Penyesuaian Saldo'}
      </h2>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 16 }}>
        <CustomSelect
          label="Kas"
          value={form.fundId}
          options={fundOptions}
          placeholder="-- Pilih dana --"
          searchable
          searchPlaceholder="Cari kas..."
          onChange={value => update('fundId', value)}
        />

        {isOpening && existingOpening && (
          <div style={{ padding: 12, borderRadius: 10, border: '1px solid #fecaca', background: '#fff1f2', color: '#9f1239', fontSize: 12, fontWeight: 800 }}>
            Saldo awal {selectedFund?.nama || form.fundId} sudah tercatat sebesar {fmt(existingOpening.jumlah)}.
          </div>
        )}

        {!isOpening && (
          <div className="field" style={{ margin: 0 }}>
            <label className="lbl">Arah Penyesuaian</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button
                type="button"
                className={form.direction === BALANCE_DIRECTIONS.IN ? 'btn-success' : 'btn-ghost'}
                onClick={() => update('direction', BALANCE_DIRECTIONS.IN)}
              >
                Dana Masuk
              </button>
              <button
                type="button"
                className={form.direction === BALANCE_DIRECTIONS.OUT ? 'btn-danger' : 'btn-ghost'}
                onClick={() => update('direction', BALANCE_DIRECTIONS.OUT)}
              >
                Dana Keluar
              </button>
            </div>
          </div>
        )}

        <div className="field" style={{ margin: 0 }}>
          <label className="lbl">Nominal (Rp)</label>
          <RupiahInput
            inputMode="numeric"
            min="1"
            value={form.amount}
            onChange={event => update('amount', event.target.value)}
            placeholder="0"
          />
        </div>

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
            placeholder={isOpening ? 'Migrasi saldo awal' : 'Alasan penyesuaian saldo'}
          />
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 20 }}>
        <button type="button" className="btn-ghost" onClick={onClose} disabled={submitting}>Batal</button>
        <button
          type="button"
          className={isOpening || form.direction === BALANCE_DIRECTIONS.IN ? 'btn-success' : 'btn-danger'}
          onClick={() => submit()}
          disabled={submitting || fundOptions.length === 0 || openingSubmissionBlocked}
          style={{ opacity: submitting || fundOptions.length === 0 || openingSubmissionBlocked ? 0.55 : 1 }}
        >
          {submitting ? 'Menyimpan...' : 'Simpan'}
        </button>
      </div>
    </div>
  );
}
