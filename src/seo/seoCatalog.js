// Sumber tunggal metadata SEO, GEO, dan konten prerender untuk semua halaman publik DANAWARGA.
// Modul JS murni (tanpa import React/CSS) agar bisa dipakai bersama oleh:
// - komponen React (src/pages/*.jsx via useSeoHead)
// - script post-build (scripts/prerender-seo.mjs untuk dist/<slug>/index.html, sitemap.xml, llms.txt)

export const SITE_URL = 'https://danawarga.id';
export const BRAND_NAME = 'DANAWARGA';
export const OG_IMAGE_URL = `${SITE_URL}/og-image.png`;
export const OG_IMAGE_WIDTH = '1200';
export const OG_IMAGE_HEIGHT = '630';
export const CONTACT_EMAIL = 'dev@danawarga.id';
export const DEFAULT_DATE_MODIFIED = '2026-12-19';

export const LANDING_FAQS = [
  [
    'Apakah ada aplikasi iuran RT gratis yang bisa dipakai tanpa biaya langganan?',
    'Ya. DANAWARGA adalah aplikasi iuran RT gratis untuk fitur inti seperti pencatatan iuran warga, kas masuk-keluar, daftar tunggakan, laporan PDF dengan tanda tangan QR, data warga, arisan, dan simpan pinjam komunitas. Tidak ada biaya langganan wajib untuk memulai.',
  ],
  [
    'Kenapa DANAWARGA gratis? Apakah ada jebakan biaya atau pinjol?',
    'DANAWARGA dikembangkan sebagai alat bantu pencatatan komunitas independen agar pengurus RT/RW, masjid, dan paguyuban bisa merapikan kas tanpa terbebani biaya langganan bulanan. Aplikasi ini bukan pinjol, tidak menyimpan dana warga, dan tidak memaksa biaya untuk fitur inti; bila kelak ada layanan tambahan opsional, informasinya akan disampaikan terbuka terlebih dahulu.',
  ],
  [
    'Bagaimana cara kerja aplikasi iuran bulanan di DANAWARGA?',
    'Pengurus dapat membuat satu atau beberapa jenis iuran bulanan (misalnya keamanan, kebersihan, kas RT, atau jimpitan), menentukan bulan mulai ditagih per warga, mencatat pembayaran tunai maupun transfer/QRIS dengan bukti foto melalui Multi Payment, serta memantau status lunas dan tunggakan setiap bulan secara otomatis.',
  ],
  [
    'Bagaimana cara download aplikasi RT DANAWARGA di HP Android atau iPhone?',
    'DANAWARGA saat ini berbasis web app (PWA), sehingga belum perlu dicari di Play Store atau App Store dan tidak perlu file APK tidak resmi. Buka danawarga.id di Chrome (Android) lalu ketuk Install / Tambahkan ke layar utama, atau di Safari (iPhone/iPad) ketuk Bagikan lalu pilih Tambahkan ke Layar Utama.',
  ],
  [
    'Apakah DANAWARGA termasuk aplikasi pinjol (pinjaman online)?',
    'Bukan. DANAWARGA bukan aplikasi pinjol dan tidak menyalurkan dana pinjaman kepada publik. Fitur simpan pinjam di dalam DANAWARGA hanyalah alat pencatatan internal bagi komunitas (RT/RW, arisan, atau paguyuban) yang memang mengelola dana bersama secara mandiri.',
  ],
  [
    'Apakah data warga dan keuangan komunitas saya aman?',
    'DANAWARGA dirancang dengan pemisahan data antar komunitas, verifikasi login di server dengan password terenkripsi (hash), pembatasan hak akses sesuai peran (warga, koordinator, bendahara, dan admin), serta koneksi HTTPS. Pengurus juga disarankan memakai password yang kuat dan tidak membagikan akun admin kepada orang lain.',
  ],
  [
    'Apakah satu akun bisa mengelola atau mengikuti lebih dari satu komunitas?',
    'Ya. DANAWARGA mendukung konsep multi-komunitas (satu akun, banyak komunitas). Pengguna cukup login satu kali untuk berpindah antara RT, RW, grup arisan, atau paguyuban dengan data keuangan dan peran yang terpisah penuh di tiap komunitas.',
  ],
];

export const ORGANIZATION_SCHEMA = {
  '@type': 'Organization',
  '@id': `${SITE_URL}/#organization`,
  name: BRAND_NAME,
  url: `${SITE_URL}/`,
  logo: `${SITE_URL}/logo-danawarga-512.png`,
  email: CONTACT_EMAIL,
  description:
    'DANAWARGA adalah platform pencatatan keuangan komunitas digital gratis untuk RT/RW, arisan, koperasi kecil, masjid, dan paguyuban di Indonesia.',
  areaServed: {
    '@type': 'Country',
    name: 'Indonesia',
  },
  contactPoint: {
    '@type': 'ContactPoint',
    contactType: 'customer support',
    email: CONTACT_EMAIL,
    availableLanguage: ['Indonesian'],
  },
};

export const APP_SCREENSHOTS = [
  {
    path: '/screenshots/dashboard-admin-kas-rt.png',
    title: 'Dashboard Admin DANAWARGA — Ringkasan Kas RT & Statistik Warga',
    caption: 'Pantau saldo tercatat, tersedia, piutang, cadangan, dan statistik warga.',
    alt: 'Tampilan Dashboard Admin DANAWARGA untuk ringkasan kas RT dan statistik warga',
  },
  {
    path: '/screenshots/beranda-iuran-warga.png',
    title: 'Beranda Warga DANAWARGA — Status Iuran Bulanan & Bayar/Setor',
    caption: 'Cek status iuran lunas, Bayar/Setor QRIS, pemenang arisan, dan info RT.',
    alt: 'Tampilan Beranda Warga DANAWARGA menampilkan status iuran bulanan lunas dan menu Bayar/Setor',
  },
  {
    path: '/screenshots/kocokan-arisan-online-hp.png',
    title: 'Kocokan Arisan Online PKK di HP — Multi-Tiket & Mode Simulasi',
    caption: 'Animasi botol transparan, multi-tiket peserta, dan mode simulasi.',
    alt: 'Tampilan kocokan arisan online PKK di HP memakai aplikasi DANAWARGA',
  },
  {
    path: '/screenshots/simpanan-tabungan-keluarga.png',
    title: 'Simpanan & Tabungan Keluarga — Saldo Pribadi & Aset Bersama',
    caption: 'Pisah saldo pribadi dan kontribusi keluarga lengkap dengan mutasi.',
    alt: 'Tampilan Buku Tabungan dan Simpanan Warga dengan saldo pribadi serta kontribusi keluarga',
  },
];

export const SOFTWARE_APP_SCHEMA = {
  '@type': 'SoftwareApplication',
  '@id': `${SITE_URL}/#software`,
  name: BRAND_NAME,
  alternateName: ['DanaWarga', 'Aplikasi Iuran RT DANAWARGA'],
  applicationCategory: 'FinanceApplication',
  applicationSubCategory: 'Community Finance & RT/RW Management',
  operatingSystem: 'Web, Android, iOS',
  url: `${SITE_URL}/`,
  image: OG_IMAGE_URL,
  screenshot: APP_SCREENSHOTS.map((shot) => `${SITE_URL}${shot.path}`),
  inLanguage: 'id-ID',
  description:
    'Aplikasi iuran RT gratis dan aplikasi iuran warga untuk mengelola iuran bulanan, kas RT/RW, tunggakan, Multi Payment transfer/QRIS, arisan, simpan pinjam internal, dan laporan keuangan PDF komunitas.',
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'IDR',
  },
  publisher: {
    '@id': `${SITE_URL}/#organization`,
  },
  featureList: [
    'Pencatatan iuran warga dan iuran bulanan multi-jenis',
    'Pengaturan bulan mulai ditagih per warga',
    'Multi Payment tunai, transfer, dan QRIS dengan bukti foto',
    'Koordinator wilayah (Dawis) dan setoran kolektif',
    'Daftar tunggakan otomatis dan pengingat iuran',
    'Kas masuk, kas keluar, multi dompet dana, dan pindah dana',
    'Simpan pinjam internal dengan Buku Tabungan dan Kartu Pinjaman',
    'Arisan digital multi-slot dan kocokan pemenang transparan',
    'Laporan keuangan PDF dengan tanda tangan QR',
    'Multi-komunitas (satu akun untuk banyak RT/komunitas)',
    'PWA yang bisa dipasang di Android dan iPhone tanpa Play Store',
  ],
};

export function buildFaqSchema(faqs = []) {
  if (!faqs.length) return null;
  return {
    '@type': 'FAQPage',
    mainEntity: faqs.map(([question, answer]) => ({
      '@type': 'Question',
      name: question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: answer,
      },
    })),
  };
}

export function buildArticleGraph(entry) {
  const url = `${SITE_URL}${entry.path}`;
  const graph = [
    {
      '@type': entry.schemaType || 'Article',
      headline: entry.title,
      name: entry.title,
      description: entry.description,
      url,
      mainEntityOfPage: url,
      image: OG_IMAGE_URL,
      inLanguage: 'id-ID',
      datePublished: entry.datePublished || '2026-05-11',
      dateModified: entry.dateModified || DEFAULT_DATE_MODIFIED,
      author: {
        '@type': 'Organization',
        name: BRAND_NAME,
        url: `${SITE_URL}/about`,
      },
      publisher: {
        '@id': `${SITE_URL}/#organization`,
      },
    },
    ORGANIZATION_SCHEMA,
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Beranda', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: entry.shortTitle || entry.title, item: url },
      ],
    },
  ];
  const faqSchema = buildFaqSchema(entry.faqs || []);
  if (faqSchema) graph.push(faqSchema);
  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}

export function buildHomeGraph() {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      ORGANIZATION_SCHEMA,
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        url: `${SITE_URL}/`,
        name: BRAND_NAME,
        inLanguage: 'id-ID',
        publisher: { '@id': `${SITE_URL}/#organization` },
      },
      SOFTWARE_APP_SCHEMA,
      buildFaqSchema(LANDING_FAQS),
    ].filter(Boolean),
  };
}

