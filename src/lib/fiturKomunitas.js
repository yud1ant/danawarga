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

// Surat Warga (SQL 65): kosong = kop surat belum diisi, warga hanya melihat info.
// false = permohonan baru ditutup; menunya tetap ada karena surat yang sedang diproses masih perlu dibuka.
export const tampilSurat = (settings, admin = false) => settings?.surat_aktif != null
  || (admin && settings?.jenis_komunitas === 'RT/RW');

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
  if (!tampilSurat(settings, admin)) hidden.add('surat');
  // Rencana Keuangan, Lelang Amal, dan Patungan Kurban hanya untuk komunitas jenis Masjid.
  if (settings?.jenis_komunitas !== 'Masjid') ['rencana', 'lelang', 'kurban'].forEach(id => hidden.add(id));
  return hidden;
}

// Fitur mati yang tetap diperlihatkan ke warga (redup, "Belum aktif") supaya mereka tahu layanannya ada.
// Iuran tidak ikut: komunitas yang mematikannya memang memilih tanpa iuran.
export function fiturBelumAktif(settings) {
  const rt = settings?.jenis_komunitas === 'RT/RW';
  return {
    ...(settings?.sp_aktif !== true && { simpan_pinjam: { nama: 'Simpan Pinjam', isi: ['Buku tabungan dengan saldo berjalan', 'Setor lewat aplikasi', 'Ajukan penarikan dari HP', 'Ajukan pinjaman dari HP', 'Sisa cicilan dan jatuh tempo'] } }),
    ...(settings?.arisan_aktif !== true && { arisan: { nama: 'Arisan', isi: ['Bisa ikut lebih dari satu slot/nama', 'Kocokan live, ditonton dari HP', 'Setor lewat aplikasi', 'Riwayat pemenang', 'Bisa lebih dari satu grup'] } }),
    ...(rt && settings?.tamu_aktif !== true && { tamu: { nama: 'Lapor Tamu', isi: ['Lapor tamu menginap dari HP', 'Tamu bisa mengisi sendiri lewat link', 'Satu laporan untuk beberapa tamu', 'Pengurus langsung melihat laporannya'] } }),
    ...(rt && settings?.data_warga_aktif !== true && { data_warga: { nama: 'Data Warga', isi: ['Isi data keluarga dari HP', 'Perbarui sendiri bila ada perubahan', 'Statistik warga untuk pengurus'] } }),
    ...(rt && settings?.surat_aktif == null && { surat: { nama: 'Surat', pesan: 'Pengurus belum mengatur surat. Silakan hubungi admin.', isi: ['Ajukan surat pengantar dari HP', 'Lihat hasil surat sebelum dikirim', 'Pantau sampai surat bisa diambil'] } }),
  };
}

// Jalan pintas di Home. Komunitas RT/RW: administrasi RT di depan (Data Warga, Tamu, Surat), untuk warga dan pengurus.
// Komunitas lain: warga 4 ikon seperti biasa (Tamu mati diisi Polling), pengurus tidak ada.
// `belumAktif` = ikon redup; ditekan muncul penjelasannya.
export function jalanPintas(settings, mode = 'warga') {
  const rt = settings?.jenis_komunitas === 'RT/RW', admin = mode === 'admin', warga = mode === 'warga';
  const mati = hiddenTabIds(settings, admin), belum = fiturBelumAktif(settings);
  const danaku = { id: 'danaku', label: 'Danaku', path: '/keuangan-pribadi' }, riwayat = { id: 'riwayat', label: 'Riwayat', path: '/transaksi' };
  const nomor = { id: 'nomor', label: 'No Penting', path: '/nomor-penting' }, polling = { id: 'polling', label: 'Polling', path: '/polling' };
  const tamu = { id: 'tamu', label: warga ? 'Lapor Tamu' : 'Tamu', path: '/tamu' };
  if (!rt) return warga ? [mati.has('tamu') ? polling : tamu, danaku, riwayat, nomor] : [];
  if (!['warga', 'admin', 'koordinator', 'bendahara'].includes(mode)) return [];
  const utama = [
    { id: 'data_warga', label: 'Data Warga', path: '/data-warga' },
    ...(mode === 'bendahara' ? [] : [tamu]),
    { id: 'surat', label: 'Surat', path: '/surat' },
  ].flatMap(x => {
    // Admin tetap bisa membuka Data Warga dan Surat untuk mengaturnya; yang sengaja dimatikan diarahkan ke Setting.
    if (warga ? !belum[x.id] : !mati.has(x.id)) return [x];
    if (warga) return [{ ...x, belumAktif: belum[x.id] }];
    return admin && belum[x.id] ? [{ ...x, belumAktif: { ...belum[x.id], pesan: x.id === 'tamu' ? 'Belum dinyalakan. Buka Setting, bagian Fitur aktif.' : 'Belum dinyalakan. Buka Setting, lalu Data Warga.' } }] : [];
  });
  if (warga) return [...utama, danaku, riwayat, nomor];
  const semua = [...utama, { id: 'laporan', label: 'Laporan', path: '/laporan' }];
  return semua.length > 1 ? semua : [];
}

// Koordinator (petugas pengumpul). Kolom kosong = komunitas lama, tetap dianggap menyala.
// Saat mati, daftarnya tetap tersimpan tetapi tidak ditawarkan di form.
export const isKoordinatorAktif = settings => settings?.gunakan_koordinator !== false;
export const daftarKoordinator = settings => (isKoordinatorAktif(settings) ? settings?.koordinator_list || [] : []);

// Komunitas baru belum punya petugas, jadi koordinator mati dan daftarnya kosong. Dinyalakan di Setting, Fitur aktif.
export const TANPA_KOORDINATOR_SETTINGS = { gunakan_koordinator: false, jumlah_koordinator: 0, koordinator_list: [] };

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
