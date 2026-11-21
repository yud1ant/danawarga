import { useState } from 'react';
import useAppStore from '../store/appStore';
import { fmt, todayStr } from '../utils';
import CustomSelect from './CustomSelect';

export default function AdminArisanBayarForm({ arisans, wargaList, onSubmit, onClose }) {
  const [arisanId, setArisanId] = useState('');
  const [wargaId, setWargaId] = useState('');
  const [tgl, setTgl] = useState(todayStr());
  const [bulan, setBulan] = useState(todayStr().slice(0, 7));

  const selectedArisan = arisans.find(a => a.id === arisanId);
  const participants = selectedArisan ? (selectedArisan.participants || []).filter(p => p.status === 'ACCEPTED') : [];

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!arisanId) return alert('Pilih grup arisan');
    if (!wargaId) return alert('Pilih warga pembayar');
    
    onSubmit({
      arisan_id: arisanId,
      arisan_nama: selectedArisan.nama,
      warga_id: wargaId,
      jumlah: selectedArisan.nominal,
      bulan,
      tgl
    });
  };

  return (
    <div>
      <h2 style={{ fontSize: 16, fontWeight: 800, marginBottom: 4 }}>🎰 Catat Setoran Arisan</h2>
      <p style={{ fontSize: 12, color: '#64748b', marginBottom: 20 }}>Gunakan form ini untuk mencatat setoran arisan warga secara tunai.</p>
      
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <CustomSelect 
          label="Pilih Grup Arisan"
          placeholder="-- Pilih Grup --"
          options={arisans.map(a => ({ id: a.id, nama: `${a.nama.toUpperCase()} (${fmt(a.nominal)})` }))}
          value={arisanId}
          onChange={val => { setArisanId(val); setWargaId(''); }}
        />

        {arisanId && (
          <CustomSelect 
            label="Pilih Warga Pembayar"
            placeholder="-- Pilih Peserta --"
            searchable={true}
            searchPlaceholder="Cari nama peserta..."
            options={participants.map(p => {
              const w = wargaList.find(x => x.id === p.warga_id);
              return { id: p.warga_id, nama: w?.nama || 'Warga', sub: w?.hp };
            })}
            value={wargaId}
            onChange={val => setWargaId(val)}
          />
        )}

        <div className="field">
          <label className="lbl">Bulan Arisan</label>
          <input
            type="month"
            value={bulan}
            onChange={e => setBulan(e.target.value)}
          />
        </div>

        <div className="field">
          <label className="lbl">Tanggal Bayar</label>
          <input 
            type="date" 
            value={tgl} 
            onChange={e => setTgl(e.target.value)} 
          />
        </div>

        {selectedArisan && (
          <div className="card" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: 12, textAlign: 'center' }}>
            <div style={{ fontSize: 10, color: '#166534', fontWeight: 800 }}>NOMINAL SETORAN</div>
            <div style={{ fontSize: 18, fontWeight: 900, color: '#16a34a' }}>{fmt(selectedArisan.nominal)}</div>
          </div>
        )}

        <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
          <button type="button" className="btn-ghost" style={{ flex: 1 }} onClick={onClose}>Batal</button>
          {(() => {
            const canSubmit = arisanId && wargaId;
            return (
              <button 
                type="submit" 
                className="btn-primary" 
                style={{ 
                  flex: 2,
                  opacity: canSubmit ? 1 : 0.5,
                  cursor: canSubmit ? 'pointer' : 'not-allowed',
                  filter: canSubmit ? 'none' : 'grayscale(0.5)'
                }}
                disabled={!canSubmit}
              >
                Simpan Setoran
              </button>
            );
          })()}
        </div>
      </form>
    </div>
  );
}
