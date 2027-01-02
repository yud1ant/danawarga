// Pengelompokan artikel untuk halaman /panduan/.
// Artikel baru di seoCatalog.js yang belum dimasukkan ke kelompok otomatis muncul
// di "Panduan Lainnya", jadi tidak ada artikel yang hilang dari halaman ini.
import { SEO_PAGES } from './seoCatalog.js';

const KELOMPOK = [
  {
    id: 'mengenal',
    judul: 'Mengenal DANAWARGA',
    isi: [
      '/aplikasi-rt-gratis-proyek-sosial',
      '/apa-itu-danawarga',
      '/tutorial-danawarga',
      '/danawarga-bukan-aplikasi-pinjol',
      '/aplikasi-iuran-warga-rt-yang-aman',
      '/download-aplikasi-rt',
      '/aplikasi-rt-online-gratis',
      '/aplikasi-rt-pintar',
      '/aplikasi-kas-rt-tanpa-warga-pakai-aplikasi',
      '/aplikasi-android-pencatatan-kas-iuran-laporan-rt',
      '/aplikasi-rt-rw-resmi-indonesia',
    ],
  },
  {
    id: 'iuran',
    judul: 'Iuran dan Tagihan Warga',
    isi: [
      '/aplikasi-iuran-kas-rt-rw',
      '/aplikasi-iuran-bulanan-warga',
      '/aplikasi-pengingat-tagihan-iuran-otomatis',
      '/perlukah-verifikasi-pembayaran-iuran-rt-otomatis',
      '/cara-mengatasi-warga-menunggak-iuran-rt',
      '/contoh-pesan-tagih-iuran-rt-wa',
      '/contoh-kartu-iuran-rt',
      '/contoh-surat-edaran-iuran-rt',
      '/iuran-rt-wajib-atau-pungli',
      '/panduan/ipl-perumahan',
      '/aplikasi-iuran-online',
      '/aplikasi-iuran-anggota',
      '/aplikasi-manajemen-iuran-warga',
      '/aplikasi-iuran-lingkungan-digital',
      '/iuran-jimpitan-rt-digital',
    ],
  },
  {
    id: 'bendahara',
    judul: 'Kas, Laporan, dan Tugas Bendahara',
    isi: [
      '/tugas-bendahara-rt',
      '/cara-mencocokkan-kas-tunai-dan-bank',
      '/contoh-laporan-pertanggungjawaban-bendahara-rt',
      '/contoh-berita-acara-serah-terima-bendahara-rt',
      '/contoh-laporan-kas-rt-bulanan',
      '/aplikasi-bendahara-rt-rw-terlengkap',
      '/buku-kas-rt-excel',
      '/aplikasi-kas-rt-vs-excel',
      '/kapan-waktu-tepat-beralih-ke-danawarga',
      '/cara-pindah-catatan-manual-ke-digital',
      '/panduan-migrasi-excel-ke-danawarga',
    ],
  },
  {
    id: 'arisan-tabungan',
    judul: 'Arisan, Simpan Pinjam, dan Keuangan Pribadi',
    isi: [
      '/panduan/arisan-pkk',
      '/aplikasi-arisan-gratis',
      '/aplikasi-kocok-arisan-online',
      '/mengelola-simpan-pinjam-warga-rt',
      '/aplikasi-simpan-pinjam-warga',
      '/contoh-perhitungan-bunga-simpan-pinjam-rt',
      '/danaku-aplikasi-catatan-keuangan-pribadi',
    ],
  },
  {
    id: 'komunitas',
    judul: 'Untuk Komunitas Anda',
    isi: [
      '/aplikasi-ipl-perumahan',
      '/aplikasi-kas-masjid-gratis',
      '/aplikasi-manajemen-masjid-gratis',
      '/aplikasi-kas-pkk-dasawisma',
      '/aplikasi-kas-paguyuban-gratis',
      '/buku-kas-karang-taruna',
      '/aplikasi-iuran-kas-kelas-gratis',
      '/buku-kas-kelas',
      '/aplikasi-koperasi-simpan-pinjam-gratis',
    ],
  },
  {
    id: 'administrasi',
    judul: 'Data, Surat, dan Administrasi Warga',
    isi: [
      '/administrasi-rt',
      '/surat',
      '/contoh-surat-pengantar-rt',
      '/contoh-surat-keterangan-domisili-rt',
      '/contoh-surat-keterangan-rt-tidak-masuk-kerja',
      '/contoh-nomor-surat-rt',
      '/surat-pengantar-rt-masih-wajib',
      '/aplikasi-pendataan-warga-gratis',
      '/aplikasi-data-warga-rt-digital',
      '/panduan/data-warga-rt-excel',
      '/panduan/cara-mendata-warga-rt',
      '/panduan/cara-membuat-database-warga-rt',
      '/aplikasi-rt-rw-excel-gratis',
      '/rekomendasi-aplikasi-data-warga-rt',
      '/aplikasi-data-penduduk-rt-rw',
      '/aplikasi-lapor-tamu-rt',
      '/pencatatan-inventaris-barang-rt',
      '/sistem-informasi-manajemen-rt',
      '/aplikasi-sapa-warga-rt-digital',
      '/aplikasi-sayang-warga-rt-digital',
    ],
  },
];

export function daftarPanduan(pages = SEO_PAGES) {
  const artikel = new Map(pages.filter(p => p.type === 'article').map(p => [p.path, p]));
  const hasil = KELOMPOK.map(k => {
    const isi = k.isi.map(path => artikel.get(path)).filter(Boolean);
    isi.forEach(p => artikel.delete(p.path));
    return { id: k.id, judul: k.judul, isi };
  });
  if (artikel.size) hasil.push({ id: 'lainnya', judul: 'Panduan Lainnya', isi: [...artikel.values()] });
  return hasil.filter(k => k.isi.length);
}