// Semua halaman publik yang di-prerender, masuk sitemap.xml, dan dirangkum di llms.txt.
export const SEO_PAGES = [
  {
    path: '/',
    group: 'Utama',
    type: 'website',
    title: 'Aplikasi Iuran RT Gratis, Iuran Warga & Kas | DANAWARGA',
    shortTitle: 'Beranda',
    description:
      'Aplikasi iuran RT gratis tanpa langganan bulanan. Catat iuran warga, kas RT/RW, tunggakan, arisan & laporan PDF langsung dari Android dan iPhone.',
    datePublished: '2026-05-01',
    dateModified: DEFAULT_DATE_MODIFIED,
    changefreq: 'weekly',
    priority: '1.0',
    eyebrow: 'Aplikasi Iuran RT Gratis & Keuangan Warga',
    h1: 'Kelola dana warga tanpa ribet, tanpa biaya.',
    tldr:
      'DANAWARGA adalah aplikasi iuran RT gratis berbasis web (PWA) untuk membantu pengurus RT/RW, arisan, koperasi kecil, masjid, dan paguyuban mencatat iuran bulanan warga, kas masuk-keluar, tunggakan, Multi Payment transfer/QRIS, arisan, dan simpan pinjam internal secara transparan dari HP Android, iPhone, maupun laptop.',
    sections: [
      {
        heading: 'Fitur Utama Aplikasi Iuran Warga DANAWARGA',
        bullets: [
          'Iuran warga dan iuran bulanan multi-jenis dengan pengaturan bulan mulai ditagih per warga.',
          'Multi Payment: bayar beberapa iuran, angsuran, atau simpanan sekaligus lewat tunai, transfer, atau QRIS lengkap dengan bukti foto.',
          'Koordinator wilayah (Dawis) untuk penarikan dan setoran kolektif warga.',
          'Kas masuk-keluar multi dompet dana, pindah dana, pengeluaran dengan bukti, dan laporan PDF bertanda tangan QR.',
          'Simpan pinjam internal (opsional) dengan Buku Tabungan, Kartu Pinjaman, dan penanda cicilan telat.',
          'Arisan digital multi-slot dengan kocokan transparan dan pencatatan pencairan.',
          'Multi-komunitas: satu akun dapat mengelola atau mengikuti banyak RT dan paguyuban sekaligus.',
        ],
      },
      {
        heading: 'Download & Pasang Aplikasi RT di Android dan iPhone',
        paragraphs: [
          'DANAWARGA berjalan sebagai Progressive Web App (PWA) sehingga Anda bisa langsung memasangnya ke layar utama HP tanpa menunggu di Play Store atau App Store dan tanpa mengunduh file APK tidak resmi.',
        ],
      },
    ],
    faqs: LANDING_FAQS,
    related: [
      '/aplikasi-iuran-kas-rt-rw',
      '/aplikasi-iuran-bulanan-warga',
      '/download-aplikasi-rt',
      '/aplikasi-manajemen-iuran-warga',
      '/aplikasi-simpan-pinjam-warga',
      '/aplikasi-arisan-gratis',
      '/buku-kas-rt-excel',
      '/danawarga-bukan-aplikasi-pinjol',
    ],
  },
  {
    path: '/aplikasi-iuran-bulanan-warga',
    group: 'Pillar',
    type: 'article',
    title: 'Aplikasi Iuran Bulanan Warga untuk RT/RW: Rapi, Otomatis & Gratis',
    shortTitle: 'Aplikasi Iuran Bulanan Warga',
    description:
      'Cari aplikasi iuran bulanan warga yang praktis? Kelola tagihan rutin RT/RW, warga baru, bayar beberapa bulan sekaligus, tunggakan, dan bukti QRIS gratis dengan DANAWARGA.',
    datePublished: DEFAULT_DATE_MODIFIED,
    dateModified: DEFAULT_DATE_MODIFIED,
    changefreq: 'weekly',
    priority: '0.9',
    eyebrow: 'Panduan Iuran Bulanan',
    tldr:
      'Aplikasi iuran bulanan membantu pengurus RT/RW dan komunitas menagih serta merekap kewajiban rutin warga setiap bulan tanpa buku manual atau rumus spreadsheet yang rawan rusak. Di DANAWARGA, pengurus dapat mengatur banyak jenis iuran bulanan, bulan mulai ditagih per warga, pembayaran rapel beberapa bulan sekaligus (Multi Payment), serta rekap tunggakan otomatis secara gratis.',
    sections: [
      {
        heading: 'Tantangan Mengelola Iuran Bulanan Warga secara Manual',
        bullets: [
          'Warga membayar beberapa bulan sekaligus (rapel) sehingga tanggal bayar dan bulan iuran sering tertukar.',
          'Warga baru masuk di pertengahan tahun sehingga tidak boleh ikut ditagih tunggakan bulan sebelumnya.',
          'Satu RT memiliki beberapa jenis iuran bulanan sekaligus (keamanan, kebersihan, kas RT, jimpitan, atau arisan).',
          'Bukti transfer tercecer di chat WhatsApp grup dan sulit dicocokkan dengan rekening komunitas.',
          'Bendahara butuh waktu berjam-jam tiap akhir bulan hanya untuk menyusun rekap lunas vs belum bayar.',
        ],
      },
      {
        heading: 'Fitur Aplikasi Iuran Bulanan di DANAWARGA',
        bullets: [
          'Multi-jenis iuran: keamanan, kebersihan, kas RT, sosial, atau iuran kustom sesuai kesepakatan warga.',
          'Bulan mulai ditagih per warga agar warga baru atau pindah tidak tercatat menunggak bulan lama.',
          'Multi Payment: satu kali bayar untuk beberapa bulan, beberapa jenis iuran, angsuran, atau simpanan.',
          'Dukungan tunai, transfer bank, dan QRIS dengan unggah bukti foto yang terverifikasi pengurus.',
          'Setoran kolektif lewat koordinator wilayah (Dawis) untuk lingkungan yang menarik iuran dari pintu ke pintu.',
          'Pemisahan jelas antara tanggal penerimaan kas dan periode bulan iuran yang dilunasi.',
          'Laporan kas bulanan PDF dengan tanda tangan QR agar mudah dibagikan ke warga.',
        ],
      },
    ],
    comparisonTable: {
      caption: 'Perbandingan Cara Mengelola Iuran Bulanan Warga',
      headers: ['Aspek', 'Buku Tulis', 'Excel / Spreadsheet', 'DANAWARGA (Gratis)'],
      rows: [
        ['Rekap tunggakan otomatis', 'Manual', 'Perlu rumus manual', 'Otomatis per warga & bulan'],
        ['Warga baru masuk tengah tahun', 'Catatan terpisah', 'Rawan salah rumus', 'Ada bulan mulai ditagih per warga'],
        ['Bayar rapel banyak bulan', 'Rawan dobel catat', 'Perlu banyak kolom', 'Didukung lewat Multi Payment'],
        ['Bukti transfer / QRIS', 'Simpan di galeri/WA', 'Tidak terlampir rapi', 'Foto bukti tersimpan di transaksi'],
        ['Transparansi ke warga', 'Tunggu rapat RT', 'Kirim file PDF manual', 'Bisa dipantau dari HP masing-masing'],
        ['Biaya', 'Gratis', 'Gratis', 'Gratis (tanpa langganan)'],
      ],
    },
    faqs: [
      [
        'Apakah aplikasi iuran bulanan DANAWARGA gratis untuk RT/RW?',
        'Ya. Fitur inti pencatatan iuran bulanan warga, daftar tunggakan, kas RT/RW, dan laporan PDF di DANAWARGA dapat digunakan gratis tanpa biaya langganan.',
      ],
      [
        'Bagaimana jika ada warga baru yang masuk di bulan Juni?',
        'Pengurus dapat mengatur kolom "bulan mulai ditagih" khusus untuk warga tersebut (misalnya 2026-06), sehingga tagihan Januari hingga Mei tidak muncul sebagai tunggakan.',
      ],
      [
        'Bisakah warga membayar iuran untuk 3 atau 6 bulan sekaligus?',
        'Bisa. Melalui fitur Multi Payment, warga atau bendahara dapat memilih beberapa bulan sekaligus dalam satu kali pencatatan pembayaran, baik tunai maupun transfer/QRIS.',
      ],
      [
        'Apakah warga yang tidak punya HP tetap bisa dicatat?',
        'Bisa. Bendahara atau koordinator wilayah (Dawis) dapat mencatat pembayaran tunai atas nama warga tersebut sehingga rekap iuran bulanan tetap lengkap 100%.',
      ],
    ],
    related: [
      '/aplikasi-iuran-kas-rt-rw',
      '/aplikasi-manajemen-iuran-warga',
      '/iuran-jimpitan-rt-digital',
      '/download-aplikasi-rt',
      '/buku-kas-rt-excel',
    ],
  },
  {
    path: '/download-aplikasi-rt',
    group: 'Pillar',
    type: 'article',
    title: 'Download Aplikasi RT Gratis untuk Android & iPhone (Tanpa Play Store)',
    shortTitle: 'Download Aplikasi RT',
    description:
      'Cara download aplikasi RT gratis DANAWARGA di Android, iPhone, dan laptop. Pasang langsung sebagai aplikasi (PWA) tanpa Play Store, ringan, dan aman tanpa APK tidak resmi.',
    datePublished: DEFAULT_DATE_MODIFIED,
    dateModified: DEFAULT_DATE_MODIFIED,
    changefreq: 'weekly',
    priority: '0.9',
    eyebrow: 'Panduan Download & Pasang',
    tldr:
      'Anda dapat download dan memasang aplikasi RT DANAWARGA secara gratis di Android maupun iPhone langsung dari browser (teknologi PWA), tanpa perlu mencari di Play Store/App Store dan tanpa mengunduh file APK tidak resmi. Cukup buka danawarga.id lalu pilih "Install" atau "Tambahkan ke Layar Utama" agar ikon aplikasi muncul seperti aplikasi biasa.',
    sections: [
      {
        heading: 'Cara Download & Pasang di HP Android (Chrome)',
        steps: [
          'Buka browser Google Chrome di HP Android lalu kunjungi https://danawarga.id.',
          'Gulir ke bagian "Download & Pasang Aplikasi" atau ketuk tombol Install di kanan atas.',
          'Saat muncul dialog pemasangan, ketuk "Install" / "Pasang".',
          'Jika tombol belum muncul, ketuk ikon titik tiga di kanan atas Chrome lalu pilih "Install app" atau "Add to Home screen".',
          'Ikon DANAWARGA akan muncul di layar utama HP Anda dan bisa dibuka layar penuh seperti aplikasi Android biasa.',
        ],
      },
      {
        heading: 'Cara Pasang di iPhone / iPad (Safari)',
        steps: [
          'Buka browser Safari di iPhone atau iPad lalu kunjungi https://danawarga.id.',
          'Ketuk ikon Bagikan (kotak dengan panah ke atas) di bagian bawah layar Safari.',
          'Pilih menu "Tambahkan ke Layar Utama" (Add to Home Screen).',
          'Ketuk "Tambah" di pojok kanan atas.',
          'Ikon DANAWARGA langsung siap dipakai dari layar utama iPhone/iPad.',
        ],
      },
      {
        heading: 'Kenapa Tidak Perlu Mengunduh File APK?',
        paragraphs: [
          'File APK dari luar toko aplikasi resmi berisiko mengandung malware dan sulit diperbarui. Dengan Progressive Web App (PWA), DANAWARGA selalu memuat versi terbaru secara aman melalui HTTPS, hemat memori HP (hanya beberapa MB cache), dan bisa dipakai lintas perangkat: Android, iPhone, tablet, maupun laptop.',
        ],
      },
    ],
    comparisonTable: {
      caption: 'Perbandingan APK Manual, Toko Aplikasi, dan PWA DANAWARGA',
      headers: ['Aspek', 'File APK Tidak Resmi', 'Aplikasi Toko Berbayar', 'PWA DANAWARGA'],
      rows: [
        ['Risiko keamanan file', 'Tinggi', 'Rendah', 'Rendah (HTTPS resmi)'],
        ['Kompatibel iPhone / iOS', 'Tidak bisa', 'Tergantung publisher', 'Bisa lewat Safari'],
        ['Akses dari laptop / PC', 'Tidak bisa', 'Biasanya terbatas', 'Langsung lewat browser'],
        ['Pembaruan fitur', 'Harus download ulang', 'Download update besar', 'Otomatis tanpa repot'],
        ['Ukuran memori HP', 'Besar', 'Besar', 'Sangat ringan'],
        ['Biaya', 'Bervariasi', 'Sering berlangganan', 'Gratis'],
      ],
    },
    faqs: [
      [
        'Apakah download aplikasi RT DANAWARGA benar-benar gratis?',
        'Ya, memasang DANAWARGA di Android, iPhone, maupun laptop 100% gratis tanpa biaya langganan untuk fitur inti komunitas.',
      ],
      [
        'Apakah DANAWARGA tersedia di Google Play Store atau App Store?',
        'Saat ini belum tersedia di Play Store atau App Store. DANAWARGA menggunakan teknologi PWA resmi sehingga tetap bisa dipasang ke layar utama HP dan berjalan layar penuh tanpa instalasi toko aplikasi.',
      ],
      [
        'Apakah ada link download APK DANAWARGA?',
        'Tidak ada file APK resmi. Demi keamanan perangkat warga dan pengurus, selalu akses dan pasang DANAWARGA hanya melalui domain resmi https://danawarga.id.',
      ],
      [
        'Bisakah dicoba dulu sebelum membuat komunitas RT?',
        'Bisa. Setelah membuka halaman login, gunakan akun demo yang tertera di beranda untuk mencoba tampilan admin maupun warga secara langsung.',
      ],
    ],
    related: [
      '/aplikasi-android-pencatatan-kas-iuran-laporan-rt',
      '/aplikasi-iuran-kas-rt-rw',
      '/aplikasi-iuran-bulanan-warga',
      '/aplikasi-rt-pintar',
      '/apa-itu-danawarga',
    ],
  },
  {
    path: '/aplikasi-ipl-perumahan',
    group: 'Komunitas',
    type: 'article',
    title: 'Aplikasi IPL Perumahan & Iuran Cluster Gratis: Rapi, Transparan, Mudah',
    shortTitle: 'Aplikasi IPL Perumahan',
    description:
      'Cari aplikasi IPL perumahan atau aplikasi iuran cluster gratis? Kelola tagihan IPL bulanan, keamanan, kebersihan, tunggakan, bukti transfer/QRIS, dan laporan PDF dengan DANAWARGA.',
    datePublished: DEFAULT_DATE_MODIFIED,
    dateModified: DEFAULT_DATE_MODIFIED,
    changefreq: 'weekly',
    priority: '0.85',
    eyebrow: 'Perumahan, Cluster & Kompleks',
    tldr:
      'DANAWARGA dapat digunakan sebagai aplikasi IPL perumahan dan aplikasi iuran cluster gratis untuk pengurus lingkungan maupun paguyuban warga. Pengurus dapat mengatur beberapa jenis tagihan bulanan (IPL, keamanan, sampah, kas paguyuban), menentukan bulan mulai ditagih penghuni baru, menerima bukti transfer/QRIS lewat Multi Payment, serta membagikan laporan kas PDF bertanda tangan QR.',
    sections: [
      {
        heading: 'Kenapa Pengurus Perumahan & Cluster Membutuhkan Aplikasi IPL?',
        bullets: [
          'Penghuni perumahan beragam: pemilik tetap, penyewa baru, hingga rumah kosong dengan aturan tagihan berbeda.',
          'Pembayaran IPL sering dilakukan lewat transfer bank atau QRIS sehingga bukti bayar menumpuk di chat grup.',
          'Satu kompleks dapat memiliki beberapa pos dana sekaligus (kas IPL, keamanan, kebersihan, perbaikan jalan, atau dana sosial).',
          'Warga cluster menuntut transparansi penggunaan dana serta laporan bulanan yang rapi dan mudah diverifikasi.',
        ],
      },
      {
        heading: 'Fitur Utama untuk Pengelolaan IPL Perumahan & Cluster',
        bullets: [
          'Multi-jenis iuran: pisahkan IPL utama, uang keamanan, iuran sampah, atau patungan perbaikan fasilitas.',
          'Bulan mulai ditagih per penghuni/rumah sehingga penghuni baru tidak tercatat menunggak bulan sebelum masuk.',
          'Multi Payment: penghuni dapat membayar beberapa bulan IPL sekaligus dan mengunggah bukti transfer/QRIS.',
          'Koordinator blok/gang (Dawis) untuk lingkungan yang masih menarik sebagian pembayaran secara tunai.',
          'Multi dompet dana & pindah dana untuk memisahkan kas operasional dan dana cadangan fasilitas.',
          'Laporan keuangan PDF dengan tanda tangan QR untuk dibagikan ke grup WhatsApp perumahan setiap bulan.',
        ],
      },
    ],
    comparisonTable: {
      caption: 'Perbandingan Pengelolaan IPL Perumahan & Cluster',
      headers: ['Kebutuhan Pengurus', 'Spreadsheet Manual', 'DANAWARGA (Gratis)'],
      rows: [
        ['Tagihan penghuni baru / pindah', 'Ubah rumus satu per satu', 'Atur bulan mulai ditagih per warga'],
        ['Pembayaran rapel 3–12 bulan', 'Perlu banyak kolom ceklis', 'Otomatis lewat Multi Payment'],
        ['Verifikasi bukti transfer/QRIS', 'Cari manual di chat WA', 'Tersimpan rapi per transaksi & diverifikasi'],
        ['Pemisahan kas operasional & cadangan', 'Sheet terpisah rawan selisih', 'Multi dompet dana + pindah dana tercatat'],
        ['Akses penghuni cek status lunas', 'Harus tanya bendahara', 'Cek mandiri dari HP Android/iPhone'],
        ['Biaya langganan', 'Gratis', 'Gratis untuk fitur inti'],
      ],
    },
    faqs: [
      [
        'Apakah aplikasi IPL perumahan DANAWARGA gratis?',
        'Ya. Fitur inti pengelolaan IPL perumahan, tagihan bulanan cluster, tunggakan, Multi Payment bukti transfer/QRIS, dan laporan PDF gratis tanpa biaya langganan wajib.',
      ],
      [
        'Apakah bisa membedakan nomor blok atau rumah warga?',
        'Bisa. Pengurus dapat menambahkan kolom custom (misalnya Blok/Nomor Rumah atau Status Huni) serta mengelompokkan warga per wilayah/koordinator (Dawis).',
      ],
      [
        'Bagaimana jika satu pengurus mengelola dua cluster atau RT dan paguyuban sekaligus?',
        'DANAWARGA mendukung multi-komunitas (satu akun, banyak komunitas) dengan data warga, kas, dan laporan yang terpisah penuh di masing-masing lingkungan.',
      ],
    ],
    related: [
      '/aplikasi-iuran-bulanan-warga',
      '/aplikasi-iuran-kas-rt-rw',
      '/contoh-laporan-kas-rt-bulanan',
      '/contoh-pesan-tagih-iuran-rt-wa',
      '/download-aplikasi-rt',
    ],
  },
  {
    path: '/aplikasi-kas-masjid-gratis',
    group: 'Komunitas',
    type: 'article',
    title: 'Aplikasi Kas Masjid Gratis: Catat Infaq, Donasi & Laporan Keuangan Rapi',
    shortTitle: 'Aplikasi Kas Masjid Gratis',
    description:
      'Gunakan aplikasi kas masjid gratis DANAWARGA untuk mencatat infaq, sedekah, donasi pembangunan, kas operasional, pengeluaran dengan bukti foto, dan laporan keuangan PDF transparan.',
    datePublished: DEFAULT_DATE_MODIFIED,
    dateModified: DEFAULT_DATE_MODIFIED,
    changefreq: 'weekly',
    priority: '0.85',
    eyebrow: 'Keuangan Masjid & Mushola',
    tldr:
      'DANAWARGA dapat dipakai sebagai aplikasi kas masjid gratis untuk membantu takmir dan bendahara masjid/mushola mencatat pemasukan infaq, donasi kegiatan, kas operasional, pengeluaran dengan bukti foto/nota, inventaris barang, hingga laporan keuangan PDF bertanda tangan QR yang mudah dibagikan kepada jamaah.',
    sections: [
      {
        heading: 'Fitur DANAWARGA untuk Takmir Masjid & Mushola',
        bullets: [
          'Multi dompet dana: pisahkan kas operasional harian, dana pembangunan/renovasi, dana santunan/yatim, dan dana kegiatan Ramadan atau kurban.',
          'Pengeluaran dengan bukti foto/nota agar setiap pembelian perlengkapan, listrik, air, atau honor dapat dipertanggungjawabkan.',
          'Fitur Donasi untuk mencatat kampanye penggalangan dana jamaah (misalnya renovasi atap, karpet, atau sound system).',
          'Laporan keuangan PDF bertanda tangan QR untuk dicetak di papan pengumuman masjid atau dikirim ke grup jamaah.',
          'Buku inventaris masjid untuk mendata aset seperti mikrofon, amplifier, karpet, kipas angin, atau tenda.',
          'Arsip dokumen, nomor penting, dan galeri dokumentasi kegiatan masjid.',
        ],
      },
      {
        heading: 'Langkah Mulai Mencatat Kas Masjid Secara Digital',
        steps: [
          'Buat komunitas baru di DANAWARGA dan pilih jenis komunitas sesuai kebutuhan masjid/mushola.',
          'Atur daftar dompet dana (misalnya Kas Operasional, Dana Pembangunan, Dana Sosial).',
          'Masukkan saldo awal masing-masing kas sesuai buku catatan terakhir takmir.',
          'Catat infaq Jumat, donasi masuk, dan setiap pengeluaran beserta foto nota.',
          'Unduh laporan kas bulanan PDF setiap akhir bulan untuk diumumkan ke jamaah.',
        ],
      },
    ],
    comparisonTable: {
      caption: 'Perbandingan Pencatatan Kas Masjid',
      headers: ['Aspek', 'Buku Kas & Papan Tulis', 'DANAWARGA (Gratis)'],
      rows: [
        ['Pemisahan kas operasional & pembangunan', 'Sering tercampur dalam satu buku', 'Dompet dana terpisah & rapi'],
        ['Bukti nota pengeluaran', 'Disimpan di map fisik', 'Foto bukti melekat di tiap transaksi'],
        ['Serah terima bendahara takmir', 'Rawan catatan hilang', 'Riwayat digital tersimpan aman'],
        ['Transparansi ke jamaah', 'Hanya lihat ringkasan papan', 'Bisa bagikan laporan PDF & pantau dari HP'],
        ['Pendataan inventaris masjid', 'Jarang terdokumentasi', 'Tersedia modul inventaris'],
      ],
    },
    faqs: [
      [
        'Apakah aplikasi kas masjid DANAWARGA benar-benar gratis?',
        'Ya. Takmir masjid dan mushola dapat memakai fitur inti pencatatan kas, donasi, pengeluaran dengan bukti, inventaris, dan laporan PDF gratis tanpa biaya langganan.',
      ],
      [
        'Apakah masjid wajib memakai fitur iuran bulanan atau simpan pinjam?',
        'Tidak. Setiap fitur di DANAWARGA bersifat fleksibel — pengurus masjid cukup menggunakan fitur kas, donasi, laporan, inventaris, dan pengumuman sesuai kebutuhan.',
      ],
      [
        'Apakah bendahara bisa mencatat dari HP maupun laptop?',
        'Bisa. DANAWARGA berbasis web (PWA) yang dapat dipasang di Android dan iPhone maupun dibuka langsung lewat browser laptop atau komputer sekretariat masjid.',
      ],
    ],
    related: [
      '/aplikasi-iuran-kas-rt-rw',
      '/contoh-laporan-kas-rt-bulanan',
      '/download-aplikasi-rt',
      '/apa-itu-danawarga',
    ],
  },
  {
    path: '/contoh-laporan-kas-rt-bulanan',
    group: 'Panduan',
    type: 'article',
    title: 'Contoh Laporan Kas RT Bulanan & Format PDF untuk Bendahara RT',
    shortTitle: 'Contoh Laporan Kas RT Bulanan',
    description:
      'Lihat contoh laporan kas RT bulanan yang rapi dan transparan lengkap dengan struktur pemasukan, pengeluaran, tunggakan, dan cara membuatnya otomatis dengan aplikasi bendahara RT gratis.',
    datePublished: DEFAULT_DATE_MODIFIED,
    dateModified: DEFAULT_DATE_MODIFIED,
    changefreq: 'weekly',
    priority: '0.85',
    eyebrow: 'Template & Aplikasi Bendahara RT',
    tldr:
      'Laporan kas RT bulanan yang baik minimal memuat 6 komponen: periode laporan, saldo awal bulan, rincian pemasukan (dipisah per jenis iuran/donasi), rincian pengeluaran beserta bukti, saldo akhir per pos kas, serta rekap status iuran warga. Dengan aplikasi bendahara RT gratis seperti DANAWARGA, laporan ini dapat dicetak otomatis ke PDF bertanda tangan QR.',
    sections: [
      {
        heading: '6 Komponen Wajib dalam Laporan Kas RT Bulanan',
        bullets: [
          'Judul & periode laporan (misalnya Laporan Keuangan RT 08 RW 04 — November 2026).',
          'Saldo awal per pos kas (Kas RT, Keamanan, Kebersihan, Dana Sosial, atau Arisan).',
          'Rincian pemasukan: tanggal terima, uraian, pos dana, dan nominal (pisahkan tanggal terima dari bulan iuran bila warga bayar rapel).',
          'Rincian pengeluaran: tanggal, keperluan, sumber kas, nominal, dan nomor/foto bukti nota.',
          'Saldo akhir = Saldo Awal + Total Pemasukan − Total Pengeluaran.',
          'Ringkasan warga lunas vs belum bayar iuran serta tanda tangan Ketua & Bendahara RT.',
        ],
      },
      {
        heading: 'Tips agar Laporan Kas RT Dipercaya Warga',
        steps: [
          'Tetapkan tanggal rutin rilis laporan (misalnya setiap tanggal 1–5 bulan berikutnya).',
          'Lampirkan foto struk atau nota untuk pengeluaran penting agar tidak muncul prasangka.',
          'Pisahkan antara dana operasional harian, dana kegiatan (17-an/kurban), dan dana simpan pinjam bila ada.',
          'Gunakan aplikasi bendahara RT agar warga bisa memeriksa mutasi tanpa harus menunggu rapat bulanan.',
        ],
      },
    ],
    comparisonTable: {
      caption: 'Contoh Tabel Laporan Kas RT Bulanan (Ilustrasi)',
      headers: ['Tanggal', 'Uraian Transaksi', 'Masuk (Rp)', 'Keluar (Rp)', 'Saldo (Rp)'],
      rows: [
        ['01 Nov', 'Saldo Awal Kas RT', '—', '—', '4.250.000'],
        ['05 Nov', 'Setoran Iuran Bulanan (18 KK)', '1.800.000', '—', '6.050.000'],
        ['08 Nov', 'Pembayaran Honor Petugas Kebersihan', '—', '450.000', '5.600.000'],
        ['12 Nov', 'Beli Lampu Jalan LED Gang Mawar (2 pcs)', '—', '240.000', '5.360.000'],
        ['18 Nov', 'Setoran Iuran Warga Rapel Nov–Des (2 KK)', '400.000', '—', '5.760.000'],
        ['25 Nov', 'Konsumsi Kerja Bakti Lingkungan', '—', '185.000', '5.575.000'],
        ['30 Nov', 'Saldo Akhir Bulan November', '2.200.000', '875.000', '5.575.000'],
      ],
    },
    faqs: [
      [
        'Bagaimana cara membuat laporan kas RT bulanan otomatis tanpa Excel?',
        'Catat setiap pemasukan iuran dan pengeluaran harian di DANAWARGA. Pada akhir bulan, buka menu Laporan untuk melihat ringkasan saldo per dompet dana, mutasi lengkap, dan unduh laporan PDF bertanda tangan QR.',
      ],
      [
        'Apakah warga yang membayar rapel di bulan November untuk Desember tetap dihitung kas November?',
        'Ya. Uang yang benar-benar diterima pada bulan November masuk ke penerimaan kas November, sedangkan status kewajiban iuran warga untuk Desember otomatis ditandai lunas. Pemisahan ini membuat saldo kas riil selalu akurat.',
      ],
      [
        'Apakah template dan aplikasi bendahara RT DANAWARGA gratis?',
        'Ya. Pembuatan laporan keuangan RT bulanan, pencatatan bukti pengeluaran, dan ekspor PDF di DANAWARGA dapat dipakai gratis.',
      ],
    ],
    related: [
      '/buku-kas-rt-excel',
      '/aplikasi-iuran-kas-rt-rw',
      '/aplikasi-iuran-bulanan-warga',
      '/contoh-pesan-tagih-iuran-rt-wa',
      '/aplikasi-ipl-perumahan',
    ],
  },
  {
    path: '/aplikasi-kocok-arisan-online',
    group: 'Fitur',
    type: 'article',
    title: 'Aplikasi Kocok Arisan Online Gratis di HP untuk PKK, RT & Keluarga',
    shortTitle: 'Aplikasi Kocok Arisan Online',
    description:
      'Cari aplikasi kocok arisan online gratis yang bisa dipakai di HP? Kelola peserta multi-slot, setoran bulanan, kocokan pemenang transparan, mode simulasi, dan kocok ulang di DANAWARGA.',
    datePublished: DEFAULT_DATE_MODIFIED,
    dateModified: DEFAULT_DATE_MODIFIED,
    changefreq: 'weekly',
    priority: '0.85',
    eyebrow: 'Kocokan Arisan Transparan',
    tldr:
      'DANAWARGA menyediakan fitur aplikasi kocok arisan online gratis yang langsung berjalan di HP Android dan iPhone. Berbeda dari pengacak nama biasa, setiap kocokan di DANAWARGA terhubung dengan daftar peserta multi-slot, status setoran per periode, mode simulasi, opsi kocok ulang jika pemenang wajib hadir, serta riwayat pencairan dana yang tersimpan rapi.',
    sections: [
      {
        heading: 'Cara Kocok Arisan Online di HP dengan DANAWARGA',
        steps: [
          'Buka DANAWARGA dari HP Android/iPhone atau laptop lalu buat komunitas (PKK, RT/RW, keluarga, atau paguyuban).',
          'Buat grup arisan, isi nominal setoran per slot, dan tentukan jumlah pemenang per kocokan.',
          'Tambahkan daftar peserta sesuai jumlah slot masing-masing (satu orang boleh memegang lebih dari satu slot).',
          'Catat setoran periode berjalan sehingga terlihat jelas siapa yang sudah lunas dan belum bayar.',
          'Gunakan mode simulasi jika ingin uji coba, lalu jalankan kocokan resmi dan sahkan pemenang.',
          'Catat pencairan dana ke pemenang agar saldo kas arisan selalu akurat.',
        ],
      },
      {
        heading: 'Keunggulan Dibanding Pengacak Nama / Spin Wheel Biasa',
        bullets: [
          'Mendukung lebih dari 1 slot per peserta tanpa bingung mengetik ulang riwayat pemenang.',
          'Pemenang yang sudah mendapat giliran otomatis tidak ikut terkocok lagi pada slot tersebut.',
          'Mendukung lebih dari 1 pemenang dalam satu putaran arisan.',
          'Tersedia fitur kocok ulang untuk grup yang memberlakukan aturan wajib hadir.',
          'Terhubung langsung dengan catatan setoran dan pencairan uang arisan, bukan sekadar animasi kocok.',
        ],
      },
    ],
    comparisonTable: {
      caption: 'Perbandingan Spin Wheel Biasa vs Kocok Arisan DANAWARGA',
      headers: ['Fitur', 'Spin Wheel Biasa', 'DANAWARGA (Gratis)'],
      rows: [
        ['Animasi kocokan di HP', 'Ada', 'Ada'],
        ['Dukungan peserta multi-slot', 'Manual ketik berulang', 'Otomatis per slot'],
        ['Simpan riwayat pemenang tiap putaran', 'Hilang saat refresh', 'Tersimpan di cloud'],
        ['Mode simulasi & kocok ulang', 'Terbatas', 'Tersedia'],
        ['Catat setoran & tunggakan arisan', 'Tidak ada', 'Ada & terintegrasi'],
        ['Catat pencairan uang ke pemenang', 'Tidak ada', 'Ada & masuk laporan kas'],
      ],
    },
    faqs: [
      [
        'Apakah aplikasi kocok arisan online DANAWARGA gratis?',
        'Ya. Fitur pengelolaan peserta, setoran, kocokan pemenang, dan pencairan arisan di DANAWARGA dapat dipakai gratis.',
      ],
      [
        'Apakah cocok untuk arisan PKK, arisan RT, dan arisan keluarga?',
        'Sangat cocok. Satu akun bahkan bisa mengelola beberapa grup arisan atau komunitas sekaligus dengan catatan yang terpisah.',
      ],
      [
        'Apakah bisa dijalankan sambil dilihat bersama peserta saat arisan offline?',
        'Bisa. Pengurus dapat membuka layar kocokan di HP, tablet, atau laptop (bisa disambungkan ke TV/proyektor) dan menggunakan mode simulasi sebelum kocokan resmi.',
      ],
    ],
    related: [
      '/aplikasi-arisan-gratis',
      '/aplikasi-iuran-kas-rt-rw',
      '/aplikasi-simpan-pinjam-warga',
      '/download-aplikasi-rt',
    ],
  },
  {
    path: '/contoh-pesan-tagih-iuran-rt-wa',
    group: 'Panduan',
    type: 'article',
    title: 'Contoh Pesan Tagih Iuran RT di WA yang Sopan & Format Pengumuman',
    shortTitle: 'Contoh Pesan Tagih Iuran WA',
    description:
      'Kumpulan contoh pesan tagih iuran RT di WhatsApp yang sopan, tidak canggung, dan siap salin—mulai dari pengumuman bulanan grup, pengingat personal, hingga pengingat tunggakan.',
    datePublished: DEFAULT_DATE_MODIFIED,
    dateModified: DEFAULT_DATE_MODIFIED,
    changefreq: 'weekly',
    priority: '0.85',
    eyebrow: 'Template Komunikasi Pengurus',
    tldr:
      'Pesan tagih iuran RT di WhatsApp sebaiknya singkat, menyebut periode bulan dan nominal dengan jelas, mencantumkan opsi pembayaran (tunai/transfer/QRIS), dan memakai nada kekeluargaan agar warga tidak merasa ditekan. Berikut 4 template siap salin yang bisa langsung dipakai pengurus RT, RW, maupun pengelola IPL perumahan.',
    sections: [
      {
        heading: '4 Template Pesan Iuran RT Siap Salin',
        quoteBoxes: [
          {
            title: '1. Pengumuman Awal Bulan di Grup WA Warga',
            text:
              'Assalamu’alaikum / Selamat pagi Bapak/Ibu warga RT [Nomor].\n\nIzin mengingatkan iuran rutin bulan [Bulan Tahun] sebesar Rp[Nominal] (untuk kas RT, keamanan & kebersihan). Pembayaran dapat dilakukan tunai melalui koordinator wilayah atau transfer/QRIS ke [Bank/No. Rekening a.n. Nama].\n\nMohon konfirmasi bukti bayar agar segera tercatat lunas. Terima kasih atas partisipasi dan kebersamaan warga.',
          },
          {
            title: '2. Pengingat Personal yang Sopan (JAPRI)',
            text:
              'Selamat [pagi/siang/sore] Pak/Bu [Nama]. Mohon maaf mengganggu waktunya. Izin mengingatkan dengan hormat untuk iuran warga bulan [Bulan] yang belum tercatat di buku kas sebesar Rp[Nominal]. Apabila sudah melakukan pembayaran sebelumnya, boleh kirimkan buktinya ya agar langsung saya perbarui. Terima kasih banyak.',
          },
          {
            title: '3. Pengingat Tunggakan Beberapa Bulan (Kekeluargaan)',
            text:
              'Assalamu’alaikum / Selamat [siang/sore] Pak/Bu [Nama]. Izin menyampaikan rekap sementara iuran lingkungan untuk periode [Bulan Awal–Bulan Akhir] sebesar total Rp[Nominal]. Tidak harus sekaligus—jika ingin dicicil atau ada kendala, silakan sampaikan agar kita bantu catat sesuai kesepakatan bersama. Terima kasih atas pengertiannya.',
          },
          {
            title: '4. Pengumuman Laporan Kas & Terima Kasih Akhir Bulan',
            text:
              'Selamat malam Bapak/Ibu warga RT [Nomor]. Terima kasih kepada warga yang telah menunaikan iuran bulan [Bulan]. Bersama pesan ini kami lampirkan Laporan Keuangan Kas RT bulan [Bulan] (Saldo akhir: Rp[Nominal]). Jika ada koreksi pencatatan, silakan hubungi bendahara. Semoga lingkungan kita selalu rukun dan nyaman.',
          },
        ],
      },
      {
        heading: 'Tips agar Menagih Iuran Tidak Canggung',
        bullets: [
          'Utamakan pengumuman umum di grup dulu sebelum mengirim pengingat personal (japri).',
          'Hindari menyebut daftar nama penunggak di grup terbuka agar menjaga kenyamanan antar tetangga.',
          'Selalu sertakan kalimat "jika sudah membayar, mohon kirimkan bukti" untuk menghindari salah paham.',
          'Kirimkan laporan kas rutin tiap bulan—warga jauh lebih ringan membayar saat tahu ke mana uangnya digunakan.',
          'Gunakan aplikasi iuran warga seperti DANAWARGA agar warga bisa mengecek status lunas sendiri tanpa merasa ditagih terus.',
        ],
      },
    ],
    faqs: [
      [
        'Kapan waktu terbaik mengirim pengumuman iuran RT di WA?',
        'Waktu paling efektif adalah tanggal 1–5 setiap bulan (sekitar waktu gajian) pada pagi hari pukul 08.00–10.00 atau sore hari pukul 16.00–19.00, lalu kirim pengingat sopan sekitar tanggal 20.',
      ],
      [
        'Bolehkah menyebut nama warga yang belum bayar iuran di grup WhatsApp?',
        'Sebaiknya dihindari untuk menjaga etika bertetangga. Gunakan pengingat personal (japri) yang sopan atau biarkan masing-masing warga mengecek status iurannya secara privat melalui aplikasi seperti DANAWARGA.',
      ],
      [
        'Apakah DANAWARGA punya fitur pengingat dan pengumuman warga?',
        'Ya. DANAWARGA memiliki fitur pengumuman (broadcast), notifikasi push, pengingat iuran, bukti bayar transfer/QRIS, dan laporan PDF yang bisa dibagikan ke grup WA warga.',
      ],
    ],
    related: [
      '/aplikasi-iuran-bulanan-warga',
      '/contoh-laporan-kas-rt-bulanan',
      '/aplikasi-iuran-kas-rt-rw',
      '/aplikasi-ipl-perumahan',
      '/aplikasi-sapa-warga-rt-digital',
    ],
  },
  {
    path: '/aplikasi-kas-rt-vs-excel',
    group: 'Panduan',
    type: 'article',
    title: 'Aplikasi Kas RT vs Excel: Mana yang Lebih Cocok untuk Bendahara?',
    shortTitle: 'Aplikasi Kas RT vs Excel',
    description:
      'Perbandingan objektif aplikasi kas RT gratis vs Microsoft Excel / Google Sheets. Ketahui kapan spreadsheet masih cukup dan kapan saatnya pindah ke aplikasi iuran warga.',
    datePublished: DEFAULT_DATE_MODIFIED,
    dateModified: DEFAULT_DATE_MODIFIED,
    changefreq: 'weekly',
    priority: '0.85',
    eyebrow: 'Perbandingan Pembukuan RT',
    tldr:
      'Excel cocok untuk RT kecil yang anggotanya sedikit, iuran seragam, dan hanya dipegang satu bendahara. Namun saat jenis iuran bertambah, ada pembayaran rapel, warga baru di tengah tahun, atau pergantian pengurus, aplikasi kas RT gratis seperti DANAWARGA lebih aman karena rekap tunggakan otomatis, bukti foto melekat di transaksi, dan warga bisa mengecek sendiri dari HP.',
    sections: [
      {
        heading: 'Kapan Excel Masih Cukup?',
        bullets: [
          'Jumlah KK masih sedikit dan jenis iuran hanya satu (misalnya kas RT saja).',
          'Bendahara sudah mahir memakai rumus SUM, IF, dan konsisten membackup file setiap bulan.',
          'Warga cukup menerima ringkasan laporan saat rapat bulanan atau PDF statis.',
        ],
      },
      {
        heading: 'Kapan Sebaiknya Pindah ke Aplikasi Kas RT?',
        bullets: [
          'Mulai muncul beberapa jenis iuran sekaligus (keamanan, kebersihan, jimpitan, sosial, arisan).',
          'Banyak warga membayar via transfer/QRIS atau merapel beberapa bulan sekaligus.',
          'Warga baru masuk di pertengahan tahun sehingga perlu tanggal mulai tagih per rumah.',
          'Pengurus ingin serah terima kas berjalan mulus tanpa risiko file hilang atau rumus terhapus.',
        ],
      },
    ],
    comparisonTable: {
      caption: 'Perbandingan Excel / Spreadsheet vs Aplikasi Kas RT DANAWARGA',
      headers: ['Kriteria', 'Excel / Google Sheets', 'DANAWARGA (Gratis)'],
      rows: [
        ['Persiapan awal', 'Buat kolom & rumus sendiri', 'Siap pakai, tinggal isi data'],
        ['Risiko rumus terhapus', 'Tinggi saat edit di HP', 'Tidak ada (dihitung sistem)'],
        ['Akses lewat HP Android/iPhone', 'Kurang nyaman untuk tabel lebar', 'Tampilan mobile & PWA'],
        ['Lampiran bukti transfer / nota', 'Harus disimpan di folder terpisah', 'Langsung menempel di transaksi'],
        ['Transparansi mandiri ke warga', 'Perlu ekspor & kirim manual', 'Warga bisa cek status dari akun'],
        ['Fitur arisan & simpan pinjam', 'Buat sheet terpisah rumit', 'Sudah terintegrasi opsional'],
        ['Biaya', 'Gratis (Sheets)', 'Gratis untuk fitur inti'],
      ],
    },
    faqs: [
      [
        'Apakah bisa tetap pakai template Excel dulu sebelum pindah ke aplikasi?',
        'Bisa. Unduh template Buku Kas RT Excel gratis (.xlsx) di halaman Buku Kas RT Excel, lalu kapan pun siap bisa pindah mengikuti panduan migrasi ke DANAWARGA.',
      ],
      [
        'Apakah DANAWARGA bisa menggantikan rumus rekap tunggakan Excel?',
        'Ya. Daftar warga yang lunas maupun belum bayar per bulan dihitung otomatis tanpa perlu membuat rumus manual.',
      ],
    ],
    related: [
      '/buku-kas-rt-excel',
      '/panduan-migrasi-excel-ke-danawarga',
      '/contoh-laporan-kas-rt-bulanan',
      '/aplikasi-iuran-kas-rt-rw',
    ],
  },
  {
    path: '/panduan-migrasi-excel-ke-danawarga',
    group: 'Panduan',
    type: 'article',
    title: 'Panduan Migrasi Buku Kas RT dari Excel ke DANAWARGA (Langkah Mudah)',
    shortTitle: 'Migrasi Excel ke DANAWARGA',
    description:
      'Langkah praktis memindahkan data warga, saldo awal kas, dan pencatatan iuran dari Excel ke aplikasi iuran RT gratis DANAWARGA tanpa harus mengetik ulang histori lama.',
    datePublished: DEFAULT_DATE_MODIFIED,
    dateModified: DEFAULT_DATE_MODIFIED,
    changefreq: 'monthly',
    priority: '0.8',
    eyebrow: 'Panduan Pindah Sistem',
    tldr:
      'Anda tidak perlu memasukkan ulang seluruh histori transaksi tahun lalu saat pindah dari Excel ke DANAWARGA. Cukup mulai dengan tanggal potong (cut-off), masukkan data warga, atur jenis iuran dan bulan mulai ditagih, lalu catat saldo akhir Excel sebagai Saldo Awal tiap dompet dana di DANAWARGA.',
    sections: [
      {
        heading: '5 Langkah Pindah dari Excel ke DANAWARGA',
        steps: [
          'Tentukan tanggal mulai (cut-off), misalnya tanggal 1 bulan berikutnya, dan tutup buku Excel sebagai arsip.',
          'Siapkan daftar warga aktif (nama, nomor WA/username, wilayah/Dawis) lalu masukkan ke DANAWARGA — bisa pakai fitur impor CSV bila datanya banyak.',
          'Buat jenis iuran sesuai aturan lingkungan dan atur bulan mulai ditagih per warga bila ada warga baru.',
          'Catat saldo akhir masing-masing kas dari Excel sebagai transaksi Saldo Awal pada dompet dana terkait.',
          'Bagikan tautan undangan kepada warga atau koordinator agar pembayaran bulan berjalan mulai tercatat rapi.',
        ],
      },
      {
        heading: 'Tips agar Transisi Berjalan Mulus',
        bullets: [
          'Simpan file Excel lama sebagai arsip PDF/CSV agar histori periode sebelumnya tetap bisa dibuka kapan saja.',
          'Mulai dari fitur inti dulu (data warga, iuran, dan kas), baru aktifkan arisan atau simpan pinjam bila dibutuhkan.',
          'Coba alurnya di akun demo bersama bendahara dan ketua RT sebelum dibagikan ke seluruh warga.',
        ],
      },
    ],
    faqs: [
      [
        'Apakah data warga dari Excel harus diketik satu per satu?',
        'Tidak selalu. Anda dapat menyiapkan file CSV sesuai template yang tersedia di dalam aplikasi untuk mempercepat pengisian daftar warga.',
      ],
      [
        'Bagaimana dengan saldo kas lama di Excel?',
        'Cukup masukkan saldo akhir buku Excel sebagai Saldo Awal di masing-masing dompet dana (Kas RT, Keamanan, Kebersihan, atau Simpan Pinjam).',
      ],
    ],
    related: [
      '/aplikasi-kas-rt-vs-excel',
      '/buku-kas-rt-excel',
      '/contoh-laporan-kas-rt-bulanan',
      '/download-aplikasi-rt',
    ],
  },
  {
    path: '/aplikasi-koperasi-simpan-pinjam-gratis',
    group: 'Komunitas',
    type: 'article',
    title: 'Aplikasi Koperasi Simpan Pinjam Gratis untuk Koperasi Kecil & Komunitas',
    shortTitle: 'Aplikasi Koperasi Simpan Pinjam Gratis',
    description:
      'Cari aplikasi koperasi simpan pinjam gratis untuk koperasi kecil, RT, atau paguyuban? Catat simpanan, penarikan, pinjaman internal, angsuran, Buku Tabungan, Kartu Pinjaman, dan SHU.',
    datePublished: DEFAULT_DATE_MODIFIED,
    dateModified: DEFAULT_DATE_MODIFIED,
    changefreq: 'weekly',
    priority: '0.85',
    eyebrow: 'Koperasi Kecil & Simpan Pinjam',
    tldr:
      'DANAWARGA dapat dipakai sebagai aplikasi koperasi simpan pinjam gratis untuk mencatat simpanan anggota, penarikan (termasuk opsi talangan kas), pinjaman internal, jadwal cicilan, Buku Tabungan, Kartu Pinjaman, penanda cicilan telat, hingga ringkasan SHU sederhana. DANAWARGA adalah alat bantu pencatatan internal komunitas — bukan aplikasi pinjol.',
    sections: [
      {
        heading: 'Fitur Utama untuk Pengurus Koperasi Kecil',
        bullets: [
          'Buku Tabungan anggota: riwayat setoran simpanan, penarikan, dan saldo berjalan per anggota.',
          'Kartu Pinjaman & jadwal angsuran: pantau pokok pinjaman, biaya admin/jasa sesuai kesepakatan, sisa kewajiban, dan penanda telat.',
          'Kunci pengajuan pinjaman otomatis bagi anggota yang masih memiliki cicilan telat.',
          'Pemisahan sumber dana antar dompet (Dana Simpan Pinjam, Kas Operasional, Dana Cadangan, dan lainnya).',
          'Batas nominal pencairan tunai per komunitas agar transaksi besar tercatat lewat transfer dengan bukti.',
          'Rekap SHU sederhana dan laporan keuangan PDF bertanda tangan QR untuk dibagikan saat rapat anggota.',
        ],
      },
      {
        heading: 'Siapa yang Cocok Menggunakan Fitur Ini?',
        bullets: [
          'Koperasi simpan pinjam skala kecil di lingkungan RT/RW atau perumahan.',
          'Kelompok simpan pinjam warga, ibu-ibu PKK, atau arisan dengan kas pinjaman internal.',
          'Komunitas karyawan, paguyuban, atau kelompok usaha kecil dengan anggota terbatas.',
        ],
      },
    ],
    comparisonTable: {
      caption: 'Perbandingan Pencatatan Koperasi Kecil Manual vs DANAWARGA',
      headers: ['Aspek', 'Buku & Spreadsheet', 'DANAWARGA (Gratis)'],
      rows: [
        ['Riwayat simpanan & penarikan', 'Tulis manual di buku anggota', 'Tersimpan di Buku Tabungan digital'],
        ['Pantau cicilan telat', 'Cek satu per satu', 'Penanda tunggakan & kunci pinjaman'],
        ['Transparansi sisa pinjaman', 'Tanya bendahara tiap bulan', 'Anggota cek Kartu Pinjaman dari HP'],
        ['Laporan keuangan rapat anggota', 'Rekap ulang beberapa hari', 'Rekap & ekspor PDF bertanda tangan QR'],
        ['Biaya aplikasi', 'Gratis', 'Gratis untuk fitur inti'],
      ],
    },
    faqs: [
      [
        'Apakah DANAWARGA termasuk aplikasi pinjol atau koperasi berizin?',
        'Bukan. DANAWARGA hanya alat bantu pencatatan digital untuk koperasi kecil atau kelompok simpan pinjam internal yang dikelola mandiri oleh pengurus dan anggotanya.',
      ],
      [
        'Apakah fitur simpan pinjam harus selalu diaktifkan?',
        'Tidak. Fitur simpan pinjam bersifat opsional dan dapat diaktifkan atau dinonaktifkan sesuai kebutuhan masing-masing komunitas.',
      ],
      [
        'Apakah anggota bisa melihat saldo tabungan dan sisa pinjamannya sendiri?',
        'Ya. Anggota yang memiliki akun dapat memantau Buku Tabungan dan Kartu Pinjaman masing-masing langsung dari HP.',
      ],
    ],
    related: [
      '/aplikasi-simpan-pinjam-warga',
      '/danawarga-bukan-aplikasi-pinjol',
      '/aplikasi-kas-paguyuban-gratis',
      '/aplikasi-iuran-kas-rt-rw',
    ],
  },
  {
    path: '/aplikasi-kas-paguyuban-gratis',
    group: 'Komunitas',
    type: 'article',
    title: 'Aplikasi Kas Paguyuban Gratis untuk Grup, PKK, Karang Taruna & Alumni',
    shortTitle: 'Aplikasi Kas Paguyuban Gratis',
    description:
      'Kelola iuran anggota, kas bersama, donasi kegiatan, arisan, daftar anggota, dan laporan keuangan PDF untuk paguyuban, PKK, karang taruna, alumni, dan komunitas keluarga secara gratis.',
    datePublished: DEFAULT_DATE_MODIFIED,
    dateModified: DEFAULT_DATE_MODIFIED,
    changefreq: 'weekly',
    priority: '0.85',
    eyebrow: 'Group, Paguyuban & Organisasi Kecil',
    tldr:
      'DANAWARGA dapat digunakan sebagai aplikasi kas paguyuban gratis untuk perkumpulan keluarga, alumni, ibu-ibu PKK, karang taruna, klub hobi, maupun kelompok relawan. Semua iuran anggota, kas kegiatan, pengeluaran dengan bukti nota, arisan, polling, pengumuman, dan laporan PDF tersimpan rapi dalam satu aplikasi lintas perangkat.',
    sections: [
      {
        heading: 'Cocok untuk Berbagai Jenis Grup & Paguyuban',
        bullets: [
          'Paguyuban perantau, trah keluarga, atau ikatan alumni yang mengelola iuran rutin dan dana sosial.',
          'Kelompok PKK dan dasawisma yang menggabungkan iuran, arisan, dan tabungan warga.',
          'Karang taruna, organisasi pemuda, klub olahraga, atau komunitas hobi dengan kas acara.',
          'Kelompok relawan dan kegiatan sosial yang membutuhkan pencatatan donasi dan nota pengeluaran transparan.',
        ],
      },
      {
        heading: 'Fitur Praktis untuk Pengurus Paguyuban',
        bullets: [
          'Multi-komunitas: satu akun bisa mengelola atau ikut beberapa paguyuban, arisan, dan RT sekaligus.',
          'Undangan anggota lewat tautan WhatsApp sehingga anggota baru bisa mendaftar dan dicek admin.',
          'Pengaturan sebutan anggota & koordinator yang dapat disesuaikan (misalnya Anggota, Jamaah, atau Pengurus).',
          'Multi Payment (tunai, transfer, QRIS + bukti foto) agar bendahara tidak bingung mencari bukti di chat grup.',
          'Pengumuman (broadcast), polling keputusan bersama, galeri kegiatan, inventaris, dan arsip dokumen.',
        ],
      },
    ],
    comparisonTable: {
      caption: 'Perbandingan Kelola Kas Paguyuban di Grup WA vs DANAWARGA',
      headers: ['Kebutuhan Paguyuban', 'Catatan di Grup WA', 'DANAWARGA (Gratis)'],
      rows: [
        ['Daftar iuran anggota lunas/belum', 'Tenggelam oleh obrolan baru', 'Tersusun rapi per anggota & periode'],
        ['Bukti transfer & nota acara', 'Hilang saat ganti HP', 'Tersimpan rapi per transaksi'],
        ['Pemisahan kas rutin & kas acara', 'Sering tercampur', 'Dompet dana terpisah'],
        ['Keputusan bersama / voting', 'Hitung chat manual', 'Ada fitur Polling terpusat'],
        ['Laporan keuangan ke anggota', 'Ketik ulang tiap bulan', 'Laporan PDF siap bagikan'],
      ],
    },
    faqs: [
      [
        'Apakah aplikasi kas paguyuban DANAWARGA gratis?',
        'Ya. Fitur inti pencatatan anggota, iuran, kas kegiatan, arisan, donasi, polling, dan laporan PDF dapat dipakai gratis.',
      ],
      [
        'Bisakah istilah "Warga" diganti sesuai jenis paguyuban?',
        'Bisa. Di pengaturan komunitas, pengurus dapat menyesuaikan nama komunitas, jenis komunitas, serta sebutan anggota dan koordinator.',
      ],
      [
        'Apakah anggota bisa bergabung dari berbagai kota?',
        'Bisa. Karena DANAWARGA berbasis web (PWA), seluruh anggota di kota mana pun dapat mengakses catatan kas dan pengumuman dari HP Android, iPhone, atau laptop.',
      ],
    ],
    related: [
      '/aplikasi-arisan-gratis',
      '/aplikasi-kocok-arisan-online',
      '/aplikasi-koperasi-simpan-pinjam-gratis',
      '/aplikasi-iuran-kas-rt-rw',
    ],
  },
  {
    path: '/aplikasi-iuran-kas-rt-rw',
    group: 'Pillar',
    type: 'article',
    title: 'Aplikasi Iuran RT Gratis: Kelola Kas RT/RW & Iuran Warga Online',
    shortTitle: 'Aplikasi Iuran Kas RT/RW Gratis',
    description:
      'DANAWARGA adalah aplikasi iuran RT gratis untuk membantu pengurus mengelola iuran warga, iuran bulanan, kas RT/RW, simpan pinjam, arisan, dan laporan keuangan PDF transparan.',
    datePublished: '2026-05-11',
    dateModified: DEFAULT_DATE_MODIFIED,
    changefreq: 'weekly',
    priority: '0.9',
    eyebrow: 'Panduan Keuangan Warga',
    tldr:
      'DANAWARGA adalah aplikasi iuran RT gratis berbasis web (PWA) yang membantu pengurus RT/RW mengelola iuran warga, kas masuk dan keluar, tunggakan bulanan, Multi Payment transfer/QRIS, arisan, simpan pinjam internal, serta laporan keuangan PDF ber-QR dalam satu sistem terpusat.',
    sections: [
      {
        heading: 'Fitur Penting dalam Aplikasi Iuran RT Gratis',
        bullets: [
          'Pencatatan iuran warga multi-jenis dengan bulan mulai ditagih per warga.',
          'Pembayaran tunai, transfer bank, atau QRIS dengan bukti foto (Multi Payment).',
          'Daftar tunggakan otomatis per bulan dan fitur koordinator wilayah (Dawis).',
          'Kas masuk-keluar, beberapa dompet dana, pindah dana, dan laporan PDF bertanda tangan QR.',
          'Simpan pinjam internal (opsional) dan arisan digital multi-slot.',
        ],
      },
    ],
    faqs: [
      [
        'Apakah aplikasi iuran RT ini gratis untuk warga dan pengurus?',
        'Ya, fitur inti DANAWARGA gratis untuk pengurus RT/RW maupun warga.',
      ],
      [
        'Apakah data keuangan antar RT saling tercampur?',
        'Tidak. DANAWARGA memakai sistem multi-komunitas dengan pemisah data per komunitas, sehingga data warga, kas, iuran, dan pengaturan setiap RT tersimpan terpisah.',
      ],
    ],
    related: [
      '/aplikasi-iuran-bulanan-warga',
      '/download-aplikasi-rt',
      '/aplikasi-manajemen-iuran-warga',
      '/buku-kas-rt-excel',
      '/aplikasi-simpan-pinjam-warga',
    ],
  },
  {
    path: '/aplikasi-rt-pintar',
    group: 'Panduan',
    type: 'article',
    title: 'DANAWARGA - Aplikasi RT Pintar Terlengkap yang Gratis',
    shortTitle: 'Aplikasi RT Pintar Gratis',
    description:
      'DANAWARGA adalah aplikasi RT pintar gratis untuk membantu pengurus mengelola iuran warga, kas RT/RW, simpan pinjam, arisan, laporan, data warga, dan administrasi komunitas.',
    datePublished: '2026-05-12',
    dateModified: DEFAULT_DATE_MODIFIED,
    changefreq: 'monthly',
    priority: '0.8',
    eyebrow: 'Digitalisasi RT/RW',
    tldr:
      'DANAWARGA adalah alternatif aplikasi RT pintar gratis yang memusatkan iuran warga, kas RT/RW, data warga, tunggakan, laporan keuangan, arisan, donasi, inventaris, polling, dan pengumuman dalam satu aplikasi web (PWA).',
    related: [
      '/aplikasi-iuran-kas-rt-rw',
      '/download-aplikasi-rt',
      '/sistem-informasi-manajemen-rt',
      '/aplikasi-data-warga-rt-digital',
    ],
  },
  {
    path: '/aplikasi-manajemen-iuran-warga',
    group: 'Panduan',
    type: 'article',
    title: 'Aplikasi Manajemen Iuran Warga agar Kas Komunitas Lebih Rapi',
    shortTitle: 'Aplikasi Manajemen Iuran Warga',
    description:
      'Aplikasi manajemen iuran warga membantu pengurus mengelola pembayaran warga, multi iuran, tunggakan, kas, bukti QRIS/transfer, dan laporan komunitas dengan lebih tertib.',
    datePublished: '2026-05-24',
    dateModified: DEFAULT_DATE_MODIFIED,
    changefreq: 'monthly',
    priority: '0.8',
    eyebrow: 'Manajemen Iuran Warga',
    tldr:
      'Aplikasi manajemen iuran warga menyatukan daftar anggota, jenis iuran, pembayaran tunai/transfer/QRIS, tunggakan, dan rekap kas dalam satu sistem sehingga bendahara dapat menjawab status pembayaran warga dalam hitungan detik.',
    related: [
      '/aplikasi-iuran-bulanan-warga',
      '/aplikasi-iuran-lingkungan-digital',
      '/aplikasi-iuran-kas-rt-rw',
      '/download-aplikasi-rt',
    ],
  },
  {
    path: '/aplikasi-iuran-lingkungan-digital',
    group: 'Panduan',
    type: 'article',
    title: 'Aplikasi Iuran Lingkungan Digital untuk RT, RW, dan Komunitas',
    shortTitle: 'Aplikasi Iuran Lingkungan Digital',
    description:
      'Aplikasi iuran lingkungan digital membantu pengurus RT/RW mencatat pembayaran keamanan, kebersihan, kas, tunggakan, dan laporan komunitas secara lebih rapi.',
    datePublished: '2026-05-24',
    dateModified: DEFAULT_DATE_MODIFIED,
    changefreq: 'monthly',
    priority: '0.7',
    eyebrow: 'Iuran Lingkungan Digital',
    tldr:
      'Aplikasi iuran lingkungan digital memudahkan pengurus mencatat iuran keamanan, kebersihan, sosial, dan kas bersama dari HP tanpa buku catatan yang tercecer.',
    related: [
      '/aplikasi-iuran-bulanan-warga',
      '/aplikasi-manajemen-iuran-warga',
      '/iuran-jimpitan-rt-digital',
      '/aplikasi-iuran-kas-rt-rw',
    ],
  },
  {
    path: '/aplikasi-android-pencatatan-kas-iuran-laporan-rt',
    group: 'Panduan',
    type: 'article',
    title: 'Aplikasi Android Pencatatan Kas, Iuran, dan Laporan RT: Bisa Pakai DANAWARGA',
    shortTitle: 'Aplikasi Android Kas & Iuran RT',
    description:
      'DANAWARGA bisa digunakan di Android, iPhone, tablet, laptop, dan komputer untuk mencatat kas RT, iuran warga, laporan keuangan, arisan, dan simpan pinjam.',
    datePublished: '2026-05-12',
    dateModified: DEFAULT_DATE_MODIFIED,
    changefreq: 'monthly',
    priority: '0.8',
    eyebrow: 'Aplikasi Kas RT di Berbagai Perangkat',
    tldr:
      'DANAWARGA dapat dipasang dan dipakai sebagai aplikasi Android untuk mencatat kas, iuran warga, dan laporan RT melalui teknologi PWA—cukup dari Chrome tanpa file APK atau Play Store, sekaligus tetap bisa dibuka di iPhone dan laptop.',
    related: [
      '/download-aplikasi-rt',
      '/aplikasi-iuran-kas-rt-rw',
      '/aplikasi-rt-pintar',
      '/danawarga-bukan-aplikasi-pinjol',
    ],
  },
  {
    path: '/aplikasi-simpan-pinjam-warga',
    group: 'Fitur',
    type: 'article',
    title: 'Aplikasi Simpan Pinjam Warga untuk Komunitas: Catat Simpanan, Pinjaman & Angsuran',
    shortTitle: 'Aplikasi Simpan Pinjam Warga',
    description:
      'Catat simpanan, penarikan, pinjaman internal, angsuran, Buku Tabungan, dan Kartu Pinjaman komunitas warga lebih rapi dan transparan dengan DANAWARGA.',
    datePublished: '2026-05-13',
    dateModified: DEFAULT_DATE_MODIFIED,
    changefreq: 'monthly',
    priority: '0.7',
    eyebrow: 'Simpan Pinjam Komunitas',
    tldr:
      'Fitur simpan pinjam DANAWARGA membantu pengurus komunitas (RT/RW atau koperasi kecil) mencatat simpanan, penarikan, pinjaman internal, jadwal cicilan, Buku Tabungan, Kartu Pinjaman, dan penanda cicilan telat secara opsional.',
    related: [
      '/danawarga-bukan-aplikasi-pinjol',
      '/aplikasi-iuran-kas-rt-rw',
      '/aplikasi-arisan-gratis',
      '/buku-kas-rt-excel',
    ],
  },
  {
    path: '/aplikasi-arisan-gratis',
    group: 'Fitur',
    type: 'article',
    title: 'Aplikasi Arisan Gratis: Setoran Rapi, Kocokan Lebih Praktis',
    shortTitle: 'Aplikasi Arisan Gratis',
    description:
      'Cari aplikasi arisan gratis? Kenali DANAWARGA untuk mencatat setoran, mengelola peserta dan slot, mengocok pemenang, serta mencatat pencairan arisan.',
    datePublished: '2026-10-09',
    dateModified: DEFAULT_DATE_MODIFIED,
    changefreq: 'monthly',
    priority: '0.7',
    eyebrow: 'Arisan Komunitas',
    tldr:
      'DANAWARGA menyediakan fitur aplikasi arisan gratis yang mendukung banyak slot per peserta, pelacakan setoran per periode, kocokan pemenang transparan (termasuk mode simulasi dan kocok ulang), serta pencatatan pencairan dana.',
    related: [
      '/buku-kas-rt-excel',
      '/aplikasi-iuran-kas-rt-rw',
      '/aplikasi-simpan-pinjam-warga',
    ],
  },
  {
    path: '/buku-kas-rt-excel',
    group: 'Panduan',
    type: 'article',
    title: 'Buku Kas RT Excel: Masih Rekap Manual Setiap Bulan?',
    shortTitle: 'Buku Kas RT Excel',
    description:
      'Buku kas RT Excel mulai merepotkan? Pelajari pencatatan kas dan iuran yang rapi, lalu kenali DANAWARGA sebagai alternatif aplikasi iuran RT gratis.',
    datePublished: '2026-10-09',
    dateModified: DEFAULT_DATE_MODIFIED,
    changefreq: 'monthly',
    priority: '0.7',
    eyebrow: 'Pembukuan Kas RT',
    tldr:
      'Buku kas RT Excel cocok untuk skala awal, tetapi saat jenis iuran, pembayaran rapel, dan pergantian pengurus bertambah, aplikasi iuran RT gratis seperti DANAWARGA mengurangi salah rumus, memisahkan tanggal kas dan periode iuran, serta memudahkan laporan transparan ke warga.',
    related: [
      '/aplikasi-iuran-bulanan-warga',
      '/aplikasi-iuran-kas-rt-rw',
      '/aplikasi-arisan-gratis',
      '/download-aplikasi-rt',
    ],
  },
  {
    path: '/iuran-jimpitan-rt-digital',
    group: 'Fitur',
    type: 'article',
    title: 'Iuran Jimpitan RT Digital untuk Pencatatan Kas Warga Lebih Rapi',
    shortTitle: 'Iuran Jimpitan RT Digital',
    description:
      'Catat iuran jimpitan RT secara digital agar setoran rutin warga, kas lingkungan, tunggakan, dan laporan pengurus lebih mudah dipantau.',
    datePublished: '2026-05-24',
    dateModified: DEFAULT_DATE_MODIFIED,
    changefreq: 'monthly',
    priority: '0.7',
    eyebrow: 'Jimpitan Digital',
    tldr:
      'DANAWARGA membantu RT/RW mendigitalkan pencatatan jimpitan dan setoran rutin warga (termasuk lewat koordinator wilayah/Dawis) agar rekap kas selalu rapi dan transparan.',
    related: [
      '/aplikasi-iuran-bulanan-warga',
      '/aplikasi-iuran-lingkungan-digital',
      '/aplikasi-iuran-kas-rt-rw',
    ],
  },
  {
    path: '/aplikasi-data-warga-rt-digital',
    group: 'Fitur',
    type: 'article',
    title: 'Aplikasi Data Warga untuk RT RW dan Komunitas Lingkungan',
    shortTitle: 'Aplikasi Data Warga RT',
    description:
      'Aplikasi data warga membantu RT/RW mengelola data anggota, keluarga, kontak, status iuran, direktori, arsip, dan laporan komunitas.',
    datePublished: '2026-05-24',
    dateModified: DEFAULT_DATE_MODIFIED,
    changefreq: 'monthly',
    priority: '0.7',
    eyebrow: 'Data Warga Digital',
    tldr:
      'DANAWARGA menghubungkan data warga dan keluarga langsung dengan status iuran, direktori, pengumuman, dan arsip komunitas sehingga serah terima pengurus lebih mudah.',
    related: [
      '/sistem-informasi-manajemen-rt',
      '/aplikasi-iuran-kas-rt-rw',
      '/aplikasi-rt-pintar',
    ],
  },
  {
    path: '/sistem-informasi-manajemen-rt',
    group: 'Panduan',
    type: 'article',
    title: 'Sistem Informasi Manajemen RT untuk Administrasi dan Keuangan Warga',
    shortTitle: 'Sistem Informasi Manajemen RT',
    description:
      'Sistem informasi manajemen RT membantu pengurus mengelola data warga, iuran, kas, laporan, arsip, pengumuman, dan administrasi komunitas.',
    datePublished: '2026-05-24',
    dateModified: DEFAULT_DATE_MODIFIED,
    changefreq: 'monthly',
    priority: '0.7',
    eyebrow: 'Sistem Informasi RT',
    tldr:
      'DANAWARGA dapat dipakai sebagai sistem informasi manajemen RT bertahap: mulai dari data warga, iuran bulanan, dan kas RT, lalu aktifkan simpan pinjam, arisan, polling, dan arsip digital saat dibutuhkan.',
    related: [
      '/aplikasi-data-warga-rt-digital',
      '/aplikasi-rt-pintar',
      '/aplikasi-iuran-kas-rt-rw',
    ],
  },
  {
    path: '/aplikasi-rt-rw-resmi-indonesia',
    group: 'Edukasi',
    type: 'article',
    title: 'Aplikasi RT RW di Indonesia: Cara Memilih yang Aman, Rapi, dan Mudah Dipakai',
    shortTitle: 'Aplikasi RT/RW di Indonesia',
    description:
      'Panduan memilih aplikasi RT RW yang aman dan transparan untuk pengurus dan warga di Indonesia, termasuk opsi aplikasi iuran RT gratis berbasis web.',
    datePublished: '2026-05-12',
    dateModified: DEFAULT_DATE_MODIFIED,
    changefreq: 'monthly',
    priority: '0.7',
    eyebrow: 'Edukasi Komunitas',
    tldr:
      'Pilih aplikasi RT/RW yang jelas status pengembangnya, memisahkan data tiap komunitas, tidak mewajibkan akses berlebihan, dan dapat diekspor laporannya. DANAWARGA adalah alat bantu pencatatan independen bagi pengurus dan warga.',
    related: [
      '/apa-itu-danawarga',
      '/danawarga-bukan-aplikasi-pinjol',
      '/aplikasi-iuran-kas-rt-rw',
    ],
  },
  {
    path: '/apa-itu-danawarga',
    group: 'Brand',
    type: 'article',
    title: 'Apa Itu DANAWARGA? Platform Pencatatan Keuangan Komunitas untuk Warga',
    shortTitle: 'Apa Itu DANAWARGA?',
    description:
      'Kenali apa itu DANAWARGA, fungsi utamanya untuk RT/RW, arisan, paguyuban, dan koperasi kecil, serta mengapa DANAWARGA bukan aplikasi pinjol.',
    datePublished: '2026-05-12',
    dateModified: DEFAULT_DATE_MODIFIED,
    changefreq: 'monthly',
    priority: '0.7',
    eyebrow: 'Profil Platform',
    tldr:
      'DANAWARGA adalah aplikasi web (PWA) gratis untuk mencatat keuangan dan administrasi komunitas warga di Indonesia—bukan bank, bukan dompet digital penyimpan dana, dan bukan aplikasi pinjol.',
    related: [
      '/danawarga-bukan-aplikasi-pinjol',
      '/download-aplikasi-rt',
      '/aplikasi-iuran-kas-rt-rw',
      '/about',
    ],
  },
  {
    path: '/danawarga-bukan-aplikasi-pinjol',
    group: 'Brand',
    type: 'article',
    title: 'DANAWARGA Bukan Aplikasi Pinjol: Ini Penjelasan dan Perbedaannya',
    shortTitle: 'DANAWARGA Bukan Aplikasi Pinjol',
    description:
      'Penjelasan resmi bahwa DANAWARGA bukan aplikasi pinjol. Fitur simpan pinjam hanya untuk pencatatan kas internal komunitas yang dikelola mandiri oleh pengurus.',
    datePublished: '2026-05-12',
    dateModified: DEFAULT_DATE_MODIFIED,
    changefreq: 'monthly',
    priority: '0.7',
    eyebrow: 'Klarifikasi & Kepercayaan',
    tldr:
      'DANAWARGA bukan aplikasi pinjaman online (pinjol). DANAWARGA tidak menawarkan pinjaman ke publik, tidak menyimpan uang pengguna, dan tidak melakukan penagihan. Semua dana dan keputusan pinjaman sepenuhnya dikelola oleh masing-masing komunitas.',
    related: [
      '/apa-itu-danawarga',
      '/aplikasi-simpan-pinjam-warga',
      '/about',
    ],
  },
  {
    path: '/aplikasi-sapa-warga-rt-digital',
    group: 'Edukasi',
    type: 'article',
    title: 'Aplikasi Sapa Warga dan Pentingnya Komunikasi RT Digital',
    shortTitle: 'Sapa Warga & Komunikasi RT',
    description:
      'Pentingnya komunikasi RT digital agar pengumuman, jadwal kegiatan, polling, dan informasi iuran warga tersampaikan lebih rapi.',
    datePublished: '2026-05-24',
    dateModified: DEFAULT_DATE_MODIFIED,
    changefreq: 'monthly',
    priority: '0.6',
    eyebrow: 'Komunikasi Warga',
    tldr:
      'DANAWARGA melengkapi komunikasi RT digital melalui fitur pengumuman (broadcast), notifikasi push, polling warga, nomor penting, dan ruang aspirasi Kata Warga dalam satu aplikasi bersama iuran dan kas.',
    related: [
      '/aplikasi-sayang-warga-rt-digital',
      '/aplikasi-data-warga-rt-digital',
      '/aplikasi-iuran-kas-rt-rw',
    ],
  },
  {
    path: '/aplikasi-sayang-warga-rt-digital',
    group: 'Edukasi',
    type: 'article',
    title: 'Aplikasi Sayang Warga dan Pentingnya Pendataan RT Digital',
    shortTitle: 'Sayang Warga & Pendataan RT',
    description:
      'Pendataan RT digital membantu pengurus memahami data warga, keluarga, iuran, dan kebutuhan komunitas dengan lebih tertib.',
    datePublished: '2026-05-24',
    dateModified: DEFAULT_DATE_MODIFIED,
    changefreq: 'monthly',
    priority: '0.6',
    eyebrow: 'Pendataan Warga',
    tldr:
      'DANAWARGA adalah aplikasi independen yang membantu pendataan warga dan keluarga di tingkat RT/RW secara rapi, terhubung dengan catatan iuran dan arsip komunitas.',
    related: [
      '/aplikasi-sapa-warga-rt-digital',
      '/aplikasi-data-warga-rt-digital',
      '/sistem-informasi-manajemen-rt',
    ],
  },
  {
    path: '/about',
    group: 'Brand',
    type: 'website',
    schemaType: 'AboutPage',
    title: 'Tentang DANAWARGA | Kontak Pengembang',
    shortTitle: 'Tentang DANAWARGA',
    description:
      'Kenali DANAWARGA, aplikasi iuran RT gratis dan pencatatan keuangan komunitas untuk pengurus dan warga di Indonesia. Hubungi pengembang melalui dev@danawarga.id.',
    datePublished: '2026-05-01',
    dateModified: DEFAULT_DATE_MODIFIED,
    changefreq: 'monthly',
    priority: '0.6',
    eyebrow: 'Dari Warga, untuk Komunitas',
    h1: 'Tentang DANAWARGA',
    tldr:
      'DANAWARGA adalah aplikasi pencatatan keuangan komunitas independen dari Indonesia yang membantu pengurus RT/RW, arisan, masjid, paguyuban, dan koperasi kecil mengelola iuran, kas, serta administrasi warga secara transparan dan gratis.',
    sections: [
      {
        heading: 'Kenapa DANAWARGA Gratis?',
        paragraphs: [
          'DANAWARGA dikembangkan secara independen untuk membantu pengurus RT/RW, masjid, PKK, dan paguyuban mengelola pencatatan bersama tanpa terbebani biaya langganan bulanan. Aplikasi ini bukan pinjol, tidak menyimpan dana warga, dan bila di kemudian hari ada layanan tambahan opsional, informasinya akan disampaikan terbuka terlebih dahulu.',
        ],
      },
    ],
    related: [
      '/apa-itu-danawarga',
      '/danawarga-bukan-aplikasi-pinjol',
      '/aplikasi-iuran-kas-rt-rw',
      '/download-aplikasi-rt',
    ],
  },
  {
    path: '/syarat-ketentuan',
    group: 'Legal',
    type: 'website',
    title: 'Syarat & Ketentuan Penggunaan | DANAWARGA',
    shortTitle: 'Syarat & Ketentuan',
    description:
      'Syarat, ketentuan penggunaan, dan penjelasan bahwa DANAWARGA merupakan alat bantu pencatatan keuangan komunitas, bukan layanan keuangan berizin atau pinjol.',
    datePublished: '2026-05-11',
    dateModified: DEFAULT_DATE_MODIFIED,
    changefreq: 'monthly',
    priority: '0.4',
    eyebrow: 'Ketentuan Layanan',
    h1: 'Syarat & Ketentuan DANAWARGA',
    tldr:
      'DANAWARGA adalah alat bantu pencatatan digital. Seluruh dana, aturan komunitas, dan keputusan transaksi sepenuhnya berada di bawah tanggung jawab pengurus dan anggota masing-masing komunitas.',
    related: ['/about', '/danawarga-bukan-aplikasi-pinjol'],
  },
];

export const SEO_PAGE_MAP = Object.fromEntries(SEO_PAGES.map(page => [page.path, page]));

export function getSeoPage(path) {
  return SEO_PAGE_MAP[path] || null;
}
