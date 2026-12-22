// Saklar Tabungan Keluarga (SQL 25: settings.tabungan_keluarga_aktif).
// Kosong (komunitas lama) = perilaku lama, menu tetap tampil.
// false = mati (bawaan komunitas baru). true = aktif, tapi hanya bila Simpan Pinjam aktif.
export const isFamilySavingsEnabled = (settings = {}) => {
  const value = settings?.tabungan_keluarga_aktif;
  if (value === null || value === undefined) return true;
  return value === true && settings?.sp_aktif === true;
};

// ── Fitur keluarga hanya tampil bila komunitas sudah punya data keluarga ──
// (ANALISIS-MODE-KELUARGA-2026-12-21.md). Hanya mengatur TAMPILAN: rumus tagihan
// (isIuranApplicableToWarga) tidak berubah. Tanpa grup keluarga, semua warga memang
// dihitung berdiri sendiri, jadi menyembunyikan menu keluarga tidak mengubah tagihan.
export const hasFamilyData = (familyGroups = []) => Array.isArray(familyGroups) && familyGroups.length > 0;

// Kotak "Berlaku untuk" per jenis iuran: tampil bila ada keluarga, atau bila setelannya
// bukan bawaan (supaya admin tetap bisa melihat/membetulkan iuran yang tidak ditagih).
export const showIuranFamilyScope = (jenis = {}, familyGroups = []) =>
  hasFamilyData(familyGroups) || jenis?.berlaku_kk === false || jenis?.berlaku_anggota === true;

// Menu Keluargaku: aturan tabungan keluarga lama + harus ada keluarga, kecuali admin
// sengaja menyalakan Tabungan keluarga (true) supaya warga bisa mulai membentuk keluarga.
export const showFamilyMenu = (settings = {}, familyGroups = []) =>
  isFamilySavingsEnabled(settings) && (hasFamilyData(familyGroups) || settings?.tabungan_keluarga_aktif === true);
