// Artikel edukasi IPL perumahan, 29 Des 2026. Digabung ke SEO_PAGES di seoCatalog.js.
// Membidik orang yang ingin tahu arti dan cara menghitung IPL; pencari aplikasi diarahkan ke /aplikasi-ipl-perumahan.
// Angka contohnya diuji di scripts/test-artikel-unduhan.mjs. Isi pasal dicocokkan dengan teks UU 1/2011.

const TGL = '2026-12-29';

export const ARTIKEL_IPL = [
  {
    path: '/panduan/ipl-perumahan',
    group: 'Edukasi',
    type: 'article',
    title: 'IPL Perumahan: Arti, Dasar Hukum, Biaya & Cara Menghitung',
    h1: 'IPL Perumahan: Arti, Biaya, dan Cara Menghitungnya',
    shortTitle: 'IPL Perumahan',
    description:
      'IPL perumahan adalah Iuran Pengelolaan Lingkungan. Pahami bedanya dengan iuran RT, siapa yang memungut, dasar hukumnya, dan contoh hitungan biaya per rumah.',
    datePublished: TGL,
    dateModified: TGL,
    changefreq: 'monthly',
    priority: '0.85',
    eyebrow: 'Panduan Iuran Perumahan',
    tldr:
      'IPL adalah singkatan dari Iuran Pengelolaan Lingkungan, yaitu iuran rutin penghuni untuk keamanan, kebersihan, taman, penerangan, dan perawatan fasilitas bersama. Cara menghitungnya: jumlahkan biaya pengelolaan sebulan, tambahkan dana cadangan, lalu bagi dengan jumlah rumah atau luas tanah. Contoh: biaya Rp26.400.000 dibagi 120 rumah menjadi Rp220.000 per rumah per bulan.',
    sections: [
      {
        heading: 'Apa Itu IPL Perumahan?',
        paragraphs: [
          'Kepanjangan IPL adalah Iuran Pengelolaan Lingkungan. Sebagian perumahan menyebutnya Iuran Pemeliharaan Lingkungan, dan maksudnya sama: biaya bersama agar lingkungan tetap aman, bersih, dan terawat.',
          'IPL biasanya dibayar setiap bulan oleh pemilik atau penghuni rumah. Yang umum dibiayai antara lain:',
        ],
        bullets: [
          'Gaji satpam dan kebutuhan pos keamanan.',
          'Petugas kebersihan dan pengangkutan sampah.',
          'Perawatan taman, saluran air, dan jalan lingkungan.',
          'Listrik lampu jalan, pos, dan fasilitas bersama.',
          'Administrasi serta dana cadangan untuk perbaikan.',
        ],
      },
      {
        heading: 'Beda IPL dan Iuran RT',
        paragraphs: ['Keduanya sama-sama iuran lingkungan, tetapi pengelola dan kegunaannya sering berbeda. Di perumahan kecil, keduanya kadang digabung menjadi satu tagihan.'],
        tabel: {
          caption: 'Perbedaan IPL perumahan dan iuran RT secara umum',
          headers: ['', 'IPL perumahan', 'Iuran RT'],
          polos: true,
          rows: [
            ['Pemungut', 'Pengembang, badan pengelola, atau paguyuban', 'Pengurus RT'],
            ['Dasar', 'Perjanjian saat membeli rumah atau kesepakatan penghuni', 'Musyawarah warga dan aturan daerah'],
            ['Kegunaan', 'Keamanan, kebersihan, taman, dan fasilitas perumahan', 'Kas RT, dana sosial, dan kegiatan warga'],
            ['Besarnya', 'Dari biaya pengelolaan, kadang menurut luas tanah', 'Umumnya sama untuk setiap KK'],
          ],
        },
        catatan: 'Kalau satpam dan sampah sudah dibayar lewat IPL, pastikan biaya yang sama tidak ditagih lagi dalam iuran RT.',
      },
      {
        heading: 'Siapa yang Memungut IPL?',
        bullets: [
          'Pengembang atau perusahaan pengelola yang ditunjuknya, biasanya pada tahun-tahun awal perumahan.',
          'Paguyuban atau perkumpulan penghuni, setelah pengelolaan diserahkan kepada warga.',
          'Pengurus RT atau RW, kalau warga sepakat mengelolanya bersama iuran lingkungan.',
        ],
        catatan: 'Sebelum membayar, penghuni sebaiknya menanyakan siapa pengelolanya, ke rekening mana uangnya masuk, dan kapan laporannya dibagikan.',
      },
      {
        heading: 'Dasar Hukum IPL Perumahan',
        paragraphs: [
          'Kami tidak menemukan pasal yang menetapkan besar IPL untuk rumah tapak. Kewajiban membayarnya biasanya bersumber dari perjanjian yang ditandatangani pembeli, misalnya PPJB, atau dari kesepakatan penghuni. Jadi, periksa dokumen pembelian rumah dan hasil musyawarah lebih dulu.',
          'Undang-Undang Nomor 1 Tahun 2011 tentang Perumahan dan Kawasan Permukiman mengatur hal yang berkaitan dengan pemeliharaan lingkungan:',
        ],
        bullets: [
          'Pasal 47 ayat (4): prasarana, sarana, dan utilitas umum yang selesai dibangun harus diserahkan kepada pemerintah kabupaten atau kota.',
          'Pasal 89 ayat (1): pemeliharaannya untuk perumahan wajib dilakukan pemerintah daerah dan/atau setiap orang. "Setiap orang" di sini mencakup perseorangan dan badan hukum.',
          'Pasal 130: setiap orang wajib ikut menjaga kebersihan, keamanan, serta prasarana lingkungan perumahannya.',
        ],
        catatan: 'Undang-undang ini sudah beberapa kali diubah dan daerah bisa punya aturan sendiri, jadi cek versi terbarunya. Apartemen dan rumah susun memakai aturan yang berbeda, yaitu Undang-Undang Rumah Susun.',
      },
      {
        heading: 'Cara Menghitung IPL Perumahan',
        steps: [
          'Catat semua biaya pengelolaan dalam satu bulan.',
          'Tambahkan dana cadangan, misalnya 10 persen, untuk perbaikan besar.',
          'Tentukan cara membaginya: sama rata per rumah atau menurut luas tanah.',
          'Bahas rumah kosong, ruko, dan warga yang perlu keringanan.',
          'Sahkan dalam musyawarah, lalu tinjau lagi setiap tahun.',
        ],
        paragraphs: ['IPL yang mudah diterima warga dihitung dari biaya nyata, bukan perkiraan. Langkahnya seperti ini, dengan contoh perumahan 120 rumah.'],
        tabel: {
          caption: 'Contoh biaya pengelolaan perumahan 120 rumah per bulan (angka hanya contoh)',
          headers: ['Kebutuhan', 'Biaya per bulan'],
          polos: true,
          rows: [
            ['Keamanan (4 satpam)', 'Rp14.000.000'],
            ['Kebersihan dan sampah', 'Rp5.000.000'],
            ['Perawatan taman', 'Rp1.500.000'],
            ['Listrik fasilitas bersama', 'Rp1.200.000'],
            ['Perbaikan ringan', 'Rp1.300.000'],
            ['Administrasi', 'Rp1.000.000'],
            ['Dana cadangan 10 persen', 'Rp2.400.000'],
            ['Total', 'Rp26.400.000'],
          ],
        },
      },
      {
        heading: 'Contoh Biaya IPL per Rumah',
        paragraphs: ['Total Rp26.400.000 tadi bisa dibagi dengan dua cara. Untuk cara kedua, misalnya ada 80 rumah dengan luas tanah 72 m² dan 40 rumah dengan luas 120 m², jadi luas seluruhnya 10.560 m² dan tarifnya Rp2.500 per m².'],
        tabel: {
          caption: 'Hasil pembagian IPL sama rata dan menurut luas tanah',
          headers: ['Cara membagi', 'Rumah 72 m²', 'Rumah 120 m²'],
          polos: true,
          rows: [
            ['Sama rata (dibagi 120 rumah)', 'Rp220.000', 'Rp220.000'],
            ['Menurut luas (Rp2.500 per m²)', 'Rp180.000', 'Rp300.000'],
          ],
        },
        catatan: 'Sama rata lebih mudah dijelaskan. Menurut luas lebih cocok kalau ukuran rumahnya jauh berbeda. Pilih yang disepakati penghuni.',
      },
      {
        heading: 'Apa yang Terjadi Kalau IPL Menunggak?',
        paragraphs: [
          'Akibatnya bergantung pada perjanjian dan kesepakatan di perumahan tersebut. Yang umum ditemui adalah surat pengingat, denda yang sudah disepakati, atau pembatasan layanan tertentu. Sengketa IPL antara pengembang dan warga juga pernah sampai ke pengadilan.',
          'Dari sisi kas, tunggakan cepat terasa. Kalau 12 dari 120 rumah tidak membayar Rp220.000, kas kurang Rp2.640.000 dalam sebulan, lebih besar daripada dana cadangan pada contoh tadi.',
        ],
        steps: [
          'Ingatkan secara pribadi, bukan di grup.',
          'Tanyakan kendalanya, lalu tawarkan pembayaran bertahap.',
          'Cocokkan catatan pengelola dengan bukti bayar penghuni.',
          'Kalau belum selesai, bahas lewat musyawarah sesuai aturan yang disepakati.',
        ],
      },
      {
        heading: 'Mengelola IPL dengan Aplikasi',
        paragraphs: ['Mencatat puluhan rumah di buku atau grup WhatsApp mudah terlewat. Dengan DANAWARGA, pengurus perumahan bisa:'],
        bullets: [
          'Memisahkan IPL, kas RT, dan iuran lain dalam satu komunitas.',
          'Mengatur bulan mulai ditagih, sehingga penghuni baru tidak tercatat menunggak bulan sebelum pindah.',
          'Mengisi nominal berbeda untuk rumah tertentu, misalnya karena luasnya lain atau mendapat keringanan.',
          'Menerima foto bukti transfer, lalu memeriksanya sebelum disahkan.',
          'Melihat siapa yang belum membayar dan berapa bulan.',
          'Membagikan laporan kas dalam bentuk PDF.',
        ],
        catatan: 'DANAWARGA gratis dan hanya mencatat. Uang IPL tetap masuk ke rekening pengelola perumahan.',
      },
    ],
    sumber: [
      { judul: 'Wikisource: Undang-Undang Nomor 1 Tahun 2011 tentang Perumahan dan Kawasan Permukiman', url: 'https://id.wikisource.org/wiki/Undang-Undang_Republik_Indonesia_Nomor_1_Tahun_2011' },
      { judul: 'Hukumonline: Sengketa tentang Pembayaran IPL Perumahan', url: 'https://www.hukumonline.com/berita/a/sengketa-tentang-pembayaran-ipl-perumahan--pmh-atau-wanprestasi-lt62e7a034402e8/' },
    ],
    catatanAkhir: 'Halaman ini berisi penjelasan umum, bukan nasihat hukum. Untuk kasus tertentu, tanyakan ke dinas perumahan setempat atau ahli hukum.',
    faqs: [
      ['Apa kepanjangan IPL perumahan?', 'IPL adalah singkatan dari Iuran Pengelolaan Lingkungan. Ada juga yang menyebutnya Iuran Pemeliharaan Lingkungan.'],
      ['Berapa biaya IPL perumahan per bulan?', 'Tidak ada tarif baku. Besarnya bergantung pada jumlah rumah, jumlah petugas, dan fasilitas yang dirawat. Mintalah rincian biayanya kepada pengelola.'],
      ['Apakah rumah kosong tetap membayar IPL?', 'Periksa perjanjian dan kesepakatan penghuni. Banyak perumahan tetap menagihnya karena keamanan dan fasilitas tetap berjalan, dan sebagian memberi potongan.'],
      ['Siapa yang membayar IPL kalau rumahnya dikontrakkan?', 'Pemilik dan penyewa sebaiknya menuliskannya dalam perjanjian sewa. Beri tahu pengelola siapa yang akan ditagih supaya tidak salah alamat.'],
      ['Aplikasi apa yang bisa dipakai untuk mengelola IPL?', 'DANAWARGA bisa dipakai gratis untuk mencatat tagihan IPL, tunggakan, bukti bayar, dan laporan kas perumahan.', { path: '/aplikasi-ipl-perumahan', label: 'Lihat aplikasi iuran IPL perumahan' }],
    ],
    ctaPanel: {
      judul: 'Mau Mencatat IPL Tanpa Buku?',
      isi: 'Masuk dengan akun demo untuk melihat contoh tagihan, tunggakan, dan laporan kas yang sudah terisi. Gratis, tanpa biaya per rumah.',
    },
    related: ['/aplikasi-iuran-kas-rt-rw', '/aplikasi-ipl-perumahan', '/iuran-rt-wajib-atau-pungli', '/cara-mengatasi-warga-menunggak-iuran-rt', '/contoh-surat-edaran-iuran-rt', '/contoh-laporan-kas-rt-bulanan'],
  },
];
