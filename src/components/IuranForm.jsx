import { PESAN_METODE, metodeAwal, metodeSah } from '../lib/kasTunai';
import { useState, useRef, useEffect, useMemo } from 'react';
import { fmt, fmtMonth, genMonthsForYear, todayStr, resolveIuranNominal, isIuranActiveForWarga, getIuranStartMonth, getEffectiveDawis, getArisanParticipantDue, getArisanParticipantSlots, getSinomanFamilyAllocations, getBulanAwalTagihan, getTunggakanLama } from '../utils';
import CustomSelect from './CustomSelect';
import TransactionProofUpload from './TransactionProofUpload';
import RupiahInput from './RupiahInput';
import { daftarKoordinator } from '../lib/fiturKomunitas';

export default function IuranForm({ onSubmit, onSubmitMany, onClose, settings, wargaList, txns, transferReports = [], familyGroups = [], dawisCollections = [], arisans = [], requestConfirmSave }) {
  const now = new Date();
  const curMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const gunakan_dawis = daftarKoordinator(settings).length > 0;
  const sebutanKoor = settings?.sebutan_koordinator || 'Koordinator';
  const ji = useMemo(() => settings?.jenis_iuran || [], [settings?.jenis_iuran]);
  const arisanByFund = useMemo(() => {
    const map = new Map();
    (arisans || []).forEach(a => {
      const fundId = a.fund_id || (a.id ? `FUND-${a.id}` : '');
      if (fundId) map.set(fundId, a);
    });
    return map;
  }, [arisans]);
  const thisYear = now.getFullYear();
  const [paymentYear, setPaymentYear] = useState(() => (Number(String(settings?.iuran_mulai || '').slice(0, 4)) > thisYear ? thisYear + 1 : thisYear));
  const [f, setF] = useState({ dawis: '', warga_id: '', tgl: todayStr(), metode: metodeAwal(settings) });
  const months = useMemo(
    () => genMonthsForYear(getBulanAwalTagihan(settings, [wargaList.find(w => w.id === f.warga_id)]), paymentYear),
    [settings, wargaList, f.warga_id, paymentYear]
  );
  const [bukti, setBukti] = useState('');
  const [uploadingProof, setUploadingProof] = useState(false);
  const [wargaFilter, setWargaFilter] = useState('kepala');
  const [selectedMonthValues, setSelectedMonths] = useState([]);
  const [checkedIuran, setCheckedIuran] = useState({});
  const prevWargaRef = useRef('');

  const isKepalaOrStandalone = (warga) => {
    const family = (familyGroups || []).find(fm =>
      (fm.anggota || []).some(a => a.id === warga.id && a.status === 'active')
    );
    return !family || family.admin_id === warga.id;
  };

  const wilayahWarga = (f.dawis === 'none'
    ? wargaList.filter(w => !getEffectiveDawis(w, familyGroups, wargaList) && w.aktif !== false)
    : f.dawis
    ? wargaList.filter(w => getEffectiveDawis(w, familyGroups, wargaList) === f.dawis && w.aktif !== false)
    : wargaList.filter(w => w.aktif !== false && (w.roles || ['warga']).includes('warga')));

  const filteredWarga = (wargaFilter === 'kepala'
    ? wilayahWarga.filter(isKepalaOrStandalone)
    : wilayahWarga)
    .map(w => ({ id: w.id, nama: w.nama, dawis: getEffectiveDawis(w, familyGroups, wargaList) }));

  const koordinatorOpts = [
    { id: '', nama: '-- SEMUA --' },
    ...daftarKoordinator(settings).map(k => ({ id: k.id, nama: k.nama })),
    { id: 'none', nama: `TANPA ${sebutanKoor.toUpperCase()}` }
  ];

  const selectedWarga = wargaList.find(w => w.id === f.warga_id);
  const activeIuranTypes = useMemo(() => {
    if (!selectedWarga) return [];

    return ji.map(j => {
      const linkedArisan = arisanByFund.get(j.fund_id) || (j.arisan_id ? (arisans || []).find(a => a.id === j.arisan_id) : null);
      if (linkedArisan?.status === 'CLOSED') return null;
      const arisanNominal = linkedArisan ? getArisanParticipantDue(linkedArisan, selectedWarga.id) : 0;
      const arisanParticipant = linkedArisan
        ? (linkedArisan.participants || []).find(p => p.warga_id === selectedWarga.id && p.status === 'ACCEPTED')
        : null;
      const arisanSlots = arisanParticipant ? getArisanParticipantSlots(arisanParticipant) : 0;
      const arisanNominalPerSlot = Number(linkedArisan?.nominal || 0);
      const arisanBillingStart = linkedArisan?.round_started_at ? String(linkedArisan.round_started_at).slice(0, 7) : '';
      const isArisanParticipant = !linkedArisan || arisanNominal > 0;
      const sinomanAlloc = getSinomanFamilyAllocations(selectedWarga, j, familyGroups, wargaList, settings);
      const isSinomanPerMember = !!(sinomanAlloc && sinomanAlloc.memberCount > 0);
      const baseNominal = linkedArisan ? arisanNominal : resolveIuranNominal(selectedWarga, j);
      const nominal = isSinomanPerMember ? sinomanAlloc.totalNominal : baseNominal;
      const wajib = linkedArisan ? isArisanParticipant
        : (isSinomanPerMember ? true : isIuranActiveForWarga(selectedWarga, j, familyGroups));
      return {
        id: j.fund_id, jenis_id: j.id, nama: j.nama, warna: j.warna,
        nominal,
        wajib: wajib && nominal > 0,
        sinomanAlloc: isSinomanPerMember ? sinomanAlloc : null,
        isSinomanPerMember,
        arisan: linkedArisan ? {
          arisan_id: linkedArisan.id,
          arisan_nama: linkedArisan.nama,
          round_no: Number(linkedArisan.current_round || 1),
          fund_id: linkedArisan.fund_id || `FUND-${linkedArisan.id}`,
          jenis_iuran_id: linkedArisan.jenis_iuran_id || j.id,
          slots: arisanSlots,
          nominal_per_slot: arisanNominalPerSlot,
          billing_start_month: arisanBillingStart,
        } : null,
      };
    }).filter(it => it && it.wajib && it.nominal > 0);
  }, [selectedWarga, ji, familyGroups, arisanByFund, arisans, wargaList, settings]);

  const paidMonthsByFund = useMemo(() => {
    const map = new Map();
    if (!f.warga_id) return map;
    activeIuranTypes.forEach(it => {
      const paid = new Set();
      if (it.arisan) {
        const paidByMonth = {};
        (txns || [])
          .filter(t => t.jenis_txn === 'IURAN' && t.dana === it.id && t.warga_id === f.warga_id && t.bulan)
          .forEach(t => { paidByMonth[t.bulan] = (paidByMonth[t.bulan] || 0) + (Number(t.jumlah) || 0); });
        Object.entries(paidByMonth).forEach(([bulan, total]) => {
          if (total >= it.nominal) paid.add(bulan);
        });
      } else {
        (txns || [])
          .filter(t => t.jenis_txn === 'IURAN' && t.dana === it.id && t.warga_id === f.warga_id && t.bulan)
          .forEach(t => paid.add(t.bulan));
      }
      (dawisCollections || [])
        .filter(batch => ['draft', 'submitted', 'accepted'].includes(String(batch.status || '').toLowerCase()))
        .forEach(batch => (batch.items || []).forEach(item => {
          if (item.warga_id === f.warga_id && item.dana === it.id && item.bulan) paid.add(item.bulan);
        }));
    (transferReports || [])
      .filter(report => String(report.status || '').trim().toUpperCase().replace(/\s+/g, '_') === 'MENUNGGU_KONFIRMASI')
      .forEach(report => (report.items || []).forEach(item => {
        const targetWargaId = item.meta?.target_warga_id || report.warga_id;
        const fundId = item.meta?.dana || item.meta?.fund_id;
          const bulanList = Array.isArray(item.meta?.bulan) ? item.meta.bulan : (item.meta?.bulan ? [item.meta.bulan] : []);
          if (item.jenis === 'iuran' && targetWargaId === f.warga_id && fundId === it.id) {
            bulanList.filter(Boolean).forEach(bulan => paid.add(bulan));
          }
        }));
      map.set(it.id, paid);
    });
    return map;
  }, [activeIuranTypes, txns, dawisCollections, transferReports, f.warga_id]);

  const payableMonths = useMemo(() => {
    if (!f.warga_id) return months;
    // Bulan sebelum mulai komunitas hanya yang memang tunggakan buku lama.
    const lama = new Set(activeIuranTypes.flatMap(it => (it.arisan ? [] : getTunggakanLama(selectedWarga, { id: it.jenis_id }))));
    return months.filter(m => (m >= (settings?.iuran_mulai || '2025-01') || lama.has(m)) && activeIuranTypes.some(it => !paidMonthsByFund.get(it.id)?.has(m)));
  }, [f.warga_id, selectedWarga, settings, months, activeIuranTypes, paidMonthsByFund]);

  const selectedMonths = useMemo(
    () => selectedMonthValues.filter(m => payableMonths.includes(m)),
    [selectedMonthValues, payableMonths]
  );

  useEffect(() => {
    if (!f.warga_id) return;
    setSelectedMonths(prev => {
      const valid = prev.filter(m => payableMonths.includes(m));
      if (valid.length === prev.length && valid.every((m, i) => m === prev[i])) return prev;
      if (valid.length > 0) return valid;
      if (paymentYear === thisYear && payableMonths.includes(curMonth)) return [curMonth];
      const firstMonth = `${paymentYear}-01`;
      if (payableMonths.includes(firstMonth)) return [firstMonth];
      return payableMonths.length ? [payableMonths[0]] : [];
    });
  }, [f.warga_id, payableMonths, curMonth, paymentYear, thisYear]);

  const iuranMatrix = useMemo(() => {
    if (!selectedWarga) return [];
    return activeIuranTypes.map(it => {
      const paid = paidMonthsByFund.get(it.id) || new Set();
      // Arisan mengikuti putaran; iuran biasa mulai dari bulan mulai warga.
      const startMonth = it.arisan?.billing_start_month || getIuranStartMonth(selectedWarga, settings, { id: it.jenis_id });
      const unpaidMonths = selectedMonths.filter(m => !paid.has(m) && (!startMonth || m >= startMonth || (!it.arisan && getTunggakanLama(selectedWarga, { id: it.jenis_id }).includes(m))));
      return { ...it, paid, unpaidMonths };
    }).filter(it => it.unpaidMonths.length > 0);
  }, [selectedWarga, activeIuranTypes, paidMonthsByFund, selectedMonths, settings]);

  useEffect(() => {
    if (f.warga_id !== prevWargaRef.current) {
      prevWargaRef.current = f.warga_id;
      const init = {};
      iuranMatrix.forEach(it => { init[it.id] = { checked: true, nominal: it.nominal }; });
      setCheckedIuran(init);
    }
  }, [f.warga_id, iuranMatrix]);

  useEffect(() => {
    if (!f.warga_id) return;
    setCheckedIuran(prev => {
      let changed = false;
      const next = { ...prev };
      iuranMatrix.forEach(it => {
        if (!next[it.id]) {
          next[it.id] = { checked: true, nominal: it.nominal };
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [f.warga_id, iuranMatrix]);

  const toggleMonth = m => setSelectedMonths(p => {
    const validMonths = p.filter(x => payableMonths.includes(x));
    return validMonths.includes(m) ? validMonths.filter(x => x !== m) : [...validMonths, m].sort();
  });
  const total = iuranMatrix.reduce((s, it) => {
    if (!checkedIuran[it.id]?.checked) return s;
    return s + (checkedIuran[it.id]?.nominal || it.nominal) * it.unpaidMonths.length;
  }, 0);

  const submit = () => {
    if (uploadingProof) return alert('Tunggu upload bukti selesai');
    if (!f.warga_id) return alert('Pilih warga');
    if (selectedMonths.length === 0) return alert('Pilih minimal satu bulan');
    const toSubmit = iuranMatrix.filter(it => checkedIuran[it.id]?.checked && it.unpaidMonths.length > 0);
    if (toSubmit.length === 0) return alert('Tidak ada iuran yang perlu dibayar');
    if (!metodeSah(f.metode)) return alert(PESAN_METODE);
    const save = () => {
      const rows = [];
      toSubmit.forEach(it => {
        const nom = checkedIuran[it.id]?.nominal || it.nominal;
        const sinomanMeta = it.sinomanAlloc ? {
          sinoman_linked: true,
          family_iuran: true,
          allocations: it.sinomanAlloc.allocations.map(a => ({
            warga_id: a.warga_id,
            nama: a.nama,
            no_anggota_sinoman: a.no_anggota_sinoman,
            nomor_anggota_sinoman: a.no_anggota_sinoman,
            amount: a.amount,
            bulan: '',
          })),
        } : null;
        it.unpaidMonths.forEach(bulan => {
          const rowSinomanMeta = sinomanMeta ? {
            ...sinomanMeta,
            allocations: sinomanMeta.allocations.map(a => ({ ...a, bulan })),
          } : null;
          rows.push({
            dana: it.id,
            jenis_iuran_id: it.jenis_id,
            jumlah: nom,
            ket: 'Iuran ' + it.nama + (it.arisan?.slots > 1 ? ` - ${it.arisan.slots} slot` : '') + ' ' + fmtMonth(bulan),
            tgl: f.tgl,
            warga_id: f.warga_id,
            bulan,
            bukti,
            metode: f.metode,
            arisan_id: it.arisan?.arisan_id || null,
            arisan_nama: it.arisan?.arisan_nama || '',
            round_no: it.arisan?.round_no || null,
            metadata: rowSinomanMeta || (it.arisan ? { arisan: it.arisan } : null),
          });
        });
      });
      if (onSubmitMany) {
        onSubmitMany(rows);
      } else {
        rows.forEach(row => onSubmit(row));
      }
      onClose();
    };
    if (requestConfirmSave) return requestConfirmSave(save);
    save();
  };

  return (
    <div>
      <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16 }}>Input Iuran</h2>

      {gunakan_dawis && (
        <CustomSelect 
          label={sebutanKoor}
          options={koordinatorOpts}
          value={f.dawis}
          onChange={val => setF(p => ({ ...p, dawis: val, warga_id: '' }))}
        />
      )}

      <div className="field">
        <label className="lbl">Filter Warga</label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          {[
            { id: 'kepala', label: 'Kepala Keluarga' },
            { id: 'semua', label: 'Semua Warga' },
          ].map(opt => {
            const active = wargaFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setWargaFilter(opt.id);
                  setF(p => ({ ...p, warga_id: '' }));
                  setSelectedMonths([]);
                  setCheckedIuran({});
                }}
                style={{
                  border: `1.5px solid ${active ? '#dc2626' : '#e2e8f0'}`,
                  background: active ? '#fef2f2' : '#fff',
                  color: active ? '#dc2626' : '#475569',
                  borderRadius: 12,
                  padding: '10px 8px',
                  fontSize: 12,
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <CustomSelect 
        label="Warga"
        placeholder="-- Pilih warga --"
        searchable={true}
        searchPlaceholder="Cari nama warga..."
        dropdownMaxHeight="min(440px, 54vh)"
        options={filteredWarga}
        value={f.warga_id}
        onChange={val => { setF(p => ({ ...p, warga_id: val })); if (paymentYear < thisYear) setPaymentYear(thisYear); setSelectedMonths([]); setCheckedIuran({}); }}
      />

      {f.warga_id && (
        <div className="field">
          <CustomSelect
            label="Tahun Iuran"
            options={[...new Set([...activeIuranTypes.flatMap(it => (it.arisan ? [] : getTunggakanLama(selectedWarga, { id: it.jenis_id }))).map(m => Number(m.slice(0, 4))), thisYear, thisYear + 1])].sort().map(year => ({ id: year, nama: String(year) }))}
            value={paymentYear}
            onChange={value => {
              setPaymentYear(Number(value));
              setSelectedMonths([]);
              setCheckedIuran({});
            }}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <label className="lbl" style={{ margin: 0 }}>Pilih Bulan ({selectedMonths.length} dipilih)</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn-sm" style={{ background: '#eff6ff', color: '#1d4ed8', padding: '3px 10px' }} onClick={() => setSelectedMonths([...payableMonths])}>Semua</button>
              <button className="btn-sm btn-ghost" style={{ padding: '3px 10px' }} onClick={() => setSelectedMonths([])}>Reset</button>
            </div>
          </div>
          {payableMonths.length === 0 ? (
            <div className="alert-s" style={{ fontSize: 12 }}>✓ Semua iuran sudah lunas.</div>
          ) : (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4, maxHeight: 180, overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: 8, padding: 8 }}>
            {payableMonths.map(m => {
              const checked = selectedMonths.includes(m);
              return (
                <div key={m} onClick={() => toggleMonth(m)} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '5px 8px', borderRadius: 6, cursor: 'pointer', background: checked ? '#eff6ff' : 'transparent', border: checked ? '1px solid #bfdbfe' : '1px solid transparent' }}>
                  <div style={{ width: 14, height: 14, borderRadius: 3, border: checked ? 'none' : '1px solid #cbd5e1', background: checked ? '#2563eb' : '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    {checked && <span style={{ color: '#fff', fontSize: 10, lineHeight: 1 }}>✓</span>}
                  </div>
                  <span style={{ fontSize: 12, color: checked ? '#1d4ed8' : '#374151', fontWeight: checked ? 600 : 400 }}>{fmtMonth(m)}</span>
                </div>
              );
            })}
          </div>
          )}
        </div>
      )}

      {f.warga_id && selectedMonths.length > 0 && (
        <div className="field">
          <label className="lbl">Iuran yang Perlu Dibayar</label>
          {iuranMatrix.length === 0
            ? <div className="alert-s" style={{ fontSize: 12 }}>✓ Semua iuran sudah lunas untuk bulan yang dipilih</div>
            : <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, overflow: 'hidden' }}>
              {iuranMatrix.map((it, i) => {
                const ck = checkedIuran[it.id] || { checked: true, nominal: it.nominal };
                const alloc = it.sinomanAlloc;
                return (
                  <div key={it.id} style={{ padding: '10px 12px', borderBottom: i < iuranMatrix.length - 1 ? '1px solid #f1f5f9' : 'none', background: ck.checked ? '#f8faff' : '#fafafa' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: ck.checked ? 6 : 0 }}>
                      <input 
                        type="checkbox" 
                        checked={ck.checked} 
                        onChange={() => setCheckedIuran(p => ({ ...p, [it.id]: { ...ck, checked: !ck.checked } }))} 
                      />
                      <div style={{ flex: 1, cursor: 'pointer' }} onClick={() => setCheckedIuran(p => ({ ...p, [it.id]: { ...ck, checked: !ck.checked } }))}>
                        <span style={{ fontSize: 13, fontWeight: 600, color: ck.checked ? '#1e293b' : '#94a3b8' }}>{it.nama}</span>
                        {alloc && <span style={{ fontSize: 10, fontWeight: 700, color: '#dc2626', marginLeft: 6 }}>SINOMAN · {alloc.memberCount} anggota</span>}
                        <span style={{ fontSize: 11, color: '#64748b', marginLeft: 8 }}>{it.unpaidMonths.length} bulan belum bayar</span>
                      </div>
                      <span style={{ fontSize: 12, fontWeight: 700, color: ck.checked ? '#1d4ed8' : '#94a3b8' }}>{fmt((ck.nominal || it.nominal) * it.unpaidMonths.length)}</span>
                    </div>
                    {ck.checked && (
                      <div style={{ paddingLeft: 40 }}>
                        {alloc ? (
                          <div style={{ fontSize: 11, lineHeight: 1.6, marginBottom: 4 }}>
                            <div style={{ color: '#dc2626', fontWeight: 800, marginBottom: 2 }}>
                              {alloc.allocations.map((a, idx) => (
                                <span key={a.warga_id}>
                                  {idx > 0 && ' · '}
                                  {a.nama} ({a.no_anggota_sinoman})
                                </span>
                              ))}
                            </div>
                            <span style={{ color: '#64748b' }}>
                              {fmt(alloc.perMemberNominal)}/anggota × {alloc.memberCount} = {fmt(alloc.totalNominal)}/bulan
                              · Nominal dikunci otomatis
                            </span>
                          </div>
                        ) : (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span style={{ fontSize: 11, color: '#64748b' }}>Nominal/bulan:</span>
                            <RupiahInput inputMode="numeric" value={ck.nominal || it.nominal}
                              onChange={e => setCheckedIuran(p => ({ ...p, [it.id]: { ...ck, nominal: +e.target.value } }))}
                              style={{ width: 100, padding: '3px 8px', fontSize: 12, border: '1px solid #e2e8f0', borderRadius: 6 }} />
                          </div>
                        )}
                        <div style={{ marginTop: 4 }}>
                          <span style={{ fontSize: 11, color: '#64748b' }}>{it.unpaidMonths.map(m => fmtMonth(m)).join(', ')}</span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          }
        </div>
      )}

      {f.warga_id && selectedMonths.length > 0 && iuranMatrix.length > 0 && (
        <>
          <div className="field">
            <label className="lbl">Tanggal Bayar</label>
            <input 
              type="date" 
              value={f.tgl} 
              min={todayStr()}
              max={todayStr()}
              onChange={e => setF(p => ({ ...p, tgl: e.target.value }))} 
            />
          </div>
          <CustomSelect
            label="Metode"
            options={[{ id: 'cash', nama: 'Cash' }, { id: 'transfer', nama: 'Transfer' }]}
            value={f.metode}
            onChange={metode => setF(p => ({ ...p, metode }))}
          />
        </>
      )}

      {total > 0 && <div className="alert-i" style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>Total: {fmt(total)}</div>}

      {total > 0 && <TransactionProofUpload value={bukti} onChange={setBukti} onUploadingChange={setUploadingProof} folder="danawarga/iuran" />}

      <div
        className="iuran-form-actions"
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 12,
          marginTop: 20,
        }}
      >
        <button className="btn-ghost" onClick={onClose}>Batal</button>
        {(() => {
          const canSubmit = f.warga_id && selectedMonths.length > 0 && iuranMatrix.filter(it => checkedIuran[it.id]?.checked).length > 0 && !uploadingProof;
          return (
            <button 
              className="btn-primary" 
              onClick={submit} 
              disabled={!canSubmit}
              style={{ 
                opacity: canSubmit ? 1 : 0.5, 
                cursor: canSubmit ? 'pointer' : 'not-allowed',
                filter: canSubmit ? 'none' : 'grayscale(0.5)'
              }}
            >
              {uploadingProof ? 'Tunggu Upload Selesai' : 'Simpan'}
            </button>
          );
        })()}
      </div>
    </div>
  );
}
