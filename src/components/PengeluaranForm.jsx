import useAppStore from '../store/appStore';
import { PESAN_METODE, cekKasCukup, metodeAwal, metodeSah } from '../lib/kasTunai';
import { useMemo, useState } from 'react';
import { fmt, todayStr, resolveImageUrl } from '../utils';
import { uploadImage } from '../lib/mediaUpload';
import CustomSelect from './CustomSelect';
import RupiahInput from './RupiahInput';
import KembaliTutupForm from './KembaliTutupForm';

const OTHER_EXPENSE_TYPE = '__LAINNYA__';
const ADD_EXPENSE_TYPE = '__TAMBAH__';
const PAYMENT_METHOD_OPTIONS = [
  { id: 'cash', nama: 'Cash' },
  { id: 'transfer', nama: 'Transfer' },
];

const normalizeExpenseTypeId = (name = '') => (
  String(name).trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '')
);

export default function PengeluaranForm({
  onSubmit,
  onClose,
  onAddExpenseType,
  onUpdateExpenseType,
  onDeleteExpenseType,
  expenseTypes = [],
  funds,
  fin,
  txns = [],
}) {
  const [memeriksa, setMemeriksa] = useState(false);
  const [f, setF] = useState({ dana: '', jumlah: '', jenis_pengeluaran: '', metode: metodeAwal(useAppStore.getState().settings), ket: '', tgl: todayStr(), bukti: '' });
  const [showAddType, setShowAddType] = useState(false);
  const [newTypeName, setNewTypeName] = useState('');
  const [editingTypeId, setEditingTypeId] = useState('');
  const [uploadingProof, setUploadingProof] = useState(false);
  const getEffectiveBalance = (fund = {}) => {
    const saldo = Number(fund?.saldo || 0);
    const piutang = Number(fin?.piutangByFund?.[fund?.id] || 0);
    return Math.max(0, saldo - piutang);
  };

  // Build dana options from funds list (includes Arisan, etc, EXCLUDES SP)
  const danaOpts = (funds || [])
    .filter(fund => fund.id !== 'SP' && !fund.is_arisan)
    .sort((a, b) => getEffectiveBalance(b) - getEffectiveBalance(a))
    .map(fund => ({
      id: fund.id,
      nama: fund.nama.toUpperCase(),
      sub: fund.saldo !== undefined ? `Saldo efektif: ${fmt(getEffectiveBalance(fund))}` : ''
    }));

  const [confirming, setConfirming] = useState(false);
  const [bailoutInfo, setBailoutInfo] = useState('');
  const { expenseTypeOptions, manageableExpenseTypes } = useMemo(() => {
    const savedTypes = new Map();
    const hiddenTypes = new Set();
    (expenseTypes || []).forEach(category => {
      const id = String(category?.id || '').trim();
      const name = String(category?.nama || category?.name || '').trim();
      if (!id || id === 'LAINNYA') return;
      if (category?.aktif === false) {
        hiddenTypes.add(id);
        return;
      }
      if (name && !savedTypes.has(id)) savedTypes.set(id, name);
    });
    (txns || []).forEach(txn => {
      if (txn?.jenis_txn !== 'PENGELUARAN') return;
      const category = txn?.metadata?.expense_category;
      const id = String(category?.id || '').trim();
      const name = String(category?.name || '').trim();
      if (id && id !== 'LAINNYA' && name && !hiddenTypes.has(id) && !savedTypes.has(id)) savedTypes.set(id, name);
    });
    const manageable = Array.from(savedTypes, ([id, nama]) => ({ id, nama }));
    return {
      manageableExpenseTypes: manageable,
      expenseTypeOptions: [
        ...manageable,
        { id: OTHER_EXPENSE_TYPE, nama: 'Lainnya' },
        { id: ADD_EXPENSE_TYPE, nama: '+ Kelola Jenis Pengeluaran' },
      ],
    };
  }, [expenseTypes, txns]);

  const selectedSavedType = expenseTypeOptions.find(option => option.id === f.jenis_pengeluaran);
  const isOtherExpense = f.jenis_pengeluaran === OTHER_EXPENSE_TYPE;
  const expenseTypeName = selectedSavedType?.nama || '';

  const openAddType = () => {
    setNewTypeName('');
    setEditingTypeId('');
    setShowAddType(true);
  };

  const editExpenseType = (category) => {
    setEditingTypeId(category.id);
    setNewTypeName(category.nama);
  };

  const deleteExpenseType = (category) => {
    if (!window.confirm(`Hapus jenis pengeluaran "${category.nama}" dari daftar pilihan?`)) return;
    onDeleteExpenseType?.(category);
    if (f.jenis_pengeluaran === category.id) {
      setF(previous => ({ ...previous, jenis_pengeluaran: '' }));
    }
    if (editingTypeId === category.id) {
      setEditingTypeId('');
      setNewTypeName('');
    }
  };

  const saveNewType = () => {
    const name = newTypeName.trim();
    const id = normalizeExpenseTypeId(name);
    if (!name || !id) return alert('Masukkan nama jenis pengeluaran yang valid');
    const duplicate = manageableExpenseTypes.some(option => option.id === id && option.id !== editingTypeId);
    if (id === 'LAINNYA' || duplicate) {
      return alert('Jenis pengeluaran tersebut sudah ada. Pilih dari daftar.');
    }

    if (editingTypeId) {
      onUpdateExpenseType?.({ id: editingTypeId, nama: name, aktif: true });
      setF(previous => ({
        ...previous,
        jenis_pengeluaran: previous.jenis_pengeluaran === editingTypeId ? editingTypeId : previous.jenis_pengeluaran,
      }));
    } else {
      onAddExpenseType?.({ id, nama: name, aktif: true });
      setF(previous => ({ ...previous, jenis_pengeluaran: id }));
    }
    setEditingTypeId('');
    setNewTypeName('');
  };

  const submit = async () => {
    if (memeriksa) return;
    if (uploadingProof) return alert('Tunggu upload bukti selesai');
    if (!f.dana) return alert('Pilih sumber dana');
    if (!f.jumlah || +f.jumlah <= 0) return alert('Masukkan jumlah');
    if (!f.jenis_pengeluaran) return alert('Pilih jenis pengeluaran');
    if (!metodeSah(f.metode)) return alert(PESAN_METODE);
    if (isOtherExpense && !f.ket.trim()) return alert('Keterangan wajib diisi untuk jenis Lainnya');
    if (f.tgl < todayStr()) return alert('Tanggal pengeluaran tidak boleh mundur!');

    setMemeriksa(true);
    const { settings, activeCommunityId } = useAppStore.getState();
    const kurang = await cekKasCukup(settings, activeCommunityId, f.metode, +f.jumlah);
    setMemeriksa(false);
    if (kurang) return alert(kurang);

    const targetFund = (funds || []).find(x => x.id === f.dana);
    const targetName = targetFund?.nama || f.dana;
    const currentBalance = getEffectiveBalance(targetFund);
    const amount = +f.jumlah;

    if (!confirming && amount > currentBalance) {
      const shortfall = amount - currentBalance;
      // Filter out SP and Arisan
      const otherFunds = (funds || [])
        .filter(x => x.id !== f.dana && x.id !== 'SP' && !x.is_arisan)
        .sort((a, b) => getEffectiveBalance(b) - getEffectiveBalance(a));
      const bailoutFund = otherFunds[0];
      
      const info = (bailoutFund && getEffectiveBalance(bailoutFund) > 0)
        ? `Saldo ${targetName} tidak cukup! Kekurangan ${fmt(shortfall)} akan ditalangi otomatis oleh Dana ${bailoutFund.nama}.`
        : `Saldo ${targetName} tidak cukup! Saldo akan menjadi MINUS.`;
      
      setBailoutInfo(info);
      setConfirming(true);
      return;
    }

    const categoryName = isOtherExpense ? 'Lainnya' : expenseTypeName;
    const categoryId = isOtherExpense ? 'LAINNYA' : normalizeExpenseTypeId(categoryName);
    const description = isOtherExpense
      ? f.ket.trim()
      : [categoryName, f.ket.trim()].filter(Boolean).join(' - ');
    onSubmit({
      dana: f.dana,
      jumlah: amount,
      ket: description,
      tgl: f.tgl,
      bukti: f.bukti,
      metode: f.metode,
      expense_category: { id: categoryId, name: categoryName },
    });
  };

  if (confirming) {
    return (
      <div style={{ padding: '10px 0', textAlign: 'center' }}>
        <div style={{ fontSize: 40, marginBottom: 16 }}>⚠️</div>
        <h2 style={{ fontSize: 16, fontWeight: 800, marginBottom: 8, color: '#e11d48' }}>Konfirmasi Talangan</h2>
        <p style={{ fontSize: 13, color: '#64748b', lineHeight: 1.5, marginBottom: 24 }}>{bailoutInfo}</p>
        <div className="g2">
          <button className="btn-ghost" onClick={() => setConfirming(false)}>Batal</button>
          <button className="btn-primary" onClick={submit}>Ya, Lanjutkan</button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16 }}>Input Pengeluaran</h2>
      
      <CustomSelect 
        label="Sumber Dana"
        placeholder="-- Pilih dana --"
        options={danaOpts}
        value={f.dana}
        onChange={val => { setF(p => ({ ...p, dana: val })); setConfirming(false); }}
      />

      {f.dana && (
        <div style={{ background: '#eff6ff', padding: '10px 14px', borderRadius: 12, border: '1px solid #dbeafe', marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 11, fontWeight: 800, color: '#1e40af', textTransform: 'uppercase' }}>💰 Saldo Tersedia</span>
          <span style={{ fontSize: 15, fontWeight: 900, color: '#1e40af' }}>{fmt(getEffectiveBalance((funds || []).find(x => x.id === f.dana)))}</span>
        </div>
      )}

      <div className="field">
        <label className="lbl">Tanggal</label>
        <input 
          type="date" 
          value={f.tgl} 
          min={todayStr()}
          max={todayStr()}
          onChange={e => setF(p => ({ ...p, tgl: e.target.value }))} 
        />
      </div>
      <div className="field">
        <label className="lbl">Jumlah (Rp)</label>
        <RupiahInput inputMode="numeric" value={f.jumlah} onChange={e => setF(p => ({ ...p, jumlah: e.target.value }))} placeholder="0" />
      </div>

      <CustomSelect
        label="Jenis Pengeluaran"
        placeholder="-- Pilih jenis pengeluaran --"
        options={expenseTypeOptions}
        value={f.jenis_pengeluaran}
        onChange={val => {
          if (val === ADD_EXPENSE_TYPE) {
            openAddType();
            return;
          }
          setF(previous => ({ ...previous, jenis_pengeluaran: val }));
        }}
      />

      <CustomSelect
        label="Metode"
        options={PAYMENT_METHOD_OPTIONS}
        value={f.metode}
        onChange={val => setF(previous => ({ ...previous, metode: val }))}
      />

      <div className="field">
        <label className="lbl">Keterangan {isOtherExpense ? '' : '(opsional)'}</label>
        <input
          type="text"
          value={f.ket}
          onChange={e => setF(p => ({ ...p, ket: e.target.value }))}
          placeholder={isOtherExpense ? 'Jelaskan tujuan pengeluaran...' : 'Tambahkan rincian bila diperlukan...'}
        />
      </div>
      <div className="field">
        <label className="lbl">Bukti / Dokumentasi (opsional)</label>
        {f.bukti && <img src={resolveImageUrl(f.bukti, 'thumb')} style={{ width: '100%', maxHeight: 160, objectFit: 'cover', borderRadius: 8, marginBottom: 8 }} alt="bukti" />}
        <label style={{ display: 'block', border: '2px dashed #e2e8f0', borderRadius: 8, padding: '12px', textAlign: 'center', cursor: 'pointer', fontSize: 13, color: '#64748b' }}>
          {f.bukti ? '🔄 Ganti foto' : '📷 Upload foto bukti / nota'}
          <input type="file" accept="image/*" style={{ display: 'none' }} onChange={async (e) => {
            const file = e.target.files[0]; if (!file) return;
            setUploadingProof(true);
            try {
              const media = await uploadImage(file, { folder: 'danawarga/pengeluaran', maxW: 1000, maxH: 1000 });
              setF(p => ({ ...p, bukti: media }));
            } catch { alert('Gagal mengupload bukti'); }
            finally { setUploadingProof(false); }
          }} />
        </label>
        {f.bukti && <button onClick={() => setF(p => ({ ...p, bukti: '' }))} style={{ fontSize: 11, color: '#94a3b8', background: 'none', border: 'none', cursor: 'pointer', marginTop: 4 }}>Hapus foto</button>}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 20 }}>
        <button className="btn-ghost" onClick={onClose}>Batal</button>
        {(() => {
          const hasDana = f.dana !== '';
          const hasJumlah = f.jumlah && +f.jumlah > 0;
          const hasExpenseType = f.jenis_pengeluaran !== '';
          const hasRequiredDescription = !isOtherExpense || f.ket.trim() !== '';
          const validDate = f.tgl >= todayStr();
          const canSubmit = hasDana && hasJumlah && hasExpenseType && hasRequiredDescription && validDate && !uploadingProof;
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

      {showAddType && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1300, background: 'rgba(15,23,42,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <KembaliTutupForm onTutup={() => setShowAddType(false)} />
          <div role="dialog" aria-modal="true" aria-labelledby="expense-type-title" style={{ width: '100%', maxWidth: 380, maxHeight: 'calc(100dvh - 40px)', overflowY: 'auto', background: '#fff', borderRadius: 16, padding: 20, boxShadow: '0 24px 60px rgba(15,23,42,0.25)' }}>
            <h3 id="expense-type-title" style={{ margin: '0 0 6px', fontSize: 16, fontWeight: 900, color: '#0f172a' }}>Kelola Jenis Pengeluaran</h3>
            <div style={{ marginBottom: 16, fontSize: 11, color: '#64748b' }}>Daftar ini tersedia untuk pengeluaran berikutnya.</div>

            {manageableExpenseTypes.length > 0 && (
              <div style={{ marginBottom: 18, border: '1px solid #e2e8f0', borderRadius: 8, overflow: 'hidden' }}>
                {manageableExpenseTypes.map((category, index) => (
                  <div key={category.id} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto auto', gap: 6, alignItems: 'center', padding: '10px 12px', borderTop: index ? '1px solid #e2e8f0' : 'none' }}>
                    <span style={{ minWidth: 0, fontSize: 12, fontWeight: 700, color: '#334155', overflowWrap: 'anywhere' }}>{category.nama}</span>
                    <button type="button" onClick={() => editExpenseType(category)} style={{ border: 0, background: 'transparent', color: '#2563eb', fontSize: 11, fontWeight: 800, cursor: 'pointer', padding: '6px' }}>Edit</button>
                    <button type="button" onClick={() => deleteExpenseType(category)} style={{ border: 0, background: 'transparent', color: '#e11d48', fontSize: 11, fontWeight: 800, cursor: 'pointer', padding: '6px' }}>Hapus</button>
                  </div>
                ))}
              </div>
            )}

            <div className="field">
              <label className="lbl">{editingTypeId ? 'Ubah Nama Jenis Pengeluaran' : 'Nama Jenis Pengeluaran Baru'}</label>
              <input
                autoFocus
                type="text"
                value={newTypeName}
                onChange={event => setNewTypeName(event.target.value)}
                onKeyDown={event => { if (event.key === 'Enter') saveNewType(); }}
                placeholder="Contoh: Iuran Rutin RW"
              />
            </div>
            <div className="g2">
              <button type="button" className="btn-ghost" onClick={() => {
                if (editingTypeId) {
                  setEditingTypeId('');
                  setNewTypeName('');
                } else {
                  setShowAddType(false);
                }
              }}>{editingTypeId ? 'Batal Edit' : 'Tutup'}</button>
              <button type="button" className="btn-primary" disabled={!newTypeName.trim()} onClick={saveNewType}>{editingTypeId ? 'Simpan Perubahan' : 'Tambah Jenis'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
