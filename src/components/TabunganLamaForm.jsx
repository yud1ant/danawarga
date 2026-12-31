import { useMemo, useState } from 'react';
import { fmt, fmtDateLong } from '../utils';
import CustomSelect from './CustomSelect';
import RupiahInput from './RupiahInput';

// Saldo tabungan terakhir di buku lama, satu warga satu kali.
export default function TabunganLamaForm({ wargaList = [], txns = [], nolAwal = [], tanggal, onSubmit, onClose }) {
  const [warga, setWarga] = useState('');
  const [jumlah, setJumlah] = useState('');
  const [error, setError] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const [nol, setNol] = useState(nolAwal); // diisi 0: tidak punya tabungan, tidak ada transaksi yang dicatat
  const sudah = useMemo(() => new Map((txns || []).filter(t => t?.metadata?.buku_lama && t.jenis_txn === 'SIMPANAN').map(t => [t.warga_id, Number(t.jumlah) || 0])), [txns]);
  const opsi = useMemo(() => (wargaList || [])
    .filter(w => w.aktif !== false && !['pending', 'pending_join'].includes(w.status))
    .map(w => ({ id: w.id, nama: sudah.has(w.id) ? `✓ ${w.nama} · ${fmt(sudah.get(w.id))}` : nol.includes(w.id) ? `✓ ${w.nama} · tidak punya` : w.nama }))
    .sort((a, b) => a.nama.localeCompare(b.nama)), [wargaList, sudah, nol]);

  const simpan = async () => {
    if (sibuk) return;
    if (!warga) return setError('Pilih warga');
    if (sudah.has(warga)) return setError('Tabungan lama warga ini sudah dicatat');
    if (jumlah === '' || !(Number(jumlah) >= 0)) return setError('Isi saldo tabungannya. Isi 0 kalau tidak punya.');
    setSibuk(true);
    setError('');
    const h = await onSubmit({ warga_id: warga, jumlah: Number(jumlah) });
    setSibuk(false);
    if (!h?.ok) return setError(h?.pesan || 'Belum tersimpan. Periksa sinyal lalu tekan simpan lagi.');
    setNol(l => (Number(jumlah) === 0 ? [...new Set([...l, warga])] : l.filter(x => x !== warga)));
    setWarga('');
    setJumlah('');
  };
  const ganti = (set, v) => { set(v); setError(''); };

  return (
    <div data-sibuk={sibuk}>
      <h2 style={{ fontSize: 17, fontWeight: 800, marginBottom: 4 }}>Tabungan dari buku lama</h2>
      <p style={{ fontSize: 13, color: '#64748b', lineHeight: 1.5, marginBottom: 14 }}>
        Isi saldo terakhir tiap warga di buku, per {fmtDateLong(tanggal)}. Sudah dicatat: {sudah.size} warga.
      </p>
      <CustomSelect label="Penabung" placeholder="-- Pilih warga --" searchable searchPlaceholder="Cari nama warga..." options={opsi} value={warga} onChange={v => ganti(setWarga, v)} />
      <div className="field">
        <label className="lbl" htmlFor="tl-jumlah">Saldo tabungan</label>
        <RupiahInput id="tl-jumlah" inputMode="numeric" value={jumlah} onChange={e => ganti(setJumlah, e.target.value)} placeholder="Isi 0 kalau tidak punya" />
      </div>
      {error && <div role="alert" style={{ fontSize: 13, color: '#dc2626', marginBottom: 10 }}>{error}</div>}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <button type="button" className="btn-ghost" onClick={onClose} disabled={sibuk}>Selesai</button>
        <button type="button" className="btn-primary" disabled={sibuk} onClick={simpan}>{sibuk ? 'Menyimpan...' : 'Simpan'}</button>
      </div>
    </div>
  );
}
