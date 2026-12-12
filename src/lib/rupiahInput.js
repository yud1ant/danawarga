// Angka polos & tampilan titik ribuan untuk kolom nominal Rupiah (dipakai RupiahInput).
export const rupiahDigits = (value) => {
  if (value === null || value === undefined || value === '') return '';
  if (typeof value === 'number') return Number.isFinite(value) && value > 0 ? String(Math.round(value)) : (value === 0 ? '0' : '');
  return String(value).replace(/\D/g, '').replace(/^0+(?=\d)/, '');
};

export const formatRupiahInput = (value) => {
  const digits = rupiahDigits(value);
  return digits ? Number(digits).toLocaleString('id-ID') : '';
};
