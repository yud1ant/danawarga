import { useMemo, useState } from 'react';
import { fmt, todayStr } from '../utils';
import CustomSelect from './CustomSelect';
import RupiahInput from './RupiahInput';

export default function PinjamanAwalForm({ wargaList = [], onSubmit, onClose }) {
  const [f, setF] = useState({
    warga_id: '',
    tanggal: todayStr(),
    tgl_lunas: '',
    jumlah: '',
    sudah_bayar: '',
    tanggal_bayar: todayStr(),
    tujuan: 'Pinjaman sebelum sistem',
    keterangan: 'Migrasi pinjaman awal sebelum memakai DANAWARGA',
  });

  const wargaOpts = useMemo(() => (wargaList || [])
    .filter(w => w.aktif !== false && (w.roles || ['warga']).includes('warga'))
    .map(w => ({ id: w.id, nama: w.nama })), [wargaList]);

  const jumlah = Number(f.jumlah) || 0;
  const sudahBayar = Number(f.sudah_bayar) || 0;
  const sisa = Math.max(0, jumlah - sudahBayar);
  const canSubmit = f.warga_id && jumlah > 0 && sudahBayar >= 0 && sudahBayar <= jumlah && f.tanggal;

  const submit = () => {
    if (!f.warga_id) return alert('Pilih warga peminjam');
    if (jumlah <= 0) return alert('Masukkan jumlah pinjaman awal');
    if (sudahBayar > jumlah) return alert('Angsuran yang sudah dibayar tidak boleh melebihi jumlah pinjaman');
    onSubmit?.({ ...f, jumlah, sudah_bayar: sudahBayar, sisa });
  };

  return (
    <div>
      <h2 style={{ fontSize: 16, fontWeight: 800, marginBottom: 6 }}>Input Pinjaman Awal</h2>
      <p style={{ fontSize: 12, color: '#64748b', lineHeight: 1.5, marginBottom: 16 }}>
        Untuk mencatat pinjaman yang sudah berjalan sebelum sistem. Angsuran lama dicatat sebagai histori awal dan tidak menambah kas.
      </p>

      <CustomSelect
        label="Warga Peminjam"
        placeholder="-- Pilih warga --"
        searchable
        searchPlaceholder="Cari nama warga..."
        options={wargaOpts}
        value={f.warga_id}
        onChange={val => setF(p => ({ ...p, warga_id: val }))}
      />

      <div className="field">
        <label className="lbl">Tanggal Pinjaman Awal</label>
        <input type="date" value={f.tanggal} onChange={e => setF(p => ({ ...p, tanggal: e.target.value }))} />
      </div>

      <div className="field">
        <label className="lbl">Jumlah Pinjaman Awal</label>
        <RupiahInput inputMode="numeric" value={f.jumlah} onChange={e => setF(p => ({ ...p, jumlah: e.target.value }))} placeholder="0" />
      </div>

      <div className="field">
        <label className="lbl">Total Angsuran Sebelum Sistem</label>
        <RupiahInput inputMode="numeric" value={f.sudah_bayar} onChange={e => setF(p => ({ ...p, sudah_bayar: e.target.value }))} placeholder="0" />
      </div>

      {sudahBayar > 0 && (
        <div className="field">
          <label className="lbl">Tanggal Catatan Angsuran Awal</label>
          <input type="date" value={f.tanggal_bayar} onChange={e => setF(p => ({ ...p, tanggal_bayar: e.target.value }))} />
        </div>
      )}

      <div className="field">
        <label className="lbl">Target Pelunasan (Opsional)</label>
        <input type="date" value={f.tgl_lunas} onChange={e => setF(p => ({ ...p, tgl_lunas: e.target.value }))} />
      </div>

      <div className="field">
        <label className="lbl">Tujuan / Label</label>
        <input type="text" value={f.tujuan} onChange={e => setF(p => ({ ...p, tujuan: e.target.value }))} />
      </div>

      <div className="field">
        <label className="lbl">Catatan</label>
        <textarea
          value={f.keterangan}
          onChange={e => setF(p => ({ ...p, keterangan: e.target.value }))}
          rows={3}
          style={{ width: '100%', padding: 12, borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 14, fontFamily: 'inherit', boxSizing: 'border-box' }}
        />
      </div>

      <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 14, padding: 12, marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 6 }}>
          <span>Total pinjaman</span><b>{fmt(jumlah)}</b>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 6 }}>
          <span>Sudah dibayar</span><b style={{ color: '#16a34a' }}>{fmt(sudahBayar)}</b>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, fontWeight: 900, borderTop: '1px solid #e2e8f0', paddingTop: 8 }}>
          <span>Sisa berjalan</span><span style={{ color: sisa > 0 ? '#dc2626' : '#16a34a' }}>{fmt(sisa)}</span>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <button className="btn-ghost" onClick={onClose}>Batal</button>
        <button className="btn-primary" disabled={!canSubmit} onClick={submit} style={{ opacity: canSubmit ? 1 : 0.5, cursor: canSubmit ? 'pointer' : 'not-allowed' }}>
          Simpan Pinjaman Awal
        </button>
      </div>
    </div>
  );
}
