import { PESAN_METODE, metodeAwal, metodeSah } from '../lib/kasTunai';
import { useEffect, useMemo, useState } from 'react';
import { bungaJatuhTempo, ringkasBunga } from '../lib/bungaPinjaman';
import { fmt, fmtDate, fmtMonth, getEffectiveDawis, todayStr, getBulanAwalTagihan } from '../utils';
import IuranMonthPicker from './IuranMonthPicker';
import TransactionProofUpload from './TransactionProofUpload';
import {
  adminIuranMonths,
  buildAdminIuranItems,
  buildAdminMultiItems,
  buildDawisIuranRows,
  buildIuranPaidIndex,
  calcLoanAdminFee,
  countUnpaidIuranMonths,
  createAdminBatchId,
  filterWargaOptions,
  findWargaFamily,
  getNonWargaLabel,
  getPayableFamilyMembers,
  getWargaActiveLoans,
  parseNominal,
  pendingIuranMonths,
  sumItems,
  validateAdminMultiItems,
} from '../lib/adminMultiPayment';
import { postAdminMultiPayment } from '../lib/adminMultiPaymentRpc';
import { tanpaAplikasi } from '../lib/wargaTanpaAplikasi';
import './AdminMultiPaymentPage.css';
import KembaliTutupForm from './KembaliTutupForm';
import { TombolKirimBukti } from './BagikanBukti';
import { buatLinkBukti, teksBukti } from '../lib/linkBukti';
import { nomorWa } from '../lib/daftarWarga';
import { daftarKoordinator } from '../lib/fiturKomunitas';

const fmtInput = value => {
  const n = parseNominal(value);
  return n ? n.toLocaleString('id-ID') : '';
};

const JENIS_LABEL = {
  iuran: 'Iuran',
  simpanan: 'Tabungan',
  tabungan_keluarga: 'Kas keluarga',
  simpanan_goal: 'Kantong',
  angsuran: 'Angsuran',
  biaya_admin: 'Biaya admin',
  bunga: 'Bunga pinjaman',
  lain_lain: 'Lain-lain',
};

function MoneyInput({ value, onChange, disabled, ariaLabel }) {
  return (
    <input
      className="amp-money"
      type="text"
      inputMode="numeric"
      placeholder="0"
      aria-label={ariaLabel}
      disabled={disabled}
      value={fmtInput(value)}
      onChange={event => onChange(String(parseNominal(event.target.value) || ''))}
    />
  );
}

function Section({ title, subtotal, children, defaultOpen = true }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="amp-section">
      <button type="button" className="amp-section-head" aria-expanded={open} onClick={() => setOpen(v => !v)}>
        <span>{open ? '▾' : '▸'} {title}</span>
        <span className={subtotal > 0 ? 'amp-subtotal on' : 'amp-subtotal'}>{fmt(subtotal)}</span>
      </button>
      {open && <div className="amp-section-body">{children}</div>}
    </section>
  );
}

// Tampil di form dan sekali lagi sebelum disimpan, supaya tidak terlewat.
const PilihBayar = ({ value, onChange, disabled = false }) => (
  <div className="amp-bayar" role="group" aria-label="Dibayar lewat">
    <span>Dibayar lewat{!value && ' (pilih dulu)'}</span>
    {[['cash', 'Tunai'], ['transfer', 'Transfer']].map(([id, nama]) => (
      <button key={id} type="button" className={value === id ? 'amp-chip on' : 'amp-chip'} aria-pressed={value === id} disabled={disabled} onClick={() => onChange(id)}>{nama}</button>
    ))}
  </div>
);

