import { PESAN_METODE, metodeAwal, metodeSah } from '../lib/kasTunai';
import { useState } from 'react';
import { todayStr } from '../utils';
import CustomSelect from './CustomSelect';
import { isFamilySavingsEnabled } from '../lib/familySavings';
import useAppStore from '../store/appStore';
import TransactionProofUpload from './TransactionProofUpload';
import RupiahInput from './RupiahInput';

export default function SimpananForm({ onSubmit, onClose, wargaList }) {
  const [f, setF] = useState({ warga_id: '', jumlah: '', ket: '', tgl: todayStr(), jenis_simpanan: 'reguler', metode: metodeAwal(useAppStore.getState().settings), bukti: '' });
  const [uploadingProof, setUploadingProof] = useState(false);
  const [ketCustom, setKetCustom] = useState(false);
  const familyGroups = useAppStore.getState().familyGroups || [];
  const familyOn = isFamilySavingsEnabled(useAppStore.getState().settings);
  const selectedFamilyGroup = familyGroups.find(fam => fam.admin_id === f.warga_id || fam.anggota.some(a => a.id === f.warga_id));
  const savingTypeOptions = [
    { id: 'reguler', nama: 'REGULER (Tabungan Pribadi)', ket: 'Simpanan Reguler' },
    ...(familyOn ? [{ id: 'keluarga', nama: 'KAS KELUARGA (Publik)', ket: 'Simpanan Keluarga' }] : []),
    ...((familyOn ? selectedFamilyGroup?.goals || [] : []).map(g => ({ id: g.id, nama: `KANTONG: ${g.nama.toUpperCase()}`, ket: `Simpanan Kantong ${g.nama}` })))
  ];

  const buildDefaultKet = () => {
    const typeLabel = savingTypeOptions.find(item => item.id === f.jenis_simpanan)?.ket || 'Simpanan';
    if (!f.metode) return typeLabel;
    const methodLabel = f.metode === 'transfer' ? 'Transfer' : 'Cash';
    return `${typeLabel} [${methodLabel}]`;
  };
  const ketValue = ketCustom ? f.ket : buildDefaultKet();

  const allPenabung = (wargaList || [])
    .filter(w => w.aktif !== false && w.status !== 'pending')
    .map(w => ({
      id: w.id,
      nama: w.nama,
      alamat: w.alamat
    }))
    .sort((a, b) => a.nama.localeCompare(b.nama));

  const submit = () => {
    if (uploadingProof) return alert('Tunggu upload bukti selesai');
    if (!f.warga_id) return alert('Pilih penabung');
    if (!f.jumlah || +f.jumlah <= 0) return alert('Masukkan jumlah');
    if (f.tgl < todayStr()) return alert('Tanggal simpanan tidak boleh mundur!');
    if (!metodeSah(f.metode)) return alert(PESAN_METODE);
    const ket = String(ketValue || '').trim();
    onSubmit({ ...f, ket: (!ket || ket === '-') ? buildDefaultKet() : ket, jumlah: +f.jumlah });
  };

  return (
    <div>
      <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16 }}>Input Simpanan</h2>
      
      <CustomSelect 
        label="Penabung"
        placeholder="-- Pilih penabung --"
        searchable={true}
        searchPlaceholder="Cari nama warga..."
        options={allPenabung}
        value={f.warga_id}
        onChange={val => setF(p => ({ ...p, warga_id: val }))}
      />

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
        label="Jenis Simpanan"
        options={savingTypeOptions}
        value={f.jenis_simpanan}
        onChange={val => setF(p => ({ ...p, jenis_simpanan: val }))}
      />

      <CustomSelect 
        label="Metode"
        options={[
          { id: 'cash', nama: '💵 CASH' },
          { id: 'transfer', nama: '🏦 TRANSFER' }
        ]}
        value={f.metode}
        onChange={val => setF(p => ({ ...p, metode: val }))}
      />

      <div className="field">
        <label className="lbl">Keterangan (opsional)</label>
        <input
          type="text"
          value={ketValue}
          onChange={e => {
            const next = e.target.value;
            setKetCustom(next.trim() !== '');
            setF(p => ({ ...p, ket: next }));
          }}
          placeholder="Catatan..."
        />
      </div>

      <TransactionProofUpload value={f.bukti} onChange={bukti => setF(p => ({ ...p, bukti }))} onUploadingChange={setUploadingProof} folder="danawarga/simpanan" />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 20 }}>
        <button className="btn-ghost" onClick={onClose}>Batal</button>
        {(() => {
          const hasWarga = f.warga_id !== '';
          const hasJumlah = f.jumlah && +f.jumlah > 0;
          const validDate = f.tgl >= todayStr();
          const canSubmit = hasWarga && hasJumlah && validDate && !uploadingProof;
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
