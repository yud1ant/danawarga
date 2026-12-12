// Kolom nominal Rupiah dengan titik ribuan otomatis (555000 tampil 555.000).
// Pengganti <input type="number"> untuk uang: onChange tetap menerima e.target.value berisi
// angka polos ('555000'), jadi kode yang memakainya tidak perlu diubah.
import { formatRupiahInput, rupiahDigits } from '../lib/rupiahInput';

// eslint-disable-next-line no-unused-vars
export default function RupiahInput({ value, onChange, type, inputMode, min, max, step, ...rest }) {
  return (
    <input
      {...rest}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      value={formatRupiahInput(value)}
      onChange={event => {
        const digits = rupiahDigits(event.target.value);
        onChange?.({ target: { value: digits, name: rest.name }, currentTarget: { value: digits, name: rest.name } });
      }}
    />
  );
}
