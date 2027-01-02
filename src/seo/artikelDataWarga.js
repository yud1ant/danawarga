// Klaster data warga, 30 Des 2026. Digabung ke SEO_PAGES di seoCatalog.js. Pembagian perannya:
// - /aplikasi-pendataan-warga-gratis (artikelDataMasjid.js): "aplikasi data warga RT gratis", mendata KK dan keluarga.
// - /aplikasi-data-warga-rt-digital: "aplikasi data warga" dan "database warga", cara data tersusun dan diserahkan.
// - /panduan/data-warga-rt-excel: format, buku, dan formulir di Excel, tanpa aplikasi.
// Klaim fitur harus cocok dengan src/lib/dataWarga.js, DirektoriPage.jsx, dan impor di WargaPage.

const TGL = '2026-12-30';
const TGL_UBAH = '2027-01-02';

export const ARTIKEL_DATA_WARGA = [
  {
    path: '/aplikasi-data-warga-rt-digital',
    aplikasi: true,
    group: 'Fitur',
    type: 'article',
    title: 'Aplikasi Data Warga & Database Warga untuk RT/RW',
    h1: 'Aplikasi Data Warga: Database Warga RT, KK, NIK, dan Arsip',
    shortTitle: 'Aplikasi Data Warga RT/RW',
    description:
      'Aplikasi data warga untuk RT/RW: daftar warga, KK, NIK, dan anggota keluarga dalam satu database yang terhubung ke iuran dan mudah diserahkan ke pengurus baru.',
    datePublished: '2026-05-24',
    dateModified: TGL_UBAH,
    changefreq: 'monthly',
    priority: '0.8',
    eyebrow: 'Database Warga Digital',
    tldr:
      'Aplikasi data warga menyimpan daftar warga dan data keluarganya di satu tempat, bukan di buku, Excel, dan chat yang terpisah. Di DANAWARGA, daftar warga dipakai untuk iuran dan pengumuman, sedangkan KK, NIK, dan anggota keluarga disimpan terenkripsi di fitur Data Warga. Saat pengurus berganti, datanya tetap ada di komunitas.',
    sections: [
      {
        heading: 'Apa Itu Aplikasi Data Warga?',
        paragraphs: [
          'Aplikasi data warga adalah alat untuk mencatat siapa saja yang tinggal di satu RT atau RW, lalu memakainya untuk iuran, pengumuman, dan laporan. Banyak pengurus menyebutnya database warga: satu sumber data yang dipakai bersama, bukan salinan yang berbeda-beda di HP setiap pengurus.',
          'Yang membedakannya dari catatan biasa adalah hubungan antardata. Nama warga cukup ditulis sekali, lalu dipakai lagi saat mencatat iuran, melihat tunggakan, atau membuat laporan.',
        ],
      },
      {
        heading: 'Dua Bagian Data Warga di DANAWARGA',
        paragraphs: ['Data untuk urusan harian dipisahkan dari data kependudukan, karena yang boleh melihatnya juga berbeda.'],
        tabel: {
          caption: 'Daftar Warga dan Data Warga',
          ringkas: true,
          polos: true,
          headers: ['Bagian', 'Isinya', 'Yang bisa melihat'],
          rows: [
            ['Daftar Warga', 'Akun, nama, alamat, dan wilayah koordinator', 'Sesama warga lewat Direktori, tanpa nomor HP'],
            ['Data Warga', 'KK, NIK, anggota keluarga, dan kolom tambahan', 'Admin, dan warga untuk keluarganya sendiri'],
          ],
        },
        gambar: [{
          path: '/panduan-gambar/aplikasi-pendataan-warga-rt.webp', lebar: 585, tinggi: 1110, hp: true,
          alt: 'Database warga RT di aplikasi data warga DANAWARGA berisi daftar keluarga dan status pengisian',
          keterangan: 'Daftar keluarga di fitur Data Warga, memakai data demo.',
        }],
        tautan: ['Langkah mengisi KK dan anggota keluarga ada di halaman', '/aplikasi-pendataan-warga-gratis', 'aplikasi data warga RT gratis', 'dari DANAWARGA.'],
      },
      {
        heading: 'Contoh Susunan Database Warga RT',
        paragraphs: ['Susunan yang rapi membuat data mudah dicari dan dihitung. Pakai aturan sederhana ini, baik di aplikasi maupun di Excel:'],
        bullets: [
          'Satu keluarga satu nomor KK, dan satu orang satu NIK. Nama bisa sama, nomor tidak.',
          'Simpan tanggal lahir, bukan umur. Umur berubah setiap tahun, tanggal lahir tidak.',
          'Pakai pilihan yang tetap untuk pekerjaan, pendidikan, dan status tinggal, supaya bisa dihitung.',
          'Tandai warga yang pindah atau meninggal. Jangan langsung dihapus, karena catatannya masih mungkin diperlukan.',
        ],
        gambar: [{
          path: '/panduan-gambar/data-anggota-keluarga-satu-kk.webp', lebar: 585, tinggi: 1038, hp: true,
          alt: 'Data satu KK di aplikasi data warga berisi kepala keluarga dan dua anak',
          keterangan: 'Satu keluarga dengan tiga anggota, memakai data karangan.',
        }],
      },
      {
        heading: 'Data Warga yang Terhubung ke Iuran dan Administrasi',
        daftarFitur: true,
        bullets: [
          'Iuran dan tunggakan: pembayaran dicatat atas nama warga, jadi riwayatnya bisa dilihat per orang.',
          'Koordinator wilayah: warga bisa dibagi per dawis atau blok supaya penagihan lebih ringan.',
          'Direktori: sesama warga bisa mencari nama, wilayah, dan alamat. Nomor HP sengaja tidak ditampilkan.',
          'Lapor tamu: warga melaporkan tamu yang menginap, dan pengurus melihat catatannya.',
          'Inventaris dan arsip: barang dan dokumen RT dicatat di komunitas yang sama.',
        ],
      },
      {
        heading: 'Memindahkan Data Warga dari Buku atau Excel',
        steps: [
          'Rapikan dulu daftar lama. Hapus nama ganda dan tandai yang sudah pindah.',
          'Masukkan daftar warga lewat template impor di menu Warga, lewat tombol Undang, atau satu per satu.',
          'Nyalakan fitur Data Warga dari Dashboard admin dan pilih kolom yang diperlukan.',
          'Ajak warga mengisi data keluarganya, atau isikan untuk yang tidak memakai aplikasi.',
          'Cocokkan jumlah KK di aplikasi dengan catatan lama sebelum berhenti memakai buku.',
        ],
        catatan: 'KK dan anggota keluarga diisi lewat formulir di aplikasi. Template impor hanya untuk daftar warga.',
        gambar: [{
          path: '/panduan-gambar/warga-belum-mengisi-data.webp', lebar: 585, tinggi: 939, hp: true,
          alt: 'Daftar warga yang belum mengisi data beserta tombol Isikan untuk pengurus',
          keterangan: 'Bagian Belum menunjukkan siapa yang perlu diingatkan atau diisikan.',
        }],
        tautan: ['Datanya belum pernah dirapikan? Mulai dari', '/panduan/data-warga-rt-excel', 'format data warga RT Excel', 'yang bisa diunduh gratis.'],
      },
      {
        heading: 'Yang Perlu Diperiksa Sebelum Memilih Aplikasi',
        bullets: [
          'Siapa yang bisa melihat NIK dan nomor KK? Tidak semua pengurus perlu membukanya.',
          'Apakah datanya bisa diunduh? Pengurus sebaiknya tidak bergantung pada satu aplikasi.',
          'Apakah warga tanpa HP tetap bisa didata? Harus ada cara mengisikan lewat pengurus.',
          'Berapa biayanya setelah masa percobaan? Tanyakan sebelum memasukkan data semua warga.',
        ],
        gambar: [{
          path: '/panduan-gambar/cari-data-lansia-unduh-excel.webp', lebar: 585, tinggi: 996, hp: true,
          alt: 'Mencari data lansia di database warga RT lalu mengunduhnya ke Excel',
          keterangan: 'Contoh saringan lansia. Hasilnya bisa diunduh ke Excel.',
        }],
      },
      {
        heading: 'Serah Terima Data Saat Pengurus Berganti',
        paragraphs: [
          'Data warga milik komunitas, bukan milik pengurus yang sedang menjabat. Di aplikasi, pengurus baru cukup diberi peran, lalu peran pengurus lama dicabut. Riwayat iuran dan data keluarga tidak perlu disalin ulang.',
          'Berkas yang pernah diunduh ke HP atau laptop pengurus lama sebaiknya dihapus setelah serah terima.',
        ],
      },
    ],
    faqs: [
      [
        'Apa aplikasi database warga RT yang gratis?',
        'DANAWARGA bisa dipakai gratis untuk daftar warga, KK, NIK, dan anggota keluarga, tanpa batas jumlah KK. Aplikasinya dibuka lewat browser HP atau laptop, jadi tidak perlu mengunduh berkas APK.',
      ],
      [
        'Apakah bisa dipakai untuk tingkat RW?',
        'Bisa. Warga dapat dibagi menurut wilayah koordinator, misalnya per RT. Kalau setiap RT ingin mengelola datanya sendiri, buat komunitas terpisah untuk masing-masing RT.',
      ],
      [
        'Apakah aplikasi data warga bisa untuk cek NIK atau data Dukcapil?',
        'Tidak. DANAWARGA hanya menyimpan data yang diisi warga dan pengurus. Pemeriksaan NIK serta perubahan KK atau KTP tetap lewat layanan Dukcapil.',
      ],
      [
        'Apakah data warga ikut terlihat oleh semua warga?',
        'Tidak. Di aplikasi, warga hanya melihat KK dan NIK keluarganya sendiri. Direktori hanya menampilkan nama, foto, wilayah, dan alamat, tanpa nomor HP.',
      ],
      [
        'Lebih baik memakai Excel atau aplikasi?',
        'Excel cukup kalau datanya diurus satu orang dan jarang berubah. Aplikasi lebih memudahkan kalau warga perlu mengisi sendiri, pengurusnya lebih dari satu, atau datanya dipakai untuk iuran.',
      ],
    ],
    ctaPanel: {
      judul: 'Mau Melihat Contoh Database Warga?',
      isi: 'Masuk dengan akun demo, pilih RT 05 Griya Melati, lalu buka menu Warga dan Data Warga. Semua nama dan nomornya karangan.',
    },
    related: [
      '/administrasi-rt',
      '/surat',
      '/aplikasi-pendataan-warga-gratis',
      '/rekomendasi-aplikasi-data-warga-rt',
      '/panduan/cara-membuat-database-warga-rt',
      '/aplikasi-data-penduduk-rt-rw',
      '/panduan/data-warga-rt-excel',
      '/aplikasi-lapor-tamu-rt',
      '/pencatatan-inventaris-barang-rt',
      '/sistem-informasi-manajemen-rt',
      '/aplikasi-iuran-kas-rt-rw',
    ],
  },
  {
    path: '/panduan/data-warga-rt-excel',
    group: 'Edukasi',
    type: 'article',
    title: 'Data Warga RT Excel: Format, Buku & Formulir Gratis',
    h1: 'Data Warga RT di Excel: Contoh Format, Buku, dan Formulir',
    shortTitle: 'Format Data Warga RT Excel',
    description:
      'Unduh format data warga RT Excel gratis tanpa login: buku data warga, formulir pendataan siap cetak, rekap otomatis, dan catatan warga pindah.',
    datePublished: TGL,
    dateModified: TGL_UBAH,
    changefreq: 'monthly',
    priority: '0.85',
    eyebrow: 'Panduan Sekretaris RT',
    tldr:
      'Cara paling mudah membuat data warga RT di Excel adalah satu baris untuk satu orang, dengan nomor KK yang sama untuk satu keluarga. Unduh berkas gratis di halaman ini: ada buku data warga, rekap otomatis, formulir untuk dicetak, dan catatan perubahan warga. Isi kolom yang diperlukan saja, lalu simpan berkasnya di tempat yang aman.',
    unduhan: {
      judul: 'Unduh Format Data Warga RT (Excel)',
      isi: 'Satu berkas berisi empat lembar: Data Warga untuk 200 orang, Rekap otomatis, Formulir siap cetak, dan Perubahan Warga. Gratis, tanpa login.',
      berkas: [{ path: '/unduhan/format-data-warga-rt.xlsx', label: 'Unduh Excel (.xlsx)' }],
    },
    sections: [
      {
        heading: 'Contoh Data Warga RT yang Sudah Terisi',
        paragraphs: ['Satu keluarga ditulis berurutan dengan nomor KK yang sama. Dari susunan ini, jumlah KK dan jumlah jiwa bisa dihitung langsung.'],
        tabel: {
          caption: 'Contoh Isi Data Warga (Nama Karangan)',
          ringkas: true,
          headers: ['Nama', 'Hubungan', 'Tanggal lahir', 'Status tinggal'],
          rows: [
            ['Bambang Setiawan', 'Kepala keluarga', '29-08-1989', 'Tinggal tetap'],
            ['Nina Setiawan', 'Istri', '12-10-1991', 'Tinggal tetap'],
            ['Bagas Setiawan', 'Anak', '03-06-2016', 'Tinggal tetap'],
            ['Yuni Astuti', 'Kepala keluarga', '22-12-1998', 'Tinggal sementara'],
          ],
        },
        gambar: [{
          path: '/panduan-gambar/contoh-format-data-warga-rt.webp', lebar: 1000, tinggi: 283,
          alt: 'Contoh data warga RT Excel dengan kolom nomor KK, alamat, nama, hubungan keluarga, NIK, dan umur',
          keterangan: 'Lembar Data Warga. Kolom umur terisi sendiri dari tanggal lahir.',
        }],
      },
      {
        heading: 'Isi Buku Data Warga RT di Berkas Ini',
        tabel: {
          caption: 'Empat Lembar dan Kegunaannya',
          polos: true,
          headers: ['Lembar', 'Dipakai untuk'],
          rows: [
            ['Data Warga', 'Catatan utama: KK, NIK, keluarga, pekerjaan, dan status tinggal'],
            ['Rekap', 'Jumlah KK, jiwa, kelompok umur, pekerjaan, dan pendidikan'],
            ['Formulir', 'Dicetak dan dibagikan, satu lembar untuk satu keluarga'],
            ['Perubahan Warga', 'Mencatat warga yang lahir, meninggal, datang, atau pindah'],
          ],
        },
        gambar: [{
          path: '/panduan-gambar/contoh-rekap-data-warga-rt.webp', lebar: 1000, tinggi: 370,
          alt: 'Rekap buku data warga RT di Excel: jumlah KK, jiwa, kelompok umur, pekerjaan, dan pendidikan',
          keterangan: 'Lembar Rekap. Semua angkanya dihitung dari lembar Data Warga.',
        }],
      },
      {
        heading: 'Cara Membuat Data Warga RT di Excel',
        steps: [
          'Unduh berkasnya, lalu ganti nama RT di bagian atas lembar Data Warga.',
          'Cetak lembar Formulir dan bagikan satu lembar untuk setiap keluarga.',
          'Hapus delapan baris contoh di lembar Data Warga. Biarkan kolom No dan Umur karena berisi rumus.',
          'Salin isi formulir ke kolom kuning, satu baris untuk satu orang.',
          'Periksa sel yang berubah merah. Artinya NIK atau nomor KK belum 16 angka.',
          'Buka lembar Rekap dan cocokkan jumlah KK dengan jumlah formulir yang kembali.',
        ],
        catatan: 'Kalau membuat tabel sendiri dari awal, ubah dulu kolom NIK dan nomor KK menjadi format Teks. Excel hanya menyimpan 15 angka dengan tepat, sehingga angka ke-16 bisa berubah menjadi nol.',
      },
      {
        heading: 'Contoh Formulir Pendataan Warga RT',
        paragraphs: ['Formulir berisi nomor KK, alamat, nomor HP, status rumah, dan tabel untuk delapan anggota keluarga. Susunannya mengikuti kolom di lembar Data Warga supaya mudah disalin.'],
        gambar: [{
          path: '/panduan-gambar/contoh-formulir-pendataan-warga-rt.webp', lebar: 1000, tinggi: 540,
          alt: 'Contoh formulir pendataan warga RT siap cetak berisi nomor KK, alamat, dan tabel anggota keluarga',
          keterangan: 'Lembar Formulir. Ukurannya sudah diatur untuk kertas A4 mendatar.',
        }],
        bullets: [
          'Jelaskan data dipakai untuk apa dan siapa yang menyimpannya.',
          'Kumpulkan langsung ke pengurus, jangan lewat foto di grup.',
          'Setelah disalin, simpan formulir di tempat terkunci atau hancurkan.',
        ],
      },
      {
        heading: 'Bedanya Buku Data Warga RT dan Buku Induk Penduduk',
        paragraphs: [
          'Buku Induk Penduduk adalah buku administrasi desa. Permendagri 47 Tahun 2016 Pasal 6 mencantumkannya bersama Buku Mutasi Penduduk Desa, Buku Rekapitulasi Jumlah Penduduk, Buku Penduduk Sementara, serta Buku KTP dan Buku Kartu Keluarga.',
          'Buku data warga RT adalah catatan pengurus untuk membantu urusan lingkungan. Bentuknya tidak harus sama. Kalau desa atau kelurahan memberi format sendiri, pakai format itu untuk laporan.',
        ],
      },
      {
        heading: 'Supaya Data Tetap Benar dan Tidak Tersebar',
        bullets: [
          'Tunjuk satu orang yang mengubah berkas, supaya tidak ada dua versi.',
          'Catat perubahan saat terjadi, lalu periksa ulang seluruh data setahun sekali.',
          'Pasang kata sandi lewat File, Info, Protect Workbook, Encrypt with Password.',
          'Kalau kelurahan meminta jumlah balita, kirim jumlahnya saja, bukan seluruh berkas.',
        ],
        gambar: [{
          path: '/panduan-gambar/lengkapi-data-keluarga-di-home.webp', lebar: 585, tinggi: 786, hp: true,
          alt: 'Kartu Lengkapi data keluarga di halaman Home aplikasi DANAWARGA',
          keterangan: 'Warga cukup mengetuk kartu ini untuk mulai mengisi, tanpa formulir kertas.',
        }],
        tautan: ['Kalau warga ingin mengisi datanya sendiri dari HP, pakai', '/aplikasi-pendataan-warga-gratis', 'aplikasi data warga RT gratis', 'dari DANAWARGA.'],
      },
    ],
    faqs: [
      [
        'Bagaimana cara membuat data warga RT?',
        'Tentukan data yang diperlukan, bagikan formulir ke setiap keluarga, lalu salin ke satu tabel dengan satu baris untuk satu orang. Setelah itu cocokkan jumlah KK dan perbarui setiap ada warga yang datang atau pindah.',
      ],
      [
        'Bagaimana cara membuat database warga RT di Excel?',
        'Buat kolom nomor KK, alamat, nama, hubungan keluarga, NIK, jenis kelamin, tanggal lahir, dan status tinggal. Ubah kolom NIK dan KK menjadi Teks, lalu pakai daftar pilihan supaya tulisannya seragam. Berkas di halaman ini sudah disiapkan seperti itu.',
        { path: '/panduan/cara-membuat-database-warga-rt', label: 'Contoh database dengan tabel yang terhubung' },
      ],
      [
        'Bagaimana contoh formulir pendataan warga RT?',
        'Bagian atas berisi nomor KK, alamat, nomor HP, dan status rumah. Di bawahnya ada tabel anggota keluarga: nama, hubungan, NIK, tanggal lahir, pekerjaan, dan pendidikan. Contohnya ada di lembar Formulir.',
      ],
      [
        'Aplikasi administrasi RT Excel apa yang gratis?',
        'Berkas data warga di halaman ini gratis. Kami juga menyediakan buku kas, kartu iuran, dan laporan bulanan dalam bentuk Excel, semuanya tanpa login.',
        { path: '/aplikasi-rt-rw-excel-gratis', label: 'Lihat semua aplikasi RT Excel' },
      ],
      [
        'Apa saja buku yang harus ada di RT?',
        'Aturannya bisa berbeda di setiap daerah, jadi tanyakan ke kelurahan atau desa. Yang umum dipakai adalah buku data warga, buku kas, buku tamu, buku inventaris, buku surat pengantar, dan buku notulen rapat.',
        { path: '/administrasi-rt', label: 'Buku administrasi RT dan pembagian tugasnya' },
      ],
      [
        'Apakah berkas ini bisa dibuka di Google Sheets atau HP?',
        'Bisa dibuka, tetapi tampilannya dapat sedikit berbeda. Untuk mencetak formulir, sebaiknya pakai Excel di laptop.',
      ],
    ],
    sumber: [
      {
        judul: 'Permendagri 47 Tahun 2016 tentang Administrasi Pemerintahan Desa, Pasal 6 (PDF)',
        url: 'https://peraturan.go.id/files/bn1100-2016.pdf',
      },
    ],
    catatanAkhir: 'Nama, NIK, dan nomor KK di halaman dan berkas contoh ini karangan.',
    ctaPanel: {
      judul: 'Capek Menyalin Formulir ke Excel?',
      isi: 'Di DANAWARGA, warga bisa mengisi data keluarganya sendiri dari HP dan rekapnya terhitung otomatis. Coba dulu dengan akun demo.',
    },
    related: [
      '/administrasi-rt',
      '/surat',
      '/panduan/cara-mendata-warga-rt',
      '/panduan/cara-membuat-database-warga-rt',
      '/aplikasi-rt-rw-excel-gratis',
      '/aplikasi-pendataan-warga-gratis',
      '/aplikasi-data-warga-rt-digital',
      '/buku-kas-rt-excel',
      '/contoh-kartu-iuran-rt',
      '/pencatatan-inventaris-barang-rt',
      '/aplikasi-lapor-tamu-rt',
    ],
  },
];
