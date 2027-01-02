// Lanjutan klaster data warga, 2 Jan 2027. Digabung ke SEO_PAGES di seoCatalog.js. Pembagian perannya:
// - /panduan/cara-mendata-warga-rt: "cara mendata warga RT", urutan kerja di lapangan.
// - /panduan/cara-membuat-database-warga-rt: "cara membuat" dan "contoh database warga RT", tiga tabel yang terhubung.
// - /aplikasi-rt-rw-excel-gratis: "aplikasi RT/RW Excel", kumpulan berkas Excel RT.
// - /aplikasi-data-penduduk-rt-rw: "aplikasi data penduduk RT/RW", rekap tingkat RW, harga, dan bedanya dengan data desa.
// - /rekomendasi-aplikasi-data-warga-rt: "rekomendasi aplikasi data warga RT", perbandingan per jenis TANPA menyebut merek aplikasi lain (keputusan bos).
// Halaman lama (lihat artikelDataWarga.js) tetap memegang "aplikasi data warga" dan "format data warga Excel".

const TGL = '2027-01-02';
const DASAR = { type: 'article', datePublished: TGL, dateModified: TGL, changefreq: 'monthly', priority: '0.85' };
const KARANGAN = 'Nama, nomor, dan angka di halaman ini karangan.';
const DEMO = 'Masuk dengan akun demo, pilih RT 05 Griya Melati, lalu buka Data Warga dari Dashboard. Semua isinya karangan.';
const SUMBER_TUGAS_RT = { judul: 'Hukumonline: Dasar Hukum Iuran Rukun Tetangga (memuat tugas RT dan RW menurut Permendagri 18/2018)', url: 'https://www.hukumonline.com/klinik/a/dasar-hukum-iuran-rukun-tetangga-lt57e10cf54f19d' };
const SUMBER_BUKU_DESA = { judul: 'Permendagri 47 Tahun 2016 tentang Administrasi Pemerintahan Desa, Pasal 6 (PDF)', url: 'https://peraturan.go.id/files/bn1100-2016.pdf' };

