import { useMemo, useState } from 'react';
import { fmt, todayStr } from '../utils';
import {
  BALANCE_DIRECTIONS,
  BALANCE_TRANSACTION_TYPES,
  getBalanceAfterAdjustment,
  isOpeningBalanceSubmissionBlocked,
  validateBalanceTransaction,
} from '../lib/financialBalanceTransactions';
import RupiahInput from './RupiahInput';
import HalamanForm, { Centang, Kolom, Pilihan, Salah } from './HalamanForm';
import KembaliTutup from './KembaliTutup';
import { bukanTitipan } from '../lib/saweran';
import { sisaUang, tempatSah } from '../lib/pindahBuku';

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
    direction: isOpening ? BALANCE_DIRECTIONS.IN : '', // arah penyesuaian selalu dipilih sendiri
    reason: isOpening ? 'Migrasi saldo awal' : '',
    submissionId: newSubmissionId(),
  });
  const [submitting, setSubmitting] = useState(false);
  const [tempat, setTempat] = useState(null); // null = belum ditanya uangnya tunai atau di bank
  const [setuju, setSetuju] = useState(false);
  const [error, setError] = useState('');

  const selectedFund = fundOptions.find(option => option.id === form.fundId);
  const existingOpening = (transactions || []).find(txn => (
    txn?.tenant_id === tenantId
    && txn?.dana === form.fundId
    && txn?.jenis_txn === BALANCE_TRANSACTION_TYPES.OPENING
  ));
  const openingSubmissionBlocked = isOpeningBalanceSubmissionBlocked(mode, existingOpening);

  const update = (key, value) => { setError(''); setForm(current => ({ ...current, [key]: value })); };
  const submit = async (tempatUang = null) => {
    if (!setuju || submitting) return;
    const payload = {
      ...form,
      tenantId,
      transactionType: mode,
      direction: isOpening ? BALANCE_DIRECTIONS.IN : form.direction,
      currentBalance: Number(selectedFund?.saldo) || 0,
    };
    const validation = validateBalanceTransaction(payload, transactions);
    if (!validation.valid) return setError(validation.errors[0]);

    if (tanyaTempat && form.fundId !== 'SP' && !tempatUang) return setTempat({ tunai: '', bank: '' });

    setSubmitting(true);
    try {
      await onSubmit(tempatUang ? { ...payload, tempatUang } : payload);
    } catch (gagal) {
      setError(gagal?.message || 'Saldo belum tersimpan. Coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  const saldo = Number(selectedFund?.saldo) || 0;
  const jumlah = Number(form.amount) || 0;
  const menjadi = getBalanceAfterAdjustment(saldo, form.direction, jumlah);
  const kurang = !isOpening && form.direction === BALANCE_DIRECTIONS.OUT && jumlah > saldo;
  const siap = Boolean(form.fundId && jumlah > 0 && form.date && form.direction && setuju && !kurang && !openingSubmissionBlocked);

  if (tempat) {
    const sah = tempatSah(jumlah, tempat);
    const isi = (key, lain, nilai) => { setError(''); setTempat(nilai === '' ? { tunai: '', bank: '' } : { [key]: nilai, [lain]: sisaUang(jumlah, nilai) }); };
    const lebih = Number(tempat.tunai || 0) + Number(tempat.bank || 0) > jumlah;
    return (
      <div className="hf-bungkus" data-sibuk={submitting}>
        <KembaliTutup onTutup={() => { if (!submitting) setTempat(null); }} />
        <HalamanForm
          judul="Uangnya sekarang di mana?" ket={`${selectedFund?.nama || form.fundId}, saldo ${fmt(jumlah)}`}
          kaki={<>
            <button type="button" className="hd-garis" disabled={submitting} onClick={() => submit({ nanti: true })}>Atur nanti</button>
            <button type="button" className="hd-buat" disabled={!sah || submitting} onClick={() => submit({ tunai: Number(tempat.tunai), bank: Number(tempat.bank) })}>{submitting ? 'Menyimpan...' : 'Simpan saldo'}</button>
          </>}
        >
          <section className="hf-kartu">
            <Kolom label="Tunai di tangan">{id => <RupiahInput id={id} className="hf-besar" value={tempat.tunai} placeholder="0" onChange={event => isi('tunai', 'bank', event.target.value)} />}</Kolom>
            <Kolom label="Di bank" ket="Isi salah satu, sisanya terisi sendiri." salah={lebih ? `Melebihi ${fmt(jumlah)}.` : ''}>{id => <RupiahInput id={id} className="hf-besar" value={tempat.bank} placeholder="0" onChange={event => isi('bank', 'tunai', event.target.value)} />}</Kolom>
          </section>
          <p className="hf-teks">Setelah diisi, Kas &amp; Bank aktif di Dashboard. Setiap uang masuk dan keluar akan ditanya tunai atau transfer. Kalau pilih Atur nanti, saldonya tetap disimpan.</p>
          <Salah>{error}</Salah>
        </HalamanForm>
      </div>
    );
  }

  return (
    <div className="hf-bungkus" data-sibuk={submitting}>
      <HalamanForm
        judul={isOpening ? 'Saldo awal' : 'Penyesuaian saldo'}
        ket={isOpening ? 'Saldo pembuka, hanya sekali tiap kas' : 'Kalau saldo berbeda dengan uang yang ada'}
        kaki={<>
          <div><small>Saldo menjadi</small><b>{fmt(openingSubmissionBlocked || !form.direction ? saldo : menjadi)}</b></div>
          <button type="button" className="hd-buat" disabled={submitting || !siap} onClick={() => submit()}>{submitting ? 'Menyimpan...' : siap ? 'Simpan saldo' : 'Lengkapi data'}</button>
        </>}
      >
        <p className="hf-ingat">{isOpening
          ? 'Hanya untuk saldo pembuka yang belum pernah dicatat. Saldo ini menambah saldo kas, jadi jangan dipakai untuk uang masuk sehari-hari.'
          : 'Saldo ditambah atau dikurangi sebesar selisihnya, bukan diganti. Hanya untuk selisih yang sudah dicocokkan dengan catatan kas atau rekening.'}</p>
        <section className="hf-kartu">
          <Kolom label="Kas" ket={`Saldo sekarang ${fmt(saldo)}.`} salah={isOpening && existingOpening ? `Saldo awal kas ini sudah tercatat ${fmt(existingOpening.jumlah)}.` : ''}>{id => (
            <select id={id} value={form.fundId} onChange={event => update('fundId', event.target.value)}>{fundOptions.map(kas => <option key={kas.id} value={kas.id}>{kas.nama}</option>)}</select>
          )}</Kolom>
          {!isOpening && <Pilihan label="Saldonya perlu" nilai={form.direction} daftar={[[BALANCE_DIRECTIONS.IN, 'Ditambah'], [BALANCE_DIRECTIONS.OUT, 'Dikurangi']]} onPilih={arah => update('direction', arah)} />}
          <Kolom label={isOpening ? 'Saldo awal' : 'Selisih'} salah={kurang ? `Paling banyak ${fmt(Math.max(0, saldo))}.` : ''}>{id => <RupiahInput id={id} className="hf-besar" value={form.amount} onChange={event => update('amount', event.target.value)} placeholder="0" />}</Kolom>
        </section>
        <section className="hf-kartu">
          <Kolom label="Tanggal">{id => <input id={id} type="date" value={form.date} onChange={event => update('date', event.target.value)} />}</Kolom>
          <Kolom label={isOpening ? 'Keterangan' : 'Alasan'}>{id => <textarea id={id} rows={2} value={form.reason} onChange={event => update('reason', event.target.value)} placeholder={isOpening ? 'Migrasi saldo awal' : 'Contoh: biaya admin bank belum dicatat'} />}</Kolom>
        </section>
        <Centang nilai={setuju} onUbah={setSetuju}>Saya sudah memeriksa catatan. Menyimpan ini akan mengubah saldo kas.</Centang>
        <p className="hf-teks">Kalau saldo belum terlihat berubah setelah disimpan, periksa riwayat dulu. Jangan mengisi ulang supaya tidak tercatat dua kali.</p>
        <Salah>{error}</Salah>
      </HalamanForm>
    </div>
  );
}
