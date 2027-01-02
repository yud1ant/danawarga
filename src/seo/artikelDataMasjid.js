// Artikel pendataan warga dan DANAWARGA untuk masjid, 28 Des 2026. Digabung ke SEO_PAGES di seoCatalog.js.
// Isinya harus cocok dengan fitur Data Warga (src/lib/dataWarga.js), Lelang Amal (src/lib/lelang.js),
// dan Patungan Kurban (src/lib/kurban.js). Angka contohnya diuji di scripts/test-artikel-unduhan.mjs.

const TGL = '2026-12-28';

const GAMBAR = {
  keluarga: {
    path: '/panduan-gambar/aplikasi-pendataan-warga-rt.webp', lebar: 585, tinggi: 1110, hp: true,
    alt: 'Daftar keluarga di aplikasi pendataan warga DANAWARGA dengan tombol isi untuk warga dan ajak isi lewat WA',
    keterangan: 'Daftar keluarga yang dilihat admin, memakai data demo.',
  },
  statistik: {
    path: '/panduan-gambar/statistik-data-warga-rt.webp', lebar: 585, tinggi: 1110, hp: true,
    alt: 'Statistik data warga RT di HP berisi jumlah KK, jumlah jiwa, kelompok umur, dan jenis kelamin',
    keterangan: 'Statistik terhitung sendiri dari isian warga, memakai data demo.',
  },
  kurban: {
    path: '/panduan-gambar/patungan-kurban-masjid.webp', lebar: 585, tinggi: 1540, hp: true,
    alt: 'Halaman patungan kurban masjid dengan pilihan slot sapi dan kambing beserta biaya per slot',
    keterangan: 'Halaman patungan kurban yang dibuka jamaah lewat link, memakai data demo.',
  },
  lelang: {
    path: '/panduan-gambar/lelang-amal-masjid.webp', lebar: 585, tinggi: 1520, hp: true,
    alt: 'Halaman lelang amal masjid untuk pengecoran lantai dengan kebutuhan semen, keramik, dan wakaf tanah',
    keterangan: 'Halaman lelang amal yang dibuka jamaah lewat link, memakai data demo.',
  },
};

