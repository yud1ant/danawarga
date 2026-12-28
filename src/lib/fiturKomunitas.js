// Fitur komunitas yang dinyalakan/dimatikan admin (Pengaturan → Fitur aktif).
// iuran_aktif kosong (komunitas lama) = aktif, supaya tidak ada yang berubah.
export const isIuranAktif = settings => settings?.iuran_aktif !== false;

// Saklar pinjaman (SQL 38): kosong = aktif, supaya komunitas lama tidak berubah.
// Pinjaman hanya jalan bila simpan pinjam juga aktif.
export const isPinjamanAktif = settings => settings?.sp_aktif !== false && settings?.pinjaman_aktif !== false;
// Simpan pinjam aktif tapi pinjaman dimatikan: komunitas "simpanan saja".
export const isSimpananSaja = settings => settings?.sp_aktif !== false && settings?.pinjaman_aktif === false;

// "Kas saja": tanpa iuran, simpan pinjam, dan arisan. Contoh: kas infaq masjid.
export const isKasSaja = settings =>
  !isIuranAktif(settings) && settings?.sp_aktif !== true && settings?.arisan_aktif !== true;

// Data Warga (SQL 58). Di komunitas RT/RW, admin langsung melihat menunya walau belum diatur;
// warga baru melihatnya setelah admin selesai mengatur. Dimatikan dengan sengaja (false) = hilang.
export const tampilDataWarga = (settings, admin = false) => settings?.data_warga_aktif === true
  || (admin && settings?.data_warga_aktif !== false && settings?.jenis_komunitas === 'RT/RW');

// Menu yang disembunyikan karena fiturnya dimatikan. Hanya mati yang tegas (false) yang
// menyembunyikan menu SP/arisan, sama seperti badge selama ini.
export function hiddenTabIds(settings, admin = false) {
  const hidden = new Set();
  if (!isIuranAktif(settings)) ['iuran', 'tunggakan'].forEach(id => hidden.add(id));
  if (settings?.sp_aktif === false) ['simpan_pinjam', 'simpanan', 'shu'].forEach(id => hidden.add(id));
  if (settings?.arisan_aktif === false) hidden.add('arisan');
  // Tamu menginap (SQL 50) kebalikannya: mati sampai admin menyalakannya.
  if (settings?.tamu_aktif !== true) hidden.add('tamu');
  if (!tampilDataWarga(settings, admin)) hidden.add('data_warga');
  // Rencana Keuangan, Lelang Amal, dan Patungan Kurban hanya untuk komunitas jenis Masjid.
  if (settings?.jenis_komunitas !== 'Masjid') ['rencana', 'lelang', 'kurban'].forEach(id => hidden.add(id));
  return hidden;
}

// 4 jalan pintas di Home mode warga. Tamu mati bawaan, jadi tempatnya diisi Polling sampai dinyalakan.
export function jalanPintasWarga(settings) {
  return [
    hiddenTabIds(settings).has('tamu')
      ? { id: 'polling', label: 'Polling', path: '/polling' }
      : { id: 'tamu', label: 'Lapor Tamu', path: '/tamu' },
    { id: 'danaku', label: 'Danaku', path: '/keuangan-pribadi' },
    { id: 'riwayat', label: 'Riwayat', path: '/transaksi' },
    { id: 'nomor', label: 'No Penting', path: '/nomor-penting' },
  ];
}

// Setelan pendaftaran komunitas "kas saja": tanpa jenis iuran, fitur lain mati, Lain-lain hidup
// (form pemasukan kas memakai Dana Lain-Lain).
export const KAS_SAJA_SETTINGS = {
  iuran_aktif: false,
  sp_aktif: false,
  arisan_aktif: false,
  ll_aktif: true,
  gunakan_koordinator: false,
  jenis_iuran: [],
};
