// Artikel yang menyediakan contoh berkas (Word/Excel) untuk diunduh, 25 Des 2026.
// Dipisah dari seoCatalog.js supaya mudah dirawat; digabung ke SEO_PAGES di sana.
// Berkas: public/unduhan/, gambar: public/panduan-gambar/.

const TGL = '2026-12-25';
const SYARAT_PAKAI = [
  'Pembayaran transfer dan QRIS sengaja tidak diverifikasi otomatis. Warga mengunggah bukti, lalu admin atau bendahara menyetujuinya.',
  'DANAWARGA hanya alat pencatatan. Uang tetap berada di kas atau rekening komunitas.',
];

export const GAMBAR = {
  kartuBulanan: {
    path: '/panduan-gambar/contoh-kartu-iuran-bulanan-rt.webp', lebar: 1000, tinggi: 655,
    alt: 'Contoh kartu iuran bulanan warga RT dengan kolom bulan, jumlah, tanggal, dan paraf',
    keterangan: 'Kartu iuran bulanan. Satu lembar A4 berisi empat kartu.',
  },
  kartuSampah: {
    path: '/panduan-gambar/contoh-kartu-iuran-sampah.webp', lebar: 1000, tinggi: 655,
    alt: 'Contoh kartu iuran sampah RT untuk Januari sampai Desember',
    keterangan: 'Kartu iuran sampah, dipisah kalau petugas atau uangnya memang terpisah.',
  },
  kartuKematian: {
    path: '/panduan-gambar/contoh-kartu-iuran-kematian.webp', lebar: 1000, tinggi: 655,
    alt: 'Contoh kartu iuran kematian dengan kolom tanggal, keluarga yang berduka, jumlah, dan paraf',
    keterangan: 'Kartu iuran kematian, diisi setiap ada kejadian.',
  },
  suratKenaikan: {
    path: '/panduan-gambar/contoh-surat-edaran-kenaikan-iuran-rt.webp', lebar: 1000, tinggi: 1077,
    alt: 'Contoh surat edaran kenaikan iuran RT dengan tabel iuran sebelum dan sesudah',
    keterangan: 'Surat kenaikan iuran dengan perbandingan sebelum dan sesudah.',
  },
  beritaAcara: {
    path: '/panduan-gambar/contoh-berita-acara-musyawarah-iuran-rt.webp', lebar: 1000, tinggi: 1081,
    alt: 'Contoh berita acara musyawarah warga tentang iuran RT',
    keterangan: 'Berita acara musyawarah iuran. Halaman kedua berisi daftar hadir.',
  },
  karangTaruna: {
    path: '/panduan-gambar/contoh-buku-kas-karang-taruna.webp', lebar: 1000, tinggi: 600,
    alt: 'Contoh buku kas karang taruna di Excel dengan kolom kelompok, masuk, keluar, dan saldo',
    keterangan: 'Buku kas karang taruna. Kolom saldo terhitung sendiri.',
  },
  kasKelas: {
    path: '/panduan-gambar/contoh-buku-kas-kelas.webp', lebar: 1000, tinggi: 600,
    alt: 'Contoh buku kas kelas di Excel berisi setoran mingguan dan pengeluaran',
    keterangan: 'Buku kas kelas untuk satu bulan.',
  },
  kasMasjid: {
    path: '/panduan-gambar/contoh-buku-kas-masjid.webp', lebar: 1000, tinggi: 600,
    alt: 'Contoh buku kas masjid di Excel dengan kolom dana, uang masuk, uang keluar, dan saldo',
    keterangan: 'Lembar Buku Kas di berkas Excel. Kolom saldo terhitung sendiri.',
  },
  laporanJumat: {
    path: '/panduan-gambar/contoh-laporan-infaq-masjid-jumat.webp', lebar: 1000, tinggi: 595,
    alt: 'Contoh laporan infaq masjid setiap Jumat di Excel, dirinci per dana',
    keterangan: 'Lembar Laporan Jumat. Cukup isi tanggal Jumatnya, angkanya diambil dari Buku Kas.',
  },
  donaturMasjid: {
    path: '/panduan-gambar/contoh-daftar-donatur-tetap-masjid.webp', lebar: 1000, tinggi: 400,
    alt: 'Contoh daftar donatur tetap masjid di Excel dengan kolom Januari sampai Desember',
    keterangan: 'Lembar Donatur Tetap untuk satu tahun.',
  },
  lpj: {
    path: '/panduan-gambar/contoh-lpj-bendahara-rt.webp', lebar: 1000, tinggi: 1148,
    alt: 'Contoh laporan pertanggungjawaban bendahara RT akhir tahun dalam format Word',
    keterangan: 'Halaman pertama LPJ versi Word. Semua angkanya contoh.',
  },
  laporanKas: {
    path: '/panduan-gambar/contoh-laporan-kas-rt-bulanan.webp', lebar: 1000, tinggi: 634,
    alt: 'Contoh laporan kas RT bulanan di Excel dengan saldo awal, uang masuk, uang keluar, dan saldo akhir',
    keterangan: 'Lembar Contoh di berkas Excel laporan kas bulanan.',
  },
  appLaporan: {
    path: '/panduan-gambar/aplikasi-laporan-kas-bulanan.webp', lebar: 585, tinggi: 1230, hp: true,
    alt: 'Laporan kas bulanan RT di aplikasi DANAWARGA: saldo awal, saldo akhir, uang masuk, dan uang keluar',
    keterangan: 'Laporan kas bulanan di DANAWARGA, memakai data demo.',
  },
  appPaguyuban: {
    path: '/panduan-gambar/aplikasi-kas-paguyuban.webp', lebar: 585, tinggi: 1230, hp: true,
    alt: 'Dashboard kas paguyuban di aplikasi DANAWARGA dengan kas rutin, dana sosial, dan kas acara yang terpisah',
    keterangan: 'Kas paguyuban yang dipisah per keperluan, memakai data contoh.',
  },
  appPengumuman: {
    path: '/panduan-gambar/pengumuman-warga-di-aplikasi.webp', lebar: 585, tinggi: 1230, hp: true,
    alt: 'Pengumuman RT di halaman depan aplikasi warga DANAWARGA',
    keterangan: 'Pengumuman di halaman depan warga, memakai data contoh.',
  },
  appTunggakan: {
    path: '/panduan-gambar/aplikasi-daftar-tunggakan-iuran.webp', lebar: 585, tinggi: 1230, hp: true,
    alt: 'Daftar tunggakan iuran warga per bulan di aplikasi DANAWARGA',
    keterangan: 'Daftar tunggakan per warga dan per bulan di DANAWARGA, memakai data demo.',
  },
  appIuran: {
    path: '/panduan-gambar/aplikasi-status-iuran-warga.webp', lebar: 585, tinggi: 1230, hp: true,
    alt: 'Status iuran warga per jenis iuran di aplikasi DANAWARGA',
    keterangan: 'Yang dilihat warga di menu Iuran: jumlah yang sudah dibayar per jenis iuran. Memakai data demo.',
  },
};