export const ARTIKEL_DATA_MASJID = [
  {
    path: '/aplikasi-pendataan-warga-gratis',
    aplikasi: true,
    group: 'Fitur',
    type: 'article',
    title: 'Aplikasi Data Warga RT Gratis untuk Pendataan Warga',
    h1: 'Aplikasi Data Warga RT Gratis: Pendataan KK dan Keluarga',
    shortTitle: 'Aplikasi Pendataan Warga Gratis',
    description:
      'Aplikasi data warga RT gratis: warga mengisi KK dan anggota keluarga dari HP, rekap terhitung otomatis, dan hasil pendataan bisa diunduh ke Excel.',
    datePublished: TGL,
    dateModified: '2027-01-02',
    changefreq: 'weekly',
    priority: '0.9',
    eyebrow: 'Administrasi Warga RT',
    tldr:
      'DANAWARGA adalah aplikasi data warga RT gratis tanpa batas jumlah KK. Warga mengisi data keluarganya sendiri dari HP, atau pengurus yang mengisikan. Jumlah KK, jumlah jiwa, dan kelompok umur terhitung otomatis, lalu datanya bisa disaring dan diunduh ke Excel.',
    sections: [
      {
        heading: 'DANAWARGA sebagai Aplikasi Data Warga RT',
        tabel: {
          caption: 'Ringkasan Fitur Data Warga',
          polos: true,
          ringkas: true,
          headers: ['Hal', 'Keterangan'],
          rows: [
            ['Biaya', 'Gratis, tanpa langganan'],
            ['Jumlah KK', 'Tidak dibatasi, sampai 30 orang per keluarga'],
            ['Dibuka di', 'Android, iPhone, dan laptop lewat browser'],
            ['Yang mengisi', 'Warga sendiri, atau diisikan admin'],
            ['Yang dihitung otomatis', 'KK, jiwa, kelompok umur, dan pilihan lain'],
            ['Unduhan', 'Excel, dengan kolom yang dipilih'],
            ['Yang bisa melihat', 'Admin, dan warga untuk keluarganya sendiri'],
          ],
        },
        tautan: ['Masih membandingkan beberapa pilihan? Baca', '/rekomendasi-aplikasi-data-warga-rt', 'rekomendasi aplikasi data warga RT', 'menurut kebutuhan.'],
      },
      {
        heading: 'Kenapa RT Perlu Mendata Warga?',
        paragraphs: [
          'Pengurus RT sering dimintai data oleh kelurahan atau desa: berapa KK, berapa balita, siapa saja yang sudah lansia. Permendagri 18/2018 menyebut salah satu tugas RT dan RW adalah membantu kepala desa menyediakan data kependudukan dan perizinan.',
          'Data yang rapi juga berguna untuk urusan sehari-hari:',
        ],
        bullets: [
          'Menyiapkan daftar balita untuk posyandu atau lansia untuk kegiatan kesehatan.',
          'Mengetahui keluarga yang perlu didahulukan saat ada bantuan.',
          'Menghubungi keluarga yang tepat dalam keadaan darurat.',
          'Menyerahkan catatan yang lengkap saat pengurus berganti.',
        ],
      },
      {
        heading: 'Data Apa Saja yang Perlu Dicatat?',
        paragraphs: ['Tidak ada satu format yang berlaku untuk semua RT. Tanyakan dulu format yang dipakai kelurahan atau desa Anda. Yang umum dicatat:'],
        tabel: {
          caption: 'Isi Data Warga RT dan Kegunaannya', ringkas: true,
          polos: true,
          headers: ['Data', 'Dicatat per', 'Dipakai untuk'],
          rows: [
            ['Nomor KK dan alamat', 'Keluarga', 'Menghitung jumlah KK dan mencari rumah'],
            ['Nama dan hubungan keluarga', 'Orang', 'Mengetahui kepala keluarga dan anggotanya'],
            ['NIK', 'Orang', 'Mencocokkan identitas saat diminta kelurahan'],
            ['Tanggal lahir', 'Orang', 'Menghitung umur, balita, dan lansia'],
            ['Jenis kelamin, agama, pekerjaan, pendidikan', 'Orang', 'Rekap yang sering diminta kelurahan'],
            ['Status tinggal', 'Orang', 'Membedakan warga tetap, sementara, dan yang sudah pindah'],
            ['Daya listrik atau penerima bantuan', 'Keluarga', 'Kebutuhan khusus, dicatat bila memang diminta'],
          ],
        },
        catatan: 'Minta data seperlunya. Makin sedikit yang diminta, makin mudah warga mengisi dan makin sedikit yang harus dijaga.',
        gambar: [{
          path: '/panduan-gambar/pilih-kolom-data-warga-rt.webp', lebar: 585, tinggi: 840, hp: true,
          alt: 'Pilihan data yang diisi di aplikasi data warga RT: NIK, jenis kelamin, tanggal lahir, agama, dan pekerjaan',
          keterangan: 'Admin mencentang data yang diperlukan saja. Contoh dengan data karangan.',
        }],
      },
      {
        heading: 'Masih Memakai Excel?',
        paragraphs: ['Tidak masalah. Data bisa dirapikan dulu di Excel, lalu dipindahkan ke aplikasi saat pengurus sudah siap.'],
        tautan: ['Unduh', '/panduan/data-warga-rt-excel', 'format data warga RT Excel dan formulirnya', 'gratis, tanpa login.'],
      },
      {
        heading: 'Fitur Pendataan Warga di DANAWARGA',
        paragraphs: ['Fitur ini bernama Data Warga. Di komunitas RT/RW, tombolnya sudah tampil di Dashboard admin.'],
        daftarFitur: true,
        bullets: [
          'Warga mengisi sendiri: kartu "Lengkapi data Anda" muncul di Home sampai datanya lengkap.',
          'Admin mengisikan: untuk warga yang tidak memakai aplikasi, termasuk keluarga yang belum ada di daftar warga.',
          'Kolom sendiri: tambah kolom teks, angka, tanggal, pilihan, atau ya/tidak. Contohnya daya listrik, golongan darah, atau sumber air.',
          'Sudah dan belum: terlihat siapa yang belum mengisi, lengkap dengan tombol untuk mengingatkan lewat WhatsApp.',
          'Statistik: jumlah KK, jumlah jiwa, kelompok umur, jenis kelamin, pekerjaan, dan pilihan lain dihitung otomatis.',
          'Cari dan saring: gabungkan beberapa syarat, misalnya lansia di rumah berdaya 450 VA.',
          'Unduh Excel: pilih kolom yang diperlukan. NIK dan nomor KK hanya ikut kalau dicentang.',
        ],
        gambar: [GAMBAR.keluarga, {
          path: '/panduan-gambar/tambah-kolom-data-warga.webp', lebar: 585, tinggi: 642, hp: true,
          alt: 'Menambah kolom golongan darah dengan pilihan A, B, AB, dan O di aplikasi pendataan warga',
          keterangan: 'Kolom sendiri cukup ditulis namanya, misalnya golongan darah.',
        }],
      },
      {
        heading: 'Cara Mendata Warga dengan Aplikasi',
        steps: [
          'Masuk sebagai admin, buka Dashboard, lalu tekan Data Warga.',
          'Centang pernyataan menjaga kerahasiaan, lalu tekan Atur sekarang.',
          'Centang data yang diperlukan, atau tambah kolom sendiri, lalu tekan Mulai pakai.',
          'Tekan Ajak isi lewat WA untuk mengirim pesan ke grup warga.',
          'Isikan data warga yang tidak memakai aplikasi lewat tombol Isi manual.',
          'Buka Statistik untuk melihat hasilnya, atau Cari & Unduh untuk mengambil data tertentu.',
        ],
        video: [{ no: 30, id: 'bMYHFqe5nwE', judul: 'Data warga yang diisi warga sendiri', isi: 'Warga melengkapi data keluarganya dari HP, lalu pengurus memeriksanya.' }],
        gambar: [GAMBAR.statistik],
      },
      {
        heading: 'Siapa yang Bisa Melihat Datanya?',
        paragraphs: [
          'Data Warga disimpan terenkripsi di server. Di aplikasi, admin komunitas bisa melihat semuanya, sedangkan warga hanya melihat keluarganya sendiri. Bendahara dan koordinator yang bukan admin tidak bisa membukanya.',
          'Setelah diunduh, berkas Excel tidak lagi terlindungi oleh aplikasi. Menjaganya menjadi tanggung jawab admin.',
        ],
        bullets: [
          'Kirim berkas hanya kepada petugas yang memintanya, bukan ke grup.',
          'Unduh kolom yang diperlukan saja. Untuk menghitung lansia, NIK tidak dibutuhkan.',
          'Hapus berkas dari HP dan laptop setelah selesai dipakai.',
          'Cabut peran admin dari pengurus lama setelah serah terima.',
        ],
        gambar: [{
          path: '/panduan-gambar/warga-isi-data-keluarga-dari-hp.webp', lebar: 585, tinggi: 993, hp: true,
          alt: 'Formulir data keluarga di HP warga berisi nomor KK, alamat rumah, nama, dan hubungan keluarga',
          keterangan: 'Halaman yang diisi warga. Nama dan alamatnya sudah terisi dari profil.',
        }],
      },
      {
        heading: 'Contoh Pesan Mengajak Warga Mengisi Data',
        paragraphs: ['Salin, sesuaikan bagian dalam kurung siku, lalu kirim ke grup warga.'],
        quoteBoxes: [
          {
            title: 'Pesan untuk Grup Warga',
            tombol: 'Salin Pesan',
            text: `Yth. Bapak/Ibu warga RT [05],

Kami sedang memperbarui data warga untuk keperluan administrasi RT. Mohon setiap keluarga mengisi datanya paling lambat [tanggal].

Caranya:
1. Buka DANAWARGA, lalu tekan "Lengkapi data Anda" di Home.
2. Isi data keluarga sesuai Kartu Keluarga.
3. Tekan Simpan.

Yang tidak memakai aplikasi bisa menghubungi [nama pengurus] di [nomor HP] untuk dibantu.

Mohon tidak mengirim foto KK atau KTP ke grup ini.

Terima kasih.
Pengurus RT [05]`,
          },
        ],
      },
    ],
    comparisonTable: {
      caption: 'Buku, Excel, atau Aplikasi Pendataan Warga?', ringkas: true,
      headers: ['Kebutuhan', 'Buku atau Excel', 'DANAWARGA (Gratis)'],
      rows: [
        ['Mengumpulkan data', 'Pengurus mendatangi atau mengetik ulang', 'Warga mengisi sendiri, atau diisikan pengurus'],
        ['Mengetahui yang belum mengisi', 'Dicocokkan manual', 'Ada daftarnya'],
        ['Menghitung umur', 'Manual di buku, dengan rumus di Excel', 'Otomatis dan ikut bertambah'],
        ['Rekap untuk kelurahan', 'Dihitung manual atau dengan rumus', 'Terhitung otomatis, bisa disaring'],
        ['Mengubah data', 'Lewat pengurus', 'Warga bisa memperbarui keluarganya sendiri'],
        ['Yang bisa membuka', 'Siapa pun yang memegang buku atau berkas', 'Admin, dan warga untuk keluarganya sendiri'],
        ['Diserahkan ke pengurus baru', 'Buku atau berkas dipindahkan', 'Tetap ada di komunitas'],
      ],
    },
    faqs: [
      ['Apakah ada aplikasi data warga RT gratis?', 'Ada. DANAWARGA bisa dipakai RT untuk mendata KK, NIK, dan anggota keluarga tanpa biaya langganan dan tanpa batas jumlah KK. Aplikasi ini dibuat sebagai proyek sosial dan berjalan di browser HP maupun laptop.'],
      ['Apakah semua warga harus memasang aplikasi?', 'Tidak. Admin bisa mengisikan data warga yang tidak memakai aplikasi, termasuk keluarga yang belum terdaftar di komunitas.'],
      ['Bisakah menambah data lain, misalnya daya listrik atau golongan darah?', 'Bisa. Admin membuat kolom sendiri dan memilih apakah diisi per keluarga atau per orang. Kolom baru ikut di saringan dan unduhan Excel. Kolom pilihan, angka, dan ya/tidak juga dihitung di statistik.'],
      ['Bagaimana cara mengambil daftar tertentu saja, misalnya lansia?', 'Buka Cari & Unduh, pilih saringan Kelompok umur, lalu pilih Lansia. Hasilnya bisa dilihat di layar atau diunduh ke Excel.'],
      ['Apakah data ini terhubung ke Dukcapil?', 'Tidak. DANAWARGA hanya membantu pencatatan di tingkat RT dan tidak terhubung ke sistem pemerintah. Perubahan KK atau KTP tetap diurus lewat Dukcapil.'],
      ['Apa bedanya dengan daftar warga biasa di aplikasi?', 'Daftar warga berisi akun dan kontak untuk iuran serta pengumuman. Data Warga berisi KK dan seluruh anggota keluarga, termasuk anak yang tidak punya akun.'],
    ],
    sumber: [
      { judul: 'Hukumonline: Dasar Hukum Iuran Rukun Tetangga (memuat tugas RT dan RW menurut Permendagri 18/2018)', url: 'https://www.hukumonline.com/klinik/a/dasar-hukum-iuran-rukun-tetangga-lt57e10cf54f19d' },
    ],
    catatanAkhir: 'Contoh nama, NIK, dan nomor KK di halaman ini karangan. Format yang diminta kelurahan atau desa Anda bisa berbeda.',
    ctaPanel: {
      judul: 'Mau Melihat Data Warga yang Sudah Terisi?',
      isi: 'Masuk dengan akun demo, pilih RT 05 Griya Melati, lalu buka Data Warga dari Dashboard. Semua isinya karangan.',
    },
    related: ['/administrasi-rt', '/surat', '/rekomendasi-aplikasi-data-warga-rt', '/panduan/cara-mendata-warga-rt', '/aplikasi-data-penduduk-rt-rw', '/panduan/data-warga-rt-excel', '/aplikasi-data-warga-rt-digital', '/aplikasi-lapor-tamu-rt', '/sistem-informasi-manajemen-rt', '/kebijakan-privasi', '/aplikasi-kas-rt-tanpa-warga-pakai-aplikasi', '/aplikasi-iuran-bulanan-warga'],
  },
  {
    path: '/aplikasi-manajemen-masjid-gratis',
    group: 'Komunitas',
    type: 'article',
    title: 'Aplikasi Manajemen Masjid Gratis: Kas, Infaq & Kurban',
    shortTitle: 'Aplikasi Manajemen Masjid Gratis',
    description:
      'DANAWARGA untuk masjid: aplikasi manajemen masjid gratis untuk kas, infaq, laporan Jumat, patungan kurban, lelang amal, jamaah, dan inventaris.',
    datePublished: TGL,
    dateModified: TGL,
    changefreq: 'weekly',
    priority: '0.9',
    eyebrow: 'DANAWARGA untuk Masjid',
    tldr:
      'DANAWARGA adalah aplikasi manajemen masjid gratis untuk takmir dan DKM. Pengurus mencatat infaq dan pengeluaran, membagikan laporan Jumat lewat link, membuka patungan kurban per slot, dan menggalang kebutuhan masjid lewat lelang amal. Jamaah cukup membuka link di HP untuk melihatnya.',
    sections: [
      {
        heading: 'Apa Saja yang Bisa Dikelola?',
        daftarFitur: true,
        bullets: [
          'Kas dan infaq: infaq Jumat, kotak amal, donasi, dan zakat masuk ke dana yang sesuai, dan saldonya terpisah.',
          'Laporan Jumat: saldo awal, masuk, keluar, dan saldo akhir pekan itu, dibagikan lewat link, teks WhatsApp, atau PDF.',
          'Patungan kurban: jamaah mengambil slot sapi atau kambing, lalu membayar lunas atau mencicil.',
          'Lelang amal: kebutuhan masjid dibagi per satuan, misalnya semen per sak, dan jamaah menyanggupi sesuai kemampuan.',
          'Infaq jamaah: jamaah memilih satu atau beberapa tujuan, lalu mengirim satu bukti transfer.',
          'Rencana keuangan: anggaran per tahun dan target dana, misalnya untuk mengganti karpet.',
          'Jamaah dan pengurus: daftar jamaah serta peran admin dan bendahara.',
          'Inventaris dan pengumuman: catat karpet, pengeras suara, dan barang lain, lalu sampaikan kabar kepada jamaah.',
        ],
        catatan: 'Contoh buku kas, laporan Jumat, dan daftar donatur dalam Excel ada di halaman Aplikasi Kas Masjid Gratis.',
      },
      {
        heading: 'Patungan Kurban: Siapa Ikut Sapi yang Mana, Langsung Terlihat',
        paragraphs: [
          'Satu sapi untuk paling banyak tujuh orang, sedangkan satu kambing untuk satu orang yang berkurban. Panitia biasanya mencatatnya di buku, lalu bolak-balik menjawab "masih ada tempat?" di WhatsApp.',
          'Di DANAWARGA, panitia menulis hewan dan perkiraan harganya. Biaya per slot dihitung otomatis, dan sisa slot terlihat di link yang dibagikan.',
        ],
        tabel: {
          caption: 'Contoh Hitungan Biaya Patungan Kurban (Ilustrasi)',
          polos: true,
          headers: ['Hewan', 'Harga', 'Slot', 'Operasional per slot', 'Biaya per slot'],
          rows: [
            ['Sapi 1', 'Rp21.000.000', '7', 'Rp150.000', 'Rp3.150.000'],
            ['Sapi 2', 'Rp24.500.000', '7', 'Rp150.000', 'Rp3.650.000'],
            ['Kambing 1', 'Rp3.000.000', '1', 'Rp0', 'Rp3.000.000'],
          ],
        },
        bullets: [
          'Kurban atas nama siapa ditulis per slot, jadi daftar namanya siap dibacakan saat penyembelihan.',
          'Setelah hewan dibeli, panitia mengisi harga aslinya dan tagihan setiap slot menyesuaikan.',
          'Jamaah yang belum lunas bisa diingatkan lewat WhatsApp.',
          'Yang tidak punya akun bisa ikut lewat WA panitia.',
        ],
        catatan: 'Untuk ketentuan syariat, misalnya urusan niat dan sisa uang patungan, tanyakan kepada ustaz atau panitia kurban setempat.',
        gambar: [GAMBAR.kurban],
      },
      {
        heading: 'Lelang Amal: Menggalang Kebutuhan Masjid per Satuan',
        paragraphs: [
          'Lelang amal di masjid bukan adu harga. Kebutuhan pembangunan dibagi menjadi satuan kecil supaya semua orang bisa ikut, mulai dari satu sak semen.',
        ],
        tabel: {
          caption: 'Contoh Lelang Amal Pengecoran Lantai 2 (Ilustrasi)',
          polos: true,
          headers: ['Kebutuhan', 'Jumlah', 'Harga satuan', 'Nilai'],
          rows: [
            ['Semen', '200 sak', 'Rp75.000', 'Rp15.000.000'],
            ['Keramik ruang utama', '80 dus', 'Rp120.000', 'Rp9.600.000'],
            ['Wakaf tanah', '50 meter', 'Rp1.500.000', 'Rp75.000.000'],
            ['Jumlah', '', '', 'Rp99.600.000'],
          ],
        },
        bullets: [
          'Halamannya menunjukkan berapa yang sudah disanggupi dan berapa yang uangnya sudah diterima.',
          'Kesanggupan belum dihitung sebagai saldo kas. Saldo bertambah setelah uangnya benar-benar dicatat.',
          'Sumbangan berupa barang juga bisa ditandai, misalnya jamaah yang mengirim semen langsung.',
          'Nama peserta tidak ditampilkan di halaman yang bisa dibuka umum.',
        ],
        catatan: 'Wakaf tanah punya ketentuan ikrar dan administrasi sendiri. Tanyakan ke KUA setempat sebelum mengumumkannya.',
        gambar: [GAMBAR.lelang],
      },
      {
        heading: 'Laporan Jumat yang Bisa Dibuka Jamaah',
        paragraphs: [
          'Menjelang salat Jumat, bendahara membuka Laporan Jumat dan mengirimnya ke grup WhatsApp. Pesannya berisi ringkasan dan link. Jamaah melihat rincian per dana tanpa perlu mendaftar.',
          'Angkanya diambil dari transaksi yang sudah dicatat, jadi bendahara tidak perlu menyusun laporan dari awal setiap pekan.',
        ],
      },
      {
        heading: 'Cara Mulai untuk Takmir atau DKM',
        steps: [
          'Daftarkan komunitas dan pilih Masjid / Mushola. Iuran bulanan otomatis mati dan anggota disebut Jamaah.',
          'Pilih dana yang dipakai, misalnya Operasional, Pembangunan, Santunan, dan Kurban.',
          'Isi saldo awal tiap dana sesuai buku kas terakhir.',
          'Angkat bendahara sebagai pengurus supaya pencatatan tidak bergantung pada satu orang.',
          'Catat infaq dan pengeluaran, lalu bagikan Laporan Jumat pertama.',
          'Buka Patungan Kurban atau Lelang Amal saat dibutuhkan, dan kirim link-nya ke grup jamaah.',
        ],
        catatan: 'Pengurus bisa memakainya sendiri dulu. Mengajak jamaah bergabung boleh menyusul.',
      },
      {
        heading: 'Contoh Pesan untuk Grup Jamaah',
        paragraphs: ['Salin, sesuaikan bagian dalam kurung siku, lalu kirim. Aplikasi juga menyiapkan pesan serupa lengkap dengan link-nya.'],
        quoteBoxes: [
          {
            title: 'Ajakan Patungan Kurban',
            tombol: 'Salin Pesan',
            text: `Assalamu’alaikum warahmatullahi wabarakatuh.

Panitia kurban Masjid [nama masjid] membuka patungan kurban tahun ini.

Sapi: Rp[3.150.000] per slot, 7 slot per ekor
Kambing: Rp[3.000.000] per ekor

Pembayaran boleh dicicil sampai [tanggal].
Lihat sisa slot dan ambil di sini: [link]

Wassalamu’alaikum warahmatullahi wabarakatuh.`,
          },
          {
            title: 'Ajakan Lelang Amal',
            tombol: 'Salin Pesan',
            text: `Assalamu’alaikum warahmatullahi wabarakatuh.

Masjid [nama masjid] mengajak Bapak/Ibu ikut membantu [pengecoran lantai 2].

Kebutuhannya bisa diambil per satuan, mulai dari 1 sak semen Rp[75.000].
Lihat yang masih dicari di sini: [link]

Semoga menjadi amal jariyah.

Wassalamu’alaikum warahmatullahi wabarakatuh.`,
          },
        ],
      },
      {
        heading: 'Yang Belum Tersedia',
        paragraphs: ['Supaya tidak salah harap, beberapa kebutuhan masjid ini belum ada di DANAWARGA:'],
        bullets: [
          'Jadwal salat, imam, dan khatib.',
          'Kupon dan pembagian daging kurban.',
          'Daftar donatur tetap beserta jumlah kesanggupannya. Sementara ini pakai lembar Excel dari halaman kas masjid.',
          'Pemeriksaan transfer otomatis. Pengurus mencocokkan bukti dengan rekening.',
        ],
        catatan: 'DANAWARGA hanya mencatat. Uang tetap berada di kas atau rekening masjid.',
      },
    ],
    comparisonTable: {
      caption: 'Buku dan Grup WhatsApp, atau DANAWARGA?',
      headers: ['Kebutuhan', 'Buku dan grup WhatsApp', 'DANAWARGA (Gratis)'],
      rows: [
        ['Saldo tiap dana', 'Dihitung manual', 'Terpisah dan otomatis'],
        ['Laporan Jumat', 'Diketik ulang setiap pekan', 'Tersusun dari catatan, dibagikan lewat link'],
        ['Sisa slot kurban', 'Ditanyakan ke panitia', 'Terlihat di link'],
        ['Cicilan kurban', 'Dicocokkan satu per satu', 'Kekurangan tiap peserta terhitung'],
        ['Kebutuhan pembangunan', 'Diumumkan dan dicatat terpisah', 'Terlihat yang masih dicari'],
        ['Pergantian pengurus', 'Buku dan grup diserahkan', 'Riwayat tetap ada di komunitas'],
      ],
    },
    faqs: [
      ['Apakah ada aplikasi manajemen masjid gratis?', 'Ada. DANAWARGA gratis untuk masjid dan mushola, tanpa biaya langganan. Aplikasi ini dibuat sebagai proyek sosial dan bisa dibuka di HP maupun laptop.'],
      ['Apakah jamaah harus mendaftar?', 'Tidak untuk melihat. Laporan Jumat, sisa slot kurban, dan lelang amal bisa dibuka lewat link. Untuk ikut kurban atau lelang, jamaah bisa bergabung atau menghubungi WA panitia.'],
      ['Apakah patungan kurban bisa dicicil?', 'Bisa. Aplikasi menghitung yang sudah dibayar dan kekurangannya. Panitia bisa menentukan tanggal pelunasan.'],
      ['Apa bedanya dengan halaman Aplikasi Kas Masjid Gratis?', 'Halaman itu membahas pembukuan: contoh buku kas, laporan Jumat, donatur, dan unduhan Excel. Halaman ini membahas pengelolaan masjid secara keseluruhan, termasuk kurban dan lelang amal.'],
      ['Apakah bisa dipakai mushola kecil?', 'Bisa. Pakai bagian yang dibutuhkan saja, misalnya satu dana operasional dan Laporan Jumat. Fitur lain tidak wajib dipakai.'],
      ['Satu orang mengurus RT dan masjid, apakah perlu dua akun?', 'Tidak. Satu akun bisa bergabung di beberapa komunitas. Kas dan datanya tetap terpisah.'],
    ],
    sumber: [
      { judul: 'NU Online: Hukum Patungan Kurban Sapi', url: 'https://nu.or.id/syariah/hukum-patungan-kurban-sapi-yRUKf' },
      { judul: 'BAZNAS Jawa Barat: Hukum Kurban Atas Nama Keluarga dan Patungan Kurban', url: 'https://baznasjabar.org/news/hukum_kurban_atas_nama_keluarga_dan_patungan_kurban' },
    ],
    catatanAkhir: 'Angka di halaman ini hanya contoh. Harga hewan dan bahan bangunan berbeda di setiap daerah.',
    ctaPanel: {
      judul: 'Mau Melihat Contoh Masjid yang Sudah Terisi?',
      isi: 'Masuk dengan akun demo, lalu pilih Masjid Al-Ikhlas. Kas, infaq, dan Laporan Jumat sudah berisi angka karangan.',
    },
    related: ['/aplikasi-kas-masjid-gratis', '/aplikasi-kas-paguyuban-gratis', '/pencatatan-inventaris-barang-rt', '/aplikasi-kas-pkk-dasawisma', '/aplikasi-pendataan-warga-gratis', '/aplikasi-rt-gratis-proyek-sosial'],
  },
];
