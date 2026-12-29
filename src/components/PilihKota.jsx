import CustomSelect from './CustomSelect';
import { PILIHAN_KOTA, kotaDikenal } from '../lib/kotaIndonesia';

// Satu isian Kabupaten/Kota dengan pencarian (nama kota atau provinsi).
// Tulisan bebas dari Setting lama tetap tampil sampai pengurus memilih yang baru.
export default function PilihKota({ value, onChange, label = 'Kabupaten/Kota' }) {
  const lama = String(value || '').trim();
  const options = lama && !kotaDikenal(value) ? [{ id: value, nama: lama, sub: 'Isian lama, belum dari daftar' }, ...PILIHAN_KOTA] : PILIHAN_KOTA;
  return (
    <CustomSelect
      label={label}
      options={options}
      value={value}
      onChange={onChange}
      searchable
      placeholder="Pilih kabupaten/kota"
      searchPlaceholder="Ketik nama kota, cth: Sidoarjo"
      renderOption={o => o.nama}
    />
  );
}
