import RupiahInput from '../RupiahInput';
import { fmt } from '../../utils';
import { sisaUang } from '../../lib/pindahBuku';

// Uang sejumlah total dibagi dua: tunai di tangan dan di bank. Mengisi satu otomatis mengisi yang lain.
export default function TempatUang({ total, nilai, onChange, idAwalan = 'tempat' }) {
  const isi = (key, lain, v) => onChange(v === '' ? { tunai: '', bank: '' } : { [key]: v, [lain]: sisaUang(total, v) });
  const lebih = Number(nilai.tunai || 0) + Number(nilai.bank || 0) > total;
  const kolom = (key, lain, label) => (
    <div style={{ flex: '1 1 120px', minWidth: 0 }}>
      <label htmlFor={`${idAwalan}-${key}`} style={{ display: 'block', fontSize: 13, fontWeight: 700, color: '#334155', marginBottom: 4 }}>{label}</label>
      <RupiahInput id={`${idAwalan}-${key}`} value={nilai[key]} placeholder="0" onChange={e => isi(key, lain, e.target.value)} />
    </div>
  );
  return (
    <div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        {kolom('tunai', 'bank', '💵 Tunai di tangan')}
        {kolom('bank', 'tunai', '🏦 Di bank')}
      </div>
      {lebih
        ? <div role="alert" style={{ fontSize: 13, color: '#dc2626', marginTop: 6 }}>Melebihi {fmt(total)}.</div>
        : <div style={{ fontSize: 12, color: '#64748b', marginTop: 6 }}>Isi salah satu, sisanya terisi sendiri.</div>}
    </div>
  );
}