export const ARTIKEL_UNDUHAN = [
  {
    path: '/contoh-kartu-iuran-rt',
    group: 'Panduan',
    type: 'article',
    title: 'Contoh Kartu Iuran RT: Bulanan, Sampah, dan Kematian (Word & Excel)',
    shortTitle: 'Contoh Kartu Iuran RT',
    description:
      'Contoh kartu iuran RT siap cetak untuk iuran bulanan, sampah, dan kematian. Unduh gratis format Word dan Excel, satu lembar A4 berisi empat kartu.',
    datePublished: TGL,
    dateModified: TGL,
    changefreq: 'weekly',
    priority: '0.9',
    eyebrow: 'Kartu Iuran Warga',
    tldr:
      'Kartu iuran RT adalah bukti bayar yang dipegang warga. Isinya nama, nomor rumah, besar iuran, lalu tabel Januari sampai Desember dengan kolom jumlah, tanggal bayar, dan paraf penerima. Contohnya bisa diunduh gratis di halaman ini dalam format Word dan Excel, untuk iuran bulanan, sampah, dan kematian.',
    unduhan: {
      judul: 'Unduh Kartu Iuran RT Siap Cetak',
      isi: 'Pilih Word kalau hanya ingin mencetak kartunya. Pilih Excel kalau sekalian ingin punya rekap iuran seluruh warga yang menghitung kekurangan secara otomatis.',
      berkas: [
        { path: '/unduhan/kartu-iuran-rt.docx', label: 'Unduh Word (.docx)' },
        { path: '/unduhan/kartu-iuran-rt.xlsx', label: 'Unduh Excel (.xlsx)' },
      ],
    },
    sections: [
      {
        heading: 'Contoh Kartu Iuran Bulanan RT',
        paragraphs: [
          'Kartu ini cocok untuk iuran yang jumlahnya tetap setiap bulan, misalnya kas RT, keamanan, dan kebersihan yang ditagih sekaligus.',
        ],
        gambar: [GAMBAR.kartuBulanan],
      },
      {
        heading: 'Contoh Kartu Iuran Sampah',
        paragraphs: [
          'Pisahkan kartu sampah kalau uangnya diserahkan ke petugas atau pengelola yang berbeda. Kalau semuanya masuk ke kas RT yang sama, satu kartu iuran bulanan sudah cukup.',
        ],
        gambar: [GAMBAR.kartuSampah],
      },
      {
        heading: 'Contoh Kartu Iuran Kematian',
        paragraphs: [
          'Ada dua kebiasaan yang umum. Ada RT yang menarik iuran kematian rutin setiap bulan, ada juga yang menariknya hanya saat ada warga yang meninggal. Kartu di bawah ini untuk cara kedua, jadi tabelnya berisi tanggal dan keluarga yang berduka. Untuk iuran kematian yang rutin, pakai kartu bulanan dan ganti judulnya.',
        ],
        gambar: [GAMBAR.kartuKematian],
      },
      {
        heading: 'Apa Saja yang Perlu Ada di Kartu Iuran?',
        daftarFitur: true,
        bullets: [
          'Judul dan tahun: supaya kartu lama tidak tertukar dengan kartu tahun berjalan.',
          'Nama dan nomor rumah: tulis keduanya, karena nama yang sama sering ditemukan dalam satu RT.',
          'Besar iuran: warga tahu jumlah yang harus dibayar tanpa bertanya lagi.',
          'Jumlah yang dibayar: diisi angka sebenarnya, karena ada warga yang membayar sebagian atau beberapa bulan sekaligus.',
          'Tanggal bayar: tanggal uang diterima, bukan bulan iurannya.',
          'Paraf penerima: tanda bahwa uang sudah berpindah tangan.',
        ],
      },
      {
        heading: 'Cara Memakai Kartu Iuran',
        steps: [
          'Isi nama RT, tahun, dan besar iuran, lalu cetak. Kertas yang agak tebal lebih awet dipakai setahun.',
          'Bagikan satu kartu untuk setiap rumah di awal tahun.',
          'Saat menerima iuran, isi jumlah dan tanggal, lalu bubuhkan paraf di depan warga.',
          'Catat pembayaran yang sama di buku kas atau rekap pengurus pada hari itu juga.',
          'Sebulan sekali, cocokkan jumlah di rekap dengan uang yang diterima.',
        ],
        catatan:
          'Kalau warga membayar tiga bulan sekaligus, isi ketiga barisnya dengan tanggal yang sama. Di buku kas, uangnya tetap dicatat satu kali pada tanggal diterima.',
      },
      {
        heading: 'Kelemahan Kartu Kertas',
        bullets: [
          'Kartu bisa hilang, dan catatan pengurus menjadi satu-satunya pegangan.',
          'Pembayaran lewat transfer tidak punya kesempatan untuk diparaf.',
          'Pengurus tetap harus menyalin isi kartu ke rekap untuk mengetahui siapa yang belum membayar.',
        ],
      },
      {
        heading: 'Pengganti Kartu Iuran di HP',
        paragraphs: [
          'Di DANAWARGA, satu kali mencatat pembayaran langsung memperbarui status warga, daftar tunggakan, dan saldo kas. Warga yang punya akun bisa membuka menu Iuran untuk melihat bulan yang sudah dibayar. Setelah iuran dicatat, pengurus juga bisa membagikan bukti setoran lewat WhatsApp.',
          'Kartu kertas tetap boleh dipakai untuk warga yang tidak memakai HP. Pembayarannya dicatat oleh pengurus, dan warga tersebut tidak perlu punya akun.',
        ],
        gambar: [GAMBAR.appIuran],
      },
    ],
    faqs: [
      [
        'Apakah kartu iuran RT ini gratis dan boleh diubah?',
        'Ya. Berkas Word dan Excel bisa diunduh tanpa mendaftar, lalu diubah judul, besar iuran, dan nama RT-nya.',
      ],
      [
        'Ukuran kertas apa yang dipakai?',
        'A4. Satu lembar berisi empat kartu yang tinggal digunting.',
      ],
      [
        'Bagaimana kalau kartu iuran warga hilang?',
        'Buat kartu baru, lalu isi berdasarkan rekap pengurus. Karena itu, setiap pembayaran perlu dicatat di dua tempat: kartu warga dan rekap pengurus.',
      ],
      [
        'Apakah pembayaran transfer perlu ditulis di kartu?',
        'Sebaiknya ya, saat bertemu berikutnya. Tulis tanggal uang masuk ke rekening, lalu beri keterangan "transfer".',
      ],
      [
        'Apakah kartu iuran sama dengan kuitansi?',
        'Tidak persis. Kuitansi dibuat untuk satu pembayaran, sedangkan kartu merangkum pembayaran selama setahun. Untuk iuran rutin yang kecil, kartu biasanya sudah cukup.',
      ],
    ],
    ctaPanel: {
      judul: 'Ingin Kartu Iuran yang Terisi Sendiri?',
      isi: 'Masuk dengan akun demo, buka menu Iuran, lalu lihat status pembayaran per bulan dari data contoh.',
    },
    related: [
      '/contoh-surat-edaran-iuran-rt',
      '/iuran-rt-wajib-atau-pungli',
      '/aplikasi-iuran-bulanan-warga',
      '/cara-mengatasi-warga-menunggak-iuran-rt',
      '/contoh-pesan-tagih-iuran-rt-wa',
      '/contoh-laporan-kas-rt-bulanan',
    ],
  },
  {
    path: '/contoh-surat-edaran-iuran-rt',
    group: 'Panduan',
    type: 'article',
    title: 'Contoh Surat Edaran Iuran RT dan Kenaikan Iuran (Word)',
    shortTitle: 'Contoh Surat Edaran Iuran RT',
    description:
      'Contoh surat edaran iuran RT: pemberitahuan iuran bulanan, kenaikan iuran, iuran sampah, dan undangan musyawarah. Bisa disalin atau diunduh dalam format Word.',
    datePublished: TGL,
    dateModified: TGL,
    changefreq: 'weekly',
    priority: '0.9',
    eyebrow: 'Surat Edaran RT',
    tldr:
      'Surat edaran iuran RT sebaiknya menyebut lima hal: dasar keputusannya (musyawarah tanggal berapa), besar iuran, mulai kapan berlaku, cara membayar, dan uangnya dipakai untuk apa. Untuk kenaikan iuran, tambahkan perbandingan sebelum dan sesudah beserta alasannya. Empat contohnya bisa diunduh dalam satu berkas Word di halaman ini.',
    unduhan: {
      judul: 'Unduh Contoh Surat Edaran Iuran RT',
      isi: 'Satu berkas Word berisi empat surat: iuran bulanan, kenaikan iuran, iuran sampah, dan undangan musyawarah. Ganti bagian dalam kurung siku.',
      berkas: [
        { path: '/unduhan/contoh-surat-edaran-iuran-rt.docx', label: 'Unduh Surat (.docx)' },
        { path: '/unduhan/berita-acara-musyawarah-iuran-rt.docx', label: 'Unduh Berita Acara (.docx)' },
      ],
    },
    sections: [
      {
        heading: 'Contoh Surat Edaran Kenaikan Iuran RT',
        paragraphs: [
          'Bagian yang paling sering ditanyakan warga adalah "naiknya untuk apa". Karena itu, tampilkan rincian per keperluan, bukan hanya angka totalnya.',
        ],
        gambar: [GAMBAR.suratKenaikan],
      },
      {
        heading: 'Naskah Siap Salin',
        paragraphs: ['Kalau suratnya hanya dibagikan di grup, versi ringkas di bawah ini lebih enak dibaca di HP.'],
        quoteBoxes: [
          {
            title: 'Pemberitahuan Kenaikan Iuran',
            tombol: 'Salin Naskah',
            text: `PEMBERITAHUAN PENYESUAIAN IURAN
RT [05] RW [03]

Bapak/Ibu warga yang kami hormati,

Berdasarkan musyawarah warga pada [Sabtu, 9 Januari 2027] yang dihadiri [32] dari [40] kepala keluarga, disepakati iuran bulanan menjadi Rp[60.000] per rumah, mulai [Februari 2027]. Sebelumnya Rp[50.000].

Rincian perubahannya:
- Keamanan: Rp[25.000] menjadi Rp[30.000]
- Kebersihan dan sampah: Rp[15.000] menjadi Rp[20.000]
- Kas dan dana sosial: tetap Rp[10.000]

Penyesuaian ini karena [honor petugas keamanan dan biaya angkut sampah naik]. Iuran bulan sebelumnya tetap memakai besaran lama.

Warga yang memerlukan keringanan silakan menghubungi ketua RT.

Terima kasih.
Ketua RT [05] dan Bendahara`,
          },
          {
            title: 'Pemberitahuan Iuran Sampah',
            tombol: 'Salin Naskah',
            text: `PEMBERITAHUAN IURAN SAMPAH
RT [05] RW [03]

Bapak/Ibu warga yang kami hormati,

Mulai [Januari 2027], iuran sampah sebesar Rp[20.000] per rumah setiap bulan. Sampah diangkut setiap [Selasa dan Jumat] mulai pukul [06.00].

Mohon sampah dimasukkan ke kantong tertutup dan diletakkan di depan rumah sebelum petugas datang. Sampah bangunan dan perabot besar tidak termasuk layanan rutin.

Iuran dibayar bersama iuran bulanan, paling lambat tanggal [10].

Terima kasih.
Pengurus RT [05]`,
          },
        ],
      },
      {
        heading: 'Yang Perlu Ada di Surat Edaran Iuran',
        daftarFitur: true,
        bullets: [
          'Dasar keputusan: tanggal musyawarah dan jumlah warga yang hadir.',
          'Besar iuran: per rumah atau per kepala keluarga. Tulis dengan jelas supaya tidak ditafsirkan berbeda.',
          'Mulai berlaku: sebut bulannya, dan jelaskan nasib iuran yang sudah dibayar di muka.',
          'Cara membayar: tunai ke siapa, atau rekening atas nama siapa.',
          'Penggunaan: untuk apa uangnya, dan kapan laporannya dibagikan.',
          'Keringanan: kepada siapa warga bisa bicara kalau keberatan.',
        ],
      },
      {
        heading: 'Langkah Menaikkan Iuran tanpa Menimbulkan Ribut',
        steps: [
          'Siapkan laporan kas beberapa bulan terakhir. Tunjukkan bagian mana yang tidak lagi cukup.',
          'Hitung kebutuhan per rumah dari biaya nyata, bukan perkiraan.',
          'Undang warga bermusyawarah dan bagikan angkanya sebelum rapat.',
          'Sediakan lebih dari satu pilihan, misalnya naik sekaligus atau bertahap.',
          'Tulis hasilnya di berita acara, lalu lampirkan daftar hadir.',
          'Bagikan surat edaran setidaknya beberapa minggu sebelum iuran baru berlaku.',
        ],
      },
      {
        heading: 'Mengubah Besar Iuran di DANAWARGA',
        steps: [
          'Selesaikan dulu catatan pembayaran bulan-bulan sebelumnya.',
          'Admin membuka menu Setting, lalu mengganti nominal pada jenis iuran yang berubah.',
          'Umumkan lewat menu Broadcast supaya warga yang memakai aplikasi ikut membaca.',
        ],
        catatan:
          'Bulan yang sudah dibayar tetap tercatat lunas. Namun, tunggakan bulan lama yang belum dibayar akan ikut dihitung dengan nominal baru, jadi catat dulu jumlah tunggakan lama sebelum menggantinya.',
      },
    ],
    faqs: [
      [
        'Apakah surat edaran iuran RT perlu nomor surat?',
        'Tidak selalu. Nomor surat membantu kalau RT menyimpan arsip surat, tetapi yang lebih penting adalah tanggal, dasar keputusan, dan tanda tangan pengurus.',
      ],
      [
        'Bolehkah ketua RT menaikkan iuran tanpa musyawarah?',
        'Sebaiknya tidak. Iuran warga pada dasarnya ditetapkan melalui musyawarah. Cek juga aturan daerah Anda, karena ada daerah yang mengatur tata caranya.',
      ],
      [
        'Berapa kenaikan iuran RT yang wajar?',
        'Tidak ada angka baku. Hitung dari kebutuhan nyata dibagi jumlah rumah yang membayar, lalu pertimbangkan kemampuan warga.',
      ],
      [
        'Siapa yang menandatangani surat edaran iuran?',
        'Biasanya ketua RT. Tanda tangan bendahara dapat ditambahkan karena isinya menyangkut pembayaran.',
      ],
    ],
    ctaPanel: {
      judul: 'Tunjukkan Angkanya, Baru Bicarakan Kenaikannya',
      isi: 'Masuk dengan akun demo untuk melihat laporan kas yang bisa dibagikan ke warga sebelum musyawarah iuran.',
    },
    related: [
      '/administrasi-rt',
      '/surat',
      '/iuran-rt-wajib-atau-pungli',
      '/contoh-kartu-iuran-rt',
      '/contoh-pesan-tagih-iuran-rt-wa',
      '/contoh-laporan-kas-rt-bulanan',
      '/cara-mengatasi-warga-menunggak-iuran-rt',
      '/aplikasi-iuran-bulanan-warga',
    ],
  },
  {
    path: '/iuran-rt-wajib-atau-pungli',
    group: 'Edukasi',
    type: 'article',
    title: 'Iuran RT: Wajib atau Pungli? Ini Cara Membedakannya',
    shortTitle: 'Iuran RT: Wajib atau Pungli?',
    description:
      'Apakah iuran RT wajib dibayar dan kapan bisa disebut pungli? Penjelasan sederhana tentang musyawarah, aturan daerah, besar iuran, dan hak warga.',
    datePublished: TGL,
    dateModified: TGL,
    changefreq: 'monthly',
    priority: '0.8',
    eyebrow: 'Aturan Iuran Warga',
    tldr:
      'Iuran RT umumnya boleh ditarik kalau besar dan penggunaannya ditetapkan melalui musyawarah warga, dicatat, dan dilaporkan secara terbuka. Iuran mulai bermasalah kalau ditetapkan sepihak, tidak jelas penggunaannya, atau dijadikan syarat untuk mendapat surat pengantar. Aturannya bisa berbeda di setiap daerah, jadi cek juga peraturan kota atau kabupaten Anda.',
    sections: [
      {
        heading: 'Apakah Iuran RT Wajib Dibayar?',
        paragraphs: [
          'Secara nasional tidak ada satu besaran iuran RT yang berlaku untuk semua orang. Iuran lahir dari kesepakatan warga di lingkungannya. Setelah disepakati lewat musyawarah yang sah, warga diharapkan ikut menjalankannya karena manfaatnya dipakai bersama.',
          'Sebagai contoh, penjelasan Hukumonline yang merujuk aturan di Jakarta menyebut pengurus RT dapat memungut iuran apabila ditetapkan dan disahkan dalam musyawarah RT. Daerah lain bisa punya aturan sendiri.',
        ],
      },
      {
        heading: 'Kapan Iuran RT Bisa Dianggap Pungli?',
        paragraphs: ['Dalam percakapan sehari-hari, warga menyebut "pungli" saat merasa ditagih tanpa dasar yang jelas. Beberapa tanda yang perlu diwaspadai:'],
        bullets: [
          'Besarnya ditentukan sendiri oleh satu atau dua orang, tanpa musyawarah.',
          'Tidak ada catatan, kuitansi, atau laporan penggunaan.',
          'Uangnya masuk ke rekening pribadi dan tidak pernah dijelaskan.',
          'Pembayaran dijadikan syarat untuk mendapat surat pengantar atau pelayanan warga.',
          'Sumbangan disebut sukarela, tetapi jumlahnya dipatok dan warga yang tidak membayar ditekan.',
        ],
        catatan:
          'Tanda-tanda ini belum otomatis berarti ada pelanggaran hukum. Mulailah dengan meminta penjelasan secara baik-baik.',
      },
      {
        heading: 'Contoh Aturan Daerah: Surabaya',
        paragraphs: [
          'Pada Juli 2026, Pemerintah Kota Surabaya mengeluarkan surat edaran tentang iuran warga. Menurut pemberitaan, iuran rutin di tingkat RT/RW dibatasi untuk keamanan, kebersihan, dan penerangan atau fasilitas umum yang belum dikelola pemerintah kota. Untuk kegiatan 17 Agustus, sumbangan harus sukarela dan jumlahnya tidak boleh dipatok.',
          'Contoh ini menunjukkan mengapa pengurus perlu mengecek aturan di daerahnya sebelum menetapkan iuran baru.',
        ],
      },
      {
        heading: 'Iuran RT Biasanya Dipakai untuk Apa?',
        bullets: [
          'Honor petugas keamanan atau biaya ronda.',
          'Kebersihan dan pengangkutan sampah.',
          'Lampu jalan, saluran air, dan perbaikan kecil di lingkungan.',
          'Dana sosial, misalnya menjenguk warga sakit atau santunan duka.',
          'Kegiatan warga dan keperluan administrasi.',
        ],
      },
      {
        heading: 'Berapa Besar Iuran RT yang Wajar?',
        paragraphs: [
          'Tidak ada angka baku, karena kebutuhan setiap lingkungan berbeda. Cara yang adil adalah menghitung dari biaya nyata.',
          'Contoh: biaya keamanan Rp1.000.000, kebersihan Rp500.000, dan keperluan lain Rp300.000, jadi totalnya Rp1.800.000 per bulan. Kalau dibagi 40 rumah, hasilnya Rp45.000 per rumah. RT bisa membulatkannya menjadi Rp50.000 supaya ada cadangan untuk perbaikan mendadak.',
        ],
      },
      {
        heading: 'Agar Iuran Tidak Dipertanyakan',
        unduhan: {
          judul: 'Unduh Berita Acara Musyawarah Iuran',
          isi: 'Naskah Word yang memuat hasil kesepakatan, tanda tangan, dan daftar hadir warga.',
          berkas: [
            { path: '/unduhan/berita-acara-musyawarah-iuran-rt.docx', label: 'Unduh Word (.docx)' },
          ],
        },
        steps: [
          'Undang semua warga, bukan hanya yang biasa hadir.',
          'Jelaskan kebutuhan biayanya dan buka laporan kas terakhir.',
          'Sepakati besar iuran, penggunaannya, serta siapa yang mendapat keringanan.',
          'Tulis hasilnya di berita acara dan simpan daftar hadirnya.',
          'Beri tanda terima untuk setiap pembayaran, lalu bagikan laporan secara rutin.',
        ],
        gambar: [GAMBAR.beritaAcara],
      },
      {
        heading: 'Kalau Warga Keberatan atau Ragu',
        steps: [
          'Tanyakan dasar iurannya: diputuskan kapan, oleh siapa, dan untuk apa.',
          'Minta melihat laporan kas. Pertanyaan ini wajar dan tidak perlu dianggap menuduh.',
          'Sampaikan keberatan di musyawarah atau langsung kepada ketua RT.',
          'Kalau belum ada jalan keluar, bicarakan dengan RW, lalu kelurahan atau desa.',
        ],
      },
      {
        heading: 'Membuat Iuran Terbuka dengan DANAWARGA',
        paragraphs: [
          'Cara paling mudah menghindari kecurigaan adalah membiarkan warga melihat catatannya. Di DANAWARGA, bendahara mencatat iuran dan pengeluaran, lalu laporan kasnya bisa diunduh sebagai PDF dan dibagikan ke warga. Aplikasi ini tidak menentukan besar iuran dan tidak menyimpan uang warga.',
        ],
        gambar: [GAMBAR.appLaporan],
      },
    ],
    sumber: [
      { judul: 'Hukumonline: Dasar Hukum Iuran Rukun Tetangga', url: 'https://www.hukumonline.com/klinik/a/dasar-hukum-iuran-rukun-tetangga-lt57e10cf54f19d' },
      { judul: 'JawaPos, 21 Juli 2026: aturan iuran warga dan sumbangan Agustusan di Surabaya', url: 'https://www.jawapos.com/surabaya-raya/2607210343/warga-surabaya-boleh-iuran-agustusan-asal-sukarela-dan-tak-boleh-patok-nominal' },
    ],
    catatanAkhir: 'Halaman ini berisi penjelasan umum, bukan nasihat hukum. Untuk kasus tertentu, tanyakan ke kelurahan, desa, atau ahli hukum.',
    faqs: [
      [
        'Bolehkah surat pengantar ditahan karena warga belum membayar iuran?',
        'Sebaiknya tidak. Pelayanan administrasi dan penagihan iuran adalah dua urusan yang berbeda. Tunggakan lebih baik dibicarakan langsung dengan warganya.',
      ],
      [
        'Apakah pengontrak atau penghuni kos ikut membayar iuran RT?',
        'Tergantung kesepakatan di lingkungan tersebut. Banyak RT menetapkan iuran untuk siapa pun yang menempati rumah karena ikut memakai layanan keamanan dan kebersihan. Pemilik dan penghuni sebaiknya menyepakati siapa yang membayar.',
      ],
      [
        'Apakah rumah kosong tetap membayar iuran?',
        'Putuskan dalam musyawarah. Ada RT yang tetap menagih penuh, ada yang memberi potongan karena rumah kosong tidak menghasilkan sampah tetapi tetap dijaga keamanannya.',
      ],
      [
        'Apakah iuran 17 Agustus wajib?',
        'Umumnya bersifat sumbangan sukarela. Beberapa daerah, misalnya Surabaya, melarang penetapan jumlahnya.',
      ],
      [
        'Apa bedanya iuran dengan sumbangan?',
        'Iuran disepakati jumlah dan waktunya, lalu dibayar rutin. Sumbangan diberikan sukarela dengan jumlah bebas.',
      ],
    ],
    ctaPanel: {
      judul: 'Perlihatkan Catatannya, Kurangi Curiganya',
      isi: 'Masuk dengan akun demo untuk melihat contoh laporan kas dan status iuran yang bisa dicek warga.',
    },
    related: [
      '/contoh-surat-edaran-iuran-rt',
      '/contoh-kartu-iuran-rt',
      '/cara-mengatasi-warga-menunggak-iuran-rt',
      '/contoh-laporan-kas-rt-bulanan',
      '/tugas-bendahara-rt',
      '/aplikasi-iuran-kas-rt-rw',
    ],
  },
  {
    path: '/buku-kas-karang-taruna',
    group: 'Panduan',
    type: 'article',
    title: 'Buku Kas Karang Taruna: Contoh Laporan dan Format Excel',
    shortTitle: 'Buku Kas Karang Taruna',
    description:
      'Contoh buku kas karang taruna dan laporan keuangan kegiatan. Unduh format Excel gratis dengan saldo otomatis, rekap per kelompok, dan laporan acara.',
    datePublished: TGL,
    dateModified: TGL,
    changefreq: 'weekly',
    priority: '0.8',
    eyebrow: 'Keuangan Karang Taruna',
    tldr:
      'Buku kas karang taruna cukup memuat tanggal, uraian, kelompok, uang masuk, uang keluar, dan saldo. Untuk acara seperti 17 Agustus, buat laporan terpisah yang membandingkan anggaran dengan pengeluaran nyata. Format Excel untuk keduanya bisa diunduh gratis di halaman ini.',
    unduhan: {
      judul: 'Unduh Buku Kas Karang Taruna (Excel)',
      isi: 'Berisi tiga lembar: Buku Kas, Rekap per kelompok yang terisi sendiri, dan Laporan Kegiatan untuk satu acara.',
      berkas: [
        { path: '/unduhan/buku-kas-karang-taruna.xlsx', label: 'Unduh Excel (.xlsx)' },
      ],
    },
    sections: [
      {
        heading: 'Contoh Buku Kas Karang Taruna',
        paragraphs: ['Angka di gambar dan tabel halaman ini hanya contoh. Saldo awal Rp850.000 menjadi Rp1.925.000 setelah kegiatan 17 Agustus.'],
        gambar: [GAMBAR.karangTaruna],
      },
      {
        heading: 'Kas Karang Taruna Berasal dari Mana?',
        daftarFitur: true,
        bullets: [
          'Iuran anggota: jumlahnya kecil dan disepakati bersama.',
          'Bantuan kas RT atau RW: biasanya untuk kegiatan tertentu, jadi laporkan kembali penggunaannya.',
          'Sponsor dan donasi: catat nama pemberinya serta tujuan pemberiannya.',
          'Usaha sendiri: misalnya bazar, parkir acara, atau jualan makanan.',
          'Bantuan pemerintah: ikuti aturan pelaporannya, karena syaratnya lebih ketat.',
        ],
      },
      {
        heading: 'Fungsi Kas Karang Taruna',
        bullets: [
          'Membiayai kegiatan pemuda tanpa selalu menunggu sumbangan.',
          'Menjadi dana awal sebelum uang sponsor cair.',
          'Membantu kegiatan sosial, misalnya menjenguk anggota yang sakit.',
          'Membeli dan merawat perlengkapan bersama.',
        ],
      },
      {
        heading: 'Cara Membuat Laporan Keuangan Karang Taruna',
        steps: [
          'Catat setiap uang masuk dan keluar pada hari yang sama, lengkap dengan nota.',
          'Kelompokkan transaksi, misalnya iuran, sponsor, kegiatan, dan konsumsi.',
          'Untuk acara besar, buat anggaran sebelum acara dan isi angka sebenarnya sesudahnya.',
          'Hitung uang tunai dan saldo rekening, lalu cocokkan dengan buku kas.',
          'Sampaikan ringkasannya kepada anggota, serta kepada RT atau sponsor yang ikut membantu.',
        ],
      },
      {
        heading: 'Kesalahan yang Sering Terjadi',
        bullets: [
          'Uang karang taruna bercampur dengan uang pribadi bendahara.',
          'Panitia membeli barang dulu, lalu notanya hilang saat akan diganti.',
          'Sisa dana acara tidak dikembalikan ke kas atau tidak dilaporkan.',
          'Pinjaman anggota dari kas tidak dicatat karena jumlahnya kecil.',
        ],
      },
      {
        heading: 'Memakai DANAWARGA untuk Karang Taruna',
        paragraphs: [
          'Karang taruna bisa membuat komunitas sendiri di DANAWARGA, terpisah dari komunitas RT. Pilih jenis "Lainnya", lalu tentukan apakah memakai iuran atau hanya kas.',
        ],
        bullets: [
          'Kas dapat dipisah, misalnya kas umum dan dana 17 Agustus.',
          'Foto nota bisa dilampirkan pada pengeluaran.',
          'Laporan kas dapat diunduh sebagai PDF untuk anggota, RT, atau sponsor.',
          'Bendahara boleh mencatat sendirian. Anggota tidak wajib memakai aplikasi.',
        ],
        gambar: [GAMBAR.appLaporan],
      },
      { heading: 'Yang Perlu Diketahui Sebelum Memakai', bullets: SYARAT_PAKAI },
    ],
    comparisonTable: {
      caption: 'Contoh Laporan Kas Karang Taruna, Juli sampai Agustus (Ilustrasi)',
      polos: true,
      headers: ['Uraian', 'Masuk', 'Keluar'],
      rows: [
        ['Saldo awal', 'Rp850.000', ''],
        ['Iuran 25 anggota', 'Rp250.000', ''],
        ['Hasil bazar makanan', 'Rp1.200.000', ''],
        ['Bantuan kas RT', 'Rp1.000.000', ''],
        ['Sponsor', 'Rp750.000', ''],
        ['Cetak spanduk', '', 'Rp175.000'],
        ['Hadiah dan perlengkapan lomba', '', 'Rp1.350.000'],
        ['Konsumsi', '', 'Rp600.000'],
        ['Jumlah', 'Rp4.050.000', 'Rp2.125.000'],
        ['Saldo akhir', 'Rp1.925.000', ''],
      ],
    },
    faqs: [
      [
        'Berapa iuran karang taruna per bulan?',
        'Tidak ada ketentuan umum. Sesuaikan dengan kemampuan anggota, terutama yang masih sekolah. Iuran kecil yang rutin lebih mudah dijalankan daripada iuran besar yang sering macet.',
      ],
      [
        'Apakah kas karang taruna harus dipisah dari kas RT?',
        'Sebaiknya ya, karena pengurus dan tujuannya berbeda. Bantuan dari RT dicatat sebagai pengeluaran di kas RT dan pemasukan di kas karang taruna.',
      ],
      [
        'Siapa yang memegang uang kas karang taruna?',
        'Bendahara, dengan sepengetahuan ketua. Kalau jumlahnya mulai besar, simpan di rekening dan batasi uang tunai yang dipegang.',
      ],
      [
        'Bagaimana kalau dana acara kurang?',
        'Tulis kekurangannya apa adanya, lalu sebutkan sumber penutupnya, misalnya dari kas umum. Jangan memindahkan uang tanpa mencatatnya.',
      ],
    ],
    related: [
      '/contoh-laporan-kas-rt-bulanan',
      '/buku-kas-rt-excel',
      '/buku-kas-kelas',
      '/aplikasi-kas-paguyuban-gratis',
      '/aplikasi-iuran-anggota',
      '/pencatatan-inventaris-barang-rt',
      '/aplikasi-kas-rt-tanpa-warga-pakai-aplikasi',
    ],
  },
  {
    path: '/buku-kas-kelas',
    group: 'Panduan',
    type: 'article',
    title: 'Buku Kas Kelas: Contoh, Format Excel, dan Aplikasi Gratis',
    shortTitle: 'Buku Kas Kelas',
    description:
      'Contoh buku kas kelas dan daftar setoran mingguan siswa. Unduh format Excel gratis, lengkap dengan cara mencatat, contoh pengeluaran, dan tips bendahara kelas.',
    datePublished: TGL,
    dateModified: '2026-12-29',
    changefreq: 'weekly',
    priority: '0.8',
    eyebrow: 'Bendahara Kelas',
    tldr:
      'Bendahara kelas memerlukan dua catatan: daftar setoran siswa per minggu untuk mengetahui siapa yang belum membayar, dan buku kas untuk mencatat uang masuk, uang keluar, dan saldo. Keduanya ada dalam satu berkas Excel yang bisa diunduh gratis di halaman ini.',
    unduhan: {
      judul: 'Unduh Buku Kas Kelas (Excel)',
      isi: 'Berisi lembar Buku Kas untuk satu bulan dan lembar Setoran Mingguan untuk 40 siswa. Saldo dan kekurangan setoran terhitung sendiri.',
      berkas: [
        { path: '/unduhan/buku-kas-kelas.xlsx', label: 'Unduh Excel (.xlsx)' },
      ],
    },
    sections: [
      {
        heading: 'Contoh Buku Kas Kelas',
        paragraphs: ['Contoh ini memakai kelas berisi 30 siswa dengan kas Rp2.000 per minggu. Kalau semua membayar, uang yang terkumpul Rp60.000 per minggu.'],
        gambar: [GAMBAR.kasKelas],
      },
      {
        heading: 'Uang Kas Kelas Digunakan untuk Apa?',
        bullets: [
          'Perlengkapan kelas, misalnya spidol, penghapus, dan sapu.',
          'Fotokopi atau keperluan tugas bersama.',
          'Menjenguk teman yang sakit atau ucapan duka.',
          'Kegiatan kelas, misalnya lomba, dekorasi, atau perpisahan.',
        ],
        catatan: 'Tentukan daftar ini di awal semester supaya tidak ada perdebatan setiap kali uangnya akan dipakai.',
      },
      {
        heading: 'Apakah Uang Kas Kelas Wajib?',
        paragraphs: [
          'Kas kelas biasanya kesepakatan antarsiswa, bukan pungutan sekolah. Besarnya perlu ringan dan disetujui bersama, dengan sepengetahuan wali kelas. Kalau ada teman yang kesulitan, bicarakan secara pribadi dan beri kelonggaran. Ikuti juga aturan sekolah masing-masing.',
        ],
      },
      {
        heading: 'Cara Mencatat Kas Kelas',
        steps: [
          'Sepakati besar kas, hari pembayaran, dan penggunaannya.',
          'Isi daftar nama di lembar Setoran Mingguan.',
          'Setiap menerima uang, tulis jumlahnya di minggu yang sesuai saat itu juga.',
          'Setelah selesai menagih, tulis total setoran minggu itu satu kali di Buku Kas.',
          'Catat setiap pengeluaran dan simpan notanya.',
          'Di akhir bulan, hitung uangnya, cocokkan dengan saldo, lalu bacakan atau tempel laporannya di kelas.',
        ],
      },
      {
        heading: 'Tips untuk Bendahara Kelas',
        bullets: [
          'Simpan uang kas di dompet atau amplop terpisah dari uang jajan.',
          'Jangan meminjamkan uang kas tanpa persetujuan, sekecil apa pun.',
          'Tagih pada hari yang sama setiap minggu supaya menjadi kebiasaan.',
          'Kalau jumlahnya sudah besar, titipkan kepada wali kelas.',
          'Ajak satu teman sebagai saksi saat menghitung uang.',
        ],
      },
      {
        heading: 'Memakai Aplikasi Kas Kelas',
        paragraphs: [
          'DANAWARGA dibuat untuk RT dan komunitas, tetapi bisa juga dipakai untuk kas kelas. Buat komunitas dengan jenis "Lainnya", lalu ajak wali kelas atau orang tua mendampingi pengelolaannya.',
        ],
        bullets: [
          'Uang masuk, uang keluar, dan saldo tercatat dari HP.',
          'Foto nota bisa dilampirkan pada pengeluaran.',
          'Laporan bisa diunduh sebagai PDF dan dibagikan ke grup kelas.',
          'Iuran di DANAWARGA dihitung per bulan. Untuk kas mingguan, pakai jumlah sebulan sebagai iuran, atau catat total setoran mingguan sebagai uang masuk.',
        ],
        catatan:
          'Untuk satu kelas dengan kas mingguan kecil, berkas Excel di halaman ini sering kali sudah cukup.',
      },
    ],
    comparisonTable: {
      caption: 'Contoh Laporan Kas Kelas Sebulan (Ilustrasi)',
      polos: true,
      headers: ['Uraian', 'Masuk', 'Keluar', 'Saldo'],
      rows: [
        ['Saldo awal', '', '', 'Rp120.000'],
        ['Setoran minggu 1', 'Rp60.000', '', 'Rp180.000'],
        ['Spidol dan penghapus', '', 'Rp35.000', 'Rp145.000'],
        ['Setoran minggu 2', 'Rp58.000', '', 'Rp203.000'],
        ['Fotokopi tugas kelompok', '', 'Rp28.000', 'Rp175.000'],
        ['Setoran minggu 3', 'Rp60.000', '', 'Rp235.000'],
        ['Menjenguk teman sakit', '', 'Rp75.000', 'Rp160.000'],
        ['Setoran minggu 4', 'Rp54.000', '', 'Rp214.000'],
        ['Jumlah sebulan', 'Rp232.000', 'Rp138.000', 'Rp214.000'],
      ],
    },
    faqs: [
      [
        'Berapa uang kas kelas yang wajar?',
        'Sesuaikan dengan uang saku dan kebutuhan kelas. Hitung dulu kebutuhan sebulan, lalu bagi dengan jumlah siswa.',
      ],
      [
        'Bagaimana menagih teman yang sering menunggak?',
        'Ingatkan secara pribadi, bukan di depan kelas. Kalau tunggakannya menumpuk, tawarkan cicilan kecil bersama setoran berikutnya.',
      ],
      [
        'Sisa uang kas di akhir tahun ajaran dipakai untuk apa?',
        'Putuskan bersama, misalnya untuk perpisahan, kenang-kenangan kelas, atau dibagikan kembali. Catat keputusannya di laporan terakhir.',
      ],
      [
        'Apakah buku kas kelas bisa dibuka di HP?',
        'Ya. Berkas .xlsx dapat dibuka dengan Microsoft Excel atau Google Sheets di HP.',
      ],
      [
        'Adakah aplikasi untuk iuran kelas atau himpunan?',
        'Ada. DANAWARGA bisa dipakai gratis untuk iuran bulanan kelas, angkatan, atau himpunan.',
        { path: '/aplikasi-iuran-kas-kelas-gratis', label: 'Lihat aplikasi iuran dan kas kelas gratis' },
      ],
    ],
    related: [
      '/aplikasi-iuran-kas-kelas-gratis',
      '/buku-kas-karang-taruna',
      '/aplikasi-iuran-anggota',
      '/buku-kas-rt-excel',
      '/contoh-laporan-kas-rt-bulanan',
      '/aplikasi-arisan-gratis',
      '/apa-itu-danawarga',
    ],
  },
];