export default function AdminMultiPaymentPage({
  tenantId, user, settings, wargaList = [], familyGroups = [], txns = [], loans = [], payments = [],
  transferReports = [], dawisCollections = [], arisans = [], onRefresh, onClose,
  mode = 'admin', onSaveDawis, initialWargaId = '',
}) {
  // mode 'dawis' = koordinator: hanya iuran, disimpan ke Kas Dawis (bukan SQL 17, saldo tidak berubah).
  const isDawis = mode === 'dawis';
  const spAktif = !isDawis && settings?.sp_aktif === true;
  // Dompet Lain-Lain selalu ada di setiap komunitas, jadi isiannya juga selalu ada.
  const llAktif = !isDawis;
  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const koordinatorList = daftarKoordinator(settings);
  const sebutanKoor = settings?.sebutan_koordinator || 'Koordinator';

  // Dibuka dari detail pinjaman: langsung ke form warga peminjam.
  const [step, setStep] = useState(initialWargaId ? 'form' : 'warga');
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState('kepala');
  const [dawis, setDawis] = useState('');
  const [tunggakanOnly, setTunggakanOnly] = useState(false);
  const [wargaId, setWargaId] = useState(initialWargaId || '');

  const emptyForm = () => ({ date: todayStr(), method: metodeAwal(settings), selection: {}, savings: {}, familySavings: '', loanPayments: {}, other: { nominal: '', keterangan: '', donasi: false }, proof: '' });
  const [form, setForm] = useState(emptyForm);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [batch, setBatch] = useState({ sig: '', id: '' });
  const [result, setResult] = useState(null);

  // Selama halaman ini terbuka, halaman aplikasi di belakang tidak ikut ter-scroll.
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const previous = [html.style.overflow, body.style.overflow, body.style.overscrollBehavior];
    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    body.style.overscrollBehavior = 'none';
    return () => {
      [html.style.overflow, body.style.overflow, body.style.overscrollBehavior] = previous;
    };
  }, []);
  // Link bukti publik (SQL 49), disiapkan setelah setoran tersimpan. null = masih disiapkan.
  // Gagal dibuat tidak apa-apa: teks bukti tetap bisa dikirim tanpa link.
  const [linkBukti, setLinkBukti] = useState({ batchId: '', url: '' });
  const linkSiap = !result?.batchId || linkBukti.batchId === result.batchId;
  const teksHasil = result ? teksBukti({
    nama: result.warga?.nama, tanggal: result.date, metode: result.method, total: result.total,
    baris: result.items.map(item => ({
      label: `${item.label}${item.jenis === 'iuran' ? ` (${item.meta.bulan.map(fmtMonth).join(', ')})` : ''}`,
      jumlah: item.nominal,
    })),
    kode: result.batchId ? String(result.batchId).slice(0, 12) : '',
    url: linkSiap ? linkBukti.url : '',
  }) : '';

  const months = useMemo(() => adminIuranMonths(getBulanAwalTagihan(settings, wargaList), now), [settings, wargaList]); // eslint-disable-line react-hooks/exhaustive-deps
  const paidIndex = useMemo(() => buildIuranPaidIndex(txns), [txns]);
  const pendingIndex = useMemo(() => pendingIuranMonths({ transferReports, dawisCollections }), [transferReports, dawisCollections]);
  const iuranArgs = { settings, wargaList, familyGroups, arisans, months, paidIndex, pendingIndex };

  // ── Langkah 1: daftar warga ──
  const wargaOptions = useMemo(
    () => filterWargaOptions({ wargaList, familyGroups, query, scope, dawis }),
    [wargaList, familyGroups, query, scope, dawis],
  );
  const wargaRows = useMemo(() => wargaOptions.map(w => {
    const unpaid = countUnpaidIuranMonths({ ...iuranArgs, warga: w }, currentMonth);
    const lateLoan = !isDawis && (loans || []).some(l => l.warga_id === w.id && l.status === 'TERLAMBAT' && Number(l.sisa || 0) > 0);
    const dawisId = getEffectiveDawis(w, familyGroups, wargaList);
    const dawisNama = koordinatorList.find(k => k.id === dawisId)?.nama || '';
    return { warga: w, unpaid, lateLoan, dawisNama };
  }).filter(row => !tunggakanOnly || row.unpaid > 0 || row.lateLoan), [wargaOptions, tunggakanOnly, paidIndex, pendingIndex, loans, months]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Langkah 2: form warga terpilih ──
  const warga = wargaList.find(w => w.id === wargaId) || null;
  const family = warga ? findWargaFamily(warga, familyGroups) : null;
  const members = warga ? getPayableFamilyMembers(warga, familyGroups, wargaList) : [];
  const iuranItems = useMemo(
    () => (warga ? buildAdminIuranItems({ ...iuranArgs, warga }) : []),
    [warga, paidIndex, pendingIndex, months, settings, familyGroups, arisans], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const activeLoans = wargaId && spAktif ? getWargaActiveLoans(wargaId, loans, transferReports, txns) : [];
  const loanFees = Object.fromEntries(activeLoans.map(l => [l.id, calcLoanAdminFee(l, { settings, payments, txns })]));
  const savingTargets = warga && spAktif ? [warga, ...members] : [];
  const goals = spAktif ? (family?.goals || []) : [];

  const items = buildAdminMultiItems({
    iuranItems,
    selection: form.selection,
    savings: form.savings,
    savingTargets,
    goals,
    familySavings: spAktif && family ? form.familySavings : '',
    loans: activeLoans,
    loanPayments: form.loanPayments,
    loanFees,
    other: llAktif ? form.other : {},
  });
  const total = sumItems(items);
  const subtotal = jenisList => sumItems(items.filter(item => jenisList.includes(item.jenis)));

  // ID setoran ikut berubah bila isi berubah; kirim ulang isi yang sama = ID sama (anti dobel).
  const signature = JSON.stringify([wargaId, form.date, form.method, form.proof, items]);

  const pickWarga = id => {
    setWargaId(id);
    setError('');
    setForm(emptyForm());
    setResult(null);
    setStep('form');
  };
  // Setiap perubahan isi form menghapus pesan error lama.
  const setField = (key, value) => { setError(''); setForm(prev => ({ ...prev, [key]: value })); };
  const setNested = (key, id, value) => { setError(''); setForm(prev => ({ ...prev, [key]: { ...prev[key], [id]: value } })); };

  const goReview = () => {
    if (uploadingProof) return setError('Tunggu upload bukti selesai.');
    if (!metodeSah(form.method)) return setError(PESAN_METODE);
    const check = validateAdminMultiItems(items, { wargaId, date: form.date, method: form.method });
    if (!check.valid) return setError(check.errors[0]);
    setError('');
    setStep('review');
  };

  const save = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    if (isDawis) {
      const rows = buildDawisIuranRows(items, { wargaId, date: form.date, method: form.method, proof: form.proof, monthLabel: fmtMonth });
      const saved = onSaveDawis ? onSaveDawis(rows) : { success: false, msg: 'Penyimpanan Kas Dawis belum tersambung.' };
      setBusy(false);
      if (!saved?.success) {
        setError(`${saved?.msg || 'Gagal menyimpan ke Kas Dawis.'} Tidak ada yang tersimpan.`);
        setStep('form');
        return;
      }
      setResult({ data: { success: true }, items, total, warga, date: form.date, method: form.method, batchId: '', hasProof: !!form.proof, actorName: user?.nama || user?.name || '' });
      setStep('done');
      return;
    }
    const batchId = batch.sig === signature && batch.id ? batch.id : createAdminBatchId();
    if (batch.id !== batchId) setBatch({ sig: signature, id: batchId });
    try {
      const data = await postAdminMultiPayment({
        tenantId,
        batchId,
        wargaId,
        date: form.date,
        method: form.method,
        items,
        proof: form.proof,
        actor: {
          id: user?.account_id || user?.warga_id || user?.id || '',
          nama: user?.nama || user?.name || '',
          roles: user?.roles || [],
        },
      });
      setResult({ data, items, total, warga, date: form.date, method: form.method, batchId, hasProof: !!form.proof, actorName: user?.nama || user?.name || '' });
      setStep('done');
      buatLinkBukti({ tenantId, sumber: 'AMP', ref: batchId, wargaId, coba: 2 }).then(link => setLinkBukti({ batchId, url: link.url }));
      try { await onRefresh?.(); } catch (refreshError) { console.warn('[Setoran gabungan] Muat ulang gagal', refreshError); }
    } catch (saveError) {
      const message = String(saveError?.message || 'Setoran gagal disimpan.');
      const missingRpc = /post_admin_multi_payment|function .* does not exist|Could not find the function/i.test(message);
      setError(missingRpc
        ? 'Fitur setoran gabungan belum aktif di database (SQL 17 belum dijalankan). Tidak ada yang tersimpan.'
        : `${message} Tidak ada yang tersimpan.`);
      setStep('form');
      try { await onRefresh?.(); } catch { /* data tetap dari cache */ }
    } finally {
      setBusy(false);
    }
  };

  const nonWargaLabel = getNonWargaLabel(warga);
  const familyLabel = warga ? [
    nonWargaLabel,
    nonWargaLabel ? '' : family ? (family.admin_id === warga.id ? 'Kepala keluarga' : 'Anggota keluarga') : 'Tanpa keluarga',
    members.length ? `${members.length} anggota ikut` : '',
  ].filter(Boolean).join(' · ') : '';

  return (
    <div className="amp-page" data-sibuk={busy} role="dialog" aria-modal="true" aria-label={isDawis ? "Iuran warga ke Kas Dawis" : "Catat pembayaran warga"}>
      <KembaliTutupForm
        key={step}
        onTutup={step === 'form' ? () => setStep('warga') : step === 'review' ? () => setStep('form') : onClose}
        terisi={step === 'form' && (items.length > 0 || Boolean(form.proof))}
      />
      {/* ── Langkah 1: pilih warga ── */}
      {step === 'warga' && (
        <>
          <header className="amp-bar">
            <button type="button" className="amp-icon" onClick={onClose} aria-label="Tutup">←</button>
            <div className="amp-title"><strong>{isDawis ? 'Iuran ke Kas Dawis' : 'Catat pembayaran warga'}</strong><small>Pilih warga</small></div>
          </header>
          <div className="amp-filters">
            <input className="amp-search" type="search" autoFocus value={query} onChange={e => setQuery(e.target.value)} placeholder="Cari nama, no. rumah, atau HP" />
            <div className="amp-chips">
              <button type="button" className={scope === 'kepala' ? 'amp-chip on' : 'amp-chip'} onClick={() => setScope('kepala')}>Kepala keluarga</button>
              <button type="button" className={scope === 'semua' ? 'amp-chip on' : 'amp-chip'} onClick={() => setScope('semua')}>Semua warga</button>
              <button type="button" className={tunggakanOnly ? 'amp-chip on' : 'amp-chip'} onClick={() => setTunggakanOnly(v => !v)}>Ada tunggakan</button>
            </div>
            {!isDawis && koordinatorList.length > 0 && (
              <label className="amp-dawis">{sebutanKoor}
                <select value={dawis} onChange={e => setDawis(e.target.value)}>
                  <option value="">Semua</option>
                  {koordinatorList.map(k => <option key={k.id} value={k.id}>{k.nama}</option>)}
                  <option value="none">Tanpa {sebutanKoor.toLowerCase()}</option>
                </select>
              </label>
            )}
          </div>
          <div className="amp-list">
            {wargaRows.length === 0 && <div className="amp-empty">Tidak ada warga yang cocok.</div>}
            {wargaRows.map(({ warga: w, unpaid, lateLoan, dawisNama }) => (
              <button type="button" key={w.id} className="amp-warga" onClick={() => pickWarga(w.id)}>
                <span className="amp-warga-main">
                  <strong>{w.nama}</strong>
                  <small>{[dawisNama, w.no_rumah ? `No. ${w.no_rumah}` : '', tanpaAplikasi(w) ? '' : w.hp].filter(Boolean).join(' · ') || '-'}</small>
                </span>
                <span className="amp-warga-tags">
                  {getNonWargaLabel(w)
                    ? <span className="amp-tag info">{getNonWargaLabel(w)}</span>
                    : unpaid > 0 ? <span className="amp-tag late">{unpaid} bln belum</span> : <span className="amp-tag ok">Iuran lunas</span>}
                  {lateLoan && <span className="amp-tag late">Angsuran telat</span>}
                </span>
              </button>
            ))}
          </div>
        </>
      )}

      {/* ── Langkah 2: form setoran ── */}
      {step === 'form' && warga && (
        <>
          <header className="amp-bar">
            <button type="button" className="amp-icon" onClick={() => setStep('warga')} aria-label="Kembali ke daftar warga">←</button>
            <div className="amp-title"><strong>{warga.nama}</strong><small>{familyLabel}</small></div>
            <button type="button" className="amp-chip" onClick={() => setStep('warga')}>Ganti</button>
          </header>
          <div className="amp-scroll">
            <div className="amp-meta">
              <input type="date" value={form.date} max={todayStr()} onChange={e => setField('date', e.target.value)} aria-label="Tanggal setoran" />
            </div>
            <PilihBayar value={form.method} onChange={method => setField('method', method)} />

            {!nonWargaLabel && <Section title="Iuran" subtotal={subtotal(['iuran'])}>
              {iuranItems.length === 0
                ? <div className="amp-empty">Tidak ada iuran aktif untuk warga ini.</div>
                : <IuranMonthPicker key={wargaId} items={iuranItems} months={months} selection={form.selection} onChange={updater => setError('') || setForm(prev => ({ ...prev, selection: typeof updater === 'function' ? updater(prev.selection) : updater }))} />}
            </Section>}

            {spAktif && (
              <Section title="Tabungan" subtotal={subtotal(['simpanan', 'tabungan_keluarga', 'simpanan_goal'])} defaultOpen={!!nonWargaLabel}>
                {savingTargets.map(target => (
                  <div className="amp-line" key={target.id}>
                    <span>Tabungan pribadi<small>{target.nama}</small></span>
                    <MoneyInput value={form.savings[target.id]} onChange={v => setNested('savings', target.id, v)} ariaLabel={`Tabungan ${target.nama}`} />
                  </div>
                ))}
                {family && (
                  <div className="amp-line">
                    <span>Kas keluarga<small>Tabungan bersama keluarga</small></span>
                    <MoneyInput value={form.familySavings} onChange={v => setField('familySavings', v)} ariaLabel="Kas keluarga" />
                  </div>
                )}
                {goals.map(goal => (
                  <div className="amp-line" key={goal.id}>
                    <span>Kantong: {goal.nama}{goal.target ? <small>Target {fmt(goal.target)}</small> : null}</span>
                    <MoneyInput value={form.savings[goal.id]} onChange={v => setNested('savings', goal.id, v)} ariaLabel={`Kantong ${goal.nama}`} />
                  </div>
                ))}
              </Section>
            )}

            {activeLoans.length > 0 && (
              <Section title="Angsuran" subtotal={subtotal(['angsuran', 'biaya_admin', 'bunga'])}>
                {activeLoans.map(loan => {
                  const sisa = Number(loan.sisa) || 0;
                  const n = loan.jenis_pelunasan === 'angsur' ? Math.max(1, Number(loan.jumlah_cicilan) || 1) : 1;
                  const cicilan = Math.min(sisa, Math.ceil((Number(loan.jumlah) || sisa) / n));
                  const nominal = Math.min(parseNominal(form.loanPayments[loan.id]), sisa);
                  const fee = loanFees[loan.id] || 0;
                  const bunga = nominal > 0 ? bungaJatuhTempo(loan, nominal) : 0;
                  const bungaInfo = ringkasBunga(loan);
                  return (
                    <div className="amp-loan" key={loan.id}>
                      <div className="amp-loan-head">
                        <strong>{loan.tujuan || 'Pinjaman'}</strong>
                        <span className={loan.status === 'TERLAMBAT' ? 'amp-tag late' : 'amp-tag ok'}>{loan.status === 'TERLAMBAT' ? 'Telat' : 'Aktif'}</span>
                      </div>
                      <small>Sisa {fmt(sisa)}{n > 1 ? ` · cicilan ${fmt(cicilan)}` : ''}{bungaInfo ? ` · bunga ${bungaInfo.persen}%/bln, sisa bunga ${fmt(bungaInfo.sisa)}` : ''}</small>
                      {loan.pendingTransfer ? (
                        <div className="amp-warn">Ada pembayaran transfer pinjaman ini yang menunggu verifikasi. Proses laporan itu dulu.</div>
                      ) : (
                        <>
                          <div className="amp-loan-actions">
                            {n > 1 && cicilan < sisa && <button type="button" className={nominal === cicilan ? 'amp-chip on' : 'amp-chip'} onClick={() => setNested('loanPayments', loan.id, String(cicilan))}>Cicilan</button>}
                            <button type="button" className={nominal === sisa ? 'amp-chip on' : 'amp-chip'} onClick={() => setNested('loanPayments', loan.id, String(sisa))}>Lunasi</button>
                            <MoneyInput value={form.loanPayments[loan.id]} onChange={v => setNested('loanPayments', loan.id, v)} ariaLabel={`Angsuran ${loan.tujuan || 'pinjaman'}`} />
                          </div>
                          {parseNominal(form.loanPayments[loan.id]) > sisa && <div className="amp-warn">Nominal dibatasi sisa pinjaman {fmt(sisa)}.</div>}
                          {bunga > 0 && <div className="amp-note">+ Bunga {fmt(bunga)} otomatis ikut{nominal >= sisa ? ' (sisa bunga dilunasi)' : ''}.</div>}
                          {nominal >= sisa && fee > 0 && <div className="amp-note">+ Biaya admin pelunasan {fmt(fee)} otomatis ikut.</div>}
                        </>
                      )}
                    </div>
                  );
                })}
              </Section>
            )}

            {llAktif && (
              <Section title="Sumbangan / lain-lain" subtotal={subtotal(['lain_lain'])} defaultOpen={false}>
                <div className="amp-line">
                  <input className="amp-text" type="text" value={form.other.keterangan} placeholder="Keterangan, misal sumbangan 17an" onChange={e => setNested('other', 'keterangan', e.target.value)} />
                  <MoneyInput value={form.other.nominal} onChange={v => setNested('other', 'nominal', v)} ariaLabel="Nominal lain-lain" />
                </div>
                <label className="amp-check"><input type="checkbox" checked={form.other.donasi} onChange={e => setNested('other', 'donasi', e.target.checked)} /> Tandai sebagai donasi (uangnya masuk Dana Lain-Lain)</label>
              </Section>
            )}

            <div className="amp-proof">
              <TransactionProofUpload value={form.proof} onChange={v => setField('proof', v)} onUploadingChange={setUploadingProof} folder="danawarga/setoran" />
            </div>
          </div>
          <footer className="amp-footer">
            {error && <div className="amp-error">{error}</div>}
            <div className="amp-footer-row">
              <div className="amp-total"><small>{items.length} item</small><strong>{fmt(total)}</strong></div>
              <button type="button" className="amp-primary" onClick={goReview}>Periksa &amp; simpan</button>
            </div>
          </footer>
        </>
      )}

      {/* ── Langkah 3: ringkasan ── */}
      {step === 'review' && warga && (
        <>
          <header className="amp-bar">
            <button type="button" className="amp-icon" onClick={() => setStep('form')} aria-label="Kembali ke form" disabled={busy}>←</button>
            <div className="amp-title"><strong>Periksa setoran</strong><small>{warga.nama}</small></div>
          </header>
          <div className="amp-scroll">
            <div className="amp-summary-meta">
              <span>{fmtDate(form.date)}</span>{form.proof && <span>Ada bukti</span>}
            </div>
            <PilihBayar value={form.method} onChange={method => setField('method', method)} disabled={busy} />
            {items.map((item, index) => (
              <div className="amp-summary-row" key={index}>
                <span><small>{JENIS_LABEL[item.jenis]}</small>{item.label}{item.jenis === 'iuran' && <small>{item.meta.bulan.length} bulan: {item.meta.bulan.map(fmtMonth).join(', ')}</small>}</span>
                <strong>{fmt(item.nominal)}</strong>
              </div>
            ))}
            <div className="amp-summary-total"><span>Total diterima</span><strong>{fmt(total)}</strong></div>
            <p className="amp-note">{isDawis ? 'Masuk Kas Dawis dulu. Saldo kas baru berubah setelah Kas Dawis disetor ke bendahara.' : 'Semua item disimpan sekaligus. Kalau satu gagal, tidak ada yang tersimpan.'}</p>
          </div>
          <footer className="amp-footer">
            {error && <div className="amp-error">{error}</div>}
            <div className="amp-footer-row">
              <button type="button" className="amp-secondary" onClick={() => setStep('form')} disabled={busy}>Ubah</button>
              <button type="button" className="amp-primary" onClick={save} disabled={busy}>{busy ? 'Menyimpan…' : `Simpan ${fmt(total)}`}</button>
            </div>
          </footer>
        </>
      )}

      {/* ── Selesai ── */}
      {step === 'done' && result && (
        <>
          <header className="amp-bar"><div className="amp-title"><strong>Setoran tersimpan</strong><small>{result.warga?.nama}</small></div></header>
          <div className="amp-scroll amp-done">
            <div className="amp-done-check" aria-hidden="true">✓</div>
            <div className="amp-done-label">{result.data?.duplicate ? 'Sudah tercatat sebelumnya' : isDawis ? 'Masuk Kas Dawis' : 'Setoran berhasil dicatat'}</div>
            <div className="amp-done-total">{fmt(result.total)}</div>
            <p>{result.data?.duplicate ? 'Setoran ini sudah tersimpan sebelumnya, tidak dicatat dua kali.' : `${result.items.length} item dicatat ${result.method === 'transfer' ? 'via transfer' : 'tunai'} tanggal ${fmtDate(result.date)}.`}</p>

            <div className="amp-receipt">
              <div className="amp-receipt-head">Bukti setoran</div>
              <dl className="amp-receipt-meta">
                <div><dt>Warga</dt><dd>{result.warga?.nama || '-'}</dd></div>
                <div><dt>Tanggal</dt><dd>{fmtDate(result.date)}</dd></div>
                <div><dt>Metode</dt><dd>{result.method === 'transfer' ? 'Transfer' : 'Tunai'}{result.hasProof ? ' · ada bukti' : ''}</dd></div>
                {result.actorName && <div><dt>Dicatat oleh</dt><dd>{result.actorName}</dd></div>}
                {result.batchId && <div><dt>Kode</dt><dd className="amp-receipt-code">{String(result.batchId).slice(0, 12)}</dd></div>}
              </dl>
              {result.items.map((item, index) => (
                <div className="amp-summary-row" key={index}>
                  <span><small>{JENIS_LABEL[item.jenis]}</small>{item.label}{item.jenis === 'iuran' && <small>{item.meta.bulan.map(fmtMonth).join(', ')}</small>}</span>
                  <strong>{fmt(item.nominal)}</strong>
                </div>
              ))}
              <div className="amp-summary-total"><span>Total diterima</span><strong>{fmt(result.total)}</strong></div>
            </div>

            <div className="amp-kirim">
              {linkSiap
                ? <TombolKirimBukti key={result.batchId || 'dawis'} teks={teksHasil} nomor={nomorWa(result.warga)} />
                : <div className="amp-kirim-tunggu" role="status">Menyiapkan link bukti…</div>}
            </div>
            <p className="amp-note">{isDawis ? 'Tercatat di Kas Dawis. Setorkan ke bendahara supaya masuk saldo kas.' : 'Saldo kas dan laporan sudah ikut diperbarui.'}</p>
          </div>
          <footer className="amp-footer">
            <div className="amp-footer-row">
              <button type="button" className="amp-secondary" onClick={onClose}>Selesai</button>
              <button type="button" className="amp-primary" onClick={() => { setWargaId(''); setForm(emptyForm()); setResult(null); setStep('warga'); }}>Setoran warga lain</button>
            </div>
          </footer>
        </>
      )}
    </div>
  );
}
