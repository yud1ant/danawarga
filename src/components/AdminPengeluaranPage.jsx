import { PESAN_METODE, cekKasCukup, metodeAwal, metodeSah } from '../lib/kasTunai';
import { useEffect, useMemo, useRef, useState } from 'react';
import { fmt, fmtDate, resolveImageUrl, todayStr } from '../utils';
import { uploadImage } from '../lib/mediaUpload';
import { parseNominal } from '../lib/adminMultiPayment';
import { EVENT_DITOLAK } from '../lib/penolakanServer';
import {
  OTHER_EXPENSE_TYPE,
  buildPengeluaranPayload,
  getExpenseFunds,
  getExpenseTypes,
  getTalanganInfo,
  normalizeExpenseTypeId,
  validatePengeluaran,
} from '../lib/adminPengeluaran';
import './AdminMultiPaymentPage.css';
import './AdminPengeluaranPage.css';
import KembaliTutupForm from './KembaliTutupForm';
import HalamanForm, { Kolom } from './HalamanForm';

// Dana Keluar halaman penuh, gaya sama dengan Multi Payment (Dana Masuk).
// Penyimpanan tetap lewat onSave → store.addTxn('PENGELUARAN', …) seperti form lama.
const fmtInput = value => {
  const n = parseNominal(value);
  return n ? n.toLocaleString('id-ID') : '';
};
const METODE = [{ id: 'cash', nama: 'Cash' }, { id: 'transfer', nama: 'Transfer' }];

function KelolaJenis({ types, contoh, onAdd, onUpdate, onDelete, onClose }) {
  const [name, setName] = useState('');
  const [editingId, setEditingId] = useState('');
  const isian = useRef(null);
  const save = () => {
    const nama = name.trim();
    const id = normalizeExpenseTypeId(nama);
    if (!nama || !id) return alert('Masukkan nama jenis pengeluaran yang valid');
    if (id === 'LAINNYA' || types.some(t => t.id === id && t.id !== editingId)) return alert('Jenis pengeluaran tersebut sudah ada.');
    if (editingId) onUpdate?.({ id: editingId, nama, aktif: true });
    else onAdd?.({ id, nama, aktif: true });
    setEditingId('');
    setName('');
  };
  const batal = () => { setEditingId(''); setName(''); };
  const ubah = t => {
    setEditingId(t.id); setName(t.nama);
    isian.current?.focus();
    isian.current?.scrollIntoView?.({ block: 'center' });
  };
  const semula = types.find(t => t.id === editingId)?.nama || '';
  const siap = Boolean(name.trim()) && name.trim() !== semula;
  return (
    <div className="hf-latar hf-atas">
      <KembaliTutupForm onTutup={onClose} terisi={siap} />
      <HalamanForm judul="Jenis pengeluaran" ket="Pilihan saat mencatat dana keluar">
        <form className="hf-kartu" onSubmit={e => { e.preventDefault(); save(); }}>
          <Kolom label={editingId ? `Ubah nama ${semula}` : 'Tambah jenis baru'}>{id => <input id={id} ref={isian} type="text" autoComplete="off" value={name} placeholder={contoh} onChange={e => setName(e.target.value)} />}</Kolom>
          {editingId
            ? <div className="hf-pilih"><button type="button" onClick={batal}>Batal</button><button type="submit" disabled={!siap}>Simpan nama</button></div>
            : <button type="submit" className="hd-garis" disabled={!siap}>Tambah</button>}
        </form>
        {types.length > 0 && (
          <ul className="hd-kartu hd-daftar">{types.map(t => (
            <li key={t.id}><div className="hd-baris">
              <span className="hd-isi"><b>{t.nama}</b></span>
              <button type="button" className="hf-taut apg-rapat" aria-label={`Ubah ${t.nama}`} onClick={() => ubah(t)}>Ubah</button>
              <button type="button" className="hf-taut apg-rapat hf-hapus" aria-label={`Hapus ${t.nama}`} onClick={() => {
                if (!window.confirm(`Hapus jenis pengeluaran "${t.nama}" dari daftar pilihan?`)) return;
                onDelete?.(t);
                if (editingId === t.id) batal();
              }}>Hapus</button>
            </div></li>
          ))}</ul>
        )}
        <p className="hf-teks">Berlaku untuk pengeluaran berikutnya.</p>
      </HalamanForm>
    </div>
  );
}