export const ARTIKEL_DATA_WARGA_LANJUTAN = [
  {
    ...DASAR,
    path: '/panduan/cara-mendata-warga-rt',
    group: 'Panduan',
    title: 'Cara Mendata Warga RT/RW dengan Mudah: 7 Langkah',
    h1: 'Cara Mendata Warga RT/RW dengan Mudah, dari Nol sampai Selesai',
    shortTitle: 'Cara Mendata Warga RT/RW',
    description: 'Cara mendata warga RT/RW dengan mudah dalam 7 langkah: pilih data, bagi petugas, umumkan, kumpulkan, periksa, lalu perbarui. Ada contoh jadwalnya.',
    eyebrow: 'Panduan Pengurus RT',
    tldr: 'Cara mendata warga RT: tanyakan format ke kelurahan, pilih data yang diperlukan, bagi petugas per blok, umumkan ke warga, kumpulkan datanya, periksa, lalu perbarui setiap ada perubahan. Untuk sekitar 60 rumah, pekerjaannya bisa dibagi dalam dua minggu.',
    sections: [
      {
        heading: '7 Langkah Mendata Warga RT',
        steps: [
          'Tanyakan ke kelurahan atau desa apakah ada format khusus. Kalau ada, ikuti format itu supaya tidak mendata dua kali.',
          'Pilih data yang diperlukan saja. Untuk awal, cukup nomor KK, alamat, nama, hubungan keluarga, tanggal lahir, dan status tinggal.',
          'Bagi petugas per blok atau gang. Satu orang memegang 15 sampai 20 rumah supaya tidak berat.',
          'Umumkan ke warga: datanya untuk apa, siapa yang menyimpan, dan kapan batas waktunya.',
          'Kumpulkan datanya lewat formulir kertas atau langsung dari HP warga.',
          'Periksa: cocokkan jumlah rumah, jumlah KK, dan jumlah orang. Tanyakan lagi yang masih kosong.',
          'Perbarui setiap ada warga lahir, meninggal, datang, atau pindah.',
        ],
        gambar: [{ path: '/panduan-gambar/langkah-mendata-warga-rt.webp', lebar: 720, tinggi: 908, alt: 'Tujuh langkah cara mendata warga RT, dari menanyakan format kelurahan sampai memperbarui data', keterangan: 'Ringkasan langkah mendata warga RT.' }],
      },
      {
        heading: 'Contoh Jadwal Mendata Warga Selama Dua Minggu',
        paragraphs: ['Contoh ini untuk RT dengan sekitar 60 rumah dan tiga petugas. Sesuaikan dengan keadaan di tempat Anda.'],
        tabel: {
          caption: 'Jadwal Pendataan Warga RT', ringkas: true,
          polos: true,
          headers: ['Hari', 'Yang dikerjakan', 'Petugas'],
          rows: [
            ['1 - 2', 'Tanya format ke kelurahan dan siapkan formulir', 'Ketua dan sekretaris'],
            ['3', 'Catat semua rumah per blok, termasuk rumah kosong', 'Sekretaris'],
            ['4', 'Umumkan di grup dan papan pengumuman', 'Ketua RT'],
            ['5 - 10', 'Kumpulkan data dari setiap rumah', 'Petugas blok'],
            ['11 - 12', 'Datangi rumah yang belum mengisi', 'Petugas blok'],
            ['13', 'Periksa dan hitung jumlahnya', 'Sekretaris'],
            ['14', 'Sampaikan jumlah KK dan jiwa kepada warga', 'Ketua RT'],
          ],
        },
        catatan: 'Mulailah dari daftar rumah, bukan daftar nama. Rumah tidak berpindah, jadi mudah melihat mana yang terlewat.',
      },
      {
        heading: 'Cara Mendata Warga Satu RW',
        paragraphs: ['RW tidak perlu mendatangi setiap rumah. Serahkan pendataannya ke tiap RT, lalu kumpulkan jumlahnya.'],
        bullets: [
          'Sepakati data yang dicatat dan batas waktunya dengan semua ketua RT.',
          'Pakai formulir yang sama supaya hasilnya bisa digabung.',
          'Minta jumlah KK, jiwa, balita, dan lansia saja, bukan daftar NIK.',
          'Cocokkan batas wilayah supaya tidak ada rumah yang dihitung dua RT.',
        ],
        tautan: ['Contoh rekapnya ada di', '/aplikasi-data-penduduk-rt-rw', 'aplikasi data penduduk RT/RW', 'beserta cara menghitungnya.'],
      },
      {
        heading: 'Cara Membuat Data Penduduk di RT untuk Keadaan Khusus',
        paragraphs: ['Bagian yang sering membingungkan bukan keluarga biasa, melainkan keadaan seperti ini:'],
        tabel: {
          caption: 'Keadaan Khusus Saat Mendata Warga',
          polos: true,
          headers: ['Keadaan', 'Cara mencatatnya'],
          rows: [
            ['Dua KK dalam satu rumah', 'Catat sebagai dua keluarga dengan alamat yang sama'],
            ['Penghuni kos atau kontrakan', 'Beri status tinggal sementara'],
            ['KK masih beralamat di tempat lain', 'Tetap dicatat kalau tinggal di RT Anda, lalu beri keterangan'],
            ['Anggota keluarga bekerja di luar kota', 'Tetap dalam KK-nya, lalu beri keterangan'],
            ['Rumah kosong', 'Catat rumahnya dan kontak pemiliknya, jumlah orangnya nol'],
            ['Warga belum mau memberi NIK', 'Kosongkan dulu, lalu jelaskan keperluannya'],
          ],
        },
        catatan: 'Cara menghitung penduduk untuk laporan resmi bisa berbeda. Kalau ragu, tanyakan ke kelurahan atau desa.',
      },
      {
        heading: 'Contoh Pengumuman Pendataan Warga',
        paragraphs: ['Salin, ganti bagian dalam kurung siku, lalu kirim ke grup atau tempel di papan pengumuman.'],
        quoteBoxes: [{
          title: 'Pengumuman Pendataan Warga RT',
          tombol: 'Salin Pengumuman',
          text: `Yth. Bapak/Ibu warga RT [05],

Mulai [tanggal] sampai [tanggal], pengurus akan mendata warga untuk memperbarui catatan RT.

Yang perlu disiapkan: Kartu Keluarga.
Yang dicatat: alamat, nama anggota keluarga, tanggal lahir, dan status tinggal.

Petugas:
- Blok [A]: [nama petugas]
- Blok [B]: [nama petugas]

Datanya disimpan oleh [nama pengurus] dan hanya dipakai untuk administrasi RT. Mohon tidak mengirim foto KK atau KTP ke grup ini.

Terima kasih.
Pengurus RT [05]`,
        }],
      },
      {
        heading: 'Mendata dengan Kertas, Excel, atau HP Warga',
        bullets: [
          'Kertas cocok untuk warga yang tidak terbiasa memakai HP, tetapi pengurus harus menyalin isinya.',
          'Excel cocok kalau yang mengurus data hanya satu orang dan ia terbiasa memakai laptop.',
          'Aplikasi cocok kalau warga bisa mengisi sendiri. Pengurus tinggal membantu yang belum mengisi.',
        ],
        gambar: [
          { path: '/panduan-gambar/warga-isi-data-keluarga-dari-hp.webp', lebar: 585, tinggi: 993, hp: true, alt: 'Warga mengisi data keluarga dari HP saat pendataan warga RT', keterangan: 'Formulir yang diisi warga di DANAWARGA, memakai data karangan.' },
          { path: '/panduan-gambar/warga-belum-mengisi-data.webp', lebar: 585, tinggi: 939, hp: true, alt: 'Daftar warga yang belum mengisi data dan tombol Isikan untuk pengurus', keterangan: 'Petugas bisa langsung melihat siapa yang belum mengisi.' },
        ],
        tautan: ['Mau warga mengisi sendiri dari HP? Lihat', '/aplikasi-pendataan-warga-gratis', 'aplikasi data warga RT gratis', 'dari DANAWARGA.'],
      },
      {
        heading: 'Pemeriksaan Sebelum Pendataan Dianggap Selesai',
        bullets: [
          'Setiap rumah di daftar sudah punya keterangan, termasuk yang kosong.',
          'Setiap KK punya satu kepala keluarga.',
          'Tidak ada orang yang tercatat dua kali.',
          'NIK dan nomor KK berisi 16 angka.',
          'Tanggal lahir yang ditulis, bukan umur.',
          'Formulir kertas disimpan di tempat terkunci atau dihancurkan setelah disalin.',
        ],
        tautan: ['Butuh formulir siap cetak? Unduh di halaman', '/panduan/data-warga-rt-excel', 'format data warga RT Excel', 'tanpa login.'],
      },
    ],
    faqs: [
      ['Bagaimana cara mendata warga RT/RW dengan mudah?', 'Mulai dari daftar rumah, lalu catat keluarga di setiap rumah dan anggota di setiap keluarga. Bagi petugas per blok, beri batas waktu, lalu cocokkan jumlah rumah, KK, dan orangnya.'],
      ['Data apa saja yang perlu dicatat saat mendata warga?', 'Yang dasar adalah nomor KK, alamat, nama, hubungan keluarga, tanggal lahir, dan status tinggal. NIK, pekerjaan, atau pendidikan ditambahkan kalau memang diperlukan.'],
      ['Apakah mendata warga memang tugas RT?', 'RT dan RW membantu kepala desa menyediakan data kependudukan, seperti disebut dalam Permendagri 18/2018. Cara dan formatnya mengikuti kelurahan atau desa setempat.'],
      ['Berapa kali data warga perlu diperbarui?', 'Catat setiap perubahan saat terjadi. Setelah itu, periksa ulang seluruh data setahun sekali, misalnya setiap awal tahun.'],
      ['Bagaimana kalau ada warga yang tidak mau didata?', 'Jelaskan kegunaannya dan siapa yang bisa melihat datanya. Catat dulu alamat dan jumlah penghuninya, lalu lengkapi nanti. Jangan dipaksa di depan warga lain.'],
      ['Bagaimana cara mengetahui saya tinggal di RT berapa?', 'Lihat alamat di Kartu Keluarga atau KTP. Kalau baru pindah, tanyakan ke tetangga, pemilik rumah, atau kantor kelurahan, karena alamat di dokumen lama bisa berbeda.'],
    ],
    sumber: [SUMBER_TUGAS_RT],
    catatanAkhir: 'Jadwal dan jumlah rumah di halaman ini hanya contoh.',
    ctaPanel: { judul: 'Mau Mencoba Mendata Lewat HP?', isi: DEMO },
    related: ['/panduan/cara-membuat-database-warga-rt', '/panduan/data-warga-rt-excel', '/aplikasi-pendataan-warga-gratis', '/aplikasi-data-penduduk-rt-rw', '/aplikasi-rt-rw-excel-gratis', '/administrasi-rt', '/aplikasi-lapor-tamu-rt'],
  },
  {
    ...DASAR,
    path: '/panduan/cara-membuat-database-warga-rt',
    group: 'Edukasi',
    title: 'Cara Membuat Database Warga RT + Contoh Excel Gratis',
    h1: 'Cara Membuat Database Warga RT, Lengkap dengan Contohnya',
    shortTitle: 'Cara Membuat Database Warga RT',
    description: 'Cara membuat database warga RT dengan tiga tabel: rumah, keluarga, dan warga. Unduh contoh Excel gratis yang sudah terhubung dan bisa mencari per KK.',
    eyebrow: 'Panduan Sekretaris RT',
    tldr: 'Database warga RT dibuat dengan memisahkan rumah, keluarga, dan warga menjadi tiga tabel, lalu menghubungkannya dengan kode. Alamat cukup ditulis sekali, dan satu KK bisa dicari dalam hitungan detik. Contoh Excel yang sudah terhubung bisa diunduh gratis di halaman ini.',
    unduhan: {
      judul: 'Unduh Contoh Database Warga RT (Excel)',
      isi: 'Tiga tabel terhubung, pencarian per KK, pemeriksa NIK ganda, dan rekap per blok. Muat 60 rumah, 60 KK, dan 200 orang. Gratis, tanpa login.',
      berkas: [{ path: '/unduhan/contoh-database-warga-rt.xlsx', label: 'Unduh Excel (.xlsx)' }],
    },
    sections: [
      {
        heading: 'Apa Bedanya Database dengan Daftar Warga Biasa?',
        paragraphs: [
          'Daftar biasa memuat semuanya dalam satu tabel. Alamat yang sama ditulis berulang untuk setiap anggota keluarga. Kalau keluarga itu pindah rumah, semua barisnya harus diubah.',
          'Database memisahkan data menurut jenisnya. Alamat ada di tabel rumah, nomor KK di tabel keluarga, dan nama di tabel warga. Ketiganya dihubungkan dengan kode, jadi satu perubahan cukup ditulis sekali.',
        ],
        gambar: [{ path: '/panduan-gambar/susunan-database-warga-rt.webp', lebar: 720, tinggi: 788, alt: 'Susunan database warga RT: tabel rumah terhubung ke keluarga, lalu keluarga terhubung ke warga lewat kode', keterangan: 'Kode R menghubungkan rumah ke keluarga, kode K menghubungkan keluarga ke warga.' }],
        tautan: ['Kalau cukup satu tabel sederhana beserta formulirnya, pakai', '/panduan/data-warga-rt-excel', 'format data warga RT Excel', 'yang lebih ringkas.'],
      },
      {
        heading: 'Isi Tiga Tabel Database Warga RT',
        tabel: {
          caption: 'Kolom di Setiap Tabel', ringkas: true,
          polos: true,
          headers: ['Tabel', 'Satu baris untuk', 'Kolom yang diisi'],
          rows: [
            ['Rumah', 'Satu rumah', 'Kode rumah, alamat, blok, status rumah'],
            ['Keluarga', 'Satu KK', 'Kode KK, kode rumah, nomor KK, nomor HP'],
            ['Warga', 'Satu orang', 'Kode KK, nama, hubungan, NIK, jenis kelamin, tanggal lahir, pekerjaan, status tinggal'],
          ],
        },
        catatan: 'Jumlah KK, jumlah jiwa, umur, dan alamat tiap orang tidak perlu diketik. Semuanya dihitung dari tiga tabel ini.',
      },
      {
        heading: 'Contoh Database Warga RT yang Sudah Terisi',
        gambar: [
          { path: '/panduan-gambar/contoh-database-warga-rt-excel.webp', lebar: 1000, tinggi: 348, alt: 'Contoh database warga RT di Excel dengan kode KK, nama, hubungan, tanggal lahir, umur, dan alamat', keterangan: 'Sebagian kolom tabel Warga. Umur dan alamat terisi sendiri.' },
          { path: '/panduan-gambar/cari-keluarga-database-warga-rt.webp', lebar: 1000, tinggi: 472, alt: 'Mencari satu keluarga di database warga RT Excel dengan memilih kode KK', keterangan: 'Lembar Cari Keluarga. Pilih kode KK, lalu seluruh anggotanya tampil.' },
        ],
      },
      {
        heading: 'Cara Membuat Database Warga RT di Excel',
        steps: [
          'Unduh contohnya, lalu baca lembar Petunjuk.',
          'Hapus isi kolom kuning di lembar Rumah, Keluarga, dan Warga. Kolom abu-abu berisi rumus, jadi biarkan.',
          'Isi semua rumah dan beri kode R01, R02, dan seterusnya.',
          'Isi setiap KK, beri kode K01, K02, lalu pilih kode rumahnya.',
          'Isi setiap orang, lalu pilih kode KK-nya.',
          'Betulkan baris yang memunculkan tulisan merah di kolom Periksa.',
          'Buka lembar Rekap dan cocokkan dengan jumlah rumah yang sebenarnya.',
        ],
        catatan: 'Ganti juga nama blok di lembar Rekap supaya sama dengan blok di RT Anda.',
      },
      {
        heading: 'Kesalahan yang Sering Terjadi',
        daftarFitur: true,
        bullets: [
          'NIK berubah menjadi nol di belakang: Excel hanya tepat sampai 15 angka. Ubah kolomnya menjadi Teks sebelum mengisi.',
          'NIK dianggap ganda padahal berbeda: rumus COUNTIF membaca NIK sebagai angka. Di berkas contoh, pemeriksaannya memakai cara lain.',
          'Umur tidak pernah bertambah: simpan tanggal lahir, lalu biarkan umur dihitung rumus.',
          'Kode dipakai ulang: kode keluarga yang sudah pindah jangan diberikan ke keluarga baru.',
          'Baris dihapus: ubah status tinggalnya saja supaya riwayatnya tidak hilang.',
        ],
      },
      {
        heading: 'Kapan Perlu Pindah dari Excel ke Aplikasi?',
        paragraphs: ['Database di Excel cukup kalau datanya diurus satu orang. Aplikasi lebih memudahkan dalam keadaan seperti ini:'],
        bullets: [
          'Warga ingin mengisi atau membetulkan datanya sendiri.',
          'Ada lebih dari satu pengurus yang mengubah data.',
          'Data sering dibuka dari HP, bukan laptop.',
          'Berkasnya sudah tersebar dalam beberapa versi.',
        ],
        gambar: [{ path: '/panduan-gambar/data-anggota-keluarga-satu-kk.webp', lebar: 585, tinggi: 1038, hp: true, alt: 'Data satu KK di aplikasi database warga RT DANAWARGA', keterangan: 'Satu keluarga di DANAWARGA, memakai data karangan.' }],
        tautan: ['Lihat susunannya di', '/aplikasi-data-warga-rt-digital', 'aplikasi data warga dan database warga', 'dari DANAWARGA.'],
      },
    ],
    faqs: [
      ['Bagaimana cara membuat database warga RT?', 'Buat tabel rumah, keluarga, dan warga. Beri kode unik untuk setiap rumah dan KK, lalu tulis kode itu di tabel berikutnya supaya semuanya terhubung. Setelah itu buat rekap dari tabel warga.'],
      ['Apa saja aplikasi untuk membuat database warga?', 'Excel dan Google Sheets cukup untuk satu RT. Microsoft Access bisa dipakai kalau terbiasa dengan database. Kalau warga perlu mengisi sendiri dari HP, pakai aplikasi data warga.', { path: '/aplikasi-pendataan-warga-gratis', label: 'Lihat aplikasi data warga RT gratis' }],
      ['Apakah contoh database warga RT ini gratis?', 'Gratis dan tanpa login. Berkasnya boleh diubah sesuai kebutuhan RT Anda.'],
      ['Berapa banyak warga yang bisa dimasukkan?', 'Contohnya disiapkan untuk 60 rumah, 60 KK, dan 200 orang. Untuk RT yang lebih besar, pisahkan per blok atau gunakan aplikasi.'],
      ['Apakah bisa dibuka di HP?', 'Bisa dibuka dengan Excel atau Google Sheets di HP, tetapi lebih nyaman diisi dari laptop karena kolomnya lebar.'],
      ['Bagaimana menjaga database warga supaya tidak tersebar?', 'Pasang kata sandi pada berkasnya, batasi siapa yang memegang salinan, dan kirim hanya jumlahnya kalau yang diminta adalah rekap.'],
    ],
    catatanAkhir: KARANGAN,
    ctaPanel: { judul: 'Ingin Database yang Bisa Diisi Warga Sendiri?', isi: DEMO },
    related: ['/panduan/cara-mendata-warga-rt', '/panduan/data-warga-rt-excel', '/aplikasi-data-warga-rt-digital', '/aplikasi-rt-rw-excel-gratis', '/aplikasi-pendataan-warga-gratis', '/aplikasi-data-penduduk-rt-rw', '/administrasi-rt'],
  },
  {
    ...DASAR,
    path: '/aplikasi-rt-rw-excel-gratis',
    group: 'Edukasi',
    title: 'Aplikasi RT/RW Excel Gratis: Data Warga, Kas, dan Iuran',
    h1: 'Aplikasi RT/RW Excel Gratis untuk Data Warga, Kas, dan Iuran',
    shortTitle: 'Aplikasi RT/RW Excel Gratis',
    description: 'Kumpulan aplikasi RT/RW Excel gratis tanpa login: data warga, buku kas, kartu iuran, laporan bulanan, LPJ, surat, dan administrasi. Langsung unduh.',
    eyebrow: 'Kumpulan Berkas Excel RT',
    tldr: 'Aplikasi RT Excel adalah berkas Excel yang sudah berisi kolom dan rumus untuk urusan RT. Di halaman ini ada berkas untuk data warga, kas, iuran, laporan, dan surat. Semuanya gratis, tanpa login, dan tanpa makro. RT baru cukup memakai dua berkas dulu: data warga dan buku kas.',
    sections: [
      {
        heading: 'Pilih Berkas Sesuai Kebutuhan',
        tautan: ['Ingin warga mengisi datanya sendiri dari HP? Lihat', '/aplikasi-pendataan-warga-gratis', 'aplikasi data warga RT gratis', 'dari DANAWARGA.'],
        tabel: {
          caption: 'Daftar Aplikasi RT Excel Gratis', ringkas: true,
          polos: true,
          headers: ['Kebutuhan', 'Berkas yang dipakai', 'Yang terisi otomatis'],
          rows: [
            ['Mendata KK dan keluarga', 'Format data warga', 'Umur dan rekap warga'],
            ['Mencari data per KK', 'Contoh database warga', 'Alamat, jumlah anggota, rekap per blok'],
            ['Mencatat uang RT', 'Buku kas tahunan', 'Saldo dan laporan bulanan'],
            ['Mencatat iuran per rumah', 'Kartu iuran', 'Rekap iuran'],
            ['Melaporkan kas', 'Laporan bulanan dan LPJ', 'Jumlah dan saldo akhir'],
            ['Mencatat surat', 'Buku surat', 'Nomor surat'],
            ['Tamu, barang, dan rapat', 'Buku administrasi', 'Nomor surat keluar'],
          ],
        },
        gambar: [{ path: '/panduan-gambar/aplikasi-rt-excel-gratis.webp', lebar: 720, tinggi: 682, alt: 'Kumpulan aplikasi RT Excel gratis: data warga, buku kas, kartu iuran, laporan, dan administrasi', keterangan: 'Lima kelompok berkas yang tersedia di halaman ini.' }],
      },
      {
        heading: 'Aplikasi Data Warga RT di Excel',
        paragraphs: ['Ada dua pilihan. Format sederhana memakai satu tabel dan dilengkapi formulir cetak. Contoh database memakai tiga tabel yang terhubung, cocok untuk yang sudah terbiasa memakai Excel.'],
        tautan: ['Baru pertama kali mendata? Mulai dari', '/panduan/data-warga-rt-excel', 'format data warga RT Excel', 'beserta formulirnya.'],
        gambar: [{ path: '/panduan-gambar/contoh-rekap-data-warga-rt.webp', lebar: 1000, tinggi: 370, alt: 'Rekap aplikasi data warga RT Excel berisi jumlah KK, jiwa, kelompok umur, dan pekerjaan', keterangan: 'Rekap terisi sendiri dari daftar warga.' }],
      },
      {
        heading: 'Database Warga dengan Pencarian per KK',
        paragraphs: ['Pilih satu kode KK, lalu alamat dan semua anggota keluarganya tampil di satu lembar.'],
        tautan: ['Unduh dan pelajari di halaman', '/panduan/cara-membuat-database-warga-rt', 'cara membuat database warga RT', 'gratis tanpa login.'],
      },
      {
        heading: 'Aplikasi Kas dan Iuran RT di Excel',
        unduhan: {
          judul: 'Unduh Berkas Kas dan Iuran',
          isi: 'Setiap berkas punya lembar petunjuk. Hapus isi contohnya sebelum dipakai.',
          berkas: [
            { path: '/unduhan/buku-kas-rt-tahunan.xlsx', label: 'Buku kas RT tahunan' },
            { path: '/unduhan/kartu-iuran-rt.xlsx', label: 'Kartu iuran RT' },
            { path: '/unduhan/contoh-laporan-kas-rt-bulanan.xlsx', label: 'Laporan kas bulanan' },
            { path: '/unduhan/contoh-lpj-bendahara-rt.xlsx', label: 'LPJ bendahara RT' },
          ],
        },
        gambar: [{ path: '/panduan-gambar/contoh-laporan-kas-rt-bulanan.webp', lebar: 1000, tinggi: 634, alt: 'Laporan kas bulanan dari aplikasi RT Excel dengan saldo awal, uang masuk, uang keluar, dan saldo akhir', keterangan: 'Contoh laporan kas bulanan. Semua angkanya contoh.' }],
        tautan: ['Cara mengisinya dijelaskan di', '/buku-kas-rt-excel', 'panduan buku kas RT Excel', 'lengkap dengan contohnya.'],
      },
      {
        heading: 'Aplikasi Administrasi dan Surat RT di Excel',
        unduhan: {
          judul: 'Unduh Berkas Administrasi',
          isi: 'Buku administrasi memuat surat, tamu, inventaris, notulen, dan kegiatan. Buku surat hanya untuk surat masuk dan keluar.',
          berkas: [
            { path: '/unduhan/buku-administrasi-rt.xlsx', label: 'Buku administrasi RT' },
            { path: '/unduhan/buku-surat-rt.xlsx', label: 'Buku surat RT' },
          ],
        },
        gambar: [{ path: '/panduan-gambar/buku-administrasi-rt-excel.webp', lebar: 1001, tinggi: 379, alt: 'Aplikasi administrasi RT Excel berisi daftar buku, pemegang, dan tempat penyimpanannya', keterangan: 'Lembar pertama buku administrasi RT.' }],
        tautan: ['Lihat pembagian tugasnya di', '/administrasi-rt', 'panduan administrasi RT', 'untuk ketua, sekretaris, dan bendahara.'],
      },
      {
        heading: 'Cara Membuat Aplikasi RT Sendiri di Excel',
        steps: [
          'Tulis dulu laporan yang ingin dihasilkan, misalnya jumlah KK atau saldo kas.',
          'Buat satu lembar untuk mencatat data, satu baris untuk satu kejadian atau satu orang.',
          'Pakai daftar pilihan lewat menu Data, lalu Data Validation, supaya tulisannya seragam.',
          'Buat lembar rekap dengan rumus SUMIFS untuk uang dan COUNTIFS untuk jumlah orang.',
          'Kunci kolom yang berisi rumus lewat menu Review, lalu Protect Sheet.',
          'Coba dengan sepuluh baris contoh dan hitung ulang dengan kalkulator sebelum dipakai.',
        ],
        catatan: 'Cara tercepat adalah mengubah salah satu berkas di atas, bukan mulai dari lembar kosong.',
      },
    ],
    comparisonTable: {
      caption: 'Aplikasi RT Excel atau Aplikasi di HP?', ringkas: true,
      headers: ['Kebutuhan', 'Aplikasi RT Excel', 'DANAWARGA'],
      rows: [
        ['Biaya', 'Gratis, perlu Excel atau Google Sheets', 'Gratis'],
        ['Tanpa internet', 'Bisa', 'Perlu internet'],
        ['Dibuka dari HP', 'Bisa, tetapi kolomnya lebar', 'Dibuat untuk layar HP'],
        ['Warga mengisi data sendiri', 'Tidak langsung', 'Bisa'],
        ['Dipakai beberapa pengurus', 'Perlu berbagi berkas', 'Setiap pengurus punya akun'],
        ['Warga melihat iurannya', 'Pengurus mengirim rekap', 'Warga melihat dari akunnya'],
        ['Mengubah kolom sesuka hati', 'Bebas', 'Kolom tambahan di Data Warga'],
      ],
    },
    faqs: [
      ['Di mana download aplikasi RT Excel gratis?', 'Di halaman ini. Pilih berkasnya, lalu tekan tombol unduh. Tidak perlu login atau mengisi email.'],
      ['Apakah aplikasi RT Excel ini memakai makro?', 'Tidak. Semuanya berkas .xlsx biasa yang memakai rumus, jadi tidak perlu mengaktifkan makro saat membukanya.'],
      ['Apakah bisa dipakai untuk RW?', 'Bisa. Pakai satu berkas untuk setiap RT, lalu RW menjumlahkan hasil rekapnya. Cara ini juga membuat NIK warga tidak perlu dikirim ke RW.', { path: '/aplikasi-data-penduduk-rt-rw', label: 'Cara membuat rekap penduduk RW' }],
      ['Apakah bisa dibuka di Google Sheets?', 'Bisa. Unggah ke Google Drive, lalu buka dengan Google Sheets. Periksa lagi rumus dan tampilannya karena bisa sedikit berbeda.'],
      ['Apakah ada aplikasi RT/RW gratis selain Excel?', 'Ada. DANAWARGA gratis untuk data warga, iuran, kas, dan laporan. Aplikasinya dibuka lewat browser di HP atau laptop.', { path: '/aplikasi-rt-online-gratis', label: 'Lihat aplikasi RT online gratis' }],
    ],
    catatanAkhir: 'Semua nama dan angka di berkas contoh karangan.',
    ctaPanel: { judul: 'Excel Mulai Merepotkan?', isi: 'Coba DANAWARGA dengan akun demo. Anda bisa melihat data warga, iuran, dan kas yang sudah terisi sebelum memutuskan pindah.' },
    related: ['/aplikasi-pendataan-warga-gratis', '/panduan/cara-membuat-database-warga-rt', '/panduan/data-warga-rt-excel', '/buku-kas-rt-excel', '/contoh-kartu-iuran-rt', '/contoh-laporan-kas-rt-bulanan', '/administrasi-rt', '/aplikasi-kas-rt-vs-excel', '/panduan-migrasi-excel-ke-danawarga'],
  },
  {
    ...DASAR,
    path: '/aplikasi-data-penduduk-rt-rw',
    aplikasi: true,
    group: 'Fitur',
    title: 'Aplikasi Data Penduduk RT/RW: Cara Rekap dan Biayanya',
    h1: 'Aplikasi Data Penduduk RT/RW: Rekap per RT, Biaya, dan Cara Memilih',
    shortTitle: 'Aplikasi Data Penduduk RT/RW',
    description: 'Aplikasi data penduduk RT/RW untuk menghitung KK, jiwa, balita, dan lansia per RT. Lihat cara membuat rekap RW, menghitung biaya, dan memilih aplikasinya.',
    eyebrow: 'Data Penduduk Tingkat RW',
    tldr: 'Aplikasi data penduduk RT/RW dipakai untuk menghitung KK, jiwa, dan kelompok umur di lingkungan, lalu merangkumnya per RT. DANAWARGA bisa dipakai gratis untuk keperluan ini. Data resmi seperti KK dan KTP tetap diurus Dukcapil, sedangkan administrasi penduduk desa dikerjakan pemerintah desa.',
    sections: [
      {
        heading: 'Beda Data Penduduk RT, RW, dan Desa',
        paragraphs: ['Ketiganya mencatat orang yang sama, tetapi keperluannya berbeda. Karena itu aplikasinya juga tidak harus sama.'],
        tabel: {
          caption: 'Siapa Mencatat Apa', ringkas: true,
          polos: true,
          headers: ['Tingkat', 'Yang dicatat', 'Dipakai untuk'],
          rows: [
            ['RT', 'KK dan anggota keluarga', 'Urusan warga sehari-hari'],
            ['RW', 'Jumlah KK dan jiwa dari setiap RT', 'Rekap dan kegiatan bersama'],
            ['Desa', 'Buku induk, mutasi, dan rekapitulasi penduduk', 'Administrasi pemerintahan desa'],
            ['Dukcapil', 'KK, KTP, dan akta', 'Dokumen kependudukan resmi'],
          ],
        },
      },
      {
        heading: 'Cara Membuat Rekap Penduduk Tingkat RW',
        paragraphs: ['RW biasanya tidak memerlukan NIK semua orang. Minta setiap RT mengirim jumlahnya saja, lalu dijumlahkan.'],
        tabel: {
          caption: 'Contoh Rekap Penduduk RW', ringkas: true, polos: true,
          headers: ['RT', 'KK', 'Jiwa', 'Balita', 'Lansia'],
          rows: [
            ['RT 01', '42', '151', '12', '17'],
            ['RT 02', '38', '134', '9', '21'],
            ['RT 03', '45', '162', '14', '15'],
            ['Jumlah', '125', '447', '35', '53'],
          ],
        },
        gambar: [{ path: '/panduan-gambar/rekap-data-penduduk-rt-rw.webp', lebar: 720, tinggi: 556, alt: 'Rekap data penduduk tiga RT dijumlahkan menjadi data penduduk RW', keterangan: 'RW cukup menerima jumlahnya, bukan daftar nama dan NIK.' }],
        catatan: 'Samakan dulu batas umur balita dan lansia serta tanggal menghitungnya. Kalau berbeda, angkanya tidak bisa dijumlahkan dengan benar.',
      },
      {
        heading: 'Dua Cara Memakai DANAWARGA untuk RW',
        daftarFitur: true,
        bullets: [
          'Setiap RT mengelola sendiri: buat satu komunitas untuk setiap RT. Admin RT melihat data warganya, lalu mengirim angka statistik ke RW.',
          'RW mengelola semuanya: buat satu komunitas RW, lalu tambahkan kolom pilihan bernama RT yang berisi RT 01, RT 02, dan seterusnya. Jumlah KK per RT terhitung otomatis, dan daftar warganya bisa disaring per RT.',
        ],
        gambar: [
          { path: '/panduan-gambar/statistik-data-warga-rt.webp', lebar: 585, tinggi: 1110, hp: true, alt: 'Statistik aplikasi data penduduk RT/RW: jumlah KK, jumlah jiwa, dan kelompok umur', keterangan: 'Statistik satu RT di DANAWARGA, memakai data karangan.' },
          { path: '/panduan-gambar/tambah-kolom-data-warga.webp', lebar: 585, tinggi: 642, hp: true, alt: 'Menambah kolom pilihan sendiri di aplikasi data penduduk RT/RW', keterangan: 'Contoh menambah kolom pilihan. Kolom RT dibuat dengan cara yang sama.' },
        ],
        catatan: 'Pada cara kedua, admin RW bisa melihat data semua keluarga. Pilih cara pertama kalau setiap RT ingin memegang datanya sendiri.',
      },
      {
        heading: 'Berapa Harga Aplikasi RT/RW?',
        paragraphs: [
          'Harganya tergantung penyedia. Ada yang gratis, ada yang dihitung per rumah setiap bulan, ada yang memakai paket, dan ada yang dibuat khusus dengan sekali bayar. DANAWARGA gratis, tanpa biaya langganan.',
          'Untuk aplikasi berbayar, hitung biayanya setahun, bukan sebulan. Contoh dengan tarif karangan:',
        ],
        tabel: {
          caption: 'Contoh Menghitung Biaya Setahun', polos: true,
          headers: ['Rincian', 'Angka'],
          rows: [
            ['Tarif per rumah per bulan', 'Rp1.000'],
            ['Jumlah rumah', '125'],
            ['Biaya sebulan', 'Rp125.000'],
            ['Biaya setahun', 'Rp1.500.000'],
          ],
        },
        catatan: 'Tanyakan juga biaya pemasangan, batas jumlah warga, dan apakah data masih bisa diunduh setelah berhenti berlangganan.',
      },
      {
        heading: 'Aplikasi Berbasis Web atau Diunduh?',
        paragraphs: ['Aplikasi berbasis web dibuka lewat browser, jadi bisa dipakai di HP dan laptop tanpa mengunduh berkas APK. DANAWARGA termasuk jenis ini dan bisa dipasang ke layar utama HP supaya mudah dibuka.'],
        tautan: ['Cara memasangnya ada di', '/download-aplikasi-rt', 'panduan download aplikasi RT', 'untuk Android dan iPhone.'],
      },
      {
        heading: 'Aplikasi untuk Data Penduduk Desa',
        paragraphs: [
          'Pemerintah desa punya kebutuhan yang lebih luas, seperti Buku Induk Penduduk dan Buku Mutasi Penduduk. Untuk itu, desa memerlukan sistem informasi desa. Tanyakan ke kecamatan atau kabupaten apakah sudah ada sistem yang dipakai bersama.',
          'DANAWARGA tidak menggantikan sistem desa dan tidak terhubung ke sana. Aplikasi ini untuk pengurus lingkungan: RT, RW, dan perumahan.',
        ],
      },
      {
        heading: 'Yang Perlu Ditanyakan Sebelum Memilih',
        bullets: [
          'Siapa saja yang bisa melihat NIK dan nomor KK?',
          'Apakah warga yang tidak memakai HP tetap bisa didata?',
          'Apakah umur dan jumlah jiwa dihitung otomatis?',
          'Apakah datanya bisa diunduh ke Excel?',
          'Apa yang terjadi pada data saat pengurus berganti?',
        ],
        gambar: [{ path: '/panduan-gambar/cari-data-lansia-unduh-excel.webp', lebar: 585, tinggi: 996, hp: true, alt: 'Menyaring data penduduk lansia di aplikasi RT/RW lalu mengunduhnya ke Excel', keterangan: 'Data disaring dulu, lalu diunduh seperlunya.' }],
        tautan: ['Cara warga mengisi datanya dijelaskan di', '/aplikasi-pendataan-warga-gratis', 'aplikasi data warga RT gratis', 'dari DANAWARGA.'],
      },
    ],
    faqs: [
      ['Apa aplikasi data penduduk RT/RW yang gratis?', 'DANAWARGA bisa dipakai gratis untuk mencatat KK dan anggota keluarga serta menghitung statistiknya, tanpa batas jumlah KK. Kalau lebih suka Excel, tersedia juga berkas gratis tanpa login.', { path: '/aplikasi-rt-rw-excel-gratis', label: 'Lihat aplikasi RT/RW Excel gratis' }],
      ['Berapa harga aplikasi RT/RW?', 'Tergantung penyedianya, mulai dari gratis sampai berlangganan per rumah. Hitung biaya setahun untuk semua rumah sebelum memilih. DANAWARGA tidak memungut biaya langganan.'],
      ['Bagaimana cara membuat data penduduk di RT?', 'Mulai dari daftar rumah, catat setiap KK, lalu anggota keluarganya. Periksa jumlahnya sebelum dikirim ke RW atau kelurahan.', { path: '/panduan/cara-mendata-warga-rt', label: 'Cara mendata warga RT' }],
      ['Aplikasi apa yang cocok untuk data penduduk desa?', 'Desa memerlukan sistem informasi desa yang mendukung administrasi penduduk. Tanyakan dulu ke kecamatan atau kabupaten apakah sudah ada sistem yang dipakai bersama.'],
      ['Bagaimana cara mengecek RT dan RW tempat tinggal?', 'Lihat alamat di Kartu Keluarga atau KTP. Kalau baru pindah atau alamatnya belum diperbarui, tanyakan ke pengurus lingkungan atau kelurahan. DANAWARGA tidak menyediakan pencarian RT dan RW dari NIK.'],
      ['Apakah datanya terhubung ke Dukcapil?', 'Tidak. Perubahan KK, KTP, dan akta tetap diurus lewat Dukcapil.'],
    ],
    sumber: [
      SUMBER_BUKU_DESA,
    ],
    catatanAkhir: 'Jumlah penduduk dan tarif di halaman ini hanya contoh.',
    ctaPanel: { judul: 'Lihat Statistik Warga yang Sudah Terisi', isi: DEMO },
    related: ['/aplikasi-pendataan-warga-gratis', '/rekomendasi-aplikasi-data-warga-rt', '/aplikasi-data-warga-rt-digital', '/panduan/cara-mendata-warga-rt', '/panduan/cara-membuat-database-warga-rt', '/aplikasi-rt-rw-excel-gratis', '/sistem-informasi-manajemen-rt', '/aplikasi-lapor-tamu-rt'],
  },
  {
    ...DASAR,
    path: '/rekomendasi-aplikasi-data-warga-rt',
    group: 'Fitur',
    title: 'Rekomendasi Aplikasi Data Warga RT dan Cara Memilihnya',
    h1: 'Rekomendasi Aplikasi Data Warga RT Sesuai Kebutuhan',
    shortTitle: 'Rekomendasi Aplikasi Data Warga RT',
    description: 'Rekomendasi aplikasi data warga RT menurut kebutuhan: Excel, program di laptop, atau aplikasi HP. Bandingkan biaya, batas KK, dan cara warga mengisi data.',
    priority: '0.9',
    eyebrow: 'Panduan Memilih Aplikasi',
    aplikasi: true,
    tldr: 'Untuk RT yang ingin warga mengisi datanya sendiri dari HP, DANAWARGA bisa dipakai gratis tanpa batas jumlah KK. Kalau data hanya dipegang satu orang dan harus bisa dibuka tanpa internet, Excel sudah cukup. Sebelum memilih, periksa batas paket gratisnya, siapa yang bisa melihat NIK, dan apakah datanya bisa diunduh.',
    sections: [
      {
        heading: 'Rekomendasi Singkat Menurut Kebutuhan',
        paragraphs: ['Tidak ada satu aplikasi yang cocok untuk semua RT. Mulailah dari cara kerja pengurus dan warga di tempat Anda.'],
        tabel: {
          caption: 'Aplikasi Data Warga yang Cocok',
          polos: true,
          ringkas: true,
          headers: ['Keadaan RT Anda', 'Yang disarankan'],
          rows: [
            ['Warga bisa mengisi dari HP', 'DANAWARGA'],
            ['Jumlah KK banyak dan ingin tetap gratis', 'DANAWARGA'],
            ['Data warga ingin dipakai juga untuk iuran dan surat', 'DANAWARGA'],
            ['Hanya satu pengurus yang mengurus data', 'Excel'],
            ['Tidak ada internet', 'Excel atau program di laptop'],
            ['Kelurahan sudah menyediakan sistem', 'Pakai sistem dari kelurahan'],
          ],
        },
        gambar: [{ path: '/panduan-gambar/pilih-aplikasi-data-warga-rt.webp', lebar: 720, tinggi: 696, alt: 'Cara memilih aplikasi data warga RT: pakai Excel, program laptop, atau DANAWARGA', keterangan: 'Jawab tiga pertanyaan ini sebelum memilih.' }],
        catatan: 'Halaman ini ditulis oleh tim DANAWARGA. Karena itu, keadaan yang lebih cocok memakai cara lain juga kami tulis.',
      },
      {
        heading: 'Empat Jenis Aplikasi Data Warga RT',
        tabel: {
          caption: 'Perbandingan Jenis Aplikasi Data Warga',
          polos: true,
          ringkas: true,
          headers: ['Jenis', 'Kelebihan', 'Yang perlu diperhatikan'],
          rows: [
            ['Excel atau spreadsheet', 'Gratis dan bebas diubah', 'Pengurus mengetik semuanya'],
            ['Program di laptop', 'Bisa tanpa internet', 'Data ada di satu laptop'],
            ['Aplikasi dengan paket gratis', 'Fiturnya siap pakai', 'Periksa batas KK dan masa gratisnya'],
            ['Aplikasi gratis tanpa batas KK, seperti DANAWARGA', 'Warga mengisi sendiri', 'Perlu internet'],
          ],
        },
      },
      {
        heading: 'Kenapa DANAWARGA Cocok untuk Mendata Warga RT?',
        daftarFitur: true,
        bullets: [
          'Gratis: tidak ada biaya langganan atau paket berbayar.',
          'Jumlah KK tidak dibatasi: satu keluarga bisa berisi sampai 30 orang.',
          'Warga mengisi sendiri: pengurus tidak perlu menyalin formulir.',
          'Warga tanpa HP tetap terdata: admin bisa mengisikan datanya.',
          'Kolom bisa dipilih: NIK, tanggal lahir, agama, dan data lain hanya diminta kalau diperlukan. Kolom sendiri juga bisa ditambah.',
          'Hasil langsung terhitung: jumlah KK, jiwa, balita, dan lansia tampil otomatis.',
          'Bisa diunduh: hasil saringan disimpan ke Excel dengan kolom yang dipilih.',
          'Akses dibatasi: admin melihat semua data, warga hanya melihat keluarganya sendiri.',
        ],
        gambar: [
          { path: '/panduan-gambar/aplikasi-pendataan-warga-rt.webp', lebar: 585, tinggi: 1110, hp: true, alt: 'Aplikasi data warga RT DANAWARGA berisi daftar keluarga dan status pengisian', keterangan: 'Daftar keluarga di menu Data Warga, memakai data karangan.' },
          { path: '/panduan-gambar/statistik-data-warga-rt.webp', lebar: 585, tinggi: 1110, hp: true, alt: 'Statistik aplikasi data warga RT: jumlah KK, jumlah jiwa, kelompok umur, dan jenis kelamin', keterangan: 'Statistik terhitung dari data yang diisi warga.' },
        ],
        tautan: ['Langkah memakainya ada di halaman', '/aplikasi-pendataan-warga-gratis', 'aplikasi data warga RT gratis', 'dari DANAWARGA.'],
      },
      {
        heading: 'Kapan DANAWARGA Kurang Cocok?',
        bullets: [
          'Lokasi Anda sulit mendapat internet. Aplikasinya perlu sambungan untuk menyimpan data.',
          'Data KK sudah lengkap di Excel dan ingin dipindahkan sekaligus. Excel baru bisa dipakai untuk mengimpor daftar warga, sedangkan isi KK diisi lewat formulir.',
          'Anda memerlukan data resmi Dukcapil atau pemeriksaan NIK. DANAWARGA tidak terhubung ke sistem pemerintah.',
        ],
        tautan: ['Lebih cocok memakai Excel? Ambil berkasnya di', '/aplikasi-rt-rw-excel-gratis', 'aplikasi RT/RW Excel gratis', 'tanpa login.'],
      },
      {
        heading: 'Cara Membaca Kata "Gratis" pada Aplikasi',
        paragraphs: ['Arti gratis bisa berbeda di setiap aplikasi. Tanyakan hal berikut sebelum memasukkan data semua warga:'],
        bullets: [
          'Berapa KK atau warga yang boleh dimasukkan tanpa membayar?',
          'Apakah gratis seterusnya atau hanya selama masa percobaan?',
          'Apakah unduhan Excel termasuk yang gratis?',
          'Apa yang terjadi pada data kalau RT berhenti memakai?',
        ],
      },
      {
        heading: 'Coba Dulu dengan Lima Keluarga',
        steps: [
          'Masukkan lima keluarga contoh, jangan langsung data semua warga.',
          'Minta satu warga mengisi datanya sendiri dari HP.',
          'Lihat apakah jumlah KK dan jiwanya sudah benar.',
          'Cari satu kelompok, misalnya lansia, lalu unduh hasilnya.',
          'Masuk sebagai warga dan pastikan data keluarga lain tidak terlihat.',
        ],
        catatan: 'Di DANAWARGA, langkah ini bisa dicoba dengan akun demo yang sudah berisi data karangan.',
      },
    ],
    faqs: [
      ['Apa aplikasi data warga RT yang direkomendasikan?', 'Untuk RT yang ingin warga mengisi sendiri dari HP, DANAWARGA bisa dipakai gratis tanpa batas jumlah KK. Kalau datanya hanya diurus satu orang, Excel juga cukup.'],
      ['Apakah ada aplikasi data warga RT gratis tanpa batas KK?', 'Ada. DANAWARGA tidak membatasi jumlah KK dan tidak memungut biaya langganan. Satu keluarga bisa berisi sampai 30 orang.'],
      ['Aplikasi data warga apa yang bisa dipakai di HP dan laptop?', 'DANAWARGA dibuka lewat browser di Android, iPhone, dan laptop dengan akun yang sama. Tidak perlu mengunduh berkas APK.', { path: '/download-aplikasi-rt', label: 'Cara memasang di layar utama HP' }],
      ['Apakah warga harus punya akun?', 'Tidak harus. Warga yang punya akun bisa mengisi sendiri, sedangkan yang lain bisa diisikan oleh admin.'],
      ['Apakah aplikasi data warga aman untuk NIK dan KK?', 'Periksa siapa yang bisa membukanya dan apakah datanya disimpan terenkripsi. Di DANAWARGA, Data Warga disimpan terenkripsi, dan NIK serta KK hanya diminta kalau admin mengaktifkannya.'],
      ['Bisakah data warga dipakai juga untuk iuran?', 'Bisa. Di DANAWARGA, daftar warga dipakai untuk mencatat iuran dan tunggakan di komunitas yang sama.', { path: '/aplikasi-iuran-kas-rt-rw', label: 'Lihat pencatatan iuran RT' }],
    ],
    catatanAkhir: 'Contoh di halaman ini memakai data karangan. Keterangan tentang DANAWARGA diperiksa pada 2 Januari 2027.',
    ctaPanel: { judul: 'Coba Sebelum Memutuskan', isi: DEMO },
    related: ['/aplikasi-pendataan-warga-gratis', '/aplikasi-data-warga-rt-digital', '/aplikasi-rt-rw-excel-gratis', '/aplikasi-data-penduduk-rt-rw', '/panduan/cara-mendata-warga-rt', '/panduan/data-warga-rt-excel', '/aplikasi-rt-online-gratis'],
  },
];
