// Saklar Tabungan Keluarga (SQL 25: settings.tabungan_keluarga_aktif).
// Kosong (komunitas lama) = perilaku lama, menu tetap tampil.
// false = mati (bawaan komunitas baru). true = aktif, tapi hanya bila Simpan Pinjam aktif.
export const isFamilySavingsEnabled = (settings = {}) => {
  const value = settings?.tabungan_keluarga_aktif;
  if (value === null || value === undefined) return true;
  return value === true && settings?.sp_aktif === true;
};