export default function AdminPengeluaranPage({
  funds = [], fin = {}, txns = [], expenseTypes = [], user, tenantId, contohJenis = 'Contoh: Konsumsi rapat', cekAnggaran, settings,
  onAddExpenseType, onUpdateExpenseType, onDeleteExpenseType, onSave, onClose,
}) {
  const today = todayStr();
  const emptyForm = () => ({ dana: '', jumlah: '', jenis: '', metode: metodeAwal(settings), ket: '', bukti: '' });
  const [form, setForm] = useState(emptyForm);
  const [step, setStep] = useState('form');
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [kelola, setKelola] = useState(false);
  const [result, setResult] = useState(null);

  // Halaman aplikasi di belakang tidak ikut ter-scroll (sama dengan Multi Payment).
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const previous = [html.style.overflow, body.style.overflow, body.style.overscrollBehavior];
    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    body.style.overscrollBehavior = 'none';
    return () => { [html.style.overflow, body.style.overflow, body.style.overscrollBehavior] = previous; };
  }, []);

  // Layar sukses tampil sebelum server menjawab. Bila ternyata ditolak, kembali ke form (isian utuh).
  useEffect(() => {
    const ditolak = (event) => {
      if (event.detail?.tabel !== 'transaksi') return;
      setResult(null);
      setError('Pengeluaran ditolak server. Tidak ada yang tersimpan.');
      setStep('form');
    };
    window.addEventListener(EVENT_DITOLAK, ditolak);
    return () => window.removeEventListener(EVENT_DITOLAK, ditolak);
  }, []);

  // Dompet bersaldo nol tidak ditampilkan (keputusan bos 12 Des).
  const fundList = useMemo(() => getExpenseFunds(funds, fin).filter(f => f.efektif > 0), [funds, fin]);
  const types = useMemo(() => getExpenseTypes(expenseTypes, txns), [expenseTypes, txns]);
  const jumlah = parseNominal(form.jumlah);
  const fund = fundList.find(f => f.id === form.dana);
  const jenisNama = form.jenis === OTHER_EXPENSE_TYPE ? 'Lainnya' : (types.find(t => t.id === form.jenis)?.nama || '');
  const talangan = getTalanganInfo({ funds, fin, dana: form.dana, jumlah });
  // Rencana Keuangan masjid: hanya mengingatkan, tidak memblokir.
  const anggaran = cekAnggaran?.(jenisNama, jumlah) || null;
  const payload = buildPengeluaranPayload({ dana: form.dana, jumlah, jenis: form.jenis, jenisNama, ket: form.ket, tgl: today, bukti: form.bukti, metode: form.metode });

  const setField = (key, value) => { setError(''); setForm(prev => ({ ...prev, [key]: value })); };

  const uploadProof = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const media = await uploadImage(file, { folder: 'danawarga/pengeluaran', maxW: 1000, maxH: 1000 });
      setField('bukti', media);
    } catch {
      alert('Gagal mengupload bukti');
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  };

  const goReview = async () => {
    if (busy) return;
    const message = validatePengeluaran({ dana: form.dana, jumlah, jenis: form.jenis, ket: form.ket, uploading });
    if (message) return setError(message);
    if (!metodeSah(form.metode)) return setError(PESAN_METODE);
    setError('');
    setBusy(true);
    const kurang = await cekKasCukup(settings, tenantId, form.metode, jumlah);
    setBusy(false);
    if (kurang) return setError(kurang);
    setStep('review');
  };

  const save = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const saved = await onSave?.(payload);
      if (!saved) {
        setError('Pengeluaran gagal disimpan. Tidak ada yang tersimpan.');
        setStep('form');
        return;
      }
      setResult({ ...payload, fundName: fund?.nama || payload.dana, talangan, actorName: user?.nama || user?.name || '' });
      setStep('done');
    } finally {
      setBusy(false);
    }
  };

  const metodeLabel = m => (m === 'transfer' ? 'Transfer' : 'Cash');

  return (
    <div className="amp-page" data-sibuk={busy} role="dialog" aria-modal="true" aria-label="Dana keluar">
      <KembaliTutupForm
        key={step}
        onTutup={step === 'review' ? () => setStep('form') : onClose}
        terisi={step === 'form' && Boolean(jumlah || form.ket || form.bukti)}
      />
      {step === 'form' && (
        <>
          <header className="amp-bar">
            <button type="button" className="amp-icon" onClick={onClose} aria-label="Tutup">←</button>
            <div className="amp-title"><strong>Dana Keluar</strong><small>Hari ini, {fmtDate(today)}</small></div>
          </header>
          <div className="amp-scroll">
            <section className="amp-section apg-block">
              <label className="apg-head" htmlFor="apg-dana">Sumber dana</label>
              {fundList.length === 0 ? <div className="amp-empty">Tidak ada kas yang bersaldo.</div> : (
                <select id="apg-dana" className={`apg-select${form.dana ? '' : ' empty'}`} value={form.dana} onChange={e => setField('dana', e.target.value)}>
                  <option value="" disabled>Pilih sumber dana</option>
                  {fundList.map(f => <option key={f.id} value={f.id}>{f.nama} · {fmt(f.efektif)}</option>)}
                </select>
              )}
              {fund && (
                <div className="apg-saldo">
                  <span>Saldo tersedia</span>
                  <strong className={fund.efektif > 0 ? '' : 'zero'}>{fmt(fund.efektif)}</strong>
                </div>
              )}
            </section>

            <section className="amp-section apg-block">
              <label className="apg-head" htmlFor="apg-jumlah">Jumlah</label>
              <div className="apg-amount">
                <span>Rp</span>
                <input id="apg-jumlah" type="text" inputMode="numeric" placeholder="0" value={fmtInput(form.jumlah)}
                  onChange={e => setField('jumlah', String(parseNominal(e.target.value) || ''))} />
              </div>
              {talangan && <div className="amp-warn apg-gap">⚠️ {talangan}</div>}
            </section>

            <section className="amp-section apg-block">
              <div className="apg-head apg-head-row">
                <span>Jenis pengeluaran</span>
                <button type="button" className="apg-link" onClick={() => setKelola(true)}>Kelola jenis</button>
              </div>
              <div className="amp-chips">
                {[...types, { id: OTHER_EXPENSE_TYPE, nama: 'Lainnya' }].map(t => (
                  <button type="button" key={t.id} className={`amp-chip${form.jenis === t.id ? ' on' : ''}`} onClick={() => setField('jenis', t.id)}>{t.nama}</button>
                ))}
              </div>
              {anggaran && <div className={`${anggaran.lewat ? 'amp-warn' : 'amp-note'} apg-gap`}>{anggaran.lewat ? '⚠️ ' : ''}{anggaran.teks}</div>}
            </section>

            <section className="amp-section apg-block">
              <div className="apg-head">Dibayar lewat{!form.metode && ' (pilih dulu)'}</div>
              <div className="apg-segment" role="radiogroup" aria-label="Dibayar lewat">
                {METODE.map(m => (
                  <button type="button" role="radio" aria-checked={form.metode === m.id} key={m.id}
                    className={form.metode === m.id ? 'on' : ''} onClick={() => setField('metode', m.id)}>{m.nama}</button>
                ))}
              </div>
            </section>

            <section className="amp-section apg-block">
              <label className="apg-head" htmlFor="apg-ket">Keterangan {form.jenis === OTHER_EXPENSE_TYPE ? '(wajib)' : '(opsional)'}</label>
              <input id="apg-ket" className="amp-text apg-full" type="text" value={form.ket} maxLength={200}
                placeholder={form.jenis === OTHER_EXPENSE_TYPE ? 'Jelaskan tujuan pengeluaran' : 'Tambahkan rincian bila perlu'}
                onChange={e => setField('ket', e.target.value)} />
              <div className="apg-head apg-gap">Foto nota / bukti (opsional)</div>
              {form.bukti && <img className="apg-proof-img" src={resolveImageUrl(form.bukti, 'thumb')} alt="Bukti pengeluaran" />}
              <div className="apg-proof-actions">
                <label className={`apg-upload${uploading ? ' busy' : ''}`}>
                  {uploading ? 'Mengupload foto…' : form.bukti ? '🔄 Ganti foto' : '📷 Upload foto nota'}
                  <input type="file" accept="image/*" disabled={uploading} onChange={uploadProof} />
                </label>
                {form.bukti && !uploading && <button type="button" className="apg-link" onClick={() => setField('bukti', '')}>Hapus foto</button>}
              </div>
            </section>
          </div>
          <footer className="amp-footer">
            {error && <div className="amp-error">{error}</div>}
            <div className="amp-footer-row">
              <div className="amp-total"><small>Total keluar</small><strong className="apg-out">{fmt(jumlah)}</strong></div>
              <button type="button" className="amp-primary" onClick={goReview}>Periksa &amp; simpan</button>
            </div>
          </footer>
        </>
      )}

      {step === 'review' && (
        <>
          <header className="amp-bar">
            <button type="button" className="amp-icon" onClick={() => setStep('form')} aria-label="Kembali ke form" disabled={busy}>←</button>
            <div className="amp-title"><strong>Periksa pengeluaran</strong><small>{fmtDate(today)}</small></div>
          </header>
          <div className="amp-scroll">
            <div className="amp-receipt">
              <dl className="amp-receipt-meta">
                <div><dt>Sumber dana</dt><dd>{fund?.nama || form.dana}</dd></div>
                <div><dt>Jenis</dt><dd>{jenisNama}</dd></div>
                <div><dt>Metode</dt><dd>{metodeLabel(form.metode)}{form.bukti ? ' · ada bukti' : ''}</dd></div>
                <div><dt>Keterangan</dt><dd>{payload.ket || '-'}</dd></div>
                <div><dt>Tanggal</dt><dd>{fmtDate(today)}</dd></div>
              </dl>
              <div className="amp-summary-total"><span>Total keluar</span><strong className="apg-out">{fmt(jumlah)}</strong></div>
            </div>
            {talangan && <div className="amp-warn apg-gap">⚠️ {talangan}</div>}
            {anggaran?.lewat && <div className="amp-warn apg-gap">⚠️ {anggaran.teks}</div>}
            {form.bukti && <img className="apg-proof-img apg-gap" src={resolveImageUrl(form.bukti, 'thumb')} alt="Bukti pengeluaran" />}
          </div>
          <footer className="amp-footer">
            {error && <div className="amp-error">{error}</div>}
            <div className="amp-footer-row">
              <button type="button" className="amp-secondary" onClick={() => setStep('form')} disabled={busy}>Ubah</button>
              <button type="button" className="amp-primary" onClick={save} disabled={busy}>{busy ? 'Menyimpan…' : `Simpan ${fmt(jumlah)}`}</button>
            </div>
          </footer>
        </>
      )}

      {step === 'done' && result && (
        <>
          <header className="amp-bar"><div className="amp-title"><strong>Pengeluaran tersimpan</strong><small>{result.fundName}</small></div></header>
          <div className="amp-scroll amp-done">
            <div className="amp-done-check" aria-hidden="true">✓</div>
            <div className="amp-done-label">Pengeluaran berhasil dicatat</div>
            <div className="amp-done-total apg-out">−{fmt(result.jumlah)}</div>
            <p>Dari {result.fundName}, {metodeLabel(result.metode).toLowerCase()}, tanggal {fmtDate(result.tgl)}.</p>
            <div className="amp-receipt">
              <dl className="amp-receipt-meta">
                <div><dt>Jenis</dt><dd>{result.expense_category.name}</dd></div>
                <div><dt>Keterangan</dt><dd>{result.ket || '-'}</dd></div>
                {result.actorName && <div><dt>Dicatat oleh</dt><dd>{result.actorName}</dd></div>}
              </dl>
            </div>
            {result.talangan && <p className="amp-note">{result.talangan}</p>}
            <p className="amp-note">Saldo kas dan laporan sudah ikut diperbarui.</p>
          </div>
          <footer className="amp-footer">
            <div className="amp-footer-row">
              <button type="button" className="amp-secondary" onClick={onClose}>Selesai</button>
              <button type="button" className="amp-primary" onClick={() => { setForm(emptyForm()); setResult(null); setStep('form'); }}>Catat lagi</button>
            </div>
          </footer>
        </>
      )}

      {kelola && (
        <KelolaJenis
          types={types}
          contoh={contohJenis}
          onAdd={category => { onAddExpenseType?.(category); setField('jenis', category.id); }}
          onUpdate={onUpdateExpenseType}
          onDelete={category => { onDeleteExpenseType?.(category); if (form.jenis === category.id) setField('jenis', ''); }}
          onClose={() => setKelola(false)}
        />
      )}
    </div>
  );
}
