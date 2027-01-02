import RupiahInput from '../RupiahInput';
import { fmt } from '../../utils';
import { sisaUang } from '../../lib/pindahBuku';
import { Kolom } from '../HalamanForm';
import '../FormMulai.css';

// Uang sejumlah total dibagi dua: tunai di tangan dan di bank. Mengisi satu otomatis mengisi yang lain.
export default function TempatUang({ total, nilai, onChange }) {
  const isi = (key, lain, v) => onChange(v === '' ? { tunai: '', bank: '' } : { [key]: v, [lain]: sisaUang(total, v) });
  const lebih = Number(nilai.tunai || 0) + Number(nilai.bank || 0) > total;
  const kolom = (key, lain, label) => (
    <Kolom label={label}>{id => <RupiahInput id={id} value={nilai[key]} placeholder="0" onChange={e => isi(key, lain, e.target.value)} />}</Kolom>
  );
  return (
    <div className="hf-kolom">
      <div className="fm-dua">{kolom('tunai', 'bank', 'Tunai di tangan')}{kolom('bank', 'tunai', 'Di bank')}</div>
      {lebih ? <small className="salah" role="alert">Melebihi {fmt(total)}.</small> : <small>Isi salah satu, sisanya terisi sendiri.</small>}
    </div>
  );
}
