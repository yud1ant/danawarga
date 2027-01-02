import { OG_IMAGE_HEIGHT, OG_IMAGE_URL, OG_IMAGE_WIDTH, SITE_URL, pageHref, pageUrl } from './dasarSeo.js';
import { CONTACT_EMAIL } from '../lib/kontak.js';
import { ARTIKEL_TAMU } from './artikelTamu.js';
import { ARTIKEL_DATA_MASJID } from './artikelDataMasjid.js';
import { ARTIKEL_DATA_WARGA } from './artikelDataWarga.js';
import { ARTIKEL_DATA_WARGA_LANJUTAN } from './artikelDataWargaLanjutan.js';
import { ARTIKEL_SURAT } from './artikelSurat.js';
import { ARTIKEL_VERIFIKASI } from './artikelVerifikasi.js';
import { ARTIKEL_IPL } from './artikelIpl.js';
import { ARTIKEL_ARISAN_PKK } from './artikelArisanPkk.js';
import { ARTIKEL_KAPAN_PINDAH } from './artikelKapanPindah.js';
import { ARTIKEL_TUTORIAL } from './artikelTutorial.js';
import { ARTIKEL_UNDUHAN, GAMBAR } from './artikelUnduhan.js';

// Sumber tunggal metadata SEO, GEO, dan konten prerender untuk semua halaman publik DANAWARGA.
// Modul JS murni (tanpa import React/CSS) agar bisa dipakai bersama oleh:
// - komponen React (src/pages/*.jsx via useSeoHead)
// - script post-build (scripts/prerender-seo.mjs untuk dist/<slug>/index.html, sitemap.xml, llms.txt)

export { SITE_URL, OG_IMAGE_URL, OG_IMAGE_WIDTH, OG_IMAGE_HEIGHT, pageHref, pageUrl };
export const BRAND_NAME = 'DANAWARGA';
export { CONTACT_EMAIL };
export const DEFAULT_DATE_MODIFIED = '2026-12-23';
export const YOUTUBE_CHANNEL_URL = 'https://www.youtube.com/@dana-warga';

export const INTRO_VIDEO = {
  id: '0OvplMPviiE',
  title: 'DANAWARGA — Aplikasi Kas RT/RW, Iuran Warga, Arisan & Simpan Pinjam (Gratis!)',
  description:
    'Kenalan singkat dengan DANAWARGA — aplikasi pencatat kas, iuran warga, arisan, dan simpan pinjam internal untuk RT/RW, perumahan/IPL, masjid, PKK, dan paguyuban di Indonesia. 100% gratis Rp 0 tanpa batas.',
  watchUrl: 'https://www.youtube.com/watch?v=0OvplMPviiE',
  embedUrl: 'https://www.youtube-nocookie.com/embed/0OvplMPviiE',
  thumbnailUrl: 'https://i.ytimg.com/vi/0OvplMPviiE/hqdefault.jpg',
  thumbnailHdUrl: 'https://i.ytimg.com/vi/0OvplMPviiE/maxresdefault.jpg',
  uploadDate: '2026-12-20T05:13:00+07:00',
  duration: 'PT49S',
  durationLabel: '0:49',
};

export const HOME_COMPARISON_TABLE = {
  caption: 'Kenapa Pilih DANAWARGA?',
  headers: ['Fitur', 'Aplikasi iuran lainnya', 'DANAWARGA'],
  rows: [
    ['Biaya langganan bulanan', 'Berbayar per bulan / per KK', 'Rp 0'],
    ['Potongan / biaya penarikan dana', 'Ada biaya layanan/PPN di gateway', 'Rp 0 (langsung ke rekening komunitas)'],
    ['Jumlah anggota / KK', 'Dibatasi paket gratis', 'Tanpa batas'],
    ['Transaksi kas per bulan', 'Dibatasi kuota bulanan', 'Tanpa batas'],
    ['Laporan PDF bertanda tangan QR', 'Sering di paket berbayar', '✓ Tersedia gratis'],
    ['Multi Payment + bukti transfer/QRIS', 'Umumnya hanya iuran dasar', '✓ Tersedia gratis'],
    ['Koordinator wilayah (Dawis)', 'Jarang tersedia', '✓ Tersedia gratis'],
    ['Arisan digital multi-slot & kocokan', 'Terpisah / berbayar', '✓ Tersedia gratis'],
    ['Simpan pinjam (Tabungan & Pinjaman)', 'Tidak tersedia', '✓ Tersedia gratis (opsional)'],
    ['Notifikasi push & pengingat', 'Terbatas / berbayar', '✓ Tersedia gratis'],
    ['Akses perangkat', 'Umumnya khusus 1 platform', '✓ Android, iPhone & Laptop'],
    ['Multi-komunitas (1 akun banyak komunitas)', '1 akun = 1 komunitas', '✓ Tersedia gratis'],
  ],
};

// Unsur ketiga pada FAQ (opsional) = tautan bacaan lanjutan.
const BACA_VERIFIKASI = { path: '/perlukah-verifikasi-pembayaran-iuran-rt-otomatis', label: 'Baca alasannya' };

export const LANDING_FAQS = [
  [
    'Apakah ada aplikasi iuran RT gratis yang bisa dipakai tanpa biaya langganan?',
    'Ya. DANAWARGA adalah aplikasi iuran RT gratis untuk semua fitur, termasuk pencatatan iuran warga, kas masuk-keluar, daftar tunggakan, laporan PDF dengan tanda tangan QR, data warga, arisan, dan simpan pinjam komunitas. Tidak ada biaya langganan.',
  ],
  [
    'Kenapa DANAWARGA gratis? Apakah ada jebakan biaya atau pinjol?',
    'Tidak ada jebakan biaya dan DANAWARGA bukan pinjol. DANAWARGA adalah proyek sosial nonkomersial dari aktivis kemasyarakatan Indonesia. Aplikasi ini berawal dari kebutuhan pencatatan di lingkungan sendiri, terus dikembangkan, dan dibagikan 100% gratis agar pengurus RT/RW, masjid, dan paguyuban lain bisa merapikan kas tanpa biaya langganan, tanpa batas anggota, dan tanpa potongan apa pun. Tidak ada rencana menjadikannya berbayar, dan DANAWARGA tidak pernah menyimpan dana warga.',
  ],
  [
    'Siapa yang membuat DANAWARGA? Apakah ini proyek komersial?',
    'Bukan proyek komersial. DANAWARGA adalah proyek sosial dari aktivis kemasyarakatan Indonesia, supaya pengurus RT/RW dan komunitas bisa mencatat iuran dan kas dengan rapi tanpa biaya. Aplikasi ini terus dikembangkan, tanpa paket berbayar dan tanpa potongan transaksi.',
  ],
  [
    'Bagaimana cara kerja aplikasi iuran bulanan di DANAWARGA?',
    'Pengurus dapat membuat satu atau beberapa jenis iuran bulanan (misalnya keamanan, kebersihan, kas RT, atau jimpitan), menentukan bulan mulai ditagih per warga, mencatat pembayaran tunai maupun transfer/QRIS dengan bukti foto melalui Multi Payment, serta memantau status lunas dan tunggakan setiap bulan secara otomatis.',
  ],
  [
    'Bagaimana cara mendaftarkan warga atau anggota ke dalam komunitas?',
    'Ada 3 cara praktis yang bisa dipilih pengurus: (1) Undangan WhatsApp — bagikan tautan undangan ke grup WA atau warga langsung, lalu warga mengisi pendaftaran sendiri dan admin tinggal menyetujui; (2) Impor dari Excel — unduh template Excel dari menu Warga, isi datanya (kolom wajib: Nama dan Username), lalu unggah file itu langsung, dengan pratinjau sebelum disimpan; (3) Input manual — tambahkan warga satu per satu lewat tombol Tambah Warga (cocok untuk komunitas kecil atau warga yang tidak memakai HP).',
  ],
  [
    'Apakah semua warga harus memakai aplikasi?',
    'Tidak. Aplikasi bisa dipakai pengurus saja. Pengurus mencatat iuran dan kas, lalu bukti setoran dikirim ke WA warga lewat link. Warga yang mau bisa ikut memakai kapan saja.',
  ],
  [
    'Bagaimana jika ada warga atau anggota yang tidak punya HP atau kesulitan memakai aplikasi?',
    'Tidak masalah. DANAWARGA tetap mendukung pencatatan manual untuk pembayaran tunai maupun transfer (misalnya dititipkan lewat anggota keluarga). Bendahara atau koordinator wilayah (Dawis) cukup mencatat pembayaran atas nama warga tersebut — status lunas, tunggakan, saldo kas, dan laporan bulanan tetap terupdate otomatis sehingga pengurus jadi jauh lebih mudah.',
  ],
  [
    'Apakah DANAWARGA bisa dipakai untuk mendata warga RT?',
    'Bisa, gratis dan tanpa batas jumlah KK. Fitur Data Warga mencatat KK dan anggota keluarga, menghitung jumlah jiwa serta kelompok umur, dan bisa diunduh ke Excel. Di aplikasi, admin bisa melihat semua data, sedangkan warga hanya melihat keluarganya sendiri.',
    { path: '/aplikasi-pendataan-warga-gratis', label: 'Lihat aplikasi pendataan warga gratis' },
  ],
  [
    'Apakah DANAWARGA bisa dipakai untuk masjid?',
    'Bisa. Saat mendaftar, pilih Masjid / Mushola. Tersedia pencatatan infaq per dana, Laporan Jumat lewat link, patungan kurban, dan lelang amal. Semuanya gratis.',
    { path: '/aplikasi-manajemen-masjid-gratis', label: 'Lihat fitur masjid' },
  ],
  [
    'Apakah DANAWARGA bisa dipakai untuk iuran anggota selain RT?',
    'Bisa. DANAWARGA juga bisa dipakai untuk mencatat iuran anggota kas kelas, arisan, paguyuban, alumni, karang taruna, dan komunitas lain. Sebutan "Warga" bisa diganti menjadi "Anggota".',
    { path: '/aplikasi-iuran-anggota', label: 'Lihat aplikasi iuran anggota' },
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
    'Apakah pembayaran transfer atau QRIS di DANAWARGA terverifikasi otomatis?',
    'Tidak, dan itu disengaja. Warga mengunggah foto bukti, lalu admin atau bendahara memeriksa uang yang masuk dan menyetujuinya. Begitu disetujui, pembayaran langsung tercatat ke kas dan status warga ikut diperbarui. Secara teknis payment gateway bisa saja dipakai, namun justru akan menimbulkan biaya layanan/potongan. Dengan cara ini, uang warga masuk 100% langsung ke rekening komunitas sendiri tanpa potongan dan tanpa penahanan saldo.',
    BACA_VERIFIKASI,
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
    'DANAWARGA adalah proyek sosial nonkomersial: platform pencatatan keuangan komunitas digital gratis untuk RT/RW, arisan, koperasi kecil, masjid, dan paguyuban di Indonesia.',
  areaServed: {
    '@type': 'Country',
    name: 'Indonesia',
  },
  sameAs: [YOUTUBE_CHANNEL_URL],
  contactPoint: {
    '@type': 'ContactPoint',
    contactType: 'customer support',
    email: CONTACT_EMAIL,
    availableLanguage: ['Indonesian'],
  },
};

export const APP_SCREENSHOTS = [
  {
    path: '/screenshots/dashboard-admin-kas-rt.webp',
    title: 'Dashboard Admin DANAWARGA — Ringkasan Kas RT & Statistik Warga',
    caption: 'Pantau saldo tercatat, tersedia, piutang, cadangan, dan statistik warga.',
    alt: 'Tampilan Dashboard Admin DANAWARGA untuk ringkasan kas RT dan statistik warga',
  },
  {
    path: '/screenshots/beranda-iuran-warga.webp',
    title: 'Beranda Warga DANAWARGA — Status Iuran Bulanan & Bayar/Setor',
    caption: 'Cek status iuran lunas, Bayar/Setor QRIS, pemenang arisan, dan info RT.',
    alt: 'Tampilan Beranda Warga DANAWARGA menampilkan status iuran bulanan lunas dan menu Bayar/Setor',
  },
  {
    path: '/screenshots/kocokan-arisan-online-hp.webp',
    title: 'Kocokan Arisan Online PKK di HP — Multi-Tiket & Mode Simulasi',
    caption: 'Animasi botol transparan, multi-tiket peserta, dan mode simulasi.',
    alt: 'Tampilan kocokan arisan online PKK di HP memakai aplikasi DANAWARGA',
  },
  {
    path: '/screenshots/simpanan-tabungan-keluarga.webp',
    title: 'Simpanan & Tabungan Keluarga — Saldo Pribadi & Aset Bersama',
    caption: 'Pisah saldo pribadi dan kontribusi keluarga lengkap dengan mutasi.',
    alt: 'Tampilan Buku Tabungan dan Simpanan Warga dengan saldo pribadi serta kontribusi keluarga',
  },
];

export const SOFTWARE_APP_SCHEMA = {
  '@type': 'SoftwareApplication',
  '@id': `${SITE_URL}/#software`,
  name: BRAND_NAME,
  alternateName: ['DanaWarga', 'Aplikasi Iuran RT DANAWARGA', 'Aplikasi Data Warga RT DANAWARGA'],
  applicationCategory: 'FinanceApplication',
  applicationSubCategory: 'Community Finance & RT/RW Management',
  operatingSystem: 'Web, Android, iOS',
  url: `${SITE_URL}/`,
  image: OG_IMAGE_URL,
  screenshot: APP_SCREENSHOTS.map((shot) => `${SITE_URL}${shot.path}`),
  inLanguage: 'id-ID',
  isAccessibleForFree: true,
  description:
    'Proyek sosial nonkomersial: aplikasi iuran RT gratis dan aplikasi iuran warga untuk mengelola iuran bulanan, kas RT/RW, tunggakan, Multi Payment transfer/QRIS, arisan, simpan pinjam internal, dan laporan keuangan PDF komunitas. Juga aplikasi data warga RT gratis tanpa batas jumlah KK untuk mendata KK dan anggota keluarga, serta pengajuan surat RT.',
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
    'Kas masuk, kas keluar, beberapa kas terpisah, dan pindah dana',
    'Simpan pinjam internal dengan Buku Tabungan dan Kartu Pinjaman',
    'Arisan digital multi-slot dan kocokan pemenang transparan',
    'Laporan keuangan PDF dengan tanda tangan QR',
    'Data warga RT: KK, NIK, dan anggota keluarga, diisi warga sendiri atau oleh admin',
    'Statistik warga otomatis, saringan data, dan unduhan Excel',
    'Pengajuan surat RT dengan nomor otomatis dan lapor tamu menginap',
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

// Gambar pertama di isi artikel; dipakai di data terstruktur dan sitemap.
export function gambarArtikel(entry) {
  return (entry?.sections || []).flatMap(section => section.gambar || []);
}

export function buildArticleGraph(entry) {
  const url = pageUrl(entry.path);
  const gambar = gambarArtikel(entry).map(g => `${SITE_URL}${g.path}`);
  const graph = [
    {
      '@type': entry.schemaType || 'Article',
      headline: entry.title,
      name: entry.title,
      description: entry.description,
      url,
      mainEntityOfPage: url,
      image: gambar.length ? gambar : OG_IMAGE_URL,
      inLanguage: 'id-ID',
      datePublished: entry.datePublished || '2026-05-11',
      dateModified: entry.dateModified || DEFAULT_DATE_MODIFIED,
      author: {
        '@type': 'Organization',
        name: BRAND_NAME,
        url: pageUrl('/about'),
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
  // Halaman fitur: kaitkan artikelnya dengan aplikasinya, memakai @id yang sama dengan beranda.
  if (entry.aplikasi) {
    graph[0].about = { '@id': SOFTWARE_APP_SCHEMA['@id'] };
    graph.push(SOFTWARE_APP_SCHEMA);
  }
  const faqSchema = buildFaqSchema(entry.faqs || []);
  if (faqSchema) graph.push(faqSchema);
  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}

export const INTRO_VIDEO_SCHEMA = {
  '@type': 'VideoObject',
  '@id': `${SITE_URL}/#intro-video`,
  name: INTRO_VIDEO.title,
  description: INTRO_VIDEO.description,
  thumbnailUrl: [INTRO_VIDEO.thumbnailUrl],
  uploadDate: INTRO_VIDEO.uploadDate,
  duration: INTRO_VIDEO.duration,
  contentUrl: INTRO_VIDEO.watchUrl,
  embedUrl: INTRO_VIDEO.embedUrl,
  inLanguage: 'id-ID',
  publisher: {
    '@id': `${SITE_URL}/#organization`,
  },
};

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
      INTRO_VIDEO_SCHEMA,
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
    title: 'Aplikasi Iuran Warga RT/RW Gratis: Bendahara Kas & Laporan',
    shortTitle: 'Beranda',
    description:
      'Aplikasi iuran warga gratis untuk RT/RW, proyek sosial tanpa biaya: catat iuran, QRIS/transfer, kas, arisan, dan laporan PDF. Bisa dipakai pengurus saja.',
    // Hanya untuk pratinjau link (WhatsApp, Facebook, Telegram). Judul dan deskripsi Google tetap yang di atas.
    shareTitle: 'DANAWARGA',
    shareImage: `${SITE_URL}/og-beranda.jpg`,
    shareDescription: 'Aplikasi Digital RT/RW, Gratis. Keuangan lengkap, data warga, surat dan administrasi lainnya.',
    datePublished: '2026-05-01',
    dateModified: '2027-01-02',
    changefreq: 'weekly',
    priority: '1.0',
    eyebrow: 'Proyek Sosial Indonesia, 100% Gratis',
    h1: 'Kelola dana warga tanpa ribet, tanpa biaya.',
    tldr:
      'DANAWARGA adalah proyek sosial nonkomersial berupa aplikasi iuran warga gratis berbasis web (PWA) untuk membantu pengurus RT/RW, arisan, koperasi kecil, masjid, dan paguyuban mencatat iuran bulanan warga, kas masuk-keluar, tunggakan, Multi Payment transfer/QRIS, arisan, dan simpan pinjam internal secara transparan dari HP Android, iPhone, maupun laptop. DANAWARGA juga aplikasi data warga RT gratis: KK dan anggota keluarga diisi warga sendiri, tanpa batas jumlah KK.',
    sections: [
      {
        heading: 'Fitur Utama Aplikasi Iuran Warga DANAWARGA',
        bullets: [
          'Iuran warga dan iuran bulanan multi-jenis dengan pengaturan bulan mulai ditagih per warga.',
          'Multi Payment: bayar beberapa iuran, angsuran, atau simpanan sekaligus lewat tunai, transfer, atau QRIS lengkap dengan bukti foto.',
          'Koordinator wilayah (Dawis) untuk penarikan dan setoran kolektif warga.',
          'Kas masuk-keluar untuk beberapa kas, pindah dana, pengeluaran dengan bukti, dan laporan PDF bertanda tangan QR.',
          'Simpan pinjam internal (opsional) dengan Buku Tabungan, Kartu Pinjaman, dan penanda cicilan telat.',
          'Arisan digital multi-slot dengan kocokan transparan dan pencatatan pencairan.',
          'Aplikasi data warga RT: KK, NIK, anggota keluarga, statistik umur, saringan, dan unduhan Excel, tanpa batas jumlah KK.',
          'Fitur masjid: infaq beberapa tujuan, Laporan Jumat lewat link, patungan kurban per slot, dan lelang amal.',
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
    comparisonTable: HOME_COMPARISON_TABLE,
    faqs: LANDING_FAQS,
    related: [
      '/panduan',
      '/aplikasi-kas-rt-tanpa-warga-pakai-aplikasi',
      '/aplikasi-pendataan-warga-gratis',
      '/aplikasi-manajemen-masjid-gratis',
      '/aplikasi-iuran-kas-rt-rw',
      '/aplikasi-iuran-online',
      '/aplikasi-iuran-bulanan-warga',
      '/aplikasi-iuran-anggota',
      '/download-aplikasi-rt',
      '/aplikasi-manajemen-iuran-warga',
      '/aplikasi-simpan-pinjam-warga',
      '/aplikasi-arisan-gratis',
      '/aplikasi-kocok-arisan-online',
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
      'Aplikasi iuran bulanan membantu pengurus RT/RW dan komunitas menagih serta merekap pembayaran iuran warga setiap bulan tanpa buku manual atau rumus spreadsheet yang rawan rusak. Di DANAWARGA, pengurus dapat mengatur banyak jenis iuran bulanan, bulan mulai ditagih per warga, pembayaran rapel beberapa bulan sekaligus (Multi Payment tunai/transfer/QRIS), rekap tunggakan otomatis, dan laporan PDF QR secara gratis (Rp 0 tanpa biaya transaksi/MDR).',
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
    comparisonTable: HOME_COMPARISON_TABLE,
    faqs: [
      [
        'Apakah aplikasi iuran bulanan DANAWARGA gratis untuk RT/RW?',
        'Ya. Pencatatan pembayaran iuran warga, tagihan bulanan, daftar tunggakan, kas RT/RW, dan laporan PDF bertanda tangan QR di DANAWARGA gratis (Rp 0) tanpa biaya langganan, tanpa batas anggota, dan tanpa biaya transaksi/MDR.',
      ],
      [
        'Apakah pembayaran iuran warga lewat transfer atau QRIS terverifikasi otomatis?',
        'Tidak, dan itu disengaja. Warga mengunggah foto bukti, lalu admin atau bendahara memeriksa uang yang masuk dan menyetujuinya. Begitu disetujui, pembayaran langsung tercatat ke kas dan status warga ikut diperbarui. Dengan cara ini uang warga masuk 100% langsung ke rekening komunitas tanpa potongan biaya layanan/MDR.',
        BACA_VERIFIKASI,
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
      '/aplikasi-iuran-warga-rt-yang-aman',
      '/contoh-kartu-iuran-rt',
      '/contoh-surat-edaran-iuran-rt',
      '/aplikasi-pengingat-tagihan-iuran-otomatis',
      '/aplikasi-iuran-kas-rt-rw',
      '/aplikasi-manajemen-iuran-warga',
      '/aplikasi-iuran-anggota',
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
          'Ketuk tombol Bagikan (kotak dengan panah ke atas). Bila tidak terlihat, ketuk dulu tombol menu di samping kolom alamat.',
          'Pilih "Tambah ke Layar Utama" (Add to Home Screen). Geser daftarnya ke bawah bila belum terlihat.',
          'Bila ada pilihan "Buka sebagai App Web", biarkan menyala, lalu ketuk "Tambah".',
          'Buka DANAWARGA dari ikon di layar utama dan masuk sekali lagi dengan akun yang sama.',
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
        'Ya, memasang DANAWARGA di Android, iPhone, maupun laptop 100% gratis tanpa biaya langganan.',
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
      '/tutorial-danawarga',
      '/cara-pindah-catatan-manual-ke-digital',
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
    title: 'Aplikasi Iuran IPL & Iuran Perumahan Gratis (Rp 0 Tanpa Batas)',
    shortTitle: 'Aplikasi Iuran IPL & Perumahan',
    description:
      'Aplikasi iuran IPL dan iuran perumahan gratis (Rp 0), tanpa biaya per rumah, kuota unit, atau masa trial. Kelola tagihan cluster, tunggakan, dan PDF QR.',
    datePublished: DEFAULT_DATE_MODIFIED,
    dateModified: '2026-12-29',
    changefreq: 'weekly',
    priority: '0.85',
    eyebrow: 'Iuran IPL, Perumahan & Cluster',
    tldr:
      'DANAWARGA adalah aplikasi iuran IPL dan aplikasi iuran perumahan gratis (Rp 0) untuk pengurus perumahan, cluster, kompleks, maupun paguyuban warga swakelola. Tanpa biaya per rumah, tanpa batas unit/KK, dan tanpa masa uji coba (trial). Pengurus dapat memisahkan pos tagihan (IPL, keamanan, sampah, kas paguyuban), mengatur bulan mulai ditagih penghuni baru, menerima bukti transfer/QRIS lewat Multi Payment, memantau tunggakan, serta membagikan laporan kas PDF bertanda tangan QR.',
    sections: [
      {
        heading: 'Kenapa Banyak Pengurus Mencari Aplikasi Iuran IPL Gratis Tanpa Biaya per Rumah?',
        bullets: [
          'Sebagian besar aplikasi iuran perumahan dan IPL menerapkan langganan bulanan, biaya per rumah/unit, masa trial terbatas (3–90 hari), atau biaya layanan per tagihan online.',
          'Saat jumlah rumah dalam cluster bertambah, biaya langganan ikut membengkak dan membebani kas operasional lingkungan.',
          'Penghuni perumahan beragam — pemilik tetap, penyewa baru, hingga rumah kosong — sehingga tagihan perlu diatur per unit/bulan mulai ditagih.',
          'Bukti transfer dan QRIS sering menumpuk di chat grup WhatsApp, membuat rekonsiliasi bulanan dan pelaporan ke warga rawan selisih.',
        ],
      },
      {
        heading: 'Fitur Utama untuk Pengelolaan Iuran IPL & Perumahan',
        bullets: [
          'Gratis tanpa batas: Rp 0 langganan bulanan, Rp 0 biaya per rumah, tanpa batas jumlah rumah/KK, dan tanpa batas transaksi kas.',
          'Multi-jenis iuran: pisahkan IPL (Iuran Pengelolaan Lingkungan), uang keamanan, iuran sampah, maupun patungan perbaikan fasilitas.',
          'Bulan mulai ditagih per penghuni/rumah sehingga penghuni baru tidak tercatat menunggak bulan sebelum masuk.',
          'Multi Payment: penghuni dapat membayar rapel beberapa bulan IPL sekaligus dan mengunggah bukti transfer atau QRIS.',
          'Koordinator blok/gang (Dawis) untuk lingkungan yang masih menarik sebagian pembayaran secara tunai.',
          'Beberapa kas terpisah & pindah dana untuk memisahkan kas operasional dan dana cadangan fasilitas.',
          'Notifikasi push lintas perangkat (Android, iPhone, dan laptop) serta laporan keuangan PDF bertanda tangan QR untuk grup WA.',
        ],
      },
    ],
    comparisonTable: {
      caption: 'Perbandingan Aplikasi Iuran IPL & Perumahan',
      headers: ['Fitur', 'Aplikasi IPL lainnya', 'DANAWARGA'],
      rows: [
        ['Biaya langganan bulanan', 'Umumnya berbayar per bulan', 'Rp 0'],
        ['Biaya per rumah / unit', 'Sering dihitung per rumah / KK', 'Rp 0 (tanpa biaya per rumah)'],
        ['Masa uji coba (trial)', 'Umumnya 3–90 hari lalu berbayar', 'Gratis tanpa batas waktu'],
        ['Jumlah rumah / unit & transaksi', 'Dibatasi kuota paket gratis', 'Tanpa batas'],
        ['Potongan / biaya penarikan dana', 'Ada biaya layanan/PPN di gateway', 'Rp 0 (langsung ke rekening komunitas)'],
        ['Multi-jenis tagihan (IPL, sampah, keamanan)', 'Umumnya tersedia', '✓ Tersedia gratis'],
        ['Bulan mulai ditagih (penghuni baru)', 'Berbeda tiap aplikasi', '✓ Tersedia gratis'],
        ['Multi Payment + bukti transfer/QRIS', 'Sering berbayar / kena potongan', '✓ Tersedia gratis'],
        ['Laporan PDF bertanda tangan QR', 'Sering di paket berbayar', '✓ Tersedia gratis'],
        ['Koordinator blok / gang (Dawis)', 'Jarang tersedia', '✓ Tersedia gratis'],
        ['Notifikasi push & pengingat', 'Terbatas / berbayar', '✓ Tersedia gratis'],
        ['Akses perangkat', 'Umumnya khusus 1 platform', '✓ Android, iPhone & Laptop'],
        ['Multi-komunitas (1 akun banyak komunitas)', '1 akun = 1 komunitas', '✓ Tersedia gratis'],
      ],
    },
    faqs: [
      [
        'Apakah aplikasi iuran IPL dan perumahan DANAWARGA benar-benar gratis tanpa biaya per rumah?',
        'Ya. DANAWARGA gratis (Rp 0) tanpa biaya langganan bulanan, tanpa biaya per rumah/unit, tanpa batas jumlah KK maupun transaksi, dan tanpa masa uji coba (trial). Semua fitur, termasuk tagihan IPL, keamanan, sampah, tunggakan, Multi Payment, dan laporan PDF bertanda tangan QR bisa dipakai penuh.',
      ],
      [
        'Apakah pembayaran transfer atau QRIS di aplikasi iuran IPL terverifikasi otomatis?',
        'Tidak, dan itu disengaja. Warga mengunggah foto bukti, lalu admin atau bendahara memeriksa uang yang masuk dan menyetujuinya. Begitu disetujui, pembayaran langsung tercatat ke kas dan status penghuni ikut diperbarui. Dengan cara ini tidak ada potongan biaya layanan/PPN gateway, dan dana IPL masuk 100% langsung ke rekening komunitas.',
        BACA_VERIFIKASI,
      ],
      [
        'Apakah DANAWARGA menyediakan integrasi akses gerbang cluster atau palang pintu otomatis?',
        'Belum. DANAWARGA berfokus pada pencatatan iuran IPL, kas operasional, tunggakan, komunikasi warga, dan transparansi laporan keuangan PDF tanpa biaya. Jika perumahan Anda membutuhkan integrasi hardware palang pintu/kartu akses gerbang otomatis, sistem tersebut perlu dijalankan terpisah.',
      ],
      [
        'Apakah bisa membedakan nomor blok, nomor rumah, atau status huni?',
        'Bisa. Pengurus dapat menambahkan kolom custom (misalnya Blok/Nomor Rumah atau Pemilik/Penyewa), mengatur bulan mulai ditagih per rumah, serta mengelompokkan penghuni per blok atau koordinator (Dawis).',
      ],
      [
        'Bagaimana jika satu pengurus mengelola dua cluster atau RT dan paguyuban sekaligus?',
        'DANAWARGA mendukung multi-komunitas (satu akun banyak komunitas) dengan data warga, tagihan IPL, kas, dan laporan yang terpisah penuh di masing-masing lingkungan.',
      ],
    ],
    related: [
      '/panduan/ipl-perumahan',
      '/aplikasi-pengingat-tagihan-iuran-otomatis',
      '/aplikasi-iuran-bulanan-warga',
      '/aplikasi-manajemen-iuran-warga',
      '/aplikasi-rt-online-gratis',
      '/contoh-laporan-kas-rt-bulanan',
      '/contoh-pesan-tagih-iuran-rt-wa',
      '/download-aplikasi-rt',
    ],
  },
  {
    path: '/aplikasi-kas-masjid-gratis',
    group: 'Komunitas',
    type: 'article',
    title: 'Aplikasi Kas Masjid Gratis: Buku Pencatatan Keuangan',
    shortTitle: 'Aplikasi Kas Masjid Gratis',
    description:
      'Aplikasi kas masjid gratis untuk mencatat infaq masjid, donatur, dan pengeluaran. Lengkap dengan contoh buku kas, laporan Jumat, dan unduhan Excel.',
    datePublished: DEFAULT_DATE_MODIFIED,
    dateModified: '2026-12-28',
    changefreq: 'weekly',
    priority: '0.9',
    eyebrow: 'Keuangan Masjid & Mushola',
    tldr:
      'DANAWARGA adalah aplikasi keuangan masjid gratis yang berfungsi sebagai buku kas: mencatat infaq masjid, sumbangan donatur, dan pengeluaran beserta foto notanya, lalu menghitung saldo tiap dana dan membuat laporan Jumat serta laporan bulanan. Masjid yang masih memakai buku tulis atau Excel bisa mulai dari contoh buku kas, laporan Jumat, dan daftar donatur yang disediakan di halaman ini.',
    unduhan: {
      judul: 'Unduh Buku Kas Masjid (Excel)',
      isi: 'Satu berkas berisi Buku Kas, saldo tiap dana, Laporan Jumat, dan Daftar Donatur Tetap. Saldo dan teks pengumuman Jumat terisi sendiri.',
      berkas: [
        { path: '/unduhan/buku-kas-masjid.xlsx', label: 'Unduh Excel (.xlsx)' },
      ],
    },
    sections: [
      {
        heading: 'Contoh Buku Kas Masjid',
        paragraphs: [
          'Buku kas masjid cukup memuat tanggal, uraian, dana, uang masuk, uang keluar, dan saldo. Kolom dana penting karena infaq Jumat, sumbangan pembangunan, dan santunan yatim punya tujuan yang berbeda.',
        ],
        tabel: {
          caption: 'Contoh Buku Kas Masjid, Januari 2027 (Ilustrasi)',
          polos: true,
          headers: ['Tanggal dan Uraian', 'Dana', 'Masuk', 'Keluar', 'Saldo'],
          rows: [
            ['Saldo awal', 'Semua dana', '', '', 'Rp15.700.000'],
            ['1 Jan, infaq Jumat', 'Operasional', 'Rp1.850.000', '', 'Rp17.550.000'],
            ['2 Jan, listrik dan air', 'Operasional', '', 'Rp620.000', 'Rp16.930.000'],
            ['3 Jan, donatur tetap', 'Pembangunan', 'Rp1.500.000', '', 'Rp18.430.000'],
            ['5 Jan, semen dan pasir', 'Pembangunan', '', 'Rp2.400.000', 'Rp16.030.000'],
            ['8 Jan, infaq Jumat', 'Operasional', 'Rp1.700.000', '', 'Rp17.730.000'],
            ['9 Jan, kotak infaq yatim', 'Santunan Yatim', 'Rp400.000', '', 'Rp18.130.000'],
            ['12 Jan, honor kebersihan', 'Operasional', '', 'Rp750.000', 'Rp17.380.000'],
            ['Jumlah', '', 'Rp5.450.000', 'Rp3.770.000', 'Rp17.380.000'],
          ],
        },
        gambar: [GAMBAR.kasMasjid],
      },
      {
        heading: 'Infaq Masjid Dipisah Berdasarkan Tujuannya',
        paragraphs: [
          'Jamaah memberi dengan niat tertentu. Kalau kotaknya bertuliskan "pembangunan", uangnya perlu dicatat sebagai dana pembangunan, bukan dipakai membayar listrik. Pembagian yang umum dipakai:',
        ],
        daftarFitur: true,
        bullets: [
          'Operasional: infaq Jumat dan kotak harian untuk listrik, air, kebersihan, dan honor petugas.',
          'Pembangunan: sumbangan untuk renovasi, perluasan, atau pembelian perlengkapan besar.',
          'Santunan: infaq untuk anak yatim, dhuafa, atau jamaah yang sakit.',
          'Kegiatan: Ramadan, pengajian, dan peringatan hari besar.',
          'Kurban: setoran peserta kurban, dicatat per nama sampai hewannya dibeli.',
          'Zakat: selalu dipisah, karena penerimanya sudah ditentukan syariat.',
        ],
        catatan:
          'Kalau ragu apakah suatu dana boleh dialihkan, tanyakan dulu kepada ustaz atau lembaga zakat setempat, lalu catat keputusannya di notulen rapat.',
      },
      {
        heading: 'Contoh Laporan Infaq Masjid Setiap Jumat',
        paragraphs: [
          'Laporan Jumat biasanya menghitung uang dari Jumat pekan lalu sampai Kamis kemarin. Rumusnya: saldo awal ditambah pemasukan, dikurangi pengeluaran. Contoh ini memakai angka dari buku kas di atas, dibacakan pada Jumat, 8 Januari 2027.',
        ],
        tabel: {
          caption: 'Laporan Kas Masjid Periode 1-7 Januari 2027 (Ilustrasi)',
          polos: true,
          headers: ['Dana', 'Saldo Awal', 'Masuk', 'Keluar', 'Saldo Akhir'],
          rows: [
            ['Operasional', 'Rp4.500.000', 'Rp1.850.000', 'Rp620.000', 'Rp5.730.000'],
            ['Pembangunan', 'Rp10.000.000', 'Rp1.500.000', 'Rp2.400.000', 'Rp9.100.000'],
            ['Santunan Yatim', 'Rp1.200.000', '', '', 'Rp1.200.000'],
            ['Jumlah', 'Rp15.700.000', 'Rp3.350.000', 'Rp3.020.000', 'Rp16.030.000'],
          ],
        },
        gambar: [GAMBAR.laporanJumat],
        quoteBoxes: [
          {
            title: 'Teks pengumuman kas sebelum salat Jumat',
            tombol: 'Salin Teks',
            text:
              'Assalamu’alaikum warahmatullahi wabarakatuh.\n\nKami sampaikan laporan kas Masjid [Nama Masjid].\nSaldo pekan lalu: Rp15.700.000\nPemasukan: Rp3.350.000\nPengeluaran: Rp3.020.000\nSaldo sampai hari Kamis: Rp16.030.000\n\nRinciannya dapat dilihat di papan pengumuman. Terima kasih kepada jamaah dan para donatur. Semoga Allah membalas dengan kebaikan.\n\nWassalamu’alaikum warahmatullahi wabarakatuh.',
          },
        ],
      },
      {
        heading: 'Mencatat Donatur Masjid Tetap',
        paragraphs: [
          'Donatur masjid tetap adalah jamaah yang menyumbang rutin, biasanya setiap bulan. Buat daftarnya terpisah dari buku kas supaya mudah melihat siapa yang sudah menyetor.',
        ],
        steps: [
          'Tulis nama donatur dan jumlah yang disanggupi per bulan. Yang tidak ingin disebut namanya cukup ditulis "Hamba Allah".',
          'Isi jumlah di kolom bulan setiap kali uangnya diterima.',
          'Catat totalnya di buku kas pada dana yang sesuai, misalnya Pembangunan.',
          'Kirim ucapan terima kasih beserta laporan singkat penggunaan dananya.',
        ],
        catatan:
          'Sumbangan bersifat sukarela, jadi daftar ini bukan daftar tunggakan. Minta izin sebelum menempel nama donatur di papan pengumuman.',
        gambar: [GAMBAR.donaturMasjid],
      },
      {
        heading: 'Fitur Aplikasi Kas Masjid di DANAWARGA',
        daftarFitur: true,
        bullets: [
          'Infaq dan donasi: pilih Infaq Jumat, Kotak Amal, Donatur Tetap, Donasi, atau Zakat, lalu tentukan masuk ke dana mana.',
          'Hamba Allah: donatur yang tidak ingin disebut cukup ditandai sekali ketuk, dan nama aslinya tidak disimpan.',
          'Saksi hitung: nama orang yang ikut menghitung kotak infaq bisa dicatat bersama jumlahnya.',
          'Pengeluaran: pilih jenis seperti listrik, honor, atau pemeliharaan, lalu lampirkan foto nota.',
          'Saldo per dana: operasional, pembangunan, santunan yatim, zakat, kurban, dan Ramadan bisa dipisah.',
          'Laporan Jumat: saldo awal, masuk, keluar, dan saldo akhir pekan itu, dalam bentuk PDF, teks WhatsApp, dan link yang bisa dibuka jamaah tanpa login.',
          'Rencana keuangan: anggaran per tahun dan target dana, misalnya untuk ganti karpet.',
          'Donasi jamaah: jamaah yang punya akun bisa mengirim bukti transfer, lalu pengurus memeriksa dan menyetujuinya.',
          'Laporan bulanan: PDF dengan kolom tanda tangan ketua takmir atau DKM dan bendahara, siap ditempel di papan pengumuman.',
          'Inventaris: daftar karpet, pengeras suara, kipas angin, dan barang lain milik masjid.',
          'Arsip dan pengumuman: simpan dokumen penting dan sampaikan kabar kepada jamaah.',
        ],
      },
      {
        heading: 'Cara Mulai Memakainya',
        steps: [
          'Daftarkan komunitas baru dan pilih "Masjid / Mushola". Iuran bulanan otomatis mati dan anggota disebut "Jamaah".',
          'Di Home, ikuti kartu "Mulai di sini": pilih dana masjid yang dibutuhkan.',
          'Isi saldo awal setiap dana sesuai buku kas terakhir.',
          'Tekan "+ Infaq / Donasi" untuk uang masuk dan "− Pengeluaran" untuk belanja.',
          'Menjelang salat Jumat, tekan "Laporan Jumat", lalu kirim ke grup WhatsApp. Pesannya sudah berisi link, jadi jamaah cukup mengetuk untuk melihat laporannya. PDF juga bisa diunduh untuk papan pengumuman.',
          'Ajak jamaah bergabung kalau diperlukan. Langkah ini boleh dilewati.',
        ],
        catatan: 'Jamaah tidak wajib memasang aplikasi. Bendahara bisa mencatat sendiri, lalu membagikan laporan PDF.',
      },
      {
        heading: 'Menyusun Rencana Keuangan Masjid',
        paragraphs: [
          'Rencana membantu pengurus menyiapkan dana sebelum dibutuhkan, misalnya untuk pemeliharaan bangunan. Ada dua cara yang bisa dipakai bersamaan:',
        ],
        bullets: [
          'Anggaran tahunan: tulis rencana pengeluaran tiap pos, misalnya pemeliharaan Rp12.000.000 setahun. Aplikasi menghitung yang sudah terpakai dan mengingatkan kalau hampir habis.',
          'Target dana: tulis kebutuhan dan jumlahnya, misalnya ganti karpet Rp20.000.000. Uangnya dikumpulkan di dana tersendiri dan kemajuannya bisa dilihat jamaah.',
        ],
        catatan: 'Rencana hanya menjadi pembanding. Mengisinya tidak mengubah saldo, dan pengeluaran yang melewati anggaran tetap bisa disimpan.',
      },
      {
        heading: 'Tugas Bendahara Masjid',
        bullets: [
          'Menghitung isi kotak infaq bersama minimal satu saksi, lalu langsung mencatatnya.',
          'Menyimpan uang di rekening atas nama masjid atau yayasan, bukan rekening pribadi.',
          'Membayar pengeluaran yang sudah disetujui dan menyimpan notanya.',
          'Mencocokkan uang tunai dan saldo rekening dengan catatan setiap pekan.',
          'Menyampaikan laporan kepada pengurus dan jamaah.',
          'Menyerahkan catatan, uang, dan bukti secara tertulis saat kepengurusan berganti.',
        ],
      },
      {
        heading: 'Yang Perlu Diketahui Sebelum Memakai',
        bullets: [
          'Nama donatur yang ditulis terlihat di rincian laporan kas. Pakai "Hamba Allah" kalau donatur tidak ingin disebut.',
          'Daftar donatur tetap dengan jumlah kesanggupannya belum ada di aplikasi. Pakai lembar Daftar Donatur di berkas Excel.',
          'Laporannya berupa kas masuk dan keluar. Masjid atau yayasan yang wajib memakai standar akuntansi nonlaba (ISAK 335) tetap memerlukan laporan terpisah.',
          'Uang tidak disimpan di aplikasi. Infaq tetap berada di kas atau rekening masjid.',
          'Bukti transfer tidak diverifikasi otomatis. Pengurus yang mencocokkannya dengan rekening.',
        ],
      },
    ],
    comparisonTable: {
      caption: 'Buku Tulis, Excel, atau Aplikasi Kas Masjid?',
      headers: ['Kebutuhan', 'Buku Tulis atau Excel', 'DANAWARGA (Gratis)'],
      rows: [
        ['Menghitung saldo', 'Manual di buku, otomatis di Excel', 'Otomatis setiap transaksi disimpan'],
        ['Foto nota dan bukti transfer', 'Disimpan terpisah', 'Menempel di transaksinya'],
        ['Dipakai beberapa pengurus', 'Bergantian memegang buku atau berkas', 'Tiap pengurus masuk dengan akunnya'],
        ['Memisahkan dana', 'Kolom dana diisi sendiri', 'Saldo terpisah untuk tiap dana'],
        ['Laporan Jumat', 'Tersedia di berkas Excel halaman ini', 'PDF, teks WhatsApp, dan link untuk jamaah, terisi otomatis'],
        ['Anggaran dan target dana', 'Dihitung sendiri', 'Terpakai dan sisanya dihitung otomatis'],
        ['Laporan bulanan', 'Disusun sendiri', 'PDF siap unduh'],
        ['Pergantian bendahara', 'Buku atau berkas diserahkan', 'Riwayat tetap ada di komunitas'],
      ],
    },
    faqs: [
      [
        'Apakah ada aplikasi keuangan masjid gratis?',
        'Ada. DANAWARGA gratis untuk masjid dan mushola, tanpa biaya langganan dan tanpa batas jumlah transaksi. Aplikasi ini dibuat sebagai proyek sosial.',
      ],
      [
        'Infaq masjid digunakan untuk apa saja?',
        'Umumnya untuk listrik, air, kebersihan, perawatan bangunan, honor petugas, dan kegiatan ibadah. Infaq yang diberikan untuk tujuan tertentu digunakan sesuai tujuan itu.',
      ],
      [
        'Mana penulisan yang benar, infaq atau infak?',
        'Kamus Besar Bahasa Indonesia memakai "infak". "Infaq" lebih dekat dengan tulisan Arabnya dan banyak dipakai masjid. Pilih satu lalu pakai terus di semua laporan.',
      ],
      [
        'Bagaimana cara membuat buku kas masjid?',
        'Tulis saldo awal, lalu catat setiap uang masuk dan keluar dengan tanggal, uraian, dan dananya. Hitung saldo setiap baris dan cocokkan dengan uang yang ada. Contoh Excel-nya bisa diunduh di halaman ini.',
      ],
      [
        'Apakah nama donatur masjid boleh diumumkan?',
        'Boleh kalau donaturnya mengizinkan. Kalau tidak, tulis "Hamba Allah" dan tetap laporkan jumlahnya.',
      ],
      [
        'Apakah aplikasinya bisa dipakai di HP dan laptop?',
        'Bisa. DANAWARGA dapat dipasang di HP Android dan iPhone, atau dibuka lewat browser di laptop sekretariat masjid.',
      ],
      [
        'Apakah mushola kecil perlu memakai aplikasi?',
        'Tidak harus. Kalau transaksinya hanya beberapa kali sebulan dan dipegang satu orang, berkas Excel di halaman ini sering kali sudah cukup.',
      ],
    ],
    ctaPanel: {
      judul: 'Mau Coba untuk Masjid Anda?',
      isi: 'Masuk dengan akun demo untuk melihat pencatatan kas dan laporannya, atau langsung daftarkan masjid dengan memilih "Masjid / Mushola". Gratis dan bisa dibuka dari HP maupun laptop.',
    },
    related: [
      '/aplikasi-manajemen-masjid-gratis',
      '/pencatatan-inventaris-barang-rt',
      '/contoh-laporan-kas-rt-bulanan',
      '/contoh-berita-acara-serah-terima-bendahara-rt',
      '/buku-kas-karang-taruna',
      '/cara-pindah-catatan-manual-ke-digital',
      '/aplikasi-kas-rt-tanpa-warga-pakai-aplikasi',
      '/aplikasi-rt-gratis-proyek-sosial',
      '/apa-itu-danawarga',
    ],
  },
  {
    path: '/contoh-laporan-kas-rt-bulanan',
    group: 'Panduan',
    type: 'article',
    title: 'Contoh Laporan Kas RT Bulanan & Tahunan (Excel)',
    shortTitle: 'Contoh Laporan Kas RT Bulanan',
    description:
      'Contoh laporan kas RT bulanan dan rekap tahunan. Unduh format Excel gratis dengan saldo otomatis, tabel transaksi, dan cek selisih kas.',
    datePublished: DEFAULT_DATE_MODIFIED,
    dateModified: '2026-12-25',
    changefreq: 'weekly',
    priority: '0.85',
    eyebrow: 'Template & Aplikasi Bendahara RT',
    tldr:
      'Laporan kas RT bulanan yang baik minimal memuat 6 komponen: periode laporan, saldo awal bulan, rincian pemasukan (dipisah per jenis iuran/donasi), rincian pengeluaran beserta bukti, saldo akhir per pos kas, serta rekap status iuran warga. Dengan aplikasi bendahara RT gratis seperti DANAWARGA, laporan ini dapat dicetak otomatis ke PDF bertanda tangan QR.',
    unduhan: {
      judul: 'Unduh Laporan Kas RT (Excel)',
      isi: 'Berkas laporan berisi contoh yang sudah terisi, lembar bulanan kosong, dan rekap 12 bulan. Template buku kas cocok kalau Anda juga ingin rekap iuran per warga.',
      berkas: [
        { path: '/unduhan/contoh-laporan-kas-rt-bulanan.xlsx', label: 'Unduh Laporan Kas (.xlsx)' },
        { path: '/template-buku-kas-rt-danawarga.xlsx', label: 'Unduh Buku Kas (.xlsx)' },
      ],
    },
    sections: [
      {
        heading: '6 Komponen Wajib dalam Laporan Kas RT Bulanan',
        gambar: [GAMBAR.laporanKas],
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
        gambar: [GAMBAR.appLaporan],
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
        'Catat setiap pemasukan iuran dan pengeluaran harian di DANAWARGA. Pada akhir bulan, buka menu Laporan untuk melihat ringkasan saldo per kas, mutasi lengkap, dan unduh laporan PDF bertanda tangan QR.',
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
      '/aplikasi-kas-rt-tanpa-warga-pakai-aplikasi',
      '/contoh-laporan-pertanggungjawaban-bendahara-rt',
      '/tugas-bendahara-rt',
      '/aplikasi-bendahara-rt-rw-terlengkap',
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
    title: 'Kocok Arisan Online & Spin Arisan Gratis, Tanpa Aplikasi',
    h1: 'Kocok Arisan Online Gratis, Tanpa Aplikasi, Tanpa Login',
    shortTitle: 'Kocok Arisan Online',
    description:
      'Kocok arisan online gratis di HP, tanpa aplikasi dan tanpa login. Tulis nama peserta, pilih botol atau roda spin, lalu kirim hasilnya ke WhatsApp.',
    datePublished: DEFAULT_DATE_MODIFIED,
    dateModified: '2026-12-30',
    changefreq: 'weekly',
    priority: '0.85',
    eyebrow: 'Alat gratis dari DANAWARGA',
    tldr:
      'Halaman ini adalah alat kocok arisan online yang langsung bisa dipakai di browser HP atau laptop. Tulis nama peserta satu baris satu nama, pilih botol atau roda putar, lalu tekan Kocok sekarang. Nama yang sudah menang tidak ikut dikocok lagi, dan hasilnya bisa dikirim ke grup WhatsApp. Gratis, tanpa login, dan nama peserta hanya tersimpan di HP Anda.',
    sections: [
      {
        heading: 'Cara Kocok Arisan Online Tanpa Aplikasi',
        steps: [
          'Buka halaman ini di browser HP, tablet, atau laptop.',
          'Tulis nama peserta satu baris satu nama, atau tempel langsung daftar dari grup WhatsApp. Nomor urut di depan nama dibuang otomatis.',
          'Pilih Botol atau Roda putar.',
          'Tekan Kocok sekarang, lalu tunggu sampai berhenti. Nama pemenang langsung muncul.',
          'Kalau pemenang tidak hadir dan aturan grup mewajibkan hadir, tekan Tidak hadir? Batalkan, lalu kocok lagi.',
          'Kirim hasilnya ke WhatsApp. Bulan depan, buka lagi halaman ini di HP yang sama dan lanjutkan dari daftar yang tersisa.',
        ],
      },
      {
        heading: 'Cara Membuat Spin Arisan Online Sendiri',
        paragraphs: [
          'Spin arisan online adalah kocokan arisan yang memakai roda putar atau lucky wheel. Anda tidak perlu menggambar roda atau memasang aplikasi: setiap nama yang ditulis di kotak peserta otomatis menjadi satu irisan roda.',
        ],
        bullets: [
          'Pilih Roda putar di bagian atas alat.',
          'Tulis nama peserta. Irisan roda dibagi sama besar untuk setiap nama.',
          'Peserta yang ikut dua slot ditulis dua kali, jadi mendapat dua irisan.',
          'Maksimal 100 nama dalam satu roda.',
          'Untuk arisan yang ramai, sambungkan laptop ke TV atau proyektor supaya semua peserta melihat rodanya berputar.',
        ],
      },
      {
        heading: 'Kocok Arisan Digital Lebih Transparan',
        paragraphs: [
          'Pada kocokan gulungan kertas, peserta yang duduk jauh sulit memastikan semua nama sudah masuk. Pada kocokan arisan digital, seluruh nama terlihat di roda sebelum diputar, dan nama pemenangnya tampil besar di layar.',
        ],
        bullets: [
          'Daftar peserta bisa diperiksa bersama sebelum mulai.',
          'Nama yang sudah menang keluar dari kocokan dan tetap tercantum di daftar pemenang beserta tanggalnya.',
          'Hasilnya langsung dikirim ke grup WhatsApp, jadi peserta yang tidak hadir ikut tahu.',
        ],
        gambar: [{ path: '/screenshots/spin-arisan-online-pemenang.png', lebar: 724, tinggi: 1342, hp: true, alt: 'Hasil spin arisan online di HP: roda putar berhenti dan nama pemenang tampil', keterangan: 'Contoh hasil kocokan dengan roda putar. Nama pada gambar hanya contoh.' }],
      },
      {
        heading: 'Apakah Pemenangnya Bisa Diatur?',
        paragraphs: [
          'Tidak. Yang bisa diatur hanya daftar nama, jumlah slot, dan tampilan botol atau roda. Pemenang dipilih acak oleh browser, dan setiap slot punya peluang yang sama. Tidak ada pengaturan untuk menentukan pemenang lebih dulu.',
          'Supaya semua peserta percaya, kocok di depan peserta atau lewat panggilan video, perlihatkan daftar namanya sebelum tombol ditekan, lalu kirim hasilnya ke grup saat itu juga.',
        ],
      },
    ],
    comparisonTable: {
      caption: 'Kocok Arisan Online Tanpa Aplikasi atau Pakai Aplikasi?',
      headers: ['Kebutuhan', 'Alat di halaman ini', 'Aplikasi DANAWARGA'],
      rows: [
        ['Biaya', 'Gratis', 'Gratis'],
        ['Perlu login', 'Tidak', 'Ya'],
        ['Tampilan kocokan', 'Botol atau roda putar', 'Botol'],
        ['Riwayat pemenang', 'Di HP yang dipakai mengocok', 'Tersimpan di akun komunitas'],
        ['Peserta menonton dari HP masing-masing', 'Tidak', 'Ya, kocokan live'],
        ['Catatan setoran dan yang belum bayar', 'Tidak', 'Ya'],
        ['Catatan pencairan ke pemenang', 'Tidak', 'Ya'],
      ],
    },
    faqs: [
      [
        'Bagaimana cara kocok arisan online?',
        'Tulis nama peserta satu baris satu nama, pilih botol atau roda putar, lalu tekan Kocok sekarang. Pemenangnya muncul setelah putaran berhenti.',
      ],
      [
        'Apakah kocok arisan online bisa tanpa aplikasi?',
        'Bisa. Alat di halaman ini berjalan langsung di browser HP atau laptop, gratis, tanpa login, dan tanpa memasang apa pun.',
      ],
      [
        'Apakah kocokan arisan digital adil?',
        'Pemenang dipilih acak dan setiap slot punya peluang yang sama. Supaya semua peserta yakin, periksa daftar namanya bersama-sama dan kocok satu kali di depan peserta.',
      ],
      [
        'Apa bedanya spin arisan online dan kocokan botol?',
        'Hanya tampilannya. Spin arisan online memakai roda yang berisi nama peserta, sedangkan botol berputar lalu menunjuk satu nama. Cara memilih pemenangnya sama: acak, dan setiap slot punya peluang yang sama.',
      ],
      [
        'Apakah nama peserta tersimpan di internet?',
        'Tidak. Nama dan hasil kocokan hanya tersimpan di browser HP yang Anda pakai. Kalau data browser dihapus atau Anda memakai HP lain, daftarnya tidak ikut.',
      ],
      [
        'Bagaimana kalau satu orang ikut dua slot?',
        'Tulis namanya dua kali. Setiap slot punya peluang sendiri, dan setelah satu slot menang, slot yang lain tetap ikut pada kocokan berikutnya.',
      ],
      [
        'Bisakah satu kali pertemuan ada lebih dari satu pemenang?',
        'Bisa. Setelah pemenang pertama muncul, tekan Kocok berikutnya. Nama yang sudah menang tidak ikut lagi.',
      ],
      [
        'Adakah aplikasi kocok arisan yang sekaligus mencatat setoran?',
        'Ada. Untuk sekadar mengocok, alat spin arisan online di halaman ini sudah cukup. Kalau Anda mencari aplikasi kocok arisan yang juga mencatat peserta, setoran, dan pencairan, pakai fitur arisan di DANAWARGA. Keduanya gratis.',
        { path: '/aplikasi-arisan-gratis', label: 'Lihat aplikasi arisan gratis' },
      ],
    ],
    ctaPanel: {
      judul: 'Mau Setoran Arisannya Ikut Tercatat?',
      isi: 'Masuk dengan akun demo untuk melihat daftar peserta, setoran, kocokan, dan pencairan arisan di DANAWARGA. Gratis untuk PKK, RT, keluarga, kantor, dan paguyuban.',
    },
    related: [
      '/aplikasi-arisan-gratis',
      '/panduan/arisan-pkk',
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
      '/contoh-surat-edaran-iuran-rt',
      '/contoh-kartu-iuran-rt',
      '/cara-mengatasi-warga-menunggak-iuran-rt',
      '/aplikasi-pengingat-tagihan-iuran-otomatis',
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
        ['Biaya', 'Gratis (Sheets)', 'Gratis untuk semua fitur'],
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
      '/cara-pindah-catatan-manual-ke-digital',
      '/aplikasi-bendahara-rt-rw-terlengkap',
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
      'Cara memindahkan daftar warga dan saldo kas dari Excel ke DANAWARGA: contoh isi kolom, rumus menghitung saldo tiap kas, dan solusi kalau impor gagal.',
    datePublished: DEFAULT_DATE_MODIFIED,
    dateModified: '2027-01-01',
    changefreq: 'monthly',
    priority: '0.8',
    eyebrow: 'Panduan dari Excel',
    tldr:
      'Yang dipindahkan dari Excel hanya dua: daftar warga, dan saldo akhir tiap kas sebagai Saldo Awal. Rapikan kolom Excel sesuai template, unggah filenya langsung, lalu cocokkan total saldonya. Transaksi lama cukup disimpan di file Excel sebagai arsip.',
    sections: [
      {
        heading: 'Langkah Pindah dari Excel ke DANAWARGA',
        steps: [
          'Tentukan tanggal tutup buku, misalnya 31 Desember. Buat salinan file Excel dan jangan diubah lagi.',
          'Daftarkan komunitas, lalu buat jenis iuran dan kas yang dipakai. Atur bulan mulai ditagih supaya bulan lama tidak muncul sebagai tunggakan.',
          'Unduh template dari menu Warga, titik tiga, lalu Import / Export.',
          'Salin kolom dari Excel ke template, hapus baris contohnya, simpan, lalu unggah. Periksa daftar yang tampil sebelum menekan Simpan warga.',
          'Hitung saldo akhir tiap kas di Excel, lalu catat sebagai Saldo Awal di aplikasi.',
          'Cocokkan total saldo di aplikasi dengan uang tunai dan rekening. Kalau sama, mulai catat transaksi baru.',
        ],
      },
      {
        heading: 'Menyesuaikan Kolom Excel dengan Template',
        paragraphs: [
          'Setiap RT punya susunan kolom sendiri di Excel. Yang penting, judul kolomnya memakai nama di bawah ini. Hanya Nama dan Username yang wajib diisi.',
        ],
        tabel: {
          caption: 'Kolom Template Impor Warga',
          polos: true,
          headers: ['Kolom', 'Diambil dari Excel', 'Contoh'],
          rows: [
            ['Nama (wajib)', 'Nama warga', 'Budi Sudarsono'],
            ['Username (wajib)', 'Dibuat sendiri, tidak boleh sama', 'budi_sudarsono'],
            ['No HP', 'Nomor HP atau WhatsApp', '081234567890'],
            ['Alamat', 'Blok, nomor rumah, atau jalan', 'Jl. Mawar No. 1'],
            ['Tanggal lahir', 'Tahun-bulan-tanggal, atau tanggal biasa di Excel', '1980-05-07'],
            ['Koordinator', 'Nama koordinator atau dasawisma', 'Dawis Melati'],
            ['Password awal', 'Boleh dikosongkan', '(kosong)'],
          ],
        },
        catatan:
          'Kalau username sudah ada di aplikasi, data warganya diperbarui, bukan ditambah dua kali. Jadi file yang sudah dibetulkan aman diunggah ulang.',
      },
      {
        heading: 'Menghitung Saldo Tiap Kas dengan Rumus Excel',
        paragraphs: [
          'Banyak buku kas Excel hanya punya satu saldo, padahal uangnya untuk beberapa keperluan. Kalau ada kolom pos atau kategori, saldo tiap kas bisa dihitung tanpa menjumlah satu per satu.',
          'Misalnya nama pos di kolom C, uang masuk di kolom D, dan uang keluar di kolom E. Saldo pos Keamanan dihitung dengan rumus di kotak bawah.',
        ],
        quoteBoxes: [
          {
            title: 'Rumus Saldo per Pos',
            tombol: 'Salin Rumus',
            text: '=SUMIF(C:C;"Keamanan";D:D)-SUMIF(C:C;"Keamanan";E:E)',
          },
        ],
        catatan:
          'Kalau Excel menolak rumusnya, ganti titik koma dengan koma. Ulangi untuk setiap pos, lalu pastikan jumlah semuanya sama dengan saldo akhir di buku kas. Kalau berbeda, biasanya ada nama pos yang salah ketik.',
      },
      {
        heading: 'Contoh: Dari Satu Saldo Menjadi Tiga Kas',
        paragraphs: [
          'RT dengan 40 rumah punya saldo akhir Rp6.300.000 di Excel. Sesudah dihitung per pos, hasilnya seperti tabel di bawah. Angka di kolom terakhir itulah yang diisi sebagai Saldo Awal, satu kali untuk setiap kas.',
        ],
        tabel: {
          caption: 'Contoh Hitungan Saldo per Pos (Ilustrasi)',
          polos: true,
          headers: ['Pos', 'Total Masuk', 'Total Keluar', 'Saldo Awal'],
          rows: [
            ['Kas RT', 'Rp9.600.000', 'Rp6.500.000', 'Rp3.100.000'],
            ['Keamanan', 'Rp14.400.000', 'Rp12.000.000', 'Rp2.400.000'],
            ['Dana Sosial', 'Rp2.400.000', 'Rp1.600.000', 'Rp800.000'],
            ['Jumlah', 'Rp26.400.000', 'Rp20.100.000', 'Rp6.300.000'],
          ],
        },
        gambar: [GAMBAR.appLaporan],
      },
      {
        heading: 'Kalau Impor Tidak Berjalan',
        daftarFitur: true,
        bullets: [
          'Muncul pesan format Excel lama: filenya masih .xls atau dikunci password. Pilih Simpan Sebagai, lalu Excel Workbook (.xlsx) tanpa password.',
          'Muncul pesan kolom tidak ditemukan: judul kolomnya berbeda. Samakan dengan template.',
          'Angka nol di depan nomor HP hilang di Excel: tidak apa-apa, aplikasi menambahkannya lagi untuk nomor yang diawali angka 8. Cek nomornya di daftar sebelum menyimpan.',
          'Ada baris yang tidak ikut: Nama atau Username-nya kosong, atau Username diisi NIK sebagai angka. Isi Username dengan nama pendek, misalnya budi01.',
          'Ada baris yang dilewati: username atau nomor HP-nya sama dengan warga lain. Ubah salah satunya, lalu unggah lagi.',
          'Koneksi putus di tengah jalan: warga yang sudah tersimpan tetap aman. Tekan Coba lagi untuk sisanya.',
        ],
      },
      {
        heading: 'Yang Tidak Perlu Dipindahkan',
        paragraphs: [
          'Transaksi lama, daftar lunas bulan-bulan sebelumnya, dan rumus rekap tidak perlu dibawa. Uangnya sudah terwakili oleh Saldo Awal. Kalau iuran lama diketik ulang, uangnya terhitung dua kali.',
        ],
        tautan: ['Catatan Anda masih di buku tulis, bukan Excel? Ikuti', '/cara-pindah-catatan-manual-ke-digital', 'cara pindah dari catatan manual', 'yang lebih cocok.'],
      },
    ],
    faqs: [
      [
        'Apakah file XLSX bisa langsung diunggah?',
        'Bisa. Unggah file Excel (.xlsx) apa adanya, asalkan ada kolom Nama dan Username. Dari Google Sheets, unduh dulu sebagai Microsoft Excel.',
      ],
      [
        'Apakah transaksi kas di Excel ikut terimpor?',
        'Tidak. Impor hanya untuk daftar warga. Uang kas dicatat lewat Saldo Awal di setiap kas.',
      ],
      [
        'Bagaimana kalau warga tidak punya nomor HP?',
        'Kosongkan kolom no_hp. Warga itu tetap masuk daftar, dan iurannya dicatat oleh pengurus.',
      ],
      [
        'Apakah data bisa dikeluarkan lagi ke Excel?',
        'Bisa. Di menu yang sama ada Unduh semua data warga (Excel).',
      ],
    ],
    related: [
      '/kapan-waktu-tepat-beralih-ke-danawarga',
      '/cara-pindah-catatan-manual-ke-digital',
      '/aplikasi-kas-rt-vs-excel',
      '/buku-kas-rt-excel',
      '/panduan/data-warga-rt-excel',
      '/contoh-laporan-kas-rt-bulanan',
    ],
  },
  {
    path: '/aplikasi-koperasi-simpan-pinjam-gratis',
    group: 'Komunitas',
    type: 'article',
    title: 'Aplikasi Koperasi Simpan Pinjam Gratis untuk Koperasi Kecil & Komunitas',
    shortTitle: 'Aplikasi Koperasi Simpan Pinjam Gratis',
    description:
      'Aplikasi koperasi simpan pinjam gratis untuk koperasi kecil & komunitas: catat simpanan, pinjaman, angsuran, Buku Tabungan, Kartu Pinjaman, dan SHU.',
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
          'Pemisahan sumber dana antar kas (Dana Simpan Pinjam, Kas Operasional, Dana Cadangan, dan lainnya).',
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
        ['Biaya aplikasi', 'Gratis', 'Gratis untuk semua fitur'],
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
      '/mengelola-simpan-pinjam-warga-rt',
      '/contoh-perhitungan-bunga-simpan-pinjam-rt',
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
    title: 'Aplikasi Kas Paguyuban Gratis: Iuran, Dana Sosial & Laporan',
    shortTitle: 'Aplikasi Kas Paguyuban Gratis',
    description:
      'Aplikasi kas paguyuban gratis untuk perantau, trah keluarga, dan alumni. Catat iuran anggota, dana sosial, kas acara, dan bagikan laporannya dari HP.',
    datePublished: DEFAULT_DATE_MODIFIED,
    dateModified: '2026-12-30',
    changefreq: 'weekly',
    priority: '0.85',
    eyebrow: 'Paguyuban & Perkumpulan',
    tldr:
      'Paguyuban biasanya punya tiga jenis uang: iuran rutin, dana sosial, dan kas acara. DANAWARGA mencatat ketiganya terpisah, menunjukkan siapa yang sudah membayar, dan membuat laporan yang bisa dibuka anggota di kota mana pun. Semuanya gratis, dan pengurus boleh memakainya sendiri tanpa menunggu semua anggota memasang aplikasi.',
    sections: [
      {
        heading: 'Masalah Kas Paguyuban yang Paling Sering Terjadi',
        paragraphs: [
          'Anggota paguyuban jarang bertemu. Ada yang tinggal beda kota, ada yang hanya datang saat halalbihalal. Karena itu masalahnya berbeda dari kas RT, yang warganya bertetangga.',
        ],
        daftarFitur: true,
        bullets: [
          'Iuran lewat transfer: bukti bayar masuk ke grup, lalu tenggelam oleh obrolan.',
          'Uang tercampur: dana untuk anggota yang sakit terpakai dulu untuk konsumsi acara.',
          'Pengurus berganti: catatan ada di HP bendahara lama, dan saldo awalnya diperdebatkan.',
          'Anggota jauh merasa tidak tahu: iuran jalan terus, tetapi laporannya hanya dibacakan saat kumpul.',
        ],
      },
      {
        heading: 'Pisahkan Uangnya Menjadi Tiga Kas',
        paragraphs: [
          'Cara termudah menjaga kepercayaan anggota adalah memisahkan uang sejak diterima. Contohnya paguyuban dengan 60 anggota dan iuran Rp25.000 per bulan. Dari Rp1.500.000 yang terkumpul, pembagiannya bisa seperti tabel di bawah.',
        ],
        tabel: {
          caption: 'Contoh Pembagian Kas Paguyuban per Bulan (Ilustrasi)',
          polos: true,
          headers: ['Kas', 'Per Anggota', 'Terkumpul', 'Dipakai untuk'],
          rows: [
            ['Kas rutin', 'Rp10.000', 'Rp600.000', 'Administrasi, sewa tempat kumpul, konsumsi rutin'],
            ['Dana sosial', 'Rp10.000', 'Rp600.000', 'Anggota sakit, melahirkan, atau berduka'],
            ['Kas acara', 'Rp5.000', 'Rp300.000', 'Halalbihalal, reuni, atau temu keluarga'],
            ['Jumlah', 'Rp25.000', 'Rp1.500.000', ''],
          ],
        },
        catatan:
          'Di DANAWARGA, setiap jenis iuran bisa dihubungkan ke kasnya masing-masing. Saat dana sosial dipakai, hanya saldo dana sosial yang berkurang.',
      },
      {
        heading: 'Cara Memulai Kas Paguyuban di Aplikasi',
        steps: [
          'Daftarkan paguyuban, lalu ganti sebutan Warga menjadi Anggota di pengaturan. Sebutan koordinator juga bisa disesuaikan, misalnya Koordinator Wilayah.',
          'Buat kas dan jenis iuran sesuai kesepakatan.',
          'Catat uang yang ada sekarang sebagai Saldo Awal di setiap kas.',
          'Masukkan nama anggota sendiri, atau bagikan tautan undangan di grup WhatsApp. Pendaftar baru tetap dicek pengurus.',
          'Catat iuran yang masuk, baik tunai, transfer, maupun QRIS. Anggota yang memakai aplikasi bisa mengirim bukti bayarnya sendiri.',
          'Bagikan laporan PDF setiap bulan, atau sebelum acara kumpul.',
        ],
        gambar: [GAMBAR.appPaguyuban],
      },
      {
        heading: 'Contoh Aturan Kas yang Sebaiknya Disepakati',
        paragraphs: ['Aturan pendek lebih mudah diingat. Salin contoh ini, lalu sesuaikan angka dan istilahnya bersama anggota.'],
        quoteBoxes: [
          {
            title: 'Aturan Kas Paguyuban',
            tombol: 'Salin Aturan',
            text: `ATURAN KAS PAGUYUBAN [NAMA]

1. Iuran anggota Rp[25.000] per bulan, dibayar paling lambat tanggal [10].
2. Iuran dibagi untuk kas rutin Rp[10.000], dana sosial Rp[10.000], dan kas acara Rp[5.000].
3. Santunan dari dana sosial: sakit rawat inap Rp[300.000], melahirkan Rp[300.000], keluarga inti meninggal Rp[500.000].
4. Pengeluaran di atas Rp[500.000] disetujui ketua dan bendahara.
5. Setiap pengeluaran disertai nota atau foto bukti.
6. Laporan kas dibagikan ke anggota setiap [bulan].
7. Saat pengurus berganti, saldo dihitung bersama dan dicatat dalam berita acara.`,
          },
        ],
      },
      {
        heading: 'Fitur Lain yang Berguna untuk Paguyuban',
        daftarFitur: true,
        bullets: [
          'Polling: tentukan tanggal kumpul atau tempat acara tanpa menghitung jawaban di chat. Batas waktunya bisa diatur.',
          'Arisan: catat peserta, setoran, dan pemenang di aplikasi yang sama.',
          'Inventaris: catat tenda, kursi, atau alat musik milik bersama.',
          'Beberapa komunitas: satu akun bisa ikut paguyuban, RT, dan arisan sekaligus, dan kasnya tetap terpisah.',
        ],
      },
    ],
    comparisonTable: {
      caption: 'Kas Paguyuban di Grup WhatsApp dan di DANAWARGA',
      headers: ['Kebutuhan', 'Catatan di Grup WA', 'DANAWARGA (Gratis)'],
      rows: [
        ['Siapa yang sudah bayar', 'Cari pesan satu per satu', 'Terlihat per anggota dan per bulan'],
        ['Bukti transfer dan nota', 'Hilang saat ganti HP', 'Tersimpan bersama transaksinya'],
        ['Dana sosial dan kas acara', 'Sering tercampur', 'Saldo tiap kas terpisah'],
        ['Pergantian bendahara', 'Pindah file dan buku', 'Ganti peran, catatan tetap di tempat'],
        ['Laporan untuk anggota jauh', 'Diketik ulang', 'Laporan PDF siap dibagikan'],
      ],
    },
    faqs: [
      [
        'Apakah aplikasi kas paguyuban ini benar gratis?',
        'Ya. Iuran, kas, arisan, polling, dan laporan PDF bisa dipakai tanpa biaya langganan.',
      ],
      [
        'Bisakah sebutan "Warga" diganti menjadi "Anggota"?',
        'Bisa. Sebutan anggota dan koordinator diatur di pengaturan komunitas, termasuk nama dan jenis komunitasnya.',
        { path: '/aplikasi-iuran-anggota', label: 'Lihat aplikasi iuran anggota' },
      ],
      [
        'Bagaimana kalau anggota tinggal di kota yang berbeda?',
        'Tidak masalah. Aplikasinya dibuka lewat internet, jadi anggota di kota mana pun melihat catatan yang sama dari HP Android, iPhone, atau laptop.',
      ],
      [
        'Apakah semua anggota harus memakai aplikasi?',
        'Tidak. Bendahara bisa mencatat semuanya sendiri, lalu membagikan laporan dan bukti setoran lewat WhatsApp.',
      ],
      [
        'Berapa iuran paguyuban yang wajar?',
        'Tidak ada patokan. Hitung dulu kebutuhan setahun, misalnya santunan dan satu acara besar, lalu bagi dengan jumlah anggota dan 12 bulan.',
      ],
    ],
    related: [
      '/aplikasi-iuran-anggota',
      '/aplikasi-arisan-gratis',
      '/contoh-berita-acara-serah-terima-bendahara-rt',
      '/aplikasi-kas-pkk-dasawisma',
      '/buku-kas-karang-taruna',
      '/buku-kas-kelas',
      '/aplikasi-koperasi-simpan-pinjam-gratis',
    ],
  },
  {
    path: '/aplikasi-bendahara-rt-rw-terlengkap',
    group: 'Pillar',
    type: 'article',
    title: 'Aplikasi Bendahara RT RW Gratis Terlengkap: Kas & Iuran',
    shortTitle: 'Aplikasi Bendahara RT RW',
    description:
      'Aplikasi bendahara RT RW gratis terlengkap: iuran, kas masuk keluar, tunggakan, simpan pinjam, arisan, dan laporan PDF dalam satu aplikasi di HP.',
    datePublished: '2026-12-23',
    dateModified: '2026-12-23',
    changefreq: 'weekly',
    priority: '0.9',
    eyebrow: 'Aplikasi Bendahara RT RW',
    tldr:
      'DANAWARGA adalah aplikasi bendahara RT RW gratis yang menggabungkan enam pekerjaan utama bendahara dalam satu tempat: iuran warga, kas masuk keluar, tunggakan, simpan pinjam, arisan, dan laporan PDF. Dari beberapa aplikasi serupa yang kami bandingkan, DANAWARGA yang paling lengkap. Ada juga Danaku untuk keuangan pribadi warga, inventaris, polling, Kata Warga, dan kearsipan. Semua fiturnya Rp 0, tanpa batas warga dan transaksi, dan bisa dipakai di Android, iPhone, maupun laptop.',
    sections: [
      {
        heading: 'Kenapa Bendahara RT RW Butuh Satu Aplikasi yang Lengkap?',
        paragraphs: [
          'Uang warga jarang hanya berupa iuran bulanan. Di banyak RT, bendahara juga memegang kas keamanan, dana sosial, arisan ibu-ibu, sampai simpan pinjam. Kalau setiap urusan dicatat di tempat berbeda, saldo sulit dicocokkan dan laporan akhir bulan harus disusun ulang dari awal.',
          'Dengan satu aplikasi, setiap uang masuk atau keluar cukup dicatat sekali. Saldo, daftar tunggakan, dan laporan mengikuti catatan itu.',
        ],
      },
      {
        heading: '6 Pekerjaan Bendahara yang Bisa Dicatat di DANAWARGA',
        daftarFitur: true,
        bullets: [
          'Iuran warga: buat beberapa jenis iuran, tentukan mulai bulan apa setiap warga ditagih, lalu catat pembayaran tunai, transfer, atau QRIS, termasuk bayar beberapa bulan sekaligus.',
          'Kas masuk dan keluar: pisahkan uang ke beberapa kas, misalnya Kas RT, Keamanan, dan Dana Sosial. Pengeluaran bisa dilampiri foto nota, dan dana bisa dipindah antar kas.',
          'Tunggakan: lihat siapa yang belum membayar, untuk iuran apa, dan bulan berapa, tanpa merekap satu per satu.',
          'Simpan pinjam: catat tabungan, penarikan, pinjaman, dan angsuran, lengkap dengan Buku Tabungan dan Kartu Pinjaman. Fitur ini bisa dimatikan kalau RT tidak membutuhkannya.',
          'Arisan: atur peserta dan jumlah slot, pantau setoran bulanan, kocok pemenang, lalu catat pencairannya.',
          'Laporan: unduh laporan kas bulanan, simpan pinjam, tunggakan, dan arisan dalam bentuk PDF bertanda tangan QR yang siap dibagikan ke grup warga.',
        ],
      },
      {
        heading: 'Fitur Lain untuk Warga dan Pengurus',
        daftarFitur: true,
        paragraphs: [
          'Selain urusan bendahara, DANAWARGA punya fitur untuk kebutuhan warga dan pengurus sehari-hari. Semuanya juga gratis:',
        ],
        bullets: [
          'Danaku: catatan keuangan pribadi setiap warga. Isi pemasukan, pengeluaran, dan anggaran bulanan, lalu lihat batas aman belanja per hari. Iuran dan setoran tabungan di DANAWARGA bisa ikut tercatat otomatis.',
          'Inventaris: daftar barang milik komunitas beserta kondisi, lokasi penyimpanan, asal barang, dan foto. Warga juga bisa menawarkan barang pribadinya untuk dipinjam tetangga, lengkap dengan status sedang dipinjam atau sudah kembali.',
          'Polling: minta pendapat warga sebelum mengambil keputusan, misalnya jadwal kerja bakti. Batas waktu bisa diatur dan hasilnya terlihat oleh warga.',
          'Kata Warga: ruang obrolan bersama warga, ditambah jalur pribadi untuk menyampaikan saran atau keluhan yang hanya dibaca pengirim dan pengurus.',
          'Kearsipan: simpan notulen rapat, surat, dan dokumen lain dalam bentuk PDF atau gambar. Pengurus menentukan arsip mana yang bisa dibuka warga dan mana yang khusus pengurus.',
          'Pelengkap lainnya: donasi, pengumuman ke HP warga, bagi hasil (SHU), data warga, dan nomor penting.',
        ],
      },
      {
        heading: 'Cara Memilih Aplikasi Bendahara RT RW',
        paragraphs: [
          'Kata "gratis" dan "lengkap" bisa berarti berbeda di setiap aplikasi. Sebelum memindahkan catatan warga, cek hal-hal ini, termasuk saat menilai DANAWARGA:',
        ],
        steps: [
          'Cek apa saja yang gratis. Pastikan laporan PDF, jumlah warga, dan jumlah transaksi tidak dibatasi paket berbayar.',
          'Cek ke mana uang warga masuk. Sebaiknya langsung ke rekening komunitas, bukan ditampung aplikasi lebih dulu.',
          'Cocokkan fiturnya dengan kebutuhan RT. Kalau ada arisan atau simpan pinjam, pastikan keduanya bisa dicatat di aplikasi yang sama.',
          'Pastikan warga bisa melihat status bayarnya sendiri, dan pengurus tetap bisa mencatat untuk warga yang tidak memakai HP.',
          'Coba dulu dengan data contoh sebelum memasukkan data warga yang sebenarnya.',
        ],
      },
      {
        heading: 'Cara Mulai sebagai Bendahara RT RW',
        steps: [
          'Buka akun demo untuk melihat tampilan pengurus dan warga.',
          'Daftarkan komunitas, lalu isi saldo awal setiap kas sesuai buku kas terakhir.',
          'Masukkan data warga lewat undangan WhatsApp, impor Excel, atau isi manual.',
          'Buat jenis iuran beserta nominal dan bulan mulai ditagih.',
          'Catat transaksi harian, lalu unduh laporan PDF di akhir bulan.',
        ],
      },
      {
        heading: 'Yang Perlu Diketahui Sebelum Memakai',
        bullets: [
          'Pembayaran transfer dan QRIS sengaja tidak diverifikasi otomatis. Warga mengunggah bukti, lalu admin atau bendahara menyetujuinya.',
          'DANAWARGA dipasang lewat browser (PWA), belum tersedia di Play Store atau App Store.',
          'DANAWARGA hanya alat pencatatan. Uang tetap berada di kas atau rekening komunitas.',
        ],
      },
    ],
    comparisonTable: {
      caption: 'Pekerjaan Bendahara RT: Buku atau Excel vs DANAWARGA',
      headers: ['Pekerjaan', 'Buku atau Excel', 'DANAWARGA'],
      rows: [
        ['Mencatat iuran warga', 'Centang satu per satu', '✓ Sekali catat, status langsung lunas'],
        ['Menghitung saldo kas', 'Dijumlah manual atau dengan rumus', '✓ Dihitung dari transaksi'],
        ['Mencari penunggak', 'Merekap per bulan', '✓ Daftar per warga dan per iuran'],
        ['Mengurus arisan', 'Catatan terpisah', '✓ Setoran, kocokan, dan pencairan'],
        ['Mencatat simpan pinjam', 'Buku atau berkas terpisah', '✓ Buku Tabungan dan Kartu Pinjaman'],
        ['Membuat laporan bulanan', 'Disusun ulang setiap bulan', '✓ Unduh PDF bertanda tangan QR'],
        ['Warga mengecek status bayar', 'Bertanya ke bendahara', '✓ Lihat sendiri dari HP'],
      ],
    },
    faqs: [
      [
        'Apa aplikasi bendahara RT RW gratis yang paling lengkap?',
        'Dari beberapa aplikasi serupa yang kami bandingkan, DANAWARGA yang paling lengkap karena iuran, kas masuk keluar, tunggakan, simpan pinjam, arisan, dan laporan PDF tersedia gratis dalam satu aplikasi, ditambah Danaku, inventaris, polling, Kata Warga, dan kearsipan. Kebutuhan setiap RT berbeda, jadi cobalah akun demo dulu untuk memastikan cocok.',
      ],
      [
        'Apakah bendahara bisa punya akses sendiri, terpisah dari admin?',
        'Bisa. DANAWARGA punya peran bendahara dengan menu keuangan seperti transaksi, simpan pinjam, arisan, laporan, dan tunggakan. Warga biasa memakai tampilan warga.',
      ],
      [
        'Apakah aplikasi ini bisa dipakai untuk bendahara RW?',
        'Bisa. Satu akun dapat mengikuti lebih dari satu komunitas, jadi kas RW dan kas setiap RT bisa dicatat sebagai komunitas berbeda dengan data yang terpisah.',
      ],
      [
        'Bagaimana kalau pencatatan sekarang masih di Excel?',
        'Mulai dari saldo terakhir setiap pos kas, lalu impor data warga dari Excel. Riwayat lama tidak harus diketik ulang dan bisa tetap disimpan sebagai arsip.',
      ],
    ],
    related: [
      '/aplikasi-kas-rt-tanpa-warga-pakai-aplikasi',
      '/aplikasi-rt-gratis-proyek-sosial',
      '/tugas-bendahara-rt',
      '/contoh-laporan-pertanggungjawaban-bendahara-rt',
      '/pencatatan-inventaris-barang-rt',
      '/aplikasi-pengingat-tagihan-iuran-otomatis',
      '/danaku-aplikasi-catatan-keuangan-pribadi',
      '/contoh-laporan-kas-rt-bulanan',
      '/aplikasi-iuran-kas-rt-rw',
      '/aplikasi-kas-rt-vs-excel',
      '/panduan-migrasi-excel-ke-danawarga',
      '/aplikasi-simpan-pinjam-warga',
      '/aplikasi-arisan-gratis',
    ],
  },
  {
    path: '/aplikasi-pengingat-tagihan-iuran-otomatis',
    group: 'Pillar',
    type: 'article',
    title: 'Aplikasi Pengingat Tagihan Iuran Warga Otomatis & Gratis',
    shortTitle: 'Pengingat Tagihan Otomatis',
    description:
      'Pengingat tagihan iuran warga otomatis dan gratis: bendahara cukup atur tanggalnya, warga yang belum bayar mendapat notifikasi di HP tanpa menyebut nominal.',
    datePublished: '2026-12-23',
    dateModified: '2026-12-23',
    changefreq: 'weekly',
    priority: '0.9',
    eyebrow: 'Pengingat Tagihan Otomatis',
    tldr:
      'DANAWARGA punya pengingat tagihan otomatis yang gratis. Admin atau bendahara cukup memilih satu atau dua tanggal setiap bulan. Pada tanggal itu, warga yang iurannya belum tercatat melihat pengingat di aplikasi dan menerima notifikasi di HP sekitar jam 8 pagi WIB. Cicilan pinjaman juga bisa diingatkan 3 hari sebelum jatuh tempo dan tepat di harinya. Pesannya tidak menyebut nominal, dan warga yang sudah bayar tidak ikut diingatkan.',
    sections: [
      {
        heading: 'Kenapa Menagih Iuran Terasa Berat bagi Bendahara?',
        paragraphs: [
          'Kebanyakan warga terlambat membayar bukan karena tidak mau, tetapi karena lupa. Masalahnya, yang harus mengingatkan adalah bendahara, yang juga tetangga mereka sendiri. Menagih satu per satu terasa sungkan, sedangkan mengumumkan nama di grup bisa menyinggung.',
          'Pengingat otomatis mengambil alih bagian yang sungkan itu. Pesannya datang dari aplikasi, hanya sampai ke warga yang bersangkutan, dan bunyinya sama untuk semua orang.',
        ],
      },
      {
        heading: 'Cara Kerja Pengingat Tagihan di DANAWARGA',
        daftarFitur: true,
        bullets: [
          'Pengingat iuran: admin atau bendahara memilih satu atau dua tanggal, antara tanggal 1 dan 28. Warga yang iuran bulan itu belum tercatat akan diingatkan.',
          'Pengingat cicilan: tanggalnya mengikuti jadwal setiap pinjaman. Notifikasi dikirim 3 hari sebelum jatuh tempo dan di hari jatuh temponya.',
          'Kartu di Beranda: pengingat tampil di halaman depan aplikasi warga. Sekali ketuk, warga langsung masuk ke halaman Iuran atau Pinjaman.',
          'Notifikasi HP: dikirim sekitar jam 8 pagi WIB ke warga yang sudah menyalakan notifikasi, walaupun aplikasinya sedang tidak dibuka.',
          'Hanya untuk yang perlu: warga yang sudah bayar, bukti transfernya sedang menunggu persetujuan, atau tidak punya kewajiban iuran tidak ikut diingatkan.',
          'Tanpa nominal: pesan hanya menyebut bulan iuran atau tanggal jatuh tempo, jadi tetap nyaman kalau layar HP terlihat orang lain.',
        ],
      },
      {
        heading: 'Contoh Bunyi Pengingatnya',
        paragraphs: [
          'Kalimatnya dibuat pendek dan netral, tanpa nada menagih:',
        ],
        quoteBoxes: [
          {
            title: 'Pengingat iuran',
            text: 'Iuran bulan Januari 2027 belum tercatat. Kalau sudah bayar, abaikan pesan ini.',
          },
          {
            title: 'Pengingat cicilan',
            text: 'Cicilan Anda jatuh tempo 15 Januari 2027. Kalau sudah bayar, abaikan pesan ini.',
          },
        ],
      },
      {
        heading: 'Cara Menyalakan Pengingat Otomatis',
        steps: [
          'Masuk sebagai admin atau bendahara, lalu buka halaman Tunggakan. Admin juga bisa membukanya dari menu Setting.',
          'Pilih "Pengingat otomatis", lalu nyalakan pengingat iuran.',
          'Tentukan satu atau dua tanggal, misalnya tanggal 5 dan 20.',
          'Kalau komunitas memakai simpan pinjam, nyalakan juga pengingat cicilan. Tanggalnya tidak perlu diisi.',
          'Simpan, lalu minta warga menyalakan notifikasi dari ajakan yang muncul di Beranda mereka.',
        ],
      },
      {
        heading: 'Tips Memilih Tanggal Pengingat',
        bullets: [
          'Sesuaikan dengan waktu warga biasanya menerima gaji. Pengingat yang datang saat uang sudah ada lebih mudah ditindaklanjuti.',
          'Pakai dua tanggal kalau perlu: yang pertama di awal bulan, yang kedua sebagai pengingat ulang bagi yang belum sempat.',
          'Beri tahu warga dulu di grup bahwa pengingat akan datang dari aplikasi, supaya tidak ada yang merasa ditagih secara khusus.',
          'Catat pembayaran tunai secepatnya. Aplikasi hanya tahu warga sudah bayar kalau pembayarannya sudah dicatat.',
        ],
      },
      {
        heading: 'Yang Perlu Diketahui Sebelum Memakai',
        bullets: [
          'Pengingat dikirim lewat aplikasi DANAWARGA, bukan lewat WhatsApp. Untuk warga yang tidak memakai aplikasi, bendahara bisa membuka pesan tunggakan siap kirim ke WhatsApp dari menu Laporan.',
          'Notifikasi HP hanya sampai ke warga yang sudah mengizinkannya. Di iPhone, DANAWARGA perlu dipasang dulu ke layar utama. Kartu pengingat di Beranda tetap muncul tanpa izin notifikasi.',
          'Pengingat iuran hanya untuk bulan berjalan. Tunggakan bulan-bulan sebelumnya tetap bisa dilihat di daftar tunggakan.',
          'Fitur ini mati sejak awal. Tidak ada pengingat yang terkirim sebelum admin atau bendahara menyalakannya.',
        ],
      },
    ],
    comparisonTable: {
      caption: 'Menagih Manual vs Pengingat Otomatis DANAWARGA',
      headers: ['Hal yang Dikerjakan', 'Menagih Manual', 'Pengingat Otomatis'],
      rows: [
        ['Mencari siapa yang belum bayar', 'Mencocokkan catatan', '✓ Dicek otomatis dari catatan iuran'],
        ['Mengirim pengingat', 'Satu per satu setiap bulan', '✓ Sesuai tanggal yang diatur sekali'],
        ['Privasi warga', 'Nama bisa terbaca di grup', '✓ Hanya terlihat oleh warga itu sendiri'],
        ['Warga yang sudah bayar', 'Kadang ikut tertagih', '✓ Tidak diingatkan'],
        ['Cicilan pinjaman', 'Mengingat tanggal tiap peminjam', '✓ Mengikuti jadwal pinjaman'],
        ['Biaya', 'Waktu bendahara', '✓ Rp 0'],
      ],
    },
    faqs: [
      [
        'Apakah pengingat tagihan otomatis di DANAWARGA gratis?',
        'Ya. Pengingat iuran dan cicilan bisa dipakai tanpa biaya, tanpa batas jumlah warga.',
      ],
      [
        'Apakah pengingatnya dikirim lewat WhatsApp?',
        'Tidak. Pengingat muncul di aplikasi DANAWARGA dan sebagai notifikasi HP. Kalau ingin mengirim lewat WhatsApp, bendahara bisa membuka pesan siap kirim untuk setiap penunggak dari menu Laporan, lalu mengirimnya sendiri.',
      ],
      [
        'Apakah warga lain bisa melihat siapa yang diingatkan?',
        'Tidak. Pengingat hanya muncul di aplikasi dan HP warga yang bersangkutan, tanpa menyebut nominal.',
      ],
      [
        'Kenapa ada warga yang tidak menerima notifikasi?',
        'Biasanya karena notifikasi belum dinyalakan di HP-nya, atau di iPhone aplikasinya belum dipasang ke layar utama. Warga tersebut tetap melihat kartu pengingat saat membuka Beranda.',
      ],
      [
        'Bagaimana kalau warga sudah bayar tunai tetapi masih diingatkan?',
        'Artinya pembayarannya belum dicatat. Setelah bendahara mencatatnya, pengingat hilang dengan sendirinya. Karena itu setiap pesan ditutup dengan kalimat "Kalau sudah bayar, abaikan pesan ini."',
      ],
    ],
    related: [
      '/cara-mengatasi-warga-menunggak-iuran-rt',
      '/contoh-pesan-tagih-iuran-rt-wa',
      '/aplikasi-iuran-bulanan-warga',
      '/aplikasi-bendahara-rt-rw-terlengkap',
      '/aplikasi-simpan-pinjam-warga',
      '/aplikasi-ipl-perumahan',
      '/danaku-aplikasi-catatan-keuangan-pribadi',
    ],
  },
  {
    path: '/danaku-aplikasi-catatan-keuangan-pribadi',
    group: 'Pillar',
    type: 'article',
    title: 'Danaku: Aplikasi Catatan Keuangan Pribadi Gratis di HP',
    shortTitle: 'Danaku, Catatan Keuangan Pribadi',
    description:
      'Danaku, aplikasi catatan keuangan pribadi gratis di DANAWARGA: catat uang masuk dan keluar, atur anggaran bulanan, dan tahu batas aman belanja per hari.',
    datePublished: '2026-12-23',
    dateModified: '2026-12-23',
    changefreq: 'weekly',
    priority: '0.9',
    eyebrow: 'Catatan Keuangan Pribadi',
    tldr:
      'Danaku adalah catatan keuangan pribadi gratis yang ada di dalam DANAWARGA. Anda mencatat pemasukan dan pengeluaran, mengisi anggaran bulanan, lalu Danaku menghitung berapa yang masih aman dibelanjakan setiap hari sampai akhir bulan. Iuran dan setoran tabungan Anda di komunitas ikut tercatat sendiri. Catatannya hanya bisa dilihat oleh Anda, bukan oleh pengurus RT atau komunitas.',
    sections: [
      {
        heading: 'Kenapa Gaji Habis Tanpa Terasa?',
        paragraphs: [
          'Pengeluaran besar biasanya mudah diingat. Yang sering luput justru yang kecil dan berulang: jajan, parkir, bensin, pulsa. Tanpa catatan, kita baru sadar uang menipis saat bulan belum selesai.',
          'Mencatat tidak harus rumit. Danaku tidak meminta Anda belajar akuntansi, cukup jawab dua hal: berapa uangnya dan untuk apa.',
        ],
      },
      {
        heading: 'Apa Saja yang Bisa Dilakukan di Danaku?',
        daftarFitur: true,
        bullets: [
          'Catat cepat: ketuk tombol Catat, isi nominal, lalu pilih kategori. Tanggal dan keterangan bisa ditambahkan kalau perlu.',
          'Kategori siap pakai: Makan, Transport, Belanja, Tagihan, Anak & sekolah, Kesehatan, dan lainnya. Anda juga bisa membuat kategori sendiri.',
          'Anggaran bulanan: isi sekali, dan angkanya dipakai lagi di bulan berikutnya sampai Anda mengubahnya.',
          'Batas aman per hari: sisa anggaran dibagi sisa hari di bulan itu, jadi Anda tahu berapa yang masih aman dibelanjakan hari ini.',
          'Pengeluaran terbesar: lihat kategori mana yang paling banyak menghabiskan uang setiap bulan.',
          'DANAWARGA Otomatis: iuran dan setoran tabungan Anda dari semua komunitas yang diikuti masuk sendiri ke catatan. Fitur ini bisa dimatikan.',
        ],
      },
      {
        heading: 'Contoh Menghitung Batas Aman Belanja per Hari',
        paragraphs: [
          'Misalnya anggaran bulan ini Rp 3.000.000. Pada tanggal 10, pengeluaran yang tercatat sudah Rp 900.000, jadi sisanya Rp 2.100.000.',
          'Kalau bulan itu 30 hari, masih ada 21 hari termasuk hari ini. Rp 2.100.000 dibagi 21 hasilnya Rp 100.000. Itulah batas aman belanja per hari sampai akhir bulan.',
          'Angka ini ikut berubah setiap kali Anda mencatat. Kalau hari ini belanja lebih banyak, batas untuk hari-hari berikutnya mengecil. Kalau berhemat, batasnya membesar.',
        ],
      },
      {
        heading: 'Siapa yang Bisa Melihat Catatan Danaku?',
        paragraphs: [
          'Hanya Anda. Admin, bendahara, dan warga lain tidak punya halaman untuk membuka catatan Danaku milik Anda. Danaku juga terpisah dari kas komunitas: apa pun yang dicatat di sana tidak mengubah saldo kas, iuran, atau tabungan.',
          'Supaya catatan tersimpan di akun dan bisa dibuka dari HP lain, konfirmasi password akun Anda dulu. Sebelum itu, catatan hanya tersimpan di HP yang dipakai.',
        ],
      },
      {
        heading: 'Cara Mulai Mencatat Keuangan Pribadi dengan Danaku',
        steps: [
          'Masuk ke DANAWARGA, lalu buka menu Danaku.',
          'Isi anggaran pengeluaran per bulan. Boleh dikosongkan dulu kalau belum tahu angkanya.',
          'Catat setiap pengeluaran saat itu juga, jangan menunggu malam.',
          'Lihat batas aman per hari sebelum belanja.',
          'Di akhir bulan, cek pengeluaran terbesar dan sesuaikan anggaran bulan berikutnya.',
        ],
      },
      {
        heading: 'Yang Perlu Diketahui Sebelum Memakai',
        bullets: [
          'Danaku tidak terhubung ke rekening bank atau dompet digital. Transaksi di luar DANAWARGA dicatat sendiri.',
          'Danaku ada di dalam DANAWARGA, jadi Anda perlu akun dan tergabung di sebuah komunitas.',
          'Setoran tabungan ikut dihitung sebagai uang keluar, karena uangnya memang sudah tidak bisa dibelanjakan.',
          'Danaku adalah alat mencatat, bukan pemberi saran investasi atau pinjaman.',
        ],
      },
    ],
    comparisonTable: {
      caption: 'Buku Catatan atau Excel vs Danaku',
      headers: ['Kebutuhan', 'Buku atau Excel', 'Danaku'],
      rows: [
        ['Mencatat saat di luar rumah', 'Sering ditunda lalu lupa', '✓ Langsung dari HP'],
        ['Tahu batas belanja hari ini', 'Dihitung sendiri', '✓ Dihitung otomatis'],
        ['Iuran dan tabungan komunitas', 'Dicatat ulang', '✓ Masuk sendiri'],
        ['Melihat pengeluaran terbesar', 'Dijumlah per pos', '✓ Tampil setiap bulan'],
        ['Privasi', 'Tergantung tempat menyimpan', '✓ Hanya pemilik akun'],
        ['Biaya', 'Buku atau aplikasi office', '✓ Rp 0'],
      ],
    },
    faqs: [
      [
        'Apa itu Danaku?',
        'Danaku adalah fitur catatan keuangan pribadi di dalam DANAWARGA. Fungsinya mencatat pemasukan dan pengeluaran, mengatur anggaran bulanan, dan menghitung batas aman belanja per hari.',
      ],
      [
        'Apakah pengurus RT bisa melihat catatan Danaku saya?',
        'Tidak. Catatan Danaku hanya bisa dibuka oleh pemilik akunnya. Pengurus hanya melihat data komunitas seperti iuran dan tabungan yang memang tercatat di kas.',
      ],
      [
        'Apakah Danaku gratis?',
        'Ya, Danaku gratis untuk semua pengguna DANAWARGA, tanpa batas jumlah catatan.',
      ],
      [
        'Apakah catatan Danaku memengaruhi kas RT atau tabungan saya?',
        'Tidak. Danaku hanya membaca iuran dan setoran tabungan Anda untuk ditampilkan. Mencatat, mengubah, atau menghapus catatan di Danaku tidak mengubah kas maupun saldo tabungan.',
      ],
      [
        'Apakah Danaku bisa dipakai di iPhone?',
        'Bisa. DANAWARGA dibuka lewat browser di Android, iPhone, maupun laptop, dan bisa dipasang ke layar utama tanpa Play Store atau App Store.',
      ],
    ],
    ctaPanel: {
      judul: 'Mau Mulai Mencatat Keuangan Pribadi?',
      isi: 'Masuk ke DANAWARGA dan buka menu Danaku. Belum punya akun? Coba akun demo dulu untuk melihat tampilannya dari HP Android, iPhone, maupun laptop.',
    },
    related: [
      '/apa-itu-danawarga',
      '/aplikasi-pengingat-tagihan-iuran-otomatis',
      '/aplikasi-iuran-anggota',
      '/aplikasi-simpan-pinjam-warga',
      '/aplikasi-arisan-gratis',
      '/download-aplikasi-rt',
    ],
  },
  {
    path: '/pencatatan-inventaris-barang-rt',
    group: 'Pillar',
    type: 'article',
    title: 'Pencatatan Inventaris Barang RT: Contoh & Aplikasi Gratis',
    shortTitle: 'Pencatatan Inventaris Barang RT',
    description:
      'Cara pencatatan inventaris barang RT yang rapi: data yang wajib dicatat, contoh daftar inventaris, dan aplikasi gratis untuk mencatatnya langsung dari HP.',
    datePublished: '2026-12-23',
    dateModified: '2026-12-23',
    changefreq: 'weekly',
    priority: '0.9',
    eyebrow: 'Inventaris Barang RT',
    tldr:
      'Pencatatan inventaris barang RT minimal memuat nama barang, jumlah, kondisi, lokasi penyimpanan, asal barang, dan tanggal diterima. Dengan data itu, pengurus tahu barang apa saja yang dimiliki RT, disimpan di mana, dan mana yang perlu diperbaiki. Pencatatannya bisa di buku, Excel, atau gratis lewat menu Inventaris di DANAWARGA, lengkap dengan foto dan bisa dilihat warga dari HP.',
    sections: [
      {
        heading: 'Kenapa Barang RT Perlu Dicatat?',
        paragraphs: [
          'Tenda, kursi lipat, sound system, dan alat kerja bakti dibeli dari kas atau disumbang warga. Artinya barang itu milik bersama. Tanpa catatan, barang mudah tercecer: tidak jelas siapa yang menyimpan, berapa jumlahnya, dan sejak kapan rusak.',
          'Masalahnya paling terasa saat pengurus berganti. Kalau daftarnya hanya ada di ingatan pengurus lama, pengurus baru harus mulai dari nol. Daftar inventaris yang rapi membuat serah terima cukup dicocokkan satu per satu.',
        ],
      },
      {
        heading: 'Data yang Perlu Ada di Daftar Inventaris RT',
        daftarFitur: true,
        bullets: [
          'Nama barang: tulis sejelas mungkin, misalnya "Tenda lipat 3x3 m", bukan hanya "Tenda".',
          'Jumlah dan satuan: 50 buah kursi, 2 set sound system, 10 lembar tikar.',
          'Kondisi: bagus, perlu perbaikan, rusak, atau hilang. Perbarui setiap ada perubahan.',
          'Lokasi penyimpanan: posko, gudang, atau rumah warga yang dititipi.',
          'Asal barang: dibeli dari kas atau donasi. Kalau donasi, catat nama penyumbangnya.',
          'Tanggal dan nilai: tanggal diterima dan perkiraan harga membantu saat merencanakan penggantian.',
          'Foto: memudahkan pengecekan, terutama untuk barang yang mirip.',
        ],
      },
      {
        heading: 'Cara Mendata Inventaris RT dari Awal',
        steps: [
          'Kumpulkan informasi dari pengurus lama dan warga yang pernah dititipi barang.',
          'Datangi setiap tempat penyimpanan, lalu hitung dan foto barangnya langsung.',
          'Catat semuanya dalam satu daftar, termasuk barang yang rusak. Jangan hanya mencatat yang masih bagus.',
          'Beri tanda pada barang, misalnya tulisan "Milik RT 05", supaya tidak tertukar.',
          'Umumkan daftarnya ke warga. Biasanya akan ada yang ingat barang lain yang belum tercatat.',
          'Cek ulang secara berkala, misalnya enam bulan sekali dan setiap pergantian pengurus.',
        ],
      },
      {
        heading: 'Mencatat Inventaris RT Gratis di DANAWARGA',
        daftarFitur: true,
        paragraphs: [
          'DANAWARGA punya menu Inventaris yang bisa dipakai tanpa biaya. Yang tersedia:',
        ],
        bullets: [
          'Formulir siap isi: nama, kategori, jumlah, satuan, kondisi, asal, tanggal diterima, lokasi, perkiraan nilai, foto, dan catatan.',
          'Ubah kondisi dengan cepat: tandai barang menjadi Perlu Perbaikan, Rusak, atau Hilang tanpa mengisi ulang formulir.',
          'Pencarian dan kategori: cari berdasarkan nama barang, lokasi, atau penyumbang, lalu saring per kategori seperti Elektronik, Perabot, atau Kebersihan.',
          'Terbuka untuk warga: warga melihat daftar yang sama dari HP, sedangkan yang bisa menambah dan mengubah hanya admin.',
          'Pinjam antar warga: di tab terpisah, warga bisa menawarkan barang pribadinya, misalnya bor atau tangga, lalu menandainya sedang dipinjam atau sudah kembali.',
        ],
      },
      {
        heading: 'Cara Menambah Barang Inventaris di DANAWARGA',
        steps: [
          'Masuk sebagai admin, lalu buka menu Inventaris.',
          'Ketuk "Tambah", isi nama barang, jumlah, kondisi, dan lokasi penyimpanan.',
          'Pilih asal barang. Kalau donasi, pilih nama warga yang menyumbang atau ketik namanya.',
          'Tambahkan foto kalau ada, lalu simpan.',
          'Kalau barangnya dibeli dari kas, catat juga pengeluarannya di menu Transaksi supaya saldo kas tetap sesuai.',
        ],
      },
      {
        heading: 'Yang Perlu Diketahui Sebelum Memakai',
        bullets: [
          'Menambah barang di Inventaris tidak mengurangi saldo kas. Pembeliannya dicatat terpisah sebagai pengeluaran.',
          'Status dipinjam dan sudah kembali tersedia untuk barang pribadi warga. Untuk barang milik RT, tulis nama peminjamnya di kolom catatan.',
          'Daftar inventaris dilihat langsung di aplikasi. Saat ini belum ada unduhan PDF khusus inventaris.',
        ],
      },
    ],
    comparisonTable: {
      caption: 'Contoh Daftar Inventaris Barang RT',
      polos: true,
      headers: ['Nama Barang', 'Jumlah', 'Kondisi', 'Lokasi', 'Asal'],
      rows: [
        ['Tenda lipat 3x3 m', '2 unit', 'Bagus', 'Gudang posko', 'Beli dari kas'],
        ['Kursi plastik', '50 buah', '47 bagus, 3 rusak', 'Gudang posko', 'Beli dari kas'],
        ['Sound system', '1 set', 'Perlu perbaikan', 'Rumah ketua RT', 'Donasi warga'],
        ['Tikar', '10 lembar', 'Bagus', 'Musala', 'Donasi warga'],
        ['Mesin potong rumput', '1 unit', 'Bagus', 'Rumah seksi kebersihan', 'Beli dari kas'],
        ['Tangga aluminium', '1 unit', 'Bagus', 'Pos ronda', 'Beli dari kas'],
      ],
    },
    faqs: [
      [
        'Apa saja yang termasuk inventaris RT?',
        'Semua barang tahan lama milik bersama, misalnya tenda, kursi, sound system, alat kebersihan, alat olahraga, dan perlengkapan pos ronda. Barang habis pakai seperti kantong sampah cukup dicatat sebagai pengeluaran kas.',
      ],
      [
        'Bagaimana format buku inventaris RT yang sederhana?',
        'Cukup buat kolom nama barang, jumlah, kondisi, lokasi penyimpanan, asal barang, dan tanggal diterima. Contohnya bisa dilihat pada tabel di halaman ini.',
      ],
      [
        'Siapa yang bertanggung jawab mencatat inventaris RT?',
        'Biasanya sekretaris atau seksi perlengkapan, sesuai kesepakatan pengurus. Yang penting ada satu orang yang memegang daftar utamanya. Di DANAWARGA, barang komunitas ditambah dan diubah oleh admin.',
      ],
      [
        'Apakah aplikasi inventaris RT di DANAWARGA gratis?',
        'Ya. Menu Inventaris gratis dan tidak membatasi jumlah barang. Menu ini tersedia bersama fitur iuran, kas, dan laporan.',
      ],
      [
        'Apakah barang yang rusak atau hilang perlu dihapus dari daftar?',
        'Sebaiknya jangan langsung dihapus. Tandai dulu sebagai rusak atau hilang, supaya warga dan pengurus berikutnya tahu riwayatnya. Hapus setelah pengurus sepakat.',
      ],
    ],
    ctaPanel: {
      judul: 'Mau Mulai Mendata Barang RT?',
      isi: 'Masuk dengan akun demo, lalu buka menu Inventaris untuk melihat tampilannya. Bisa dicoba dari HP Android, iPhone, maupun laptop.',
    },
    related: [
      '/administrasi-rt',
      '/surat',
      '/contoh-berita-acara-serah-terima-bendahara-rt',
      '/aplikasi-bendahara-rt-rw-terlengkap',
      '/contoh-laporan-kas-rt-bulanan',
      '/aplikasi-data-warga-rt-digital',
      '/sistem-informasi-manajemen-rt',
      '/aplikasi-kas-masjid-gratis',
      '/aplikasi-iuran-kas-rt-rw',
    ],
  },
  {
    path: '/contoh-laporan-pertanggungjawaban-bendahara-rt',
    group: 'Panduan',
    type: 'article',
    title: 'Contoh LPJ Bendahara RT Akhir Tahun (Word & Excel)',
    shortTitle: 'Contoh LPJ Bendahara RT',
    description:
      'Contoh laporan pertanggungjawaban bendahara RT akhir tahun: unduh format Word dan Excel gratis, lengkap dengan rekap kas setahun, susunan isi, dan naskah siap salin.',
    datePublished: '2026-12-23',
    dateModified: '2026-12-25',
    changefreq: 'weekly',
    priority: '0.9',
    eyebrow: 'LPJ Bendahara RT',
    tldr:
      'Laporan pertanggungjawaban bendahara RT berisi saldo awal tahun, total pemasukan, total pengeluaran, saldo akhir, tunggakan iuran, dan bukti pendukung selama satu masa laporan. Rumusnya: saldo awal ditambah pemasukan dikurangi pengeluaran harus sama dengan uang yang benar-benar ada di kas dan rekening. Contohnya bisa diunduh gratis dalam format Word dan Excel di halaman ini.',
    unduhan: {
      judul: 'Unduh Contoh LPJ Bendahara RT',
      isi: 'Word untuk laporan yang dicetak dan ditandatangani. Excel untuk menghitung jumlah, saldo akhir, dan selisih kas secara otomatis.',
      berkas: [
        { path: '/unduhan/contoh-lpj-bendahara-rt.docx', label: 'Unduh Word (.docx)' },
        { path: '/unduhan/contoh-lpj-bendahara-rt.xlsx', label: 'Unduh Excel (.xlsx)' },
      ],
    },
    sections: [
      {
        heading: 'Apa Bedanya LPJ dengan Laporan Kas Bulanan?',
        paragraphs: [
          'Laporan kas bulanan menjawab pertanyaan "bulan ini uangnya ke mana". LPJ merangkum satu masa penuh, biasanya satu tahun atau satu periode kepengurusan, lalu disampaikan di depan warga untuk disetujui.',
          'Karena dibaca banyak orang dalam waktu singkat, LPJ sebaiknya ringkas. Rincian setiap transaksi cukup menjadi lampiran.',
        ],
      },
      {
        heading: 'Isi LPJ Bendahara RT',
        gambar: [GAMBAR.lpj],
        daftarFitur: true,
        bullets: [
          'Pembuka: nama RT, masa laporan, dan nama bendahara.',
          'Saldo awal: uang yang diterima di awal masa laporan, dipisah antara kas tunai dan rekening.',
          'Pemasukan: jumlah per sumber, misalnya iuran bulanan, donasi, dan pemasukan lain.',
          'Pengeluaran: jumlah per keperluan, misalnya keamanan, kebersihan, dan kegiatan 17 Agustus.',
          'Saldo akhir: hasil hitungan, dicocokkan dengan uang tunai dan saldo rekening pada tanggal yang sama.',
          'Tunggakan dan kewajiban: iuran yang belum masuk serta tagihan yang belum dibayar RT.',
          'Lampiran: rincian transaksi, foto nota, dan cetakan mutasi rekening.',
          'Pengesahan: tanda tangan bendahara dan ketua RT, ditambah saksi kalau diperlukan.',
        ],
      },
      {
        heading: 'Cara Menyusun LPJ Bendahara RT',
        steps: [
          'Tentukan tanggal tutup buku, misalnya 31 Desember. Transaksi setelah tanggal itu masuk laporan berikutnya.',
          'Hitung uang tunai dan cek saldo rekening pada tanggal tersebut.',
          'Jumlahkan pemasukan dan pengeluaran per kelompok, bukan per transaksi.',
          'Hitung saldo akhir, lalu cocokkan dengan uang yang ada. Kalau berbeda, cari sebabnya sebelum laporan dibagikan.',
          'Tulis tunggakan dalam jumlah total. Nama warganya cukup dibahas dengan pengurus atau langsung dengan yang bersangkutan.',
          'Minta satu orang selain bendahara memeriksa hitungan dan notanya.',
          'Bagikan ringkasannya ke warga beberapa hari sebelum rapat, supaya ada waktu untuk membaca.',
        ],
      },
      {
        heading: 'Naskah LPJ Bendahara RT Siap Salin',
        paragraphs: ['Ganti bagian dalam kurung siku dengan data RT Anda. Angkanya mengikuti contoh tabel di halaman ini.'],
        quoteBoxes: [
          {
            title: 'Contoh Naskah LPJ Akhir Tahun',
            tombol: 'Salin Naskah',
            text: `LAPORAN PERTANGGUNGJAWABAN BENDAHARA
RT [05] RW [03], [Nama Lingkungan]
Masa laporan: 1 Januari s.d. 31 Desember 2026

Bapak/Ibu warga RT [05] yang kami hormati,

Bersama ini kami sampaikan laporan keuangan RT selama tahun 2026:

Saldo awal 1 Januari 2026: Rp4.250.000
Total pemasukan: Rp26.900.000
Total pengeluaran: Rp24.900.000
Saldo akhir 31 Desember 2026: Rp6.250.000

Saldo akhir tersimpan di:
- Rekening RT: Rp5.500.000
- Kas tunai: Rp750.000

Iuran warga yang belum diterima per 31 Desember 2026: Rp1.200.000.

Rincian transaksi dan bukti nota terlampir dan dapat diperiksa warga.
Demikian laporan ini kami buat dengan sebenarnya. Atas kepercayaan Bapak/Ibu, kami ucapkan terima kasih.

[Kota], [tanggal]

Bendahara RT              Mengetahui, Ketua RT


([Nama])                  ([Nama])`,
          },
        ],
      },
      {
        heading: 'Menyiapkan Bahan LPJ di DANAWARGA',
        gambar: [GAMBAR.appLaporan],
        paragraphs: [
          'Kalau transaksi sudah dicatat sepanjang tahun, bahan LPJ tinggal diambil dari menu Laporan:',
        ],
        steps: [
          'Buka menu Laporan, pilih laporan kas, lalu pilih periode "Tahun ini". Rentang bulan juga bisa ditentukan sendiri.',
          'Periksa saldo awal, pemasukan, pengeluaran, dan saldo akhir setiap kas.',
          'Buka laporan tunggakan untuk melihat iuran yang belum diterima.',
          'Unduh PDF ringkas untuk warga dan PDF rinci sebagai lampiran.',
          'Kalau RT punya arisan atau simpan pinjam, unduh laporannya terpisah. Keduanya tidak digabung ke laporan kas.',
        ],
      },
      {
        heading: 'Kesalahan yang Sering Membuat LPJ Dipertanyakan',
        bullets: [
          'Saldo di laporan tidak dicocokkan dengan uang tunai dan rekening.',
          'Dana arisan atau tabungan warga dihitung sebagai uang kas RT. Itu uang milik anggota, jadi harus dipisah.',
          'Pengeluaran besar hanya ditulis "kegiatan" tanpa rincian dan nota.',
          'Pindah uang dari kas tunai ke rekening dicatat sebagai pemasukan, sehingga totalnya membengkak.',
        ],
      },
    ],
    comparisonTable: {
      caption: 'Contoh Rekap Kas RT Setahun untuk LPJ (Ilustrasi)',
      polos: true,
      headers: ['Uraian', 'Jumlah', 'Keterangan'],
      rows: [
        ['Saldo awal 1 Januari', 'Rp4.250.000', 'Kas tunai dan rekening'],
        ['Iuran bulanan warga', 'Rp22.800.000', '40 rumah, Rp50.000 per bulan, belum masuk Rp1.200.000'],
        ['Donasi kegiatan 17 Agustus', 'Rp3.500.000', 'Dari warga dan sponsor'],
        ['Sewa tenda dan kursi', 'Rp600.000', 'Barang milik RT'],
        ['Total pemasukan', 'Rp26.900.000', ''],
        ['Honor petugas keamanan', 'Rp12.000.000', 'Rp1.000.000 per bulan'],
        ['Kebersihan dan sampah', 'Rp6.000.000', 'Rp500.000 per bulan'],
        ['Kegiatan 17 Agustus', 'Rp4.100.000', 'Nota terlampir'],
        ['Perbaikan lampu jalan', 'Rp1.350.000', 'Nota terlampir'],
        ['Santunan warga', 'Rp1.200.000', 'Sakit dan duka'],
        ['Administrasi', 'Rp250.000', 'Fotokopi dan alat tulis'],
        ['Total pengeluaran', 'Rp24.900.000', ''],
        ['Saldo akhir 31 Desember', 'Rp6.250.000', 'Saldo awal + pemasukan - pengeluaran'],
      ],
    },
    faqs: [
      [
        'Kapan LPJ bendahara RT dibuat?',
        'Umumnya di akhir tahun, di akhir masa jabatan, atau setelah kegiatan besar. Ikuti kesepakatan di RT masing-masing.',
      ],
      [
        'Bagaimana kalau saldo di catatan berbeda dengan uang yang ada?',
        'Jangan mengubah angka supaya cocok. Cek lagi transaksi yang belum dicatat, tercatat dua kali, atau salah nominal. Kalau selisihnya tetap tidak ditemukan, tulis apa adanya di laporan dan bahas bersama pengurus.',
      ],
      [
        'Apakah nama warga yang menunggak perlu ditulis di LPJ?',
        'Sebaiknya tidak. Cukup tulis jumlah totalnya. Rincian nama dibahas di antara pengurus atau disampaikan langsung ke warga yang bersangkutan.',
      ],
      [
        'Siapa yang menandatangani LPJ bendahara RT?',
        'Biasanya bendahara sebagai pembuat laporan dan ketua RT yang mengetahui. Beberapa RT menambahkan tanda tangan pemeriksa atau perwakilan warga.',
      ],
      [
        'Apakah laporan tahunan di DANAWARGA bisa diunduh gratis?',
        'Ya. Laporan kas dapat diunduh dalam bentuk PDF tanpa biaya, dengan periode satu bulan, tiga bulan, tahun berjalan, atau rentang yang dipilih sendiri.',
      ],
    ],
    ctaPanel: {
      judul: 'Mau LPJ Tahun Depan Lebih Ringan?',
      isi: 'Masuk dengan akun demo, buka menu Laporan, lalu pilih periode "Tahun ini" untuk melihat hasilnya dari data contoh.',
    },
    related: [
      '/contoh-berita-acara-serah-terima-bendahara-rt',
      '/tugas-bendahara-rt',
      '/contoh-laporan-kas-rt-bulanan',
      '/cara-mengatasi-warga-menunggak-iuran-rt',
      '/pencatatan-inventaris-barang-rt',
      '/aplikasi-bendahara-rt-rw-terlengkap',
    ],
  },
  {
    path: '/contoh-berita-acara-serah-terima-bendahara-rt',
    group: 'Panduan',
    type: 'article',
    title: 'Contoh Berita Acara Serah Terima Bendahara RT',
    shortTitle: 'Serah Terima Bendahara RT',
    description:
      'Contoh berita acara serah terima bendahara RT siap salin, daftar yang harus diserahkan, dan langkah pindah pegang kas supaya tidak ada selisih.',
    datePublished: '2026-12-23',
    dateModified: '2026-12-23',
    changefreq: 'weekly',
    priority: '0.9',
    eyebrow: 'Serah Terima Bendahara RT',
    tldr:
      'Serah terima bendahara RT sebaiknya dilakukan dengan menghitung uang bersama, mencocokkannya dengan catatan, lalu menuliskan hasilnya di berita acara yang ditandatangani bendahara lama, bendahara baru, dan ketua RT. Yang diserahkan bukan hanya uang, tetapi juga buku kas, nota, akses rekening, daftar tunggakan, dan kewajiban yang belum selesai.',
    sections: [
      {
        heading: 'Kenapa Serah Terima Bendahara Perlu Tertulis?',
        paragraphs: [
          'Berita acara melindungi dua pihak. Bendahara lama punya bukti bahwa tanggung jawabnya sudah selesai, dan bendahara baru punya titik awal yang jelas. Kalau nanti ada selisih, mudah diketahui apakah itu terjadi sebelum atau sesudah pergantian.',
        ],
      },
      {
        heading: 'Langkah Serah Terima Bendahara RT',
        steps: [
          'Sepakati tanggal tutup buku. Setelah tanggal itu, bendahara lama tidak lagi menerima atau mengeluarkan uang.',
          'Bendahara lama menyelesaikan catatan sampai tanggal tersebut dan menyiapkan laporan akhirnya.',
          'Hitung uang tunai bersama-sama, lalu cek saldo rekening pada hari yang sama.',
          'Cocokkan hasilnya dengan saldo di buku kas. Tulis selisihnya kalau ada.',
          'Periksa daftar tunggakan, uang titipan, dan tagihan yang belum dibayar.',
          'Serahkan buku, nota, dan kunci kas. Untuk rekening, urus penggantian nama atau pemegang kuasa di bank.',
          'Tanda tangani berita acara, minimal rangkap dua, lalu umumkan pergantiannya ke warga.',
        ],
      },
      {
        heading: 'Contoh Berita Acara Siap Salin',
        paragraphs: ['Ganti bagian dalam kurung siku sesuai kondisi RT Anda.'],
        quoteBoxes: [
          {
            title: 'Berita Acara Serah Terima Bendahara RT',
            tombol: 'Salin Naskah',
            text: `BERITA ACARA SERAH TERIMA BENDAHARA
RT [05] RW [03], [Nama Lingkungan]

Pada hari ini, [hari], tanggal [tanggal lengkap], bertempat di [tempat], kami yang bertanda tangan di bawah ini:

1. Nama: [Nama bendahara lama]
   Jabatan: Bendahara RT masa bakti [tahun]
   Selanjutnya disebut PIHAK PERTAMA.

2. Nama: [Nama bendahara baru]
   Jabatan: Bendahara RT masa bakti [tahun]
   Selanjutnya disebut PIHAK KEDUA.

PIHAK PERTAMA menyerahkan kepada PIHAK KEDUA, dan PIHAK KEDUA menerima:

a. Kas tunai sebesar Rp[jumlah] ([terbilang])
b. Saldo rekening [bank dan nomor rekening] sebesar Rp[jumlah] ([terbilang])
c. Buku kas dan rekap iuran sampai dengan tanggal [tanggal tutup buku]
d. Nota dan bukti transaksi periode [periode]
e. Daftar tunggakan iuran sebesar Rp[jumlah]
f. Kewajiban yang belum dibayar: [sebutkan, atau tulis "tidak ada"]
g. Lain-lain: [kunci kas, stempel, buku tabungan, dan sebagainya]

Uang tersebut sudah dihitung bersama dan [sesuai / berbeda Rp...] dengan catatan pembukuan.
Transaksi setelah tanggal tutup buku menjadi tanggung jawab PIHAK KEDUA.

Demikian berita acara ini dibuat dengan sebenarnya dalam rangkap [dua].

PIHAK PERTAMA             PIHAK KEDUA


([Nama])                  ([Nama])

Mengetahui, Ketua RT      Saksi


([Nama])                  ([Nama])`,
          },
        ],
      },
      {
        heading: 'Kalau Pencatatannya Sudah di DANAWARGA',
        paragraphs: [
          'Bendahara baru tidak perlu menyalin buku dari awal. Data iuran, kas, dan bukti transaksi tetap di komunitas yang sama, jadi yang berganti hanya orang yang memegang aksesnya.',
        ],
        steps: [
          'Unduh laporan kas sampai tanggal tutup buku sebagai lampiran berita acara.',
          'Admin membuka data warga milik bendahara baru, lalu menyalakan peran Bendahara.',
          'Setelah serah terima ditandatangani, admin mematikan peran Bendahara di data bendahara lama. Akunnya sebagai warga tetap bisa dipakai.',
          'Simpan foto atau PDF berita acara di menu Kearsipan. Pilih khusus pengurus kalau memuat nomor rekening.',
          'Perbarui nama bendahara, nomor rekening, dan QRIS di Setting kalau ikut berganti.',
        ],
      },
      {
        heading: 'Yang Sering Terlewat',
        bullets: [
          'Memakai akun dan password bendahara lama. Setiap pengurus sebaiknya memakai akunnya sendiri, supaya jelas siapa yang mencatat.',
          'Rekening masih atas nama pengurus lama. Umumkan ke warga kapan rekening baru mulai dipakai.',
          'Iuran yang sudah diterima tetapi belum dicatat, terutama yang dititipkan lewat koordinator.',
          'Uang arisan atau tabungan warga tercampur dengan kas RT. Hitung dan tulis terpisah.',
        ],
      },
    ],
    comparisonTable: {
      caption: 'Daftar Cek Serah Terima Bendahara RT',
      polos: true,
      headers: ['Yang Diserahkan', 'Cara Mengecek'],
      rows: [
        ['Kas tunai', 'Hitung bersama di tempat, lalu tulis jumlahnya'],
        ['Saldo rekening', 'Buka mutasi atau cetak buku tabungan di hari yang sama'],
        ['Buku kas atau file catatan', 'Saldo akhirnya sama dengan jumlah kas tunai dan rekening'],
        ['Nota dan bukti transfer', 'Ambil beberapa pengeluaran terbesar, cocokkan dengan notanya'],
        ['Daftar tunggakan', 'Pastikan pembayaran terakhir sudah masuk catatan'],
        ['Tagihan yang belum dibayar', 'Tanyakan ke petugas keamanan, kebersihan, dan panitia kegiatan'],
        ['Barang milik RT', 'Cocokkan dengan daftar inventaris'],
        ['Kunci, stempel, dan akses rekening', 'Serahkan langsung, lalu catat di berita acara'],
      ],
    },
    faqs: [
      [
        'Siapa saja yang menandatangani berita acara serah terima bendahara RT?',
        'Bendahara lama, bendahara baru, dan ketua RT. Menambahkan satu atau dua saksi dari pengurus lain akan membuatnya lebih kuat.',
      ],
      [
        'Apakah berita acara serah terima harus memakai meterai?',
        'Untuk urusan internal RT umumnya cukup tanda tangan para pihak dan saksi. Pakai meterai kalau pengurus menyepakatinya, misalnya karena jumlah uangnya besar.',
      ],
      [
        'Bagaimana kalau ditemukan selisih saat serah terima?',
        'Tulis selisihnya di berita acara beserta penyelesaian yang disepakati. Jangan ditutup dengan uang pribadi tanpa catatan, karena sebabnya jadi sulit ditelusuri.',
      ],
      [
        'Apakah riwayat transaksi di DANAWARGA hilang kalau bendahara diganti?',
        'Tidak. Mengganti peran bendahara hanya mengubah siapa yang boleh mencatat. Transaksi dan saldo tetap seperti sebelumnya.',
      ],
    ],
    ctaPanel: {
      judul: 'Mau Serah Terima Berikutnya Lebih Mudah?',
      isi: 'Catat kas di satu tempat yang bisa diteruskan ke pengurus berikutnya. Coba dulu dengan akun demo dari HP atau laptop.',
    },
    related: [
      '/cara-pindah-catatan-manual-ke-digital',
      '/contoh-laporan-pertanggungjawaban-bendahara-rt',
      '/tugas-bendahara-rt',
      '/pencatatan-inventaris-barang-rt',
      '/contoh-laporan-kas-rt-bulanan',
      '/panduan-migrasi-excel-ke-danawarga',
      '/aplikasi-bendahara-rt-rw-terlengkap',
    ],
  },
  {
    path: '/cara-mengatasi-warga-menunggak-iuran-rt',
    group: 'Panduan',
    type: 'article',
    title: 'Cara Mengatasi Warga yang Menunggak Iuran RT',
    shortTitle: 'Mengatasi Tunggakan Iuran RT',
    description:
      'Cara mengatasi warga yang menunggak iuran RT tanpa merusak hubungan: kenali sebabnya, langkah menagih bertahap, contoh pesan, dan pilihan keringanan.',
    datePublished: '2026-12-23',
    dateModified: '2026-12-25',
    changefreq: 'weekly',
    priority: '0.9',
    eyebrow: 'Tunggakan Iuran RT',
    tldr:
      'Mulailah dengan memastikan catatannya benar, lalu cari tahu alasan warga belum membayar. Setelah itu tagih bertahap: pengingat umum, pesan pribadi, lalu bicara langsung. Untuk tunggakan yang sudah menumpuk, tawarkan cicilan yang jelas jumlah dan jadwalnya. Keringanan atau sanksi sebaiknya diputuskan lewat musyawarah, bukan oleh bendahara sendiri.',
    sections: [
      {
        heading: 'Cari Tahu Dulu Sebabnya',
        paragraphs: ['Tidak semua penunggak menolak membayar. Penyebabnya berbeda, jadi cara menanganinya juga berbeda.'],
        daftarFitur: true,
        bullets: [
          'Lupa: warga sebenarnya bersedia, tetapi tidak ada yang mengingatkan. Biasanya selesai dengan pengingat rutin.',
          'Sulit bertemu: koordinator datang saat rumah kosong. Sediakan pilihan transfer atau QRIS.',
          'Sudah bayar tetapi belum tercatat: ini kesalahan catatan, bukan tunggakan. Minta buktinya, lalu perbaiki.',
          'Kondisi ekonomi: warga sedang kesulitan. Tawarkan cicilan atau keringanan.',
          'Tidak merasa perlu: misalnya rumah jarang ditempati, atau warga tidak tahu iuran dipakai untuk apa. Perlihatkan laporan kas dan bicarakan aturannya.',
        ],
      },
      {
        heading: 'Langkah Menagih Tunggakan Secara Bertahap',
        steps: [
          'Cek ulang catatan, termasuk uang yang dititipkan ke koordinator dan bukti transfer yang belum diperiksa.',
          'Kirim pengingat umum di grup tanpa menyebut nama.',
          'Kirim pesan pribadi yang menyebut bulan dan jumlahnya dengan jelas.',
          'Kalau belum ada jawaban, datangi rumahnya bersama satu pengurus lain. Bicarakan di tempat yang nyaman, bukan di depan tetangga.',
          'Sepakati jalan keluarnya: dibayar penuh, dicicil, atau diajukan keringanan.',
          'Catat kesepakatannya dan cek lagi pada tanggal yang dijanjikan.',
        ],
      },
      {
        heading: 'Contoh Pesan untuk Tunggakan yang Menumpuk',
        paragraphs: ['Untuk pengumuman bulanan dan pengingat biasa, contohnya ada di artikel contoh pesan tagih iuran RT. Dua pesan berikut khusus untuk tunggakan beberapa bulan.'],
        quoteBoxes: [
          {
            title: 'Menawarkan Cicilan',
            text: `Assalamu'alaikum / Selamat sore, Pak/Bu [Nama].

Mohon maaf mengganggu. Menurut catatan kami, iuran RT bulan [Agustus sampai November] sebesar Rp[200.000] belum kami terima. Kalau sebenarnya sudah dibayar, mohon kirimkan buktinya supaya catatannya kami perbaiki.

Kalau terasa berat dibayar sekaligus, boleh dicicil. Misalnya Rp[100.000] bulan ini dan sisanya bulan depan, di luar iuran berjalan. Silakan kabari mana yang lebih nyaman untuk Bapak/Ibu.

Terima kasih.
[Nama], Bendahara RT [05]`,
          },
          {
            title: 'Mengajak Bertemu',
            text: `Selamat sore, Pak/Bu [Nama].

Ada yang ingin kami bicarakan mengenai iuran RT yang belum tercatat beberapa bulan ini. Barangkali ada kendala yang bisa kita carikan jalan keluarnya bersama.

Apakah Bapak/Ibu ada waktu hari [Sabtu] sore? Kami bisa mampir sebentar, atau silakan pilih waktu lain yang lebih longgar.

Terima kasih.
[Nama], Pengurus RT [05]`,
          },
        ],
      },
      {
        heading: 'Soal Keringanan dan Sanksi',
        bullets: [
          'Putuskan lewat musyawarah dan berlaku sama untuk semua warga dengan kondisi serupa.',
          'Tulis aturannya: siapa yang bisa mendapat keringanan, berapa lama, dan siapa yang menyetujui.',
          'Jangan mengumumkan nama penunggak di grup atau papan pengumuman. Cara itu lebih sering menimbulkan sakit hati daripada pembayaran.',
          'Sebaiknya jangan mengaitkan tunggakan dengan pelayanan surat pengantar atau urusan administrasi warga.',
          'Kalau tunggakan lama diputuskan dihapus, catat keputusannya di notulen supaya pengurus berikutnya tidak menagih lagi.',
        ],
      },
      {
        heading: 'Memantau Tunggakan dengan DANAWARGA',
        gambar: [GAMBAR.appTunggakan],
        daftarFitur: true,
        bullets: [
          'Daftar tunggakan: terlihat siapa yang belum membayar, untuk iuran apa, dan bulan berapa.',
          'Pesan siap kirim: di laporan tunggakan, setiap warga punya teks pengingat yang bisa disalin atau dibuka langsung di WhatsApp.',
          'Pengingat otomatis: warga yang iuran bulan ini belum tercatat diingatkan lewat aplikasi pada tanggal yang dipilih pengurus.',
          'Bayar beberapa bulan sekaligus: pelunasan beberapa bulan dicatat dalam satu kali simpan.',
          'Mulai ditagih per warga: warga baru tidak ikut tercatat menunggak untuk bulan sebelum mereka pindah.',
          'Warga bisa mengecek sendiri: status iurannya terlihat dari akun masing-masing, jadi salah paham lebih cepat ketahuan.',
        ],
      },
      {
        heading: 'Yang Perlu Diketahui Sebelum Memakai',
        bullets: [
          'Ketepatan daftar tunggakan bergantung pada catatan. Pembayaran tunai perlu dicatat, dan bukti transfer perlu disetujui pengurus.',
          'Pengingat otomatis dikirim lewat aplikasi, bukan WhatsApp, dan hanya untuk bulan berjalan.',
          'DANAWARGA tidak menghitung denda. Keputusan soal denda atau keringanan tetap di tangan pengurus dan warga.',
        ],
      },
    ],
    comparisonTable: {
      caption: 'Langkah Sesuai Lama Tunggakan',
      polos: true,
      headers: ['Lama Tunggakan', 'Yang Dilakukan', 'Siapa'],
      rows: [
        ['Belum lewat 1 bulan', 'Pengingat umum di grup atau pengingat otomatis', 'Bendahara'],
        ['1 sampai 2 bulan', 'Pesan pribadi yang menyebut bulan dan jumlah', 'Bendahara atau koordinator'],
        ['3 sampai 5 bulan', 'Bertemu langsung dan menawarkan cicilan', 'Bendahara dan satu pengurus'],
        ['6 bulan atau lebih', 'Dibahas di rapat pengurus: cicilan khusus atau keringanan', 'Ketua RT dan pengurus'],
      ],
    },
    faqs: [
      [
        'Apakah RT boleh memberi denda untuk iuran yang terlambat?',
        'Iuran dan dendanya didasarkan pada kesepakatan warga. Kalau warga menyetujui denda dalam musyawarah, tulis aturannya dengan jelas. Tanpa kesepakatan, sebaiknya jangan diterapkan.',
      ],
      [
        'Bagaimana kalau warga tetap tidak mau membayar?',
        'Ajak bicara bersama ketua RT dan dengarkan keberatannya. Kalau tetap tidak ada titik temu, bawa ke musyawarah warga. Hindari menagih dengan ancaman.',
      ],
      [
        'Apakah rumah kosong tetap harus membayar iuran?',
        'Tergantung kesepakatan. Banyak lingkungan tetap menarik iuran keamanan karena rumahnya ikut dijaga, tetapi membebaskan iuran sampah. Tetapkan aturannya supaya tidak diperdebatkan setiap bulan.',
      ],
      [
        'Bagaimana mencegah tunggakan menumpuk lagi?',
        'Ingatkan rutin di tanggal yang sama, sediakan cara bayar yang mudah, dan bagikan laporan kas setiap bulan. Tunggakan satu bulan jauh lebih ringan diselesaikan daripada enam bulan.',
      ],
    ],
    ctaPanel: {
      judul: 'Mau Lihat Daftar Tunggakannya?',
      isi: 'Masuk dengan akun demo, lalu buka menu Tunggakan dan Laporan untuk melihat contohnya dari HP atau laptop.',
    },
    related: [
      '/contoh-kartu-iuran-rt',
      '/iuran-rt-wajib-atau-pungli',
      '/aplikasi-kas-rt-tanpa-warga-pakai-aplikasi',
      '/contoh-pesan-tagih-iuran-rt-wa',
      '/aplikasi-pengingat-tagihan-iuran-otomatis',
      '/tugas-bendahara-rt',
      '/aplikasi-iuran-bulanan-warga',
      '/contoh-laporan-pertanggungjawaban-bendahara-rt',
      '/aplikasi-ipl-perumahan',
    ],
  },
  {
    path: '/tugas-bendahara-rt',
    group: 'Panduan',
    type: 'article',
    title: 'Tugas Bendahara RT dan Contoh Pembukuan Kasnya',
    shortTitle: 'Tugas Bendahara RT',
    description:
      'Apa saja tugas bendahara RT? Simak rincian tugas harian sampai tahunan, contoh pembukuan kas RT sederhana, dan panduan minggu pertama untuk bendahara baru.',
    datePublished: '2026-12-23',
    dateModified: '2026-12-29',
    changefreq: 'weekly',
    priority: '0.9',
    eyebrow: 'Tugas Bendahara RT',
    tldr:
      'Tugas bendahara RT adalah menerima dan menyimpan uang RT, mencatat setiap pemasukan dan pengeluaran, menyimpan buktinya, memantau iuran, dan melaporkannya ke warga secara berkala. Pembukuan paling sederhana cukup memakai lima kolom: tanggal, uraian, masuk, keluar, dan saldo. Contohnya ada di halaman ini.',
    sections: [
      {
        heading: 'Tugas Utama Bendahara RT',
        daftarFitur: true,
        bullets: [
          'Menerima uang: iuran warga, donasi, dan pemasukan lain, disertai tanda terima atau bukti transfer.',
          'Menyimpan uang: di kas tunai secukupnya, sisanya di rekening yang disepakati pengurus.',
          'Membayar pengeluaran: sesuai persetujuan, lalu menyimpan notanya.',
          'Mencatat: semua uang masuk dan keluar pada hari yang sama, sekecil apa pun.',
          'Memantau iuran: siapa yang sudah membayar, siapa yang belum, dan untuk bulan apa.',
          'Melapor: laporan kas berkala untuk warga dan pertanggungjawaban di akhir tahun atau akhir masa jabatan.',
        ],
      },
      {
        heading: 'Pembagian Tugas dengan Ketua RT',
        paragraphs: [
          'Bendahara memegang dan mencatat uang, sedangkan keputusan memakai uang sebaiknya tidak dipegang bendahara sendirian. Biasanya ketua RT atau rapat pengurus yang menyetujui, lalu bendahara membayar dan mencatat.',
          'Pemisahan ini melindungi bendahara. Kalau ada pertanyaan soal pengeluaran, jelas siapa yang menyetujui dan mana buktinya. Sepakati juga batas belanja kecil yang boleh dibayar langsung tanpa menunggu persetujuan.',
        ],
      },
      {
        heading: 'Yang Dikerjakan Bendahara Baru di Minggu Pertama',
        steps: [
          'Lakukan serah terima tertulis dan hitung uangnya bersama bendahara lama.',
          'Catat saldo awal, dipisah antara kas tunai, rekening, dan dana khusus.',
          'Minta daftar warga, besaran iuran, dan tunggakan terakhir.',
          'Tanyakan pengeluaran rutin, misalnya honor keamanan dan sampah, beserta tanggal bayarnya.',
          'Tentukan tempat mencatat: buku, Excel, atau aplikasi. Pilih satu saja supaya tidak ada dua versi.',
          'Umumkan ke warga cara membayar iuran dan kapan laporan akan dibagikan.',
        ],
      },
      {
        heading: 'Aturan Sederhana supaya Pembukuan Tidak Selisih',
        bullets: [
          'Pisahkan uang RT dari uang pribadi, termasuk rekeningnya kalau memungkinkan.',
          'Jangan memakai uang iuran untuk belanja sebelum pemasukannya dicatat.',
          'Pisahkan dana arisan dan tabungan warga dari kas RT.',
          'Cocokkan catatan dengan uang tunai dan rekening minimal sebulan sekali.',
          'Kalau salah catat, perbaiki dan beri keterangan. Jangan menutup selisih dengan angka karangan.',
        ],
      },
      {
        heading: 'Mengerjakan Tugas Bendahara di DANAWARGA',
        paragraphs: [
          'DANAWARGA adalah aplikasi pencatatan gratis untuk pengurus RT dan komunitas. Saldo dihitung dari transaksi, jadi bendahara cukup mencatat uang masuk dan keluar.',
        ],
        bullets: [
          'Pemasukan dan pengeluaran dicatat dari HP, lengkap dengan foto nota.',
          'Uang bisa dipisah ke beberapa kas, misalnya Kas RT, Keamanan, dan Dana Sosial.',
          'Iuran yang belum dibayar langsung terlihat di menu Tunggakan.',
          'Laporan kas dapat diunduh sebagai PDF, lalu dibagikan ke grup warga.',
          'Uangnya tetap di kas atau rekening RT. Aplikasi hanya mencatat, tidak menyimpan uang.',
        ],
      },
    ],
    comparisonTable: {
      caption: 'Contoh Pembukuan Kas RT Sederhana (Ilustrasi)',
      polos: true,
      headers: ['Tanggal', 'Uraian', 'Masuk', 'Keluar', 'Saldo'],
      rows: [
        ['1 Des', 'Saldo awal', '', '', 'Rp2.000.000'],
        ['3 Des', 'Iuran Desember, 18 rumah', 'Rp900.000', '', 'Rp2.900.000'],
        ['5 Des', 'Honor petugas kebersihan', '', 'Rp500.000', 'Rp2.400.000'],
        ['10 Des', 'Iuran Desember, 12 rumah', 'Rp600.000', '', 'Rp3.000.000'],
        ['14 Des', 'Beli 3 lampu jalan', '', 'Rp135.000', 'Rp2.865.000'],
        ['28 Des', 'Santunan warga sakit', '', 'Rp200.000', 'Rp2.665.000'],
      ],
    },
    faqs: [
      [
        'Apakah bendahara RT harus paham akuntansi?',
        'Tidak. Pembukuan RT cukup mencatat uang masuk, uang keluar, dan saldo. Yang lebih penting adalah teliti, mencatat tepat waktu, dan menyimpan bukti.',
      ],
      [
        'Apakah bendahara RT mendapat gaji?',
        'Umumnya bersifat sukarela. Beberapa lingkungan memberi uang lelah atau pengganti transportasi berdasarkan kesepakatan warga.',
      ],
      [
        'Berapa lama nota dan bukti transaksi perlu disimpan?',
        'Paling sedikit sampai laporan pertanggungjawaban periode itu diterima warga. Lebih aman disimpan beberapa tahun, minimal dalam bentuk foto.',
      ],
      [
        'Bolehkah ketua RT merangkap bendahara?',
        'Sebaiknya dipisah, supaya orang yang menyetujui pengeluaran berbeda dengan yang memegang uang. Kalau terpaksa merangkap, minta satu pengurus lain memeriksa catatannya setiap bulan.',
      ],
      [
        'Apa yang harus dicatat kalau iuran dibayar untuk beberapa bulan sekaligus?',
        'Catat tanggal uang diterima dan bulan iuran yang dibayar. Uangnya masuk kas di tanggal diterima, sedangkan status lunasnya mengikuti bulan yang dibayar.',
      ],
    ],
    ctaPanel: {
      judul: 'Baru Ditunjuk Jadi Bendahara RT?',
      isi: 'Coba dulu dengan akun demo. Datanya hanya contoh, jadi bebas dipakai belajar mencatat iuran dan pengeluaran.',
    },
    related: [
      '/administrasi-rt',
      '/surat',
      '/cara-mencocokkan-kas-tunai-dan-bank',
      '/mengelola-simpan-pinjam-warga-rt',
      '/contoh-kartu-iuran-rt',
      '/aplikasi-kas-rt-tanpa-warga-pakai-aplikasi',
      '/cara-pindah-catatan-manual-ke-digital',
      '/contoh-berita-acara-serah-terima-bendahara-rt',
      '/contoh-laporan-pertanggungjawaban-bendahara-rt',
      '/cara-mengatasi-warga-menunggak-iuran-rt',
      '/contoh-laporan-kas-rt-bulanan',
      '/aplikasi-bendahara-rt-rw-terlengkap',
      '/buku-kas-rt-excel',
    ],
  },
  {
    path: '/cara-mencocokkan-kas-tunai-dan-bank',
    group: 'Panduan',
    type: 'article',
    title: 'Cara Mencocokkan Kas Tunai dan Saldo Bank Bendahara',
    shortTitle: 'Mencocokkan Kas Tunai & Bank',
    description:
      'Uang kas tidak sama dengan catatan? Ini cara bendahara mencocokkan kas tunai dan saldo bank, mencari penyebab selisih, dan mencatat biaya admin bank.',
    datePublished: '2026-12-29',
    dateModified: '2026-12-29',
    changefreq: 'weekly',
    priority: '0.8',
    eyebrow: 'Kas & Bank',
    tldr:
      'Hitung uang tunai di tangan, lihat saldo rekening, lalu jumlahkan. Hasilnya dibandingkan dengan saldo kas di catatan setelah dikurangi uang yang sedang dipinjam anggota. Kalau berbeda, biasanya ada biaya bank, bunga, atau transaksi yang belum dicatat. Di DANAWARGA, posisi uang tunai dan bank bisa dipantau lewat fitur Kas & Bank.',
    sections: [
      {
        heading: 'Kenapa Uang Kas Tidak Sama dengan Catatan?',
        paragraphs: [
          'Uang kas komunitas jarang berada di satu tempat. Sebagian dipegang bendahara, sebagian di rekening, dan kadang ada yang sedang dipinjam anggota. Karena itu saldo di buku tidak akan sama dengan uang tunai di kas saja atau isi rekening saja.',
          'Kalau semua tempat sudah dijumlahkan dan masih berbeda, penyebabnya biasanya salah satu dari ini:',
        ],
        bullets: [
          'Biaya administrasi bulanan, biaya transfer, atau pajak bunga yang dipotong bank.',
          'Bunga bank yang masuk ke rekening tetapi belum dicatat.',
          'Belanja kecil yang lupa ditulis karena notanya terselip.',
          'Iuran yang sudah diterima tetapi belum dicatat, atau tercatat dua kali.',
          'Bendahara menalangi belanja dengan uang pribadi dan belum diganti.',
        ],
      },
      {
        heading: 'Rumus Mencocokkan Kas Tunai dan Bank',
        paragraphs: [
          'Uang tunai + saldo rekening = saldo kas tercatat − uang yang sedang dipinjam anggota.',
          'Contohnya, catatan kas RT menunjukkan Rp12.500.000 dan ada pinjaman anggota yang belum kembali sebesar Rp4.000.000.',
        ],
        tabel: {
          caption: 'Contoh mencocokkan kas (nominal hanya contoh)',
          headers: ['Yang dihitung', 'Jumlah'],
          polos: true,
          rows: [
            ['Saldo kas tercatat', 'Rp12.500.000'],
            ['Sedang dipinjam anggota', 'Rp4.000.000'],
            ['Uang yang seharusnya ada', 'Rp8.500.000'],
            ['Uang tunai di bendahara', 'Rp1.200.000'],
            ['Saldo rekening', 'Rp7.285.000'],
            ['Uang yang benar-benar ada', 'Rp8.485.000'],
            ['Selisih (kurang)', 'Rp15.000'],
          ],
        },
        catatan: 'Pada tabel ini uangnya kurang Rp15.000. Setelah mutasi rekening diperiksa, itu ternyata biaya administrasi bank. Begitu dicatat sebagai pengeluaran, catatan dan uangnya kembali cocok.',
      },
      {
        heading: 'Langkah Mencocokkan Kas Setiap Bulan',
        steps: [
          'Catat dulu semua transaksi yang belum masuk buku atau aplikasi.',
          'Hitung uang tunai per pecahan. Kalau bisa, ditemani satu pengurus lain.',
          'Buka mutasi rekening pada hari yang sama, lalu catat saldonya.',
          'Jumlahkan tunai dan rekening, lalu bandingkan dengan uang yang seharusnya ada.',
          'Kalau ada selisih, periksa mutasi dan nota satu per satu dari tanggal pencocokan terakhir.',
          'Catat penyebabnya sebagai pengeluaran atau pemasukan. Jangan mengubah saldo supaya terlihat cocok.',
          'Kalau penyebabnya belum ketemu, tulis selisihnya apa adanya dan sampaikan kepada pengurus lain.',
        ],
      },
      {
        heading: 'Tarik Tunai dari Bank Bukan Pengeluaran',
        paragraphs: [
          'Ini kekeliruan yang sering terjadi. Saat bendahara menarik Rp1.000.000 dari rekening, uang kasnya tidak berkurang. Uangnya hanya pindah dari bank ke tangan bendahara. Pengeluaran baru terjadi ketika uang itu dibelanjakan.',
        ],
        tabel: {
          caption: 'Contoh pergerakan uang (dalam ribu rupiah)',
          ringkas: true,
          headers: ['Kejadian', 'Tunai', 'Bank', 'Total'],
          polos: true,
          rows: [
            ['Awal', '500', '8.000', '8.500'],
            ['Iuran tunai 300', '800', '8.000', '8.800'],
            ['Iuran transfer 700', '800', '8.700', '9.500'],
            ['Tarik 1.000', '1.800', '7.700', '9.500'],
            ['Belanja tunai 750', '1.050', '7.700', '8.750'],
          ],
        },
        catatan: 'Perhatikan baris Tarik 1.000 pada tabel ini: tunai bertambah, bank berkurang, dan totalnya tetap.',
      },
      {
        heading: 'Fitur Kas & Bank di DANAWARGA',
        paragraphs: [
          'Kas & Bank menampilkan berapa uang yang tunai di bendahara dan berapa yang di rekening, langsung di Dashboard. Fitur ini hanya terlihat oleh admin dan bendahara, dan mati sampai dinyalakan sendiri.',
        ],
        daftarFitur: true,
        bullets: [
          'Isi awal: tulis uang tunai dan saldo rekening saat ini. Setelah itu angkanya mengikuti transaksi yang dicatat.',
          'Sumber uang jelas: saat mencatat uang, pengurus wajib memilih tunai atau transfer. Laporan transfer warga yang disetujui masuk ke bank.',
          'Pindah uang: catat tarik tunai atau setor ke bank tanpa mengubah saldo kas.',
          'Tidak bisa melebihi catatan: pengeluaran tunai Rp750.000 ditolak kalau tunai yang tercatat hanya Rp500.000.',
          'Cocokkan: isi hasil hitungan, lalu selisihnya langsung terlihat.',
          'Catat selisih: pilih biaya bank, bunga bank, atau transaksi yang belum dicatat, lalu pilih kasnya.',
        ],
      },
      {
        heading: 'Cara Memakai Kas & Bank',
        steps: [
          'Masuk sebagai admin, buka Setting, nyalakan Kas & Bank, lalu simpan.',
          'Buka Dashboard dan ketuk Isi tunai dan bank.',
          'Catat uang masuk dan keluar seperti biasa sambil memilih tunai atau transfer.',
          'Setiap menarik atau menyetor uang, ketuk Kelola di kartu Kas & Bank, lalu Pindah uang.',
          'Sebulan sekali, ketuk Kelola, lalu Cocokkan, dan isi hasil hitungan terbaru.',
        ],
        catatan: 'DANAWARGA tidak terhubung ke rekening bank. Saldo rekening diisi sendiri oleh bendahara saat mencocokkan.',
      },
      {
        heading: 'Kebiasaan yang Mencegah Selisih',
        bullets: [
          'Catat uang pada hari yang sama, termasuk belanja kecil.',
          'Pisahkan uang kas dari uang pribadi.',
          'Pegang uang tunai secukupnya, sisanya simpan di rekening yang disepakati.',
          'Foto nota sebelum disimpan.',
          'Cocokkan sebelum laporan bulanan dibagikan dan sebelum bendahara berganti.',
        ],
      },
    ],
    faqs: [
      [
        'Kenapa saldo rekening berbeda dengan saldo buku kas?',
        'Karena sebagian uang kas mungkin masih tunai atau sedang dipinjam. Jumlahkan dulu semuanya. Kalau masih berbeda, periksa biaya administrasi bank, bunga, dan transaksi yang belum dicatat.',
      ],
      [
        'Biaya administrasi bank dicatat sebagai apa?',
        'Sebagai pengeluaran kas. Tulis keterangannya, misalnya biaya administrasi bank Desember, dan ambil dari kas yang disepakati pengurus.',
      ],
      [
        'Apakah tarik tunai dari rekening termasuk pengeluaran?',
        'Tidak. Uangnya hanya pindah tempat. Yang dicatat sebagai pengeluaran adalah belanjanya, dan biaya tarik tunai kalau ada.',
      ],
      [
        'Seberapa sering kas perlu dicocokkan?',
        'Minimal sebulan sekali, sebelum laporan dibagikan. Kalau transaksinya banyak, misalnya saat ada acara besar, cocokkan setiap minggu.',
      ],
      [
        'Bagaimana kalau selisihnya tidak ketemu?',
        'Tulis jumlah selisihnya dan sampaikan kepada pengurus. Jangan menambah transaksi karangan supaya cocok. Selisih yang ditulis apa adanya lebih mudah ditelusuri di kemudian hari.',
      ],
      [
        'Apakah fitur Kas & Bank mengubah saldo kas?',
        'Tidak. Mengisi angka awal, memindahkan uang, dan mencocokkan tidak mengubah saldo kas. Saldo baru berubah kalau bendahara mencatat selisihnya sebagai pengeluaran atau pemasukan.',
      ],
    ],
    ctaPanel: {
      judul: 'Ingin Tahu Uang Kas Ada di Mana?',
      isi: 'DANAWARGA gratis untuk RT/RW, masjid, kelas, dan komunitas lain. Coba dulu dengan akun demo yang isinya hanya data contoh.',
    },
    related: [
      '/tugas-bendahara-rt',
      '/contoh-laporan-kas-rt-bulanan',
      '/contoh-laporan-pertanggungjawaban-bendahara-rt',
      '/contoh-berita-acara-serah-terima-bendahara-rt',
      '/buku-kas-rt-excel',
      '/mengelola-simpan-pinjam-warga-rt',
    ],
  },
  {
    path: '/aplikasi-kas-pkk-dasawisma',
    group: 'Komunitas',
    type: 'article',
    title: 'Aplikasi Kas PKK dan Dasawisma Gratis dari HP',
    shortTitle: 'Aplikasi Kas PKK & Dasawisma',
    description:
      'Aplikasi kas PKK dan dasawisma gratis: catat iuran anggota, setoran tiap dasawisma, arisan, tabungan, dan laporan PDF langsung dari HP.',
    datePublished: '2026-12-23',
    dateModified: '2026-12-29',
    changefreq: 'weekly',
    priority: '0.9',
    eyebrow: 'Kas PKK & Dasawisma',
    tldr:
      'DANAWARGA bisa dipakai gratis untuk mencatat kas PKK dan dasawisma. Setiap dasawisma punya koordinator yang mengumpulkan iuran anggotanya, lalu menyetorkannya ke bendahara lewat aplikasi. Arisan, tabungan, dan kas PKK dicatat terpisah, sehingga uang anggota tidak tercampur dengan uang kegiatan.',
    sections: [
      {
        heading: 'Kenapa Uang PKK Mudah Tercampur?',
        paragraphs: [
          'Dalam satu pertemuan PKK, bendahara bisa menerima iuran wajib, setoran arisan, tabungan, dan titipan dari anggota yang tidak hadir. Kalau semuanya masuk satu amplop dan satu buku, sulit memastikan mana uang kas dan mana uang milik anggota.',
          'Dasawisma menambah satu lapis lagi. Setiap kelompok kecil mengumpulkan iurannya sendiri, lalu menyerahkannya ke bendahara. Tanpa catatan serah terima, jumlah yang dikumpulkan dan yang diterima mudah berbeda.',
        ],
      },
      {
        heading: 'Yang Bisa Dicatat untuk PKK dan Dasawisma',
        daftarFitur: true,
        bullets: [
          'Iuran anggota: buat beberapa jenis iuran, misalnya iuran wajib dan dana sosial, lalu lihat siapa yang belum membayar.',
          'Setoran dasawisma: koordinator mencatat iuran kelompoknya, kemudian menyetorkannya ke bendahara.',
          'Arisan: atur peserta, pantau setoran, kocok pemenang, dan catat pencairannya.',
          'Tabungan: setoran dan penarikan setiap anggota tercatat di buku tabungannya sendiri.',
          'Pengeluaran kegiatan: konsumsi, lomba, atau kunjungan sosial, lengkap dengan foto nota.',
          'Laporan: unduh PDF kas untuk dibacakan di pertemuan berikutnya.',
        ],
      },
      {
        heading: 'Cara Kerja Setoran dari Dasawisma ke Bendahara',
        steps: [
          'Admin menunjuk satu koordinator untuk setiap dasawisma dan mengelompokkan anggotanya.',
          'Koordinator mencatat iuran yang diterima dari anggotanya. Uang ini masuk kas dasawisma dulu, belum menambah saldo kas utama.',
          'Setelah terkumpul, koordinator mengirim setoran ke bendahara lewat aplikasi dan menyerahkan uangnya.',
          'Bendahara mencocokkan uang dengan rinciannya, lalu menerima atau menolak setoran itu.',
          'Begitu diterima, saldo kas bertambah dan iuran anggota tercatat lunas.',
        ],
      },
      {
        heading: 'Cara Mulai Memakainya untuk PKK',
        steps: [
          'Daftarkan komunitas baru, misalnya "PKK RT 05". Kalau RT sudah memakai DANAWARGA, PKK boleh dibuat terpisah supaya kasnya tidak bercampur.',
          'Ubah sebutan "Warga" menjadi "Anggota" dan "Koordinator" menjadi "Ketua Dasawisma" di Setting.',
          'Isi saldo awal sesuai buku kas terakhir.',
          'Undang anggota lewat tautan WhatsApp, impor dari Excel, atau isi manual untuk yang tidak memakai HP.',
          'Buat jenis iuran, lalu buka arisan kalau ada.',
        ],
      },
      {
        heading: 'Yang Perlu Diketahui Sebelum Memakai',
        bullets: [
          'DANAWARGA mencatat keuangan dan data anggota. Buku administrasi PKK lain yang diminta kelurahan atau desa tetap diisi seperti biasa.',
          'Uang tidak disimpan di aplikasi. Kas tetap dipegang bendahara atau disimpan di rekening kelompok.',
          'Anggota yang tidak memakai HP tetap bisa dicatat oleh bendahara atau koordinatornya.',
          'Laporan kas, arisan, dan simpan pinjam diunduh terpisah, tidak digabung dalam satu berkas.',
        ],
      },
    ],
    comparisonTable: {
      caption: 'Contoh Memisahkan Uang PKK dalam Satu Pertemuan (Ilustrasi)',
      polos: true,
      headers: ['Pos', 'Diterima', 'Milik Siapa', 'Dicatat di'],
      rows: [
        ['Iuran wajib, 30 anggota x Rp5.000', 'Rp150.000', 'Kas PKK', 'Iuran'],
        ['Dana sosial, 30 anggota x Rp2.000', 'Rp60.000', 'Kas sosial', 'Iuran, kas terpisah'],
        ['Arisan, 30 anggota x Rp20.000', 'Rp600.000', 'Pemenang arisan', 'Arisan'],
        ['Tabungan 12 anggota', 'Rp480.000', 'Anggota yang menabung', 'Simpan Pinjam'],
      ],
    },
    faqs: [
      [
        'Apakah aplikasi kas PKK ini benar-benar gratis?',
        'Ya. DANAWARGA adalah proyek sosial yang gratis untuk PKK, dasawisma, RT/RW, dan komunitas lain, tanpa batas jumlah anggota atau transaksi.',
      ],
      [
        'Apakah satu orang bisa ikut PKK dan RT sekaligus?',
        'Bisa. Satu akun dapat bergabung ke beberapa komunitas, dan data keuangannya tetap terpisah.',
      ],
      [
        'Apakah PKK harus memakai simpan pinjam?',
        'Tidak. Kalau PKK hanya punya iuran dan arisan, fitur simpan pinjam bisa dimatikan. Kalau hanya ingin tabungan tanpa pinjaman, itu juga bisa diatur.',
      ],
      [
        'Siapa yang bisa melihat kas dasawisma?',
        'Koordinator melihat catatan kelompoknya. Admin dan bendahara memeriksa setoran yang dikirim, lalu menerima atau menolaknya.',
      ],
      [
        'Apakah aplikasi ini resmi dari Tim Penggerak PKK?',
        'Bukan. DANAWARGA dikembangkan secara mandiri sebagai alat bantu pencatatan keuangan, bukan aplikasi resmi PKK atau pemerintah.',
      ],
    ],
    ctaPanel: {
      judul: 'Mau Coba untuk PKK di Lingkungan Anda?',
      isi: 'Masuk dengan akun demo untuk melihat iuran, arisan, dan laporannya. Bisa dibuka dari HP Android, iPhone, maupun laptop.',
    },
    related: [
      '/panduan/arisan-pkk',
      '/aplikasi-rt-gratis-proyek-sosial',
      '/aplikasi-kas-paguyuban-gratis',
      '/aplikasi-iuran-anggota',
      '/aplikasi-arisan-gratis',
      '/aplikasi-kocok-arisan-online',
      '/iuran-jimpitan-rt-digital',
      '/contoh-perhitungan-bunga-simpan-pinjam-rt',
      '/aplikasi-simpan-pinjam-warga',
      '/tugas-bendahara-rt',
    ],
  },
  {
    path: '/contoh-perhitungan-bunga-simpan-pinjam-rt',
    group: 'Panduan',
    type: 'article',
    title: 'Contoh Perhitungan Bunga Simpan Pinjam RT',
    shortTitle: 'Perhitungan Bunga Simpan Pinjam RT',
    description:
      'Contoh perhitungan bunga simpan pinjam RT dengan cara flat dan menurun, lengkap dengan tabel angsuran, pembagian hasil, dan contoh aturan siap salin.',
    datePublished: '2026-12-23',
    dateModified: '2026-12-23',
    changefreq: 'weekly',
    priority: '0.9',
    eyebrow: 'Bunga Simpan Pinjam RT',
    tldr:
      'Ada dua cara yang umum dipakai. Bunga flat dihitung dari pinjaman awal: Rp1.200.000 dengan bunga 1% per bulan selama 6 bulan menghasilkan Rp12.000 per bulan, total Rp72.000. Bunga menurun dihitung dari sisa pinjaman, sehingga totalnya Rp42.000. Flat lebih mudah dicatat, sedangkan menurun lebih ringan bagi peminjam. Besarnya ditentukan lewat kesepakatan anggota.',
    sections: [
      {
        heading: 'Cara Menghitung Bunga Flat',
        paragraphs: [
          'Rumusnya: bunga per bulan = pinjaman awal x persen bunga. Jumlahnya sama setiap bulan sampai lunas.',
          'Contoh: warga meminjam Rp1.200.000 dengan bunga 1% per bulan, dicicil 6 kali.',
        ],
        bullets: [
          'Pokok per bulan: Rp1.200.000 : 6 = Rp200.000',
          'Bunga per bulan: Rp1.200.000 x 1% = Rp12.000',
          'Angsuran per bulan: Rp200.000 + Rp12.000 = Rp212.000',
          'Total bunga: Rp12.000 x 6 = Rp72.000',
          'Total yang dibayar: Rp1.272.000',
        ],
      },
      {
        heading: 'Cara Menghitung Bunga Menurun',
        paragraphs: [
          'Rumusnya: bunga per bulan = sisa pinjaman x persen bunga. Karena sisa pinjaman berkurang, bunganya ikut mengecil.',
          'Dengan pinjaman dan persen yang sama:',
        ],
        bullets: [
          'Bulan 1: Rp1.200.000 x 1% = Rp12.000, angsuran Rp212.000',
          'Bulan 2: Rp1.000.000 x 1% = Rp10.000, angsuran Rp210.000',
          'Bulan 3: Rp800.000 x 1% = Rp8.000, angsuran Rp208.000',
          'Begitu seterusnya sampai bulan 6: Rp200.000 x 1% = Rp2.000, angsuran Rp202.000',
          'Total bunga: Rp42.000, total yang dibayar Rp1.242.000',
        ],
      },
      {
        heading: 'Lebih Baik Flat atau Menurun?',
        daftarFitur: true,
        bullets: [
          'Flat: angsuran sama setiap bulan, mudah dihitung dan mudah dijelaskan. Kekurangannya, bunga tetap dihitung dari pinjaman awal walaupun sebagian sudah dikembalikan.',
          'Menurun: lebih ringan bagi peminjam dan mengikuti uang yang benar-benar masih dipinjam. Kekurangannya, angsuran berubah setiap bulan sehingga perlu dicatat lebih teliti.',
          'Perbandingan persennya: flat 1% per bulan untuk 6 bulan kira-kira setara dengan bunga menurun 1,7% per bulan. Jadi jangan membandingkan dua persen itu begitu saja.',
        ],
      },
      {
        heading: 'Contoh Membagi Hasil Bunga di Akhir Tahun',
        paragraphs: [
          'Misalnya bunga yang terkumpul setahun Rp1.200.000. Anggota sepakat membaginya: 40% untuk penabung, 40% untuk menambah modal, 10% untuk dana sosial, dan 10% untuk pengurus.',
          'Bagian penabung dibagi menurut besar tabungannya. Kalau total tabungan Rp12.000.000 dan Bu Sari menabung Rp1.000.000, bagiannya adalah Rp1.000.000 : Rp12.000.000 x Rp480.000 = Rp40.000.',
        ],
        bullets: [
          'Penabung 40%: Rp480.000',
          'Tambahan modal 40%: Rp480.000',
          'Dana sosial 10%: Rp120.000',
          'Pengurus 10%: Rp120.000',
        ],
      },
      {
        heading: 'Contoh Aturan Simpan Pinjam Siap Salin',
        paragraphs: ['Ubah angkanya sesuai hasil musyawarah di lingkungan Anda.'],
        quoteBoxes: [
          {
            title: 'Aturan Simpan Pinjam Warga',
            tombol: 'Salin Aturan',
            text: `ATURAN SIMPAN PINJAM WARGA RT [05]

1. Peminjam adalah warga RT [05] yang sudah menjadi anggota minimal [3] bulan.
2. Pinjaman paling banyak Rp[2.000.000] dan dicicil paling lama [10] bulan.
3. Bunga [1]% per bulan, dihitung dari [pinjaman awal / sisa pinjaman].
4. Angsuran dibayar paling lambat tanggal [10] setiap bulan.
5. Pinjaman baru dapat diajukan setelah pinjaman lama lunas.
6. Kalau dilunasi lebih cepat, bunga [tetap dibayar penuh / dihitung sampai bulan pelunasan].
7. Kalau peminjam mengalami kesulitan, jadwalnya dibicarakan dengan pengurus sebelum jatuh tempo.
8. Hasil bunga dibagi setiap akhir tahun: penabung [40]%, modal [40]%, dana sosial [10]%, pengurus [10]%.
9. Perubahan aturan diputuskan dalam musyawarah anggota.

Disepakati di [tempat], tanggal [tanggal].`,
          },
        ],
      },
      {
        heading: 'Menghitung Bunga Otomatis di DANAWARGA',
        paragraphs: ['DANAWARGA memakai cara flat. Pengurus mengisi persennya sesuai kesepakatan, lalu aplikasi menghitung setiap pinjaman baru.'],
        steps: [
          'Masuk sebagai admin, buka Setting, lalu cari aturan pinjaman.',
          'Nyalakan bunga pinjaman dan isi persen per bulan.',
          'Saat warga mengajukan pinjaman, bunga per bulan dan totalnya langsung terlihat sebelum dikirim.',
          'Setiap angsuran dicatat, pokok dan bunganya dipisahkan. Bunga masuk ke kas Pendapatan Bunga.',
          'Warga melihat sisa pokok dan bunganya sendiri di Kartu Pinjaman.',
        ],
      },
      {
        heading: 'Yang Perlu Diketahui Sebelum Memakai',
        bullets: [
          'Bunga mati sejak awal. Tanpa dinyalakan, pinjaman tercatat tanpa bunga.',
          'Yang tersedia hanya bunga flat. Untuk bunga menurun, hitungannya masih perlu dibuat sendiri.',
          'Bunga per bulan dibulatkan ke atas ke kelipatan Rp100, dan tetap dibayar penuh walaupun pinjaman dilunasi lebih cepat.',
          'Mengubah persen hanya berlaku untuk pinjaman baru. Pinjaman yang sudah ada tetap memakai kesepakatan lamanya.',
          'DANAWARGA bukan aplikasi pinjol. Uang, persetujuan, dan aturannya dipegang pengurus dan anggota komunitas.',
        ],
      },
    ],
    comparisonTable: {
      caption: 'Pinjaman Rp1.200.000, Bunga 1% per Bulan, 6 Kali Angsuran',
      polos: true,
      headers: ['Bulan', 'Pokok', 'Bunga Flat', 'Bunga Menurun', 'Sisa Pinjaman'],
      rows: [
        ['1', 'Rp200.000', 'Rp12.000', 'Rp12.000', 'Rp1.000.000'],
        ['2', 'Rp200.000', 'Rp12.000', 'Rp10.000', 'Rp800.000'],
        ['3', 'Rp200.000', 'Rp12.000', 'Rp8.000', 'Rp600.000'],
        ['4', 'Rp200.000', 'Rp12.000', 'Rp6.000', 'Rp400.000'],
        ['5', 'Rp200.000', 'Rp12.000', 'Rp4.000', 'Rp200.000'],
        ['6', 'Rp200.000', 'Rp12.000', 'Rp2.000', 'Rp0'],
        ['Total', 'Rp1.200.000', 'Rp72.000', 'Rp42.000', ''],
      ],
    },
    faqs: [
      [
        'Berapa bunga simpan pinjam RT yang wajar?',
        'Tidak ada angka yang berlaku untuk semua RT. Tentukan lewat musyawarah dengan melihat tujuannya: cukup untuk menjaga modal dan memberi hasil bagi penabung, tetapi tidak memberatkan peminjam.',
      ],
      [
        'Apakah simpan pinjam RT boleh tanpa bunga?',
        'Boleh. Banyak kelompok memilih tanpa bunga, termasuk karena pertimbangan agama. Biaya pencatatan bisa ditutup dari kas atau infak sukarela, sesuai kesepakatan anggota.',
      ],
      [
        'Apa bedanya bunga dengan biaya admin?',
        'Bunga dihitung per bulan selama masa pinjaman. Biaya admin dipungut satu kali per pinjaman. Di DANAWARGA keduanya diatur terpisah dan bisa dimatikan.',
      ],
      [
        'Bagaimana kalau angsuran terlambat?',
        'Ikuti aturan yang sudah disepakati. Tanyakan dulu kendalanya, lalu atur ulang jadwal kalau perlu. Hindari menambah denda yang tidak pernah disepakati di awal.',
      ],
      [
        'Apakah simpan pinjam RT perlu izin?',
        'Halaman ini hanya membahas kelompok kecil yang uangnya dari dan untuk anggotanya sendiri. Kalau kegiatannya membesar atau melayani orang di luar anggota, tanyakan ke dinas koperasi setempat mengenai bentuk badan usaha yang sesuai.',
      ],
    ],
    ctaPanel: {
      judul: 'Mau Lihat Kartu Pinjamannya?',
      isi: 'Masuk dengan akun demo, lalu buka menu SIMPIN (Simpan Pinjam) untuk melihat contoh pinjaman, angsuran, dan buku tabungan.',
    },
    related: [
      '/mengelola-simpan-pinjam-warga-rt',
      '/aplikasi-simpan-pinjam-warga',
      '/aplikasi-koperasi-simpan-pinjam-gratis',
      '/danawarga-bukan-aplikasi-pinjol',
      '/aplikasi-kas-pkk-dasawisma',
      '/tugas-bendahara-rt',
      '/contoh-laporan-pertanggungjawaban-bendahara-rt',
    ],
  },
  {
    path: '/cara-pindah-catatan-manual-ke-digital',
    group: 'Panduan',
    type: 'article',
    title: 'Cara Pindah dari Catatan Manual ke Aplikasi Kas Digital',
    shortTitle: 'Pindah dari Catatan Manual ke Digital',
    description:
      'Cara pindah dari buku kas manual ke aplikasi digital: masukkan data warga lewat Excel atau manual, lalu catat saldo akhir buku sebagai Saldo Awal.',
    datePublished: '2026-12-23',
    dateModified: '2027-01-01',
    changefreq: 'weekly',
    priority: '0.9',
    eyebrow: 'Pindah ke Digital',
    tldr:
      'Catatan lama tidak perlu disalin semuanya. Tutup buku di satu tanggal, masukkan daftar warga lewat impor Excel atau isi manual, lalu catat saldo akhir di buku sebagai Saldo Awal di aplikasi. Mulai hari berikutnya, semua transaksi dicatat di DANAWARGA. Buku lama cukup disimpan sebagai arsip.',
    sections: [
      {
        heading: 'Intinya Hanya Dua Hal',
        daftarFitur: true,
        bullets: [
          'Data warga: dimasukkan sekaligus lewat impor Excel, atau diketik satu per satu kalau jumlahnya sedikit.',
          'Uang kas: saldo akhir di buku lama menjadi Saldo Awal di aplikasi. Transaksi bulan-bulan sebelumnya tidak perlu diketik ulang.',
        ],
      },
      {
        heading: 'Langkah Pindah dari Buku ke Aplikasi',
        steps: [
          'Tentukan tanggal tutup buku, misalnya 31 Desember. Transaksi sampai tanggal itu tetap di buku lama.',
          'Hitung uang tunai dan cek saldo rekening, lalu cocokkan dengan saldo akhir di buku. Selesaikan dulu kalau ada selisih.',
          'Daftarkan komunitas di DANAWARGA, lalu buat jenis iuran dan kas yang dipakai.',
          'Atur bulan mulai ditagih, misalnya Januari, supaya bulan sebelumnya tidak muncul sebagai tunggakan.',
          'Masukkan daftar warga lewat impor Excel atau isi manual.',
          'Buka input transaksi admin, pilih Saldo Awal, lalu isi saldo akhir setiap kas sesuai buku.',
          'Cocokkan total saldo di aplikasi dengan uang yang ada. Kalau sudah sama, mulai catat transaksi baru.',
        ],
      },
      {
        heading: 'Cara 1: Impor Daftar Warga dari Excel',
        paragraphs: ['Cocok kalau warganya banyak atau datanya sudah ada di Excel.'],
        steps: [
          'Buka menu Warga sebagai admin, ketuk titik tiga, pilih Import / Export, lalu unduh templatenya.',
          'Isi templatenya di Excel. Kolom nama dan username wajib diisi. Nomor HP, alamat, tanggal lahir, dan koordinator boleh menyusul.',
          'Hapus baris contohnya, lalu simpan seperti biasa.',
          'Unggah file Excel itu, periksa daftar yang tampil, lalu simpan. Tunggu sampai muncul keterangan bahwa semuanya sudah tersimpan.',
        ],
        catatan:
          'Impor ini khusus daftar warga. Transaksi lama di Excel tidak ikut masuk, karena yang dibawa cukup saldo akhirnya.',
      },
      {
        heading: 'Cara 2: Isi Manual',
        paragraphs: [
          'Cocok untuk RT kecil atau catatan yang masih di buku tulis. Tambahkan warga satu per satu dari menu Warga, atau bagikan tautan undangan supaya warga mengisi datanya sendiri dan pengurus tinggal menyetujui.',
          'Warga yang tidak memakai HP tetap bisa dimasukkan. Iurannya nanti dicatat oleh pengurus atau koordinator.',
        ],
      },
      {
        heading: 'Mencatat Saldo Akhir sebagai Saldo Awal',
        paragraphs: [
          'Saldo Awal diisi satu kali untuk setiap kas. Kalau di buku lama uangnya sudah dipisah, misalnya kas RT, keamanan, dan sosial, isi masing-masing sesuai saldo terakhirnya. Kalau hanya ada satu saldo, isi di satu kas saja.',
          'Contoh pada tabel di bawah: total ketiga kas Rp5.150.000. Jumlah itu harus sama dengan uang yang benar-benar ada, yaitu Rp650.000 tunai dan Rp4.500.000 di rekening.',
        ],
      },
      {
        heading: 'Hal yang Perlu Dihindari',
        daftarFitur: true,
        bullets: [
          'Mengetik ulang iuran lama setelah Saldo Awal diisi: uangnya sudah termasuk dalam saldo, jadi akan terhitung dua kali.',
          'Mengisi Saldo Awal berulang: kalau angkanya belum terlihat, muat ulang dan cek riwayat transaksi dulu.',
          'Mencampur uang anggota dengan kas RT: dana arisan dan tabungan warga dihitung terpisah.',
          'Mengisi tabungan dua kali: kalau tabungan lama dicatat per anggota, jangan isi lagi totalnya sebagai Saldo Awal Simpan Pinjam.',
          'Membuang buku lama: simpan sebagai arsip, karena masih berguna kalau ada pertanyaan soal bulan sebelumnya.',
        ],
      },
      {
        heading: 'Pengumuman untuk Warga Siap Salin',
        paragraphs: ['Ganti bagian dalam kurung siku sesuai kondisi di lingkungan Anda.'],
        quoteBoxes: [
          {
            title: 'Pemberitahuan Pindah ke Aplikasi',
            tombol: 'Salin Pengumuman',
            text: `Bapak/Ibu warga RT [05],

Mulai [1 Januari 2027], pencatatan iuran dan kas RT memakai aplikasi DANAWARGA. Catatan sampai [31 Desember 2026] tetap tersimpan di buku lama.

Saldo kas yang dipindahkan ke aplikasi: Rp[5.150.000], sesuai buku kas dan sudah dihitung bersama pengurus.

Cara membayar iuran tidak berubah. Bedanya, status iuran sekarang bisa dilihat dari HP masing-masing. Warga yang tidak memakai HP tetap dicatat oleh pengurus.

Kalau ada data yang belum sesuai, silakan hubungi [nama pengurus].

Terima kasih.
Pengurus RT [05]`,
          },
        ],
      },
    ],
    comparisonTable: {
      caption: 'Contoh Memindahkan Saldo Akhir Buku ke Saldo Awal (Ilustrasi)',
      polos: true,
      headers: ['Kas', 'Saldo Akhir di Buku, 31 Desember', 'Saldo Awal di Aplikasi'],
      rows: [
        ['Kas RT', 'Rp2.500.000', 'Rp2.500.000'],
        ['Keamanan', 'Rp1.750.000', 'Rp1.750.000'],
        ['Dana Sosial', 'Rp900.000', 'Rp900.000'],
        ['Total', 'Rp5.150.000', 'Rp5.150.000'],
      ],
    },
    faqs: [
      [
        'Apakah semua transaksi lama harus dimasukkan ke aplikasi?',
        'Tidak. Cukup saldo akhirnya. Rincian transaksi lama tetap bisa dilihat di buku atau file Excel yang disimpan sebagai arsip.',
      ],
      [
        'Apakah file Excel bisa langsung diimpor?',
        'Bisa, untuk daftar warga. Isi template yang disediakan, lalu unggah file Excel itu. Transaksi keuangan tidak diimpor, melainkan diwakili oleh Saldo Awal.',
      ],
      [
        'Bagaimana dengan tunggakan iuran sebelum pindah?',
        'Setelah nama warga masuk, isi iurannya sudah lunas sampai bulan apa. Untuk yang menunggak, pilih tunggakannya dimasukkan ke aplikasi atau tetap ditagih lewat buku lama. Saldo kas tidak berubah sampai tunggakannya dibayar.',
      ],
      [
        'Bagaimana dengan arisan atau pinjaman yang sedang berjalan?',
        'Bisa dipindah. Tabungan dan sisa pinjaman dicatat per nama warga. Arisan dipindah setelah kocokan terakhir selesai dan uangnya diserahkan, lalu peserta yang sudah dapat ditandai.',
      ],
      [
        'Kapan waktu terbaik untuk pindah?',
        'Awal bulan atau awal tahun, setelah laporan terakhir disampaikan ke warga. Pergantian bendahara juga waktu yang tepat, karena uangnya memang dihitung ulang.',
        { path: '/kapan-waktu-tepat-beralih-ke-danawarga', label: 'Baca kapan waktu yang tepat' },
      ],
    ],
    ctaPanel: {
      judul: 'Mau Coba Sebelum Pindah?',
      isi: 'Masuk dengan akun demo dan cobalah mencatat beberapa transaksi. Setelah terbiasa, baru daftarkan komunitas Anda.',
    },
    related: [
      '/kapan-waktu-tepat-beralih-ke-danawarga',
      '/aplikasi-kas-rt-tanpa-warga-pakai-aplikasi',
      '/panduan-migrasi-excel-ke-danawarga',
      '/aplikasi-kas-rt-vs-excel',
      '/tugas-bendahara-rt',
      '/contoh-berita-acara-serah-terima-bendahara-rt',
      '/buku-kas-rt-excel',
      '/aplikasi-data-warga-rt-digital',
    ],
  },
  {
    path: '/aplikasi-kas-rt-tanpa-warga-pakai-aplikasi',
    group: 'Panduan',
    type: 'article',
    title: 'Aplikasi Kas RT untuk Pengurus Saja, Warga Tak Perlu Pakai',
    shortTitle: 'Dipakai Pengurus Saja',
    description:
      'DANAWARGA bisa dipakai pengurus atau bendahara saja. Warga cukup didata, tidak perlu install atau login. Iuran, tunggakan, dan pinjaman tetap tercatat.',
    datePublished: '2026-12-23',
    dateModified: '2026-12-23',
    changefreq: 'weekly',
    priority: '0.9',
    eyebrow: 'Untuk Pengurus',
    tldr:
      'Bisa. Pengurus cukup memasukkan nama warga, lalu mencatat iuran, tabungan, pinjaman, arisan, dan kas dari HP sendiri. Warga tidak perlu memasang aplikasi atau login. Tunggakan dan sisa pinjaman setiap warga tetap terlihat, dan laporannya bisa dibagikan lewat WhatsApp atau dicetak.',
    sections: [
      {
        heading: 'Warga Tetap Terdaftar, tetapi Tidak Harus Memakai Aplikasi',
        paragraphs: [
          'Di banyak lingkungan, hanya bendahara yang siap memakai aplikasi. Ada warga yang sudah sepuh, HP-nya penuh, atau memang lebih nyaman membayar langsung. Kondisi seperti ini tidak menghalangi pencatatan digital.',
          'Nama warga tetap dimasukkan sebagai anggota supaya setiap pembayaran punya pemilik yang jelas. Bedanya, semua pencatatan dilakukan pengurus. Cara kerjanya seperti buku kas biasa, hanya hitungannya dikerjakan aplikasi.',
        ],
      },
      {
        heading: 'Yang Bisa Dikerjakan Pengurus Sendiri',
        daftarFitur: true,
        bullets: [
          'Iuran: catat pembayaran tunai atau transfer atas nama warga, bisa beberapa bulan sekaligus.',
          'Tunggakan: lihat siapa yang belum bayar, bulan apa saja, dan berapa totalnya.',
          'Tabungan: admin atau bendahara mencatat setoran dan mengajukan penarikan atas nama warga.',
          'Pinjaman: admin mengajukan atas nama warga, lalu pencairan dan angsurannya dicatat sampai lunas.',
          'Arisan: masukkan peserta, kocok pemenang, dan catat setoran setiap putaran.',
          'Kas dan laporan: catat pemasukan dan pengeluaran, lalu unduh laporannya sebagai PDF.',
        ],
      },
      {
        heading: 'Cara Memulai',
        steps: [
          'Daftarkan komunitas di DANAWARGA. Pendaftar pertama menjadi admin.',
          'Buat jenis iuran beserta nominalnya, lalu atur bulan mulai ditagih.',
          'Masukkan nama warga satu per satu, atau sekaligus lewat impor Excel.',
          'Catat saldo akhir buku lama sebagai Saldo Awal.',
          'Beri peran bendahara kepada satu pengurus lain. Peran ini diperlukan untuk mencairkan penarikan tabungan.',
          'Mulai catat pembayaran. Status iuran dan tunggakan diperbarui otomatis.',
        ],
        catatan:
          'Saat menambah warga, centang "Warga ini tidak memakai aplikasi". Username dan password tidak perlu diisi, sedangkan alamat dan nomor HP boleh dikosongkan.',
      },
      {
        heading: 'Pinjaman dan Penarikan Tabungan Atas Nama Warga',
        paragraphs: [
          'Warga cukup datang atau menghubungi pengurus. Pinjaman diajukan oleh admin dari halaman Pinjaman. Penarikan tabungan bisa diajukan oleh admin atau bendahara dari halaman Simpanan.',
          'Setelah itu alurnya sama dengan pengajuan biasa: disetujui dulu, baru dicairkan. Penarikan tabungan disetujui admin dan dicairkan bendahara. Saldo kas berubah saat uangnya benar-benar dicairkan. Batas pinjaman, cicilan, dan sisa tabungan juga tetap diperiksa.',
          'Nama pengurus yang memasukkan pengajuan ikut tersimpan. Untuk pinjaman, aktifkan persetujuan dua tahap di Pengaturan kalau pencairannya hanya boleh dilakukan bendahara.',
        ],
      },
      {
        heading: 'Bagaimana Warga Mengetahui Catatannya?',
        paragraphs: ['Warga yang tidak membuka aplikasi tetap berhak tahu. Pilih cara yang paling cocok di lingkungan Anda.'],
        daftarFitur: true,
        bullets: [
          'Laporan PDF: unduh setiap bulan, lalu kirim ke grup WhatsApp atau tempel di papan pengumuman.',
          'Pengingat pribadi: salin teks tunggakan dari menu laporan, lalu kirim langsung ke warga yang bersangkutan.',
          'Pertemuan warga: buka laporan dari HP bendahara dan bacakan saldo serta pengeluarannya.',
        ],
        quoteBoxes: [
          {
            title: 'Pemberitahuan untuk Warga',
            tombol: 'Salin Pemberitahuan',
            text: `Bapak/Ibu warga RT [05],

Mulai [1 Januari 2027], iuran dan kas RT dicatat pengurus memakai aplikasi DANAWARGA.

Bapak/Ibu tidak perlu memasang aplikasi. Pembayaran tetap seperti biasa, tunai atau transfer ke [nama bendahara], lalu pengurus yang mencatat.

Laporan kas dibagikan di grup ini setiap [tanggal 5]. Kalau ingin menanyakan iuran, tabungan, atau pinjaman, silakan hubungi [nama bendahara].

Terima kasih.
Pengurus RT [05]`,
          },
        ],
      },
      {
        heading: 'Warga Bisa Menyusul Kapan Saja',
        paragraphs: [
          'Kalau nanti ada warga yang ingin melihat iurannya sendiri, admin tinggal menghilangkan centang "Warga ini tidak memakai aplikasi" di Edit Warga, lalu mengisi username dan password. Catatan yang sudah ada langsung terlihat, tidak perlu diisi ulang. Warga lain tetap boleh tidak memakai aplikasi.',
          'Kalau komunitas Anda hanya butuh catatan uang masuk dan keluar tanpa daftar anggota, tersedia juga mode Kas Saja.',
        ],
      },
    ],
    comparisonTable: {
      caption: 'Perbedaan Kalau Warga Tidak Ikut Memakai Aplikasi',
      polos: true,
      headers: ['Kegiatan', 'Pengurus Saja', 'Warga Ikut Memakai'],
      rows: [
        ['Mencatat iuran dan melihat tunggakan', 'Bisa', 'Bisa'],
        ['Tabungan, pinjaman, dan angsuran', 'Bisa, dicatat pengurus', 'Bisa, warga dapat mengajukan sendiri'],
        ['Arisan', 'Bisa', 'Bisa'],
        ['Laporan kas PDF', 'Bisa', 'Bisa'],
        ['Melihat status iuran sendiri', 'Bertanya ke pengurus', 'Langsung dari HP'],
        ['Mengirim bukti transfer', 'Lewat WhatsApp ke pengurus', 'Langsung di aplikasi'],
        ['Notifikasi, polling, dan Kata Warga', 'Tidak dipakai', 'Bisa'],
      ],
    },
    faqs: [
      [
        'Apakah warga harus memasang aplikasi?',
        'Tidak. Warga cukup didaftarkan oleh pengurus. Pembayaran, tabungan, dan pinjamannya dicatat dari akun admin atau bendahara.',
      ],
      [
        'Apakah tunggakan tetap terlihat kalau warga tidak pernah login?',
        'Ya. Tunggakan dihitung dari jenis iuran, bulan mulai ditagih, dan pembayaran yang dicatat pengurus. Login warga tidak berpengaruh.',
      ],
      [
        'Bagaimana kalau warga ingin meminjam atau mengambil tabungan?',
        'Pinjaman diajukan admin atas nama warga, sedangkan penarikan tabungan bisa diajukan admin atau bendahara. Setelah disetujui, uangnya dicairkan seperti biasa. Nama pengurus yang mengajukan ikut tercatat.',
      ],
      [
        'Bagaimana supaya warga tetap percaya?',
        'Bagikan laporan secara rutin, simpan bukti pengeluaran, dan libatkan lebih dari satu pengurus. Warga juga bisa meminta rincian catatannya kapan saja.',
      ],
      [
        'Apakah ada biaya kalau hanya pengurus yang memakai?',
        'Tidak ada. DANAWARGA gratis, baik dipakai pengurus saja maupun bersama seluruh warga.',
      ],
    ],
    ctaPanel: {
      judul: 'Coba Dulu sebagai Pengurus',
      isi: 'Masuk dengan akun demo, catat satu iuran, lalu lihat tunggakan dan laporannya. Tidak perlu mengajak warga untuk mencobanya.',
    },
    related: [
      '/cara-pindah-catatan-manual-ke-digital',
      '/tugas-bendahara-rt',
      '/cara-mengatasi-warga-menunggak-iuran-rt',
      '/contoh-laporan-kas-rt-bulanan',
      '/aplikasi-simpan-pinjam-warga',
      '/aplikasi-bendahara-rt-rw-terlengkap',
    ],
  },
  {
    path: '/aplikasi-iuran-warga-rt-yang-aman',
    group: 'Panduan',
    type: 'article',
    title: 'Aplikasi Iuran Warga RT yang Aman: Dana dan Data',
    shortTitle: 'Keamanan Dana dan Data',
    description:
      'Uang iuran tidak pernah lewat DANAWARGA, dan untuk memulai tidak perlu NIK, KK, atau foto KTP. Simak cara dana dan data warga RT dijaga.',
    datePublished: '2026-12-25',
    dateModified: '2026-12-25',
    changefreq: 'weekly',
    priority: '0.9',
    eyebrow: 'Keamanan Dana dan Data',
    tldr:
      'DANAWARGA tidak menahan dana. Uang iuran 100% tetap di kas atau rekening komunitas, sedangkan aplikasi hanya mencatatnya. Untuk memulai, DANAWARGA juga tidak memerlukan data sensitif seperti NIK, nomor KK, atau foto KTP. Cukup nama komunitas, nama admin, username, dan password.',
    sections: [
      {
        heading: 'Dana: Uang Warga Tidak Pernah Lewat DANAWARGA',
        paragraphs: [
          'Pertanyaan pertama warga biasanya sederhana: kalau bayar iuran lewat aplikasi, uangnya ke mana? Di DANAWARGA jawabannya jelas. Uang tunai diterima bendahara atau koordinator. Transfer dan QRIS masuk ke rekening yang dipasang pengurus.',
          'DANAWARGA tidak punya rekening penampung atau saldo titipan. Komunitas tidak perlu meminta pencairan ke siapa pun. Tidak ada dana yang bisa tertahan, terlambat cair, atau dipotong oleh aplikasi. Angka saldo di layar adalah catatan dari uang yang dipegang komunitas sendiri.',
        ],
        daftarFitur: true,
        bullets: [
          'Tanpa penahanan dana: iuran langsung diterima komunitas.',
          'Tanpa potongan: warga membayar Rp50.000, yang dicatat juga Rp50.000.',
          'Tanpa akses rekening: aplikasi tidak terhubung ke mobile banking dan tidak bisa memindahkan uang.',
          'Kalau aplikasi sedang tidak bisa dibuka, uangnya tetap ada di kas atau rekening komunitas.',
        ],
      },
      {
        heading: 'Data: Mulai Tanpa Data Sensitif',
        paragraphs: [
          'Untuk memulai, DANAWARGA tidak memerlukan NIK, nomor KK, foto KTP, atau data sensitif lainnya. Pendaftaran komunitas hanya meminta nama komunitas, nama admin, username, dan password. Username tidak harus berupa nomor HP.',
          'Untuk mendata warga, cukup isi namanya. Kalau warga ingin login sendiri, tambahkan username dan password. Alamat dan nomor HP boleh dikosongkan saat admin mengisi data warga.',
        ],
        catatan:
          'Ada fitur pilihan yang memakai data tambahan, dan pengurus sendiri yang menentukan mau memakainya atau tidak. Contohnya nomor rekening untuk pencairan lewat transfer, kolom data buatan pengurus, atau foto KTP tamu menginap. Kumpulkan hanya kalau memang diperlukan.',
      },
      {
        heading: 'Sedikit Sisi Teknisnya',
        paragraphs: ['Bagian ini untuk pengurus yang ingin tahu apa yang bekerja di belakang layar.'],
        daftarFitur: true,
        bullets: [
          'Koneksi terenkripsi: situs danawarga.id selalu dibuka lewat HTTPS, sehingga data tidak dikirim sebagai teks terbuka di jaringan.',
          'Password diacak satu arah: yang disimpan adalah hasil acaknya (hash), bukan password aslinya. Pengembang pun tidak bisa membacanya.',
          'Akses sesuai peran: warga, koordinator, bendahara, dan admin mendapat menu yang berbeda.',
          'Catatan per komunitas: setiap iuran dan transaksi diberi penanda komunitasnya, sehingga pembukuannya tidak tercampur.',
          'Izin HP seperlunya: aplikasi tidak meminta akses kontak atau lokasi. Pemberitahuan hanya dikirim kalau Anda mengizinkannya.',
        ],
      },
      {
        heading: 'Yang Menjaga Kas dari Dalam',
        paragraphs: [
          'Karena uangnya dipegang komunitas, penjaganya tetap pengurus dan warga. Aplikasi membantu supaya setiap perubahan mudah diperiksa bersama.',
        ],
        gambar: [GAMBAR.appLaporan],
        bullets: [
          'Bukti transfer diperiksa admin atau bendahara dulu, baru iurannya dicatat lunas.',
          'Nama pengurus yang mencatat transaksi ikut tersimpan.',
          'Penarikan tabungan disetujui admin, lalu dicairkan bendahara.',
          'Pinjaman bisa memakai persetujuan dua tahap kalau diaktifkan di Pengaturan.',
          'Laporan bisa diunduh sebagai PDF dan dibagikan, sehingga warga dapat mencocokkannya.',
        ],
      },
      {
        heading: 'Kebiasaan Aman untuk Pengurus',
        steps: [
          'Pakai rekening khusus kas, jangan dicampur dengan uang pribadi.',
          'Cocokkan saldo di aplikasi dengan uang tunai dan rekening setiap bulan.',
          'Pakai password yang tidak mudah ditebak, dan jangan memakai satu akun bersama-sama.',
          'Catat data warga seperlunya. Minta izin sebelum menambahkan data pribadi.',
          'Cabut akses pengurus lama setelah serah terima jabatan.',
        ],
        catatan:
          'Tidak ada layanan online yang sepenuhnya bebas risiko. DANAWARGA tidak pernah meminta password, PIN, atau kode OTP lewat WhatsApp, telepon, maupun email. Abaikan pesan yang memintanya.',
        quoteBoxes: [
          {
            title: 'Penjelasan untuk Warga',
            tombol: 'Salin Penjelasan',
            text: `Bapak/Ibu warga RT [05],

Iuran RT kini dicatat memakai aplikasi DANAWARGA. Supaya tenang, berikut penjelasan singkatnya:

1. Uang iuran tetap dipegang RT, tunai lewat [nama bendahara] atau transfer ke rekening kas RT. Aplikasi hanya mencatat.
2. Tidak ada potongan biaya dari aplikasi.
3. Tidak perlu menyerahkan NIK, KK, atau foto KTP untuk iuran.
4. Jangan pernah memberikan password, PIN, atau kode OTP kepada siapa pun.

Kalau ada catatan yang tidak sesuai, silakan hubungi [nama bendahara].

Terima kasih.
Pengurus RT [05]`,
          },
        ],
      },
    ],
    comparisonTable: {
      caption: 'Yang Diperlukan dan Tidak Diperlukan untuk Memulai',
      polos: true,
      headers: ['Data', 'Diperlukan?', 'Keterangan'],
      rows: [
        ['Nama komunitas dan nama admin', 'Ya', 'Untuk membuat komunitas'],
        ['Username dan password', 'Ya', 'Hanya untuk orang yang login'],
        ['Nama warga', 'Ya', 'Supaya pembayaran punya pemilik yang jelas'],
        ['Alamat dan nomor HP warga', 'Boleh kosong', 'Saat admin yang mengisi data warga'],
        ['NIK dan nomor KK', 'Tidak', 'Tidak diminta saat mendaftar'],
        ['Foto KTP', 'Tidak', 'Hanya untuk tamu menginap, kalau pengurus mewajibkannya'],
        ['PIN, OTP, atau login mobile banking', 'Tidak pernah', 'Jangan berikan kepada siapa pun'],
      ],
    },
    faqs: [
      [
        'Apakah uang iuran warga disimpan oleh DANAWARGA?',
        'Tidak. Uang diterima langsung oleh komunitas, baik tunai maupun lewat rekening yang dipasang pengurus. DANAWARGA hanya mencatat.',
      ],
      [
        'Bagaimana kalau DANAWARGA berhenti atau tidak bisa dibuka?',
        'Uangnya tidak terpengaruh karena tidak pernah berada di aplikasi. Untuk berjaga-jaga, unduh laporan PDF setiap bulan supaya komunitas juga punya salinan catatannya.',
      ],
      [
        'Apakah warga harus menyerahkan KTP atau KK?',
        'Tidak untuk memulai dan membayar iuran. Kalau pengurus menambahkan kolom data sendiri atau mewajibkan foto KTP tamu menginap, itu keputusan komunitas. Warga boleh menanyakan alasannya.',
      ],
      [
        'Apakah pengembang bisa melihat password saya?',
        'Tidak. Password disimpan dalam bentuk acak satu arah. Kalau lupa, password dibuat ulang, bukan dikirimkan kembali.',
      ],
      [
        'Kalau uangnya di pengurus, bagaimana warga mengawasinya?',
        'Minta laporan rutin, cocokkan dengan bukti bayar, dan libatkan lebih dari satu pengurus. Catatan transaksi menyimpan nama pencatatnya, jadi selisih lebih mudah ditelusuri.',
      ],
    ],
    ctaPanel: {
      judul: 'Coba Tanpa Mengisi Data Apa Pun',
      isi: 'Masuk dengan akun demo untuk melihat cara iuran dan kas dicatat. Tidak perlu mendaftar atau memasukkan data warga.',
    },
    related: [
      '/kebijakan-privasi',
      '/aplikasi-rt-gratis-proyek-sosial',
      '/danawarga-bukan-aplikasi-pinjol',
      '/aplikasi-kas-rt-tanpa-warga-pakai-aplikasi',
      '/tugas-bendahara-rt',
      '/aplikasi-iuran-bulanan-warga',
    ],
  },
  {
    path: '/mengelola-simpan-pinjam-warga-rt',
    group: 'Panduan',
    type: 'article',
    title: 'Bagaimana Mengelola Simpan Pinjam Warga RT dengan Aman?',
    shortTitle: 'Mengelola Simpan Pinjam Warga RT',
    description:
      'Cara mengelola simpan pinjam warga RT dengan aman: sumber dana dari simpanan dan kas yang belum dipakai, persentase yang bisa dipinjam, dan aturannya.',
    datePublished: '2026-12-25',
    dateModified: '2026-12-25',
    changefreq: 'weekly',
    priority: '0.9',
    eyebrow: 'Simpan Pinjam Komunitas Kecil',
    tldr:
      'Dana simpan pinjam RT biasanya berasal dari simpanan warga dan kas yang belum dipakai. Supaya aman, sepakati dulu kas mana yang boleh dipinjamkan dan berapa persen yang harus tetap tersedia. Sisanya bisa dimanfaatkan warga, dengan batas pinjaman, jadwal cicilan, dan laporan yang terbuka. Boleh atau tidaknya kas RT dipinjamkan tetap diputuskan komunitas.',
    sections: [
      {
        heading: 'Dari Mana Dana Simpan Pinjam RT?',
        paragraphs: [
          'Di tingkat RT, paguyuban, atau kelompok kecil, uangnya berasal dari warga dan kembali ke warga. Umumnya ada dua sumber.',
        ],
        daftarFitur: true,
        bullets: [
          'Simpanan warga: tabungan yang disetor anggota. Uang ini tetap milik penabung dan harus bisa diambil sesuai kesepakatan.',
          'Kas yang belum dipakai: sisa iuran atau dana kegiatan yang belum dijadwalkan untuk pengeluaran.',
        ],
        catatan:
          'Kas yang mengendap berbulan-bulan sebenarnya bisa membantu warga, misalnya untuk biaya sekolah, berobat, atau modal usaha kecil. Uangnya kembali lewat cicilan, lalu bisa dipakai membantu warga berikutnya.',
      },
      {
        heading: 'Bolehkah Kas RT Dipinjamkan?',
        paragraphs: [
          'Itu tergantung kebijakan komunitas. Kas RT dikumpulkan untuk tujuan tertentu, jadi memakainya sebagai pinjaman perlu disetujui warga lewat musyawarah, bukan keputusan bendahara sendiri. Catat hasilnya dalam berita acara.',
          'Komunitas juga boleh memutuskan hanya memakai simpanan warga, atau tidak membuka pinjaman sama sekali. Untuk dana yang bisa diperlukan mendadak, seperti dana kematian, sebaiknya tidak dipinjamkan.',
        ],
      },
      {
        heading: 'Tentukan Berapa Persen yang Bisa Dipinjam',
        paragraphs: [
          'Kesalahan yang sering terjadi adalah meminjamkan hampir semua uang. Begitu ada penabung yang ingin mengambil simpanan atau RT perlu membayar petugas, kasnya kosong.',
          'Karena itu, sisihkan cadangan di setiap kas. Kalau cadangan kas RT 50%, berarti 50% sisanya bisa dipinjam. Tabel di halaman ini memberi contohnya. Persentasenya bukan patokan baku, sesuaikan dengan pengeluaran rutin dan kebiasaan warga mengambil tabungan.',
        ],
        bullets: [
          'Hitung dulu pengeluaran rutin untuk beberapa bulan ke depan.',
          'Perkirakan tabungan yang biasanya diambil, terutama menjelang hari raya dan tahun ajaran baru.',
          'Mulai dengan cadangan yang besar. Turunkan perlahan kalau cicilan terbukti lancar.',
        ],
      },
      {
        heading: 'Langkah Mengelola Simpan Pinjam dengan Aman',
        steps: [
          'Musyawarahkan sumber dana, persentase cadangan, dan siapa yang boleh meminjam.',
          'Tulis aturannya: batas pinjaman, lama cicilan, penjamin, biaya atau bunga jika ada, dan cara menangani keterlambatan.',
          'Pisahkan catatan setiap kas supaya simpanan warga tidak tercampur dengan kas RT.',
          'Pisahkan tugas, misalnya satu orang menyetujui dan orang lain mencairkan.',
          'Mulai dari pinjaman kecil dengan cicilan pendek.',
          'Catat pencairan dan setiap cicilan beserta buktinya.',
          'Laporkan sisa pinjaman dan saldo kas secara rutin. Cukup jumlahnya, nama penunggak tidak perlu diumumkan di grup.',
        ],
      },
      {
        heading: 'Kalau Ada Cicilan yang Terlambat',
        paragraphs: [
          'Hubungi warga secara pribadi dan tanyakan kendalanya. Kalau memang sedang kesulitan, sepakati jadwal baru yang sanggup dijalankan. Penjamin bisa ikut membantu mencari jalan keluar.',
          'Tahan pinjaman baru untuk warga tersebut sampai cicilannya kembali lancar. Kalau beberapa pinjaman terlambat bersamaan, hentikan dulu pengajuan baru dan naikkan cadangan. Tujuannya menjaga uang penabung tetap aman.',
        ],
      },
      {
        heading: 'Cara Mengaturnya di DANAWARGA',
        paragraphs: [
          'DANAWARGA sudah menyediakan pengaturan ini untuk setiap kas, termasuk kas iuran. Pengurus memilih kas yang boleh dipinjam, lalu mengisi persentase cadangannya. Sisanya otomatis dihitung sebagai dana yang tersedia untuk pinjaman.',
        ],
        steps: [
          'Masuk sebagai admin, buka Setting, lalu nyalakan fitur Simpan pinjam dan Pinjaman.',
          'Buka menu Daftar kas. Centang "Bisa dipinjam?" pada kas yang disepakati.',
          'Isi "Dana cadangan (tidak boleh dipinjam)" dalam persen. Misalnya 40%, maka paling banyak 60% yang bisa dipinjam.',
          'Buka Aturan pinjaman untuk mengatur batas pinjaman, jumlah cicilan, kewajiban penjamin, serta biaya jasa atau bunga kalau disepakati.',
        ],
        catatan:
          'Pinjaman yang sedang berjalan ikut diperhitungkan, jadi dana yang tersedia berkurang saat uang dipinjam dan bertambah lagi saat cicilan masuk. Pengajuan yang melebihi dana tersedia tidak bisa dikirim. Dana simpan pinjam dipakai lebih dulu, baru kas lain yang diizinkan. Kas arisan tidak pernah ikut dipinjamkan.',
      },
      {
        heading: 'Contoh Kesepakatan Siap Salin',
        paragraphs: ['Ganti bagian dalam kurung sesuai hasil musyawarah.'],
        quoteBoxes: [
          {
            title: 'Kesepakatan Dana Simpan Pinjam',
            tombol: 'Salin Kesepakatan',
            text: `KESEPAKATAN DANA SIMPAN PINJAM WARGA RT [05]

1. Dana pinjaman berasal dari simpanan warga dan [kas RT] yang belum digunakan.
2. Cadangan yang tidak boleh dipinjamkan: simpanan warga [30]%, [kas RT] [50]%.
3. [Dana kematian] dan dana arisan tidak dipinjamkan.
4. Pinjaman hanya untuk warga RT [05], paling banyak Rp[1.000.000], dicicil paling lama [5] bulan.
5. Setiap pinjaman memiliki penjamin, disetujui [ketua/admin], dan dicairkan [bendahara].
6. Penabung dapat mengambil simpanannya dengan pemberitahuan [3] hari sebelumnya.
7. Bendahara melaporkan saldo, sisa pinjaman, dan cadangan setiap [bulan].
8. Kalau cicilan yang terlambat mencapai [10]% dari seluruh pinjaman, pengajuan baru dihentikan sementara.
9. Kesepakatan ini ditinjau kembali setiap [6] bulan.

Disepakati dalam musyawarah warga di [tempat], tanggal [tanggal].`,
          },
        ],
      },
    ],
    comparisonTable: {
      caption: 'Contoh Persentase yang Bisa Dipinjam per Kas',
      polos: true,
      headers: ['Kas', 'Bisa Dipinjam', 'Cadangan', 'Saldo'],
      rows: [
        ['Simpanan warga', '70% (Rp14.000.000)', '30% (Rp6.000.000)', 'Rp20.000.000'],
        ['Kas RT', '50% (Rp5.000.000)', '50% (Rp5.000.000)', 'Rp10.000.000'],
        ['Dana kematian', 'Tidak dipinjamkan', 'Seluruhnya', 'Rp5.000.000'],
        ['Total', 'Rp19.000.000', 'Rp16.000.000', 'Rp35.000.000'],
      ],
    },
    faqs: [
      [
        'Berapa persen kas RT yang aman untuk dipinjamkan?',
        'Tidak ada angka baku. Hitung dulu pengeluaran rutin dan kebutuhan mendadak, lalu sisihkan sebagai cadangan. Kalau baru mulai, lebih aman memakai cadangan yang besar.',
      ],
      [
        'Apakah simpanan warga boleh dipinjamkan ke warga lain?',
        'Boleh kalau penabung sudah mengetahui dan menyetujuinya sejak awal. Simpanan tetap milik penabung, jadi cadangannya harus cukup untuk warga yang ingin mengambil uangnya.',
      ],
      [
        'Apakah pinjaman harus memakai bunga?',
        'Tidak. Komunitas boleh memilih tanpa bunga, memakai biaya jasa, atau memakai bunga sesuai musyawarah. Di DANAWARGA ketiganya bisa diatur, dan bunga mati sejak awal.',
      ],
      [
        'Bagaimana kalau penabung ingin mengambil uangnya saat dana sedang dipinjam?',
        'Di sinilah cadangan diperlukan. Kalau dana simpan pinjam belum cukup, komunitas bisa menalangi dari kas lain yang diizinkan, lalu mengembalikannya setelah cicilan masuk.',
      ],
      [
        'Apakah simpan pinjam warga RT perlu izin?',
        'Artikel ini membahas kelompok kecil yang uangnya dari dan untuk anggotanya sendiri. Kalau kegiatannya membesar atau melayani orang di luar anggota, tanyakan ke dinas koperasi setempat tentang bentuk usaha yang sesuai. Jangan menerima simpanan dari masyarakat umum.',
      ],
      [
        'Apakah DANAWARGA yang meminjamkan uangnya?',
        'Bukan. Uang, aturan, dan persetujuannya dipegang komunitas. DANAWARGA hanya menghitung dan mencatat.',
      ],
    ],
    ctaPanel: {
      judul: 'Lihat Contoh Simpan Pinjamnya',
      isi: 'Masuk dengan akun demo, lalu buka menu SIMPIN untuk melihat contoh tabungan, pinjaman, dan cicilannya.',
    },
    related: [
      '/contoh-perhitungan-bunga-simpan-pinjam-rt',
      '/aplikasi-simpan-pinjam-warga',
      '/aplikasi-koperasi-simpan-pinjam-gratis',
      '/aplikasi-iuran-warga-rt-yang-aman',
      '/danawarga-bukan-aplikasi-pinjol',
      '/tugas-bendahara-rt',
    ],
  },
  {
    path: '/aplikasi-iuran-kas-rt-rw',
    group: 'Pillar',
    type: 'article',
    title: 'Aplikasi Iuran RT Gratis & Pencatat Keuangan RT Online | DANAWARGA',
    shortTitle: 'Aplikasi Iuran & Pencatat Keuangan RT',
    description:
      'Aplikasi pencatat keuangan RT dan iuran warga gratis (Rp 0, tanpa batas KK & transaksi). Catat kas RT/RW terpisah, tunggakan, arisan & PDF QR.',
    datePublished: '2026-05-11',
    dateModified: DEFAULT_DATE_MODIFIED,
    changefreq: 'weekly',
    priority: '0.9',
    eyebrow: 'Aplikasi Pencatat Keuangan RT',
    tldr:
      'DANAWARGA adalah aplikasi pencatat keuangan RT dan aplikasi iuran RT gratis berbasis web (PWA), proyek sosial dari aktivis kemasyarakatan Indonesia. Tanpa biaya langganan, tanpa trial, tanpa batas jumlah warga/KK maupun transaksi kas per bulan, DANAWARGA membantu bendahara mencatat iuran warga, kas masuk-keluar untuk beberapa kas, bukti nota, tunggakan bulanan, Multi Payment transfer/QRIS, arisan multi-slot, simpan pinjam internal, serta laporan keuangan PDF bertanda tangan QR langsung dari Android, iPhone, dan laptop.',
    sections: [
      {
        heading: 'Fitur Penting dalam Aplikasi Pencatat Keuangan RT Gratis',
        bullets: [
          'Kas masuk-keluar untuk beberapa kas (misalnya Kas RT, Keamanan, Kebersihan, Dana Sosial), pindah dana, dan lampiran bukti nota.',
          'Pencatatan iuran warga multi-jenis dengan bulan mulai ditagih per warga dan rekap tunggakan otomatis.',
          'Pembayaran tunai, transfer bank, atau QRIS dengan bukti foto (Multi Payment) serta koordinator wilayah (Dawis).',
          'Laporan keuangan PDF bertanda tangan QR siap bagikan ke grup WA warga, tanpa terkunci di paket berbayar.',
          'Bonus fitur komunitas: inventaris RT, arisan digital multi-slot, simpan pinjam internal (opsional), pengumuman, dan polling.',
          '100% gratis (Rp 0): tanpa batas KK/anggota, tanpa batas transaksi bulanan, dan tanpa masa uji coba (trial).',
        ],
      },
    ],
    comparisonTable: HOME_COMPARISON_TABLE,
    faqs: [
      [
        'Apakah aplikasi pencatat keuangan RT DANAWARGA benar-benar gratis?',
        'Ya. DANAWARGA adalah proyek sosial dari aktivis kemasyarakatan Indonesia yang terus dikembangkan dan dibagikan 100% gratis bagi pengurus RT/RW dan warga. Tidak ada biaya langganan, tidak ada batas anggota/KK maupun transaksi, dan tidak ada rencana menjadikannya berbayar.',
      ],
      [
        'Apakah pembayaran transfer atau QRIS terverifikasi otomatis?',
        'Tidak, dan itu disengaja. Warga mengunggah foto bukti, lalu admin atau bendahara memeriksa uang yang masuk dan menyetujuinya. Pencatatannya otomatis begitu disetujui (langsung masuk ke kas dan status warga ikut diperbarui). Dengan cara ini dana warga masuk 100% langsung ke rekening RT tanpa potongan biaya layanan/MDR.',
        BACA_VERIFIKASI,
      ],
      [
        'Apakah data keuangan antar RT saling tercampur?',
        'Tidak. DANAWARGA memakai sistem multi-komunitas (satu akun banyak komunitas) dengan pemisah data penuh per komunitas, sehingga data warga, kas, iuran, dan pengaturan setiap RT tersimpan terpisah.',
      ],
    ],
    related: [
      '/contoh-kartu-iuran-rt',
      '/iuran-rt-wajib-atau-pungli',
      '/tugas-bendahara-rt',
      '/aplikasi-bendahara-rt-rw-terlengkap',
      '/aplikasi-iuran-bulanan-warga',
      '/contoh-laporan-kas-rt-bulanan',
      '/aplikasi-rt-online-gratis',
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
    path: '/aplikasi-rt-online-gratis',
    group: 'Pillar',
    type: 'article',
    title: 'Aplikasi RT Online Gratis (Web/PWA): Kas Tanpa Batas, Iuran & TTD QR',
    shortTitle: 'Aplikasi RT Online Gratis',
    description:
      'Aplikasi RT online gratis berbasis web/PWA untuk Android, iPhone & laptop. Kelola data warga, iuran, kas tanpa batas, laporan PDF TTD QR, notifikasi push, dan pengumuman Rp 0.',
    datePublished: DEFAULT_DATE_MODIFIED,
    dateModified: '2026-12-30',
    changefreq: 'weekly',
    priority: '0.9',
    eyebrow: 'Aplikasi RT Online Berbasis Web (PWA)',
    tldr:
      'DANAWARGA adalah aplikasi RT online gratis berbasis web/PWA yang bisa langsung dipakai dari HP Android, iPhone, maupun laptop tanpa biaya langganan (Rp 0). Pengurus mendapatkan data warga, iuran bulanan, kas tanpa batas anggota/KK dan tanpa batas transaksi, ekspor laporan PDF bertanda tangan QR, notifikasi push, pengumuman, polling, arsip digital, arisan, dan simpan pinjam internal.',
    sections: [
      {
        heading: 'Fitur Lengkap Aplikasi RT Online DANAWARGA (100% Gratis)',
        bullets: [
          'Kas & transaksi tanpa batas: tidak ada kuota 5 transaksi/bulan maupun batas 30 KK/75 warga.',
          'Ekspor laporan keuangan PDF bertanda tangan QR sudah termasuk gratis (tidak dikunci di paket berbayar).',
          'Iuran warga & iuran bulanan multi-jenis, bulan mulai ditagih per warga, Multi Payment, dan daftar tunggakan otomatis.',
          'Data warga, struktur keluarga, direktori, inventaris, dan arsip dokumen komunitas.',
          'Komunikasi RT online: pengumuman (broadcast), notifikasi push ke semua perangkat, polling warga, nomor penting, dan Kata Warga.',
          'Multi-komunitas (1 akun banyak komunitas), arisan multi-slot, serta simpan pinjam internal opsional (bukan pinjol).',
        ],
      },
      {
        heading: 'Akses Mudah dari HP & Laptop (Tanpa Biaya Langganan)',
        paragraphs: [
          'Berbeda dari aplikasi RT online berbayar atau freemium yang membatasi jumlah KK dan mengunci laporan PDF di paket premium, DANAWARGA berjalan sebagai aplikasi web/PWA gratis di danawarga.id. Pengurus dan warga cukup masuk dari browser Chrome/Safari lalu memasang ikonnya ke layar utama HP.',
          'Catatan jujur: saat ini DANAWARGA berfokus pada pengelolaan keuangan, iuran, data warga, surat RT, komunikasi, dan arsip RT/RW. Belum ada pemindai KTP dan belum terhubung ke sistem kelurahan.',
        ],
      },
    ],
    comparisonTable: HOME_COMPARISON_TABLE,
    faqs: [
      [
        'Apakah aplikasi RT online DANAWARGA benar-benar gratis tanpa batas KK dan transaksi?',
        'Ya. Tidak ada batasan jumlah anggota/KK maupun kuota transaksi kas per bulan, dan tidak ada biaya langganan bulanan (Rp 0).',
      ],
      [
        'Apakah ekspor laporan PDF dan tanda tangan QR termasuk gratis?',
        'Ya. Pengurus dapat membuat dan membagikan laporan keuangan bulanan PDF bertanda tangan QR secara gratis tanpa perlu upgrade ke paket premium.',
      ],
      [
        'Apakah aplikasi RT online ini bisa dipakai di Android, iPhone, dan komputer?',
        'Bisa. DANAWARGA berbasis web/PWA sehingga berjalan lancar di HP Android, iPhone/iPad, tablet, maupun laptop.',
      ],
      [
        'Apakah pembayaran transfer atau QRIS terverifikasi otomatis?',
        'Tidak, dan itu disengaja. Warga mengunggah foto bukti, lalu admin atau bendahara memeriksa uang yang masuk dan menyetujuinya. Pencatatannya otomatis begitu disetujui. Dengan cara ini uang masuk 100% langsung ke rekening RT tanpa potongan payment gateway.',
        BACA_VERIFIKASI,
      ],
    ],
    related: [
      '/aplikasi-sapa-warga-rt-digital',
      '/aplikasi-rt-gratis-proyek-sosial',
      '/aplikasi-iuran-kas-rt-rw',
      '/aplikasi-iuran-online',
      '/aplikasi-manajemen-iuran-warga',
      '/aplikasi-iuran-bulanan-warga',
      '/download-aplikasi-rt',
      '/sistem-informasi-manajemen-rt',
    ],
  },
  {
    path: '/aplikasi-iuran-online',
    group: 'Pillar',
    type: 'article',
    title: 'Aplikasi Iuran Online Gratis: Bayar & Catat Iuran Warga dari HP',
    shortTitle: 'Aplikasi Iuran Online Gratis',
    description:
      'Aplikasi iuran online gratis (Rp 0, tanpa MDR). Anggota bayar iuran online lewat transfer/QRIS dengan bukti foto, cek tunggakan sendiri, laporan kas PDF.',
    datePublished: '2026-12-21',
    dateModified: '2026-12-21',
    changefreq: 'weekly',
    priority: '0.9',
    eyebrow: 'Aplikasi Iuran Online Gratis',
    tldr:
      'DANAWARGA adalah aplikasi iuran online gratis berbasis web (PWA) untuk RT/RW, arisan, PKK, kelas, masjid, dan paguyuban. Pengurus mencatat iuran dan kas online dari HP atau laptop, anggota bisa bayar iuran online lewat transfer/QRIS ke rekening komunitas dengan unggah bukti foto, lalu bendahara menyetujuinya. Tanpa biaya langganan, tanpa potongan transaksi/MDR, tanpa batas anggota.',
    sections: [
      {
        heading: 'Apa Itu Aplikasi Iuran Online?',
        paragraphs: [
          'Aplikasi iuran online adalah tempat pengurus dan anggota melihat tagihan, status bayar, dan saldo kas dari internet, bukan dari buku tulis atau file Excel di satu laptop. Semua orang yang berhak bisa membuka data yang sama kapan saja.',
          'Di DANAWARGA, iuran online tidak berarti uang ditahan aplikasi. Uang transfer atau QRIS langsung masuk ke rekening RT/komunitas, aplikasi hanya mencatat dan merapikannya.',
        ],
      },
      {
        heading: 'Cara Anggota Bayar Iuran Online di DANAWARGA',
        steps: [
          'Anggota masuk ke DANAWARGA dari browser HP dan membuka tagihan iuran miliknya.',
          'Pilih bulan atau beberapa jenis iuran sekaligus (Multi Payment), lalu transfer atau scan QRIS rekening komunitas.',
          'Unggah foto bukti bayar langsung dari HP.',
          'Bendahara/admin memeriksa dan menyetujui; status iuran otomatis berubah lunas dan masuk ke kas.',
        ],
      },
      {
        heading: 'Fitur Aplikasi Iuran Online untuk Pengurus',
        bullets: [
          'Iuran bulanan multi-jenis, bulan mulai ditagih per warga, dan daftar tunggakan otomatis.',
          'Pembayaran tunai tetap bisa dicatat manual berdampingan dengan pembayaran online.',
          'Kas online yang bisa dipisah per keperluan, pengeluaran dengan bukti, dan laporan PDF bertanda tangan QR.',
          'Notifikasi push dan pengumuman ke HP anggota.',
          'Mode Warga/Anggota: anggota cek sendiri status bayar dan riwayatnya tanpa bertanya ke bendahara.',
          'Satu akun bisa dipakai di banyak komunitas (RT, arisan, PKK, paguyuban).',
        ],
      },
      {
        heading: 'Iuran Online Tanpa Potongan Biaya',
        paragraphs: [
          'Banyak layanan iuran online memakai payment gateway yang memotong biaya per transaksi atau biaya penarikan dana. DANAWARGA memilih alur transfer/QRIS langsung ke rekening komunitas, sehingga nominal iuran yang dibayar warga utuh diterima kas.',
          'Catatan jujur: karena tanpa payment gateway, pembayaran online perlu dikonfirmasi bendahara (tidak diverifikasi otomatis).',
        ],
      },
    ],
    comparisonTable: HOME_COMPARISON_TABLE,
    faqs: [
      [
        'Apakah aplikasi iuran online DANAWARGA gratis?',
        'Ya. Rp 0 tanpa biaya langganan, tanpa batas jumlah anggota, dan tanpa potongan biaya transaksi/MDR dari DANAWARGA.',
      ],
      [
        'Bagaimana cara bayar iuran online di DANAWARGA?',
        'Anggota memilih tagihan, transfer atau scan QRIS ke rekening komunitas, lalu unggah bukti foto. Setelah bendahara menyetujui, iuran tercatat lunas dan masuk kas.',
      ],
      [
        'Apakah uang iuran online ditahan oleh aplikasi?',
        'Tidak. Uang langsung masuk ke rekening RT/komunitas. DANAWARGA hanya mencatat pembayaran dan laporan kas.',
      ],
      [
        'Apakah perlu download dari Play Store?',
        'Tidak wajib. DANAWARGA berbasis web (PWA), cukup buka danawarga.id di Chrome atau Safari lalu pasang ke layar utama HP.',
      ],
      [
        'Apakah pembayaran tunai masih bisa dicatat?',
        'Bisa. Bendahara tetap bisa mencatat iuran tunai, sehingga pembayaran online dan tunai ada di satu laporan.',
      ],
    ],
    related: [
      '/aplikasi-iuran-kas-rt-rw',
      '/aplikasi-iuran-anggota',
      '/aplikasi-rt-online-gratis',
      '/aplikasi-iuran-bulanan-warga',
      '/download-aplikasi-rt',
    ],
  },
  {
    path: '/aplikasi-iuran-anggota',
    group: 'Pillar',
    type: 'article',
    title: 'Aplikasi Iuran Anggota Gratis: Komunitas, Arisan & Paguyuban',
    shortTitle: 'Aplikasi Iuran Anggota Gratis',
    description:
      'Aplikasi iuran anggota online gratis (Rp 0, tanpa MDR & tanpa batas anggota). Kelola iuran bulanan, arisan, PKK, kelas, paguyuban & laporan PDF QR.',
    datePublished: DEFAULT_DATE_MODIFIED,
    dateModified: '2026-12-29',
    changefreq: 'weekly',
    priority: '0.9',
    eyebrow: 'Aplikasi Iuran Anggota Gratis',
    tldr:
      'DANAWARGA adalah aplikasi iuran anggota gratis (Rp 0 tanpa biaya langganan, tanpa biaya transaksi/MDR, tanpa batas jumlah anggota, dan tanpa batas transaksi kas), proyek sosial dari aktivis kemasyarakatan Indonesia. Cocok untuk RT/RW, arisan, PKK, kas kelas, karang taruna, masjid, alumni, maupun paguyuban. Anggota dapat mengecek status bayar sendiri lewat Mode Warga/Anggota, membayar tunai maupun transfer/QRIS dengan unggah bukti (Multi Payment), dan menerima laporan kas PDF bertanda tangan QR.',
    sections: [
      {
        heading: 'Cocok untuk Berbagai Jenis Iuran Anggota',
        bullets: [
          'Komunitas RT/RW, perumahan/cluster, dan paguyuban warga (kas rutin, keamanan, kebersihan, dana sosial).',
          'Grup arisan PKK, arisan keluarga, atau arisan kantor lengkap dengan multi-slot dan kocokan animasi transparan.',
          'Kas kelas, alumni, karang taruna, klub hobi/olahraga, maupun komunitas relawan lintas kota.',
          'Takmir masjid, mushola, atau pengajian untuk mencatat infaq, donasi, dan kas operasional jamaah.',
        ],
      },
      {
        heading: 'Cara Kerja & Fitur Utama untuk Pengurus dan Anggota',
        bullets: [
          'Mode Pengurus & Mode Anggota: pengurus mengatur tagihan dan approval, sementara anggota memantau status lunas, riwayat bayar, dan info komunitas dari HP sendiri.',
          '3 cara mendaftarkan anggota: bagikan tautan undangan WhatsApp, import massal dari Excel (template tersedia), atau input manual satu per satu.',
          'Ramah anggota tanpa HP: bendahara atau koordinator (Dawis) tetap bisa mencatat pembayaran tunai/transfer secara manual dan saldo otomatis diperbarui.',
          'Multi Payment (tunai, transfer bank, atau QRIS + bukti foto): dukung bayar beberapa bulan sekaligus, iuran sukarela, tabungan, maupun cicilan.',
          'Multi-komunitas (1 akun banyak komunitas): cukup 1 akun untuk ikut atau mengelola beberapa grup sekaligus dengan data yang terpisah penuh.',
          'Notifikasi push lintas perangkat (Android, iPhone, dan laptop) serta ekspor laporan PDF bertanda tangan QR gratis.',
        ],
      },
      {
        heading: 'Cara Mulai Mencatat Iuran Anggota',
        steps: [
          'Buka danawarga.id, ketuk Masuk, lalu Daftarkan Komunitas Baru. Pilih jenis komunitas yang paling sesuai.',
          'Isi Sebutan Anggota sesuai kelompok Anda, misalnya Anggota, Warga, atau Jamaah.',
          'Buka menu Setting, pilih Iuran bulanan, lalu isi nama iuran, nominal, dan bulan mulai ditagih.',
          'Masukkan anggota lewat tautan undangan WhatsApp, import dari Excel, atau catat satu per satu.',
          'Catat pembayaran yang masuk. Untuk transfer atau QRIS, anggota mengirim foto bukti dan bendahara menyetujuinya setelah uang diterima.',
          'Buka menu Tunggakan untuk melihat siapa yang belum bayar, lalu menu Laporan untuk mengunduh rekap kas.',
        ],
      },
      {
        heading: 'Contoh Rekap Iuran Anggota Kas Kelas',
        paragraphs: [
          'Misalnya satu kelompok berisi lima orang sepakat membayar kas Rp20.000 per bulan. Dewi baru bergabung bulan Agustus, jadi bulan Juli tidak ditagihkan kepadanya. Rekap tiga bulannya seperti ini.',
        ],
        tabel: {
          caption: 'Contoh rekap iuran anggota, Rp20.000 per bulan (nama dan nominal hanya contoh)',
          headers: ['Anggota', 'Juli', 'Agustus', 'September', 'Tunggakan'],
          polos: true,
          rows: [
            ['Andi', 'Lunas', 'Lunas', 'Lunas', 'Rp0'],
            ['Budi', 'Lunas', 'Lunas', 'Belum', 'Rp20.000'],
            ['Citra', 'Lunas', 'Belum', 'Belum', 'Rp40.000'],
            ['Dewi', 'Belum bergabung', 'Lunas', 'Lunas', 'Rp0'],
            ['Eko', 'Lunas', 'Lunas', 'Lunas', 'Rp0'],
            ['Total', 'Rp80.000', 'Rp80.000', 'Rp60.000', 'Rp60.000'],
          ],
        },
      },
      {
        heading: 'Cara Membaca Rekapnya',
        bullets: [
          'Uang terkumpul selama tiga bulan Rp220.000, dan yang belum dibayar Rp60.000.',
          'Kalau semua lunas, totalnya Rp280.000. Angka ini cocok dengan Rp220.000 ditambah Rp60.000.',
          'Budi cukup diingatkan untuk satu bulan, sedangkan Citra untuk dua bulan.',
          'Pola yang sama bisa dipakai untuk iuran paguyuban, arisan, alumni, karang taruna, atau klub olahraga.',
        ],
      },
    ],
    comparisonTable: HOME_COMPARISON_TABLE,
    faqs: [
      [
        'Apakah aplikasi iuran anggota DANAWARGA benar-benar gratis tanpa potongan?',
        'Ya. DANAWARGA adalah proyek sosial dari aktivis kemasyarakatan Indonesia dan dibagikan 100% gratis (Rp 0): tanpa biaya langganan bulanan, tanpa batas jumlah anggota maupun transaksi, tanpa biaya transaksi/MDR, dan tanpa rencana menjadikannya berbayar.',
      ],
      [
        'Apakah pembayaran transfer atau QRIS anggota terverifikasi otomatis?',
        'Tidak, dan itu disengaja. Warga mengunggah foto bukti, lalu admin atau bendahara memeriksa uang yang masuk dan menyetujuinya. Begitu disetujui, pembayaran langsung tercatat ke kas dan status anggota ikut diperbarui. Dengan cara ini uang masuk 100% langsung ke rekening komunitas tanpa potongan biaya layanan/MDR.',
        BACA_VERIFIKASI,
      ],
      [
        'Apakah istilah "Warga" bisa diganti menjadi "Anggota" atau "Jamaah"?',
        'Bisa. Pengurus dapat menyesuaikan nama komunitas, jenis komunitas, serta sebutan anggota dan koordinator langsung di menu pengaturan komunitas.',
      ],
      [
        'Bagaimana jika ada anggota yang tidak punya HP atau belum terbiasa memakai aplikasi?',
        'Tidak masalah. Pengurus atau koordinator tetap bisa mencatat pembayaran tunai maupun transfer secara manual atas nama anggota tersebut — status lunas, tunggakan, dan laporan bulanan tetap terupdate otomatis.',
      ],
      [
        'Apakah anggota bisa melihat riwayat bayar sendiri tanpa harus bertanya ke bendahara?',
        'Bisa. Setiap anggota yang memiliki akun dapat login dari browser HP Android, iPhone, atau laptop (tanpa wajib download dari Play Store) untuk melihat status iuran, riwayat pembayaran, dan laporan komunitas secara transparan.',
      ],
    ],
    related: [
      '/aplikasi-iuran-kas-kelas-gratis',
      '/danaku-aplikasi-catatan-keuangan-pribadi',
      '/aplikasi-manajemen-iuran-warga',
      '/aplikasi-iuran-bulanan-warga',
      '/aplikasi-kas-paguyuban-gratis',
      '/aplikasi-arisan-gratis',
      '/aplikasi-iuran-kas-rt-rw',
      '/download-aplikasi-rt',
    ],
  },
  {
    path: '/aplikasi-iuran-kas-kelas-gratis',
    group: 'Panduan',
    type: 'article',
    title: 'Aplikasi Iuran & Kas Kelas Gratis untuk Sekolah dan Kampus',
    shortTitle: 'Aplikasi Iuran & Kas Kelas Gratis',
    description:
      'Aplikasi iuran dan kas kelas gratis untuk sekolah dan kampus. Catat kas kelas, angkatan, himpunan, dan UKM: siapa yang sudah bayar, saldo, dan laporan PDF.',
    datePublished: '2026-12-29',
    dateModified: '2026-12-29',
    changefreq: 'weekly',
    priority: '0.8',
    eyebrow: 'Kas Kelas, Angkatan & Himpunan',
    tldr:
      'DANAWARGA bisa dipakai sebagai aplikasi iuran dan kas kelas gratis untuk sekolah dan kampus. Bendahara mencatat iuran, melihat siapa yang belum bayar, dan membagikan laporan kas dari HP. Iurannya dihitung per bulan, jadi kas mingguan perlu disesuaikan dengan cara di bawah. Aplikasi ini untuk kas kesepakatan bersama, bukan untuk SPP atau pungutan sekolah.',
    sections: [
      {
        heading: 'Cocok untuk Kas Apa Saja?',
        bullets: [
          'Kas kelas SMP dan SMA/SMK, didampingi wali kelas atau orang tua.',
          'Kas kelas atau kas angkatan mahasiswa.',
          'Iuran himpunan mahasiswa, UKM, dan organisasi kampus.',
          'Kas ekstrakurikuler atau OSIS, sesuai aturan sekolah.',
          'Kas alumni untuk reuni dan kegiatan sosial.',
        ],
      },
      {
        heading: 'Yang Bisa Dilakukan Bendahara dan Anggota',
        bullets: [
          'Bendahara mencatat pembayaran tunai, dan anggota bisa mengirim foto bukti transfer atau QRIS untuk diperiksa bendahara.',
          'Menu Tunggakan menunjukkan siapa yang belum bayar dan untuk bulan apa.',
          'Pengeluaran bisa dilampiri foto nota, misalnya fotokopi atau konsumsi rapat.',
          'Dana bisa dipisah per kas, misalnya Kas Umum dan Dana Acara.',
          'Anggota yang punya akun bisa melihat status iurannya sendiri.',
          'Laporan kas bisa diunduh sebagai PDF, lalu dibagikan ke grup.',
        ],
      },
      {
        heading: 'Cara Membuat Iuran dan Kas Kelas di DANAWARGA',
        steps: [
          'Sepakati dulu besar iuran, penggunaannya, dan siapa bendaharanya.',
          'Buka danawarga.id, ketuk Masuk, lalu Daftarkan Komunitas Baru.',
          'Pilih jenis Lainnya, isi nama kelas atau himpunan, lalu pilih Ya, pakai iuran.',
          'Pada Sebutan Anggota, pilih Anggota.',
          'Setelah masuk, buka Setting lalu Iuran bulanan. Isi nama iuran, nominal, dan bulan mulai ditagih.',
          'Masukkan anggota lewat tautan undangan WhatsApp, import dari Excel, atau catat satu per satu.',
          'Catat setiap uang masuk dan keluar, lalu bagikan laporannya setiap akhir bulan.',
        ],
      },
      {
        heading: 'Kalau Kas Kelasnya Mingguan',
        paragraphs: [
          'Iuran di DANAWARGA dihitung per bulan. Kalau kelas Anda menagih setiap minggu, pilih salah satu cara ini.',
        ],
        bullets: [
          'Jadikan bulanan: kas Rp5.000 per minggu ditulis sebagai iuran Rp20.000 per bulan untuk empat minggu. Anggota membayar sekali sebulan.',
          'Tetap mingguan: tulis setoran tiap siswa di Excel, lalu catat total minggu itu sebagai uang masuk di DANAWARGA. Dengan cara ini status bayar tiap siswa ada di Excel, bukan di aplikasi.',
        ],
        unduhan: {
          judul: 'Unduh Buku Kas Kelas (Excel)',
          isi: 'Berisi daftar setoran mingguan untuk 40 siswa dan buku kas satu bulan. Gratis.',
          berkas: [{ path: '/unduhan/buku-kas-kelas.xlsx', label: 'Unduh Excel (.xlsx)' }],
        },
      },
      {
        heading: 'Contoh Laporan Kas Himpunan Mahasiswa',
        paragraphs: [
          'Misalnya himpunan beranggotakan 40 orang dengan iuran Rp25.000 per bulan. Bulan ini 36 orang sudah membayar, dan ada dana kegiatan untuk seminar.',
        ],
        tabel: {
          caption: 'Contoh laporan kas himpunan sebulan (nama kegiatan dan nominal hanya contoh)',
          headers: ['Uraian', 'Masuk', 'Keluar', 'Saldo'],
          polos: true,
          rows: [
            ['Saldo awal', '', '', 'Rp500.000'],
            ['Iuran 36 anggota', 'Rp900.000', '', 'Rp1.400.000'],
            ['Dana kegiatan seminar', 'Rp2.000.000', '', 'Rp3.400.000'],
            ['Konsumsi rapat', '', 'Rp150.000', 'Rp3.250.000'],
            ['Biaya seminar', '', 'Rp1.750.000', 'Rp1.500.000'],
            ['Jumlah sebulan', 'Rp2.900.000', 'Rp1.900.000', 'Rp1.500.000'],
          ],
        },
        catatan: 'Empat anggota belum membayar, jadi masih ada Rp100.000 yang perlu diingatkan.',
      },
      {
        heading: 'Bedakan Kas Bersama dengan Pungutan Sekolah',
        paragraphs: [
          'Kas kelas sebaiknya lahir dari kesepakatan, ringan, dan tidak memberatkan siapa pun. Teman atau orang tua yang kesulitan perlu diberi kelonggaran tanpa dipermalukan.',
          'Untuk iuran yang melibatkan orang tua murid, bicarakan dulu dengan wali kelas dan komite, lalu ikuti aturan sekolah serta dinas pendidikan setempat. DANAWARGA hanya alat pencatatan dan bukan sistem pembayaran SPP.',
        ],
      },
      {
        heading: 'Serah Terima Bendahara Tiap Tahun',
        paragraphs: [
          'Pengurus kelas dan himpunan biasanya berganti setiap tahun. Supaya catatannya tidak hilang, lakukan ini sebelum pengurus lama selesai.',
        ],
        steps: [
          'Cocokkan saldo di aplikasi dengan uang tunai dan saldo rekening.',
          'Unduh laporan terakhir, lalu bagikan kepada anggota.',
          'Buka Setting, pilih Pengurus, lalu tambahkan atau serahkan admin kepada pengurus baru.',
          'Serahkan uang dan nota fisik dengan disaksikan anggota lain.',
        ],
      },
    ],
    comparisonTable: {
      caption: 'Pilih Excel, Grup WhatsApp, atau DANAWARGA?',
      headers: ['Kebutuhan', 'Buku / Excel', 'Grup WhatsApp', 'DANAWARGA'],
      polos: true,
      rows: [
        ['Kas mingguan per siswa', 'Paling cocok', 'Mudah tercecer', 'Dicatat sebagai total mingguan'],
        ['Iuran bulanan per anggota', 'Bisa, diisi manual', 'Mudah tercecer', 'Status lunas dan tunggakan otomatis'],
        ['Anggota mengecek sendiri', 'Perlu dibagikan', 'Perlu mencari pesan lama', 'Lewat akun masing-masing'],
        ['Foto nota dan bukti transfer', 'Disimpan terpisah', 'Bercampur dengan obrolan', 'Menempel di transaksinya'],
        ['Ganti bendahara', 'Pindah berkas', 'Pesan lama bisa hilang', 'Admin diserahkan, catatan tetap ada'],
      ],
    },
    faqs: [
      [
        'Apakah aplikasi iuran dan kas kelas ini benar-benar gratis?',
        'Ya. DANAWARGA adalah proyek sosial dan 100% gratis, tanpa biaya langganan dan tanpa batas jumlah anggota.',
      ],
      [
        'Apakah bisa dipakai untuk membayar SPP atau uang kuliah?',
        'Tidak. DANAWARGA untuk mencatat kas bersama, misalnya kas kelas, angkatan, atau himpunan. SPP dan uang kuliah tetap dibayar lewat cara resmi sekolah atau kampus.',
      ],
      [
        'Apakah semua anggota harus memasang aplikasi?',
        'Tidak. Bendahara bisa mencatat pembayaran atas nama anggota. Anggota yang ingin memeriksa sendiri dapat membuka danawarga.id dari browser HP atau laptop.',
      ],
      [
        'Uang kasnya disimpan di mana?',
        'Tetap di tangan bendahara atau rekening yang disepakati. DANAWARGA tidak menampung uang. Transfer dan QRIS diperiksa bendahara sebelum disetujui.',
        BACA_VERIFIKASI,
      ],
      [
        'Bisakah satu orang mengelola kas kelas dan himpunan sekaligus?',
        'Bisa. Satu akun dapat dipakai untuk beberapa komunitas, dan catatan setiap komunitas tetap terpisah.',
      ],
      [
        'Bagaimana kalau kelas kami hanya butuh catatan mingguan sederhana?',
        'Berkas Excel sering kali sudah cukup. Contoh dan cara mengisinya tersedia gratis.',
        { path: '/buku-kas-kelas', label: 'Lihat contoh buku kas kelas' },
      ],
    ],
    related: [
      '/buku-kas-kelas',
      '/aplikasi-iuran-anggota',
      '/aplikasi-kas-paguyuban-gratis',
      '/buku-kas-karang-taruna',
      '/perlukah-verifikasi-pembayaran-iuran-rt-otomatis',
      '/download-aplikasi-rt',
    ],
  },
  {
    path: '/aplikasi-manajemen-iuran-warga',
    group: 'Panduan',
    type: 'article',
    title: 'Aplikasi Pembayaran Iuran Warga Gratis: Wajib, Sukarela & Kas',
    shortTitle: 'Aplikasi Pembayaran Iuran Warga',
    description:
      'Aplikasi pembayaran iuran warga gratis (Rp 0, tanpa batas anggota & tanpa biaya transaksi/MDR). Dukung tunai, transfer/QRIS, Mode Warga & laporan PDF QR.',
    datePublished: '2026-05-24',
    dateModified: DEFAULT_DATE_MODIFIED,
    changefreq: 'weekly',
    priority: '0.9',
    eyebrow: 'Aplikasi Pembayaran Iuran Warga Gratis',
    tldr:
      'DANAWARGA adalah aplikasi pembayaran iuran warga gratis (Rp 0 tanpa biaya langganan, tanpa batas anggota/KK, tanpa batas transaksi, dan Rp 0 biaya transaksi/MDR) yang menggabungkan dashboard pengurus dan Mode Warga dalam satu aplikasi web/PWA. Mendukung pembayaran tunai, transfer bank, dan QRIS dengan unggah bukti lewat Multi Payment, iuran wajib/bulanan maupun sukarela, koordinator wilayah (Dawis), notifikasi push lintas perangkat, serta laporan PDF bertanda tangan QR.',
    comparisonTable: HOME_COMPARISON_TABLE,
    faqs: [
      [
        'Apakah aplikasi pembayaran iuran warga DANAWARGA gratis tanpa batas anggota?',
        'Ya. DANAWARGA dapat dipakai gratis (Rp 0) tanpa biaya langganan bulanan, tanpa batas jumlah warga/KK, tanpa batas transaksi bulanan, dan Rp 0 biaya transaksi/MDR.',
      ],
      [
        'Apakah tersedia dashboard pengurus sekaligus tampilan untuk warga?',
        'Ya. Pengurus memakai Mode Admin/Bendahara untuk mengelola kas, iuran, dan approval, sedangkan warga memakai Mode Warga untuk cek status lunas, riwayat pembayaran, tabungan, dan info arisan dari HP masing-masing.',
      ],
      [
        'Bisakah mencatat iuran wajib, bulanan, sukarela, dan cicilan sekaligus?',
        'Bisa. Melalui fitur Multi Payment, warga atau bendahara dapat mencatat beberapa jenis iuran, pembayaran beberapa bulan sekaligus, simpanan, maupun angsuran dalam satu kali laporan.',
      ],
      [
        'Apakah pembayaran transfer atau QRIS terverifikasi otomatis?',
        'Tidak, dan itu disengaja. Warga mengunggah foto bukti, lalu admin atau bendahara memeriksa uang yang masuk dan menyetujuinya. Begitu disetujui, pembayaran langsung tercatat ke kas dan status warga ikut diperbarui. Dengan cara ini uang masuk 100% langsung ke rekening komunitas tanpa potongan biaya layanan/MDR maupun PPN gateway.',
        BACA_VERIFIKASI,
      ],
    ],
    related: [
      '/aplikasi-iuran-anggota',
      '/aplikasi-iuran-bulanan-warga',
      '/aplikasi-rt-online-gratis',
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
    title: 'Aplikasi Android Kas, Iuran & Laporan RT | DANAWARGA',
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
    sections: [
      {
        heading: 'Keunggulan Dipakai di HP Android & Lintas Perangkat',
        bullets: [
          'Berbasis web/PWA: langsung buka dari Chrome Android, Safari iPhone, atau browser laptop tanpa menunggu toko aplikasi.',
          'Ringan dan selalu mendapat pembaruan otomatis tanpa mengunduh file APK tidak resmi.',
          'Bisa mencatat kas masuk-keluar, iuran warga, Multi Payment bukti transfer/QRIS, dan tunggakan langsung dari HP.',
          'Mendukung notifikasi push ke semua perangkat serta ekspor laporan PDF bertanda tangan QR gratis.',
        ],
      },
      {
        heading: 'Cara Memasang di HP Android',
        steps: [
          'Buka https://danawarga.id di browser Google Chrome Android.',
          'Ketuk tombol Install atau menu titik tiga Chrome lalu pilih Install app / Add to Home screen.',
          'Ikon DANAWARGA langsung muncul di layar utama HP dan berjalan layar penuh.',
        ],
      },
    ],
    faqs: [
      [
        'Apakah DANAWARGA tersedia di Google Play Store?',
        'Saat ini DANAWARGA berbasis web/PWA (belum di Play Store) sehingga tetap bisa dipasang langsung ke layar utama Android maupun iPhone gratis tanpa file APK.',
      ],
      [
        'Apakah data tetap sinkron saat dibuka di HP dan laptop?',
        'Ya. Semua data tersimpan di server sehingga pengurus dapat mencatat dari HP lalu mencetak laporan PDF dari laptop dengan data yang sama.',
      ],
    ],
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
    title: 'Aplikasi Simpan Pinjam Warga Gratis | DANAWARGA',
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
    sections: [
      {
        heading: 'Fitur Simpan Pinjam Internal di DANAWARGA',
        bullets: [
          'Buku Tabungan anggota: catat simpanan masuk, penarikan, saldo pribadi, kontribusi keluarga, dan riwayat mutasi.',
          'Kartu Pinjaman & jadwal angsuran: lacak pokok pinjaman, jasa/biaya admin sesuai aturan komunitas, dan sisa cicilan.',
          'Penanda tunggakan & kunci pinjaman otomatis bagi anggota yang masih memiliki cicilan telat.',
          'Batas pencairan tunai per komunitas agar pencairan besar tercatat lewat transfer dengan bukti.',
          'Rekap SHU sederhana dan laporan PDF bertanda tangan QR gratis.',
        ],
      },
      {
        heading: 'Bukan Aplikasi Pinjol',
        paragraphs: [
          'DANAWARGA tidak menyalurkan dana pinjaman kepada publik dan tidak melakukan penagihan. Fitur simpan pinjam bersifat opsional dan sepenuhnya digunakan untuk mencatat kas internal komunitas secara mandiri.',
        ],
      },
    ],
    faqs: [
      [
        'Apakah fitur simpan pinjam di DANAWARGA gratis?',
        'Ya. Seluruh pencatatan simpanan, penarikan, pinjaman internal, Buku Tabungan, Kartu Pinjaman, dan laporan PDF tersedia gratis tanpa batas anggota maupun transaksi.',
      ],
      [
        'Apakah warga bisa mengecek saldo tabungan dan sisa pinjamannya sendiri?',
        'Bisa. Warga dapat masuk ke Mode Warga dari HP untuk memantau saldo tabungan, mutasi, serta status cicilan masing-masing.',
      ],
    ],
    related: [
      '/mengelola-simpan-pinjam-warga-rt',
      '/contoh-perhitungan-bunga-simpan-pinjam-rt',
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
    dateModified: '2026-12-30',
    changefreq: 'monthly',
    priority: '0.7',
    eyebrow: 'Arisan Komunitas',
    tldr:
      'DANAWARGA menyediakan fitur aplikasi arisan gratis yang mendukung banyak slot per peserta, pelacakan setoran per periode, kocokan pemenang transparan (termasuk mode simulasi dan kocok ulang), serta pencatatan pencairan dana.',
    sections: [
      {
        heading: 'Fitur Lengkap Aplikasi Arisan Gratis DANAWARGA',
        bullets: [
          'Dukungan multi-slot: satu peserta dapat memegang lebih dari satu tiket arisan sekaligus dengan perhitungan kewajiban otomatis.',
          'Status setoran per periode: terlihat jelas siapa yang sudah lunas dan siapa yang belum setor.',
          'Animasi kocokan botol transparan di HP dengan mode simulasi dan fitur kocok ulang bila peserta wajib hadir.',
          'Pencatatan pencairan dana pemenang yang langsung masuk ke laporan kas arisan.',
          'Dapat digabung dengan iuran RT, simpan pinjam, dan kas komunitas dalam satu akun (multi-komunitas).',
        ],
        // Urutannya dipakai SeoArisanKasPages.jsx: [0] setoran, [1] kocokan.
        gambar: [
          { path: '/panduan-gambar/aplikasi-arisan-setoran-peserta.webp', lebar: 585, tinggi: 1230, hp: true, alt: 'Aplikasi arisan gratis di HP: daftar peserta arisan PKK dengan status setoran lunas dan belum setor', keterangan: 'Daftar peserta dan status setoran di DANAWARGA. Nama pada gambar hanya contoh.' },
          { path: '/panduan-gambar/aplikasi-kocok-arisan-pemenang.webp', lebar: 585, tinggi: 1230, hp: true, alt: 'Hasil aplikasi kocok arisan di HP: botol berhenti dan nama pemenang arisan tampil', keterangan: 'Hasil kocokan di mode simulasi. Nama pada gambar hanya contoh.' },
        ],
      },
    ],
    faqs: [
      [
        'Apakah aplikasi arisan DANAWARGA gratis?',
        'Ya. Pencatatan peserta, setoran, kocokan pemenang, dan pencairan arisan gratis, tanpa biaya langganan. Anda bisa mencobanya dulu lewat akun demo.',
      ],
      [
        'Apakah bisa digunakan untuk arisan PKK, arisan RT, dan arisan keluarga?',
        'Bisa. Pengurus dapat membuat beberapa grup arisan terpisah dalam satu komunitas, masing-masing dengan peserta dan nominal setoran sendiri.',
      ],
      [
        'Apa bedanya aplikasi kocok arisan dan aplikasi arisan?',
        'Aplikasi kocok arisan hanya memilih nama pemenang. Aplikasi arisan juga mencatat peserta, slot, setoran setiap bulan, dan pencairan ke pemenang. Di DANAWARGA, kocokan dan catatannya ada di satu tempat.',
      ],
      [
        'Apakah bisa spin arisan dengan roda putar?',
        'Bisa, lewat alat kocok arisan online kami yang gratis dan tanpa login. Kocokan di dalam aplikasi memakai animasi botol, dan hasil yang disahkan langsung tersimpan di riwayat arisan.',
        { path: '/aplikasi-kocok-arisan-online', label: 'Buka alat spin arisan' },
      ],
      [
        'Bagaimana cara mengetahui siapa yang belum setor arisan?',
        'Buka grup arisan dan pilih bulannya. Setiap peserta diberi tanda Lunas, Menunggu, atau Belum setor. Pengurus juga bisa menyalin pesan pengingat untuk dikirim ke grup WhatsApp.',
      ],
      [
        'Apakah aplikasi ini menyediakan kelompok arisan untuk diikuti?',
        'Tidak. DANAWARGA adalah alat bantu untuk mengelola kelompok arisan Anda sendiri. Pengumpulan dana, aturan kelompok, dan penyerahan uang dilakukan oleh pengurus serta peserta komunitas.',
      ],
      [
        'Apakah bisa digunakan dari HP?',
        'Bisa. DANAWARGA dibuka lewat browser HP dan bisa dipasang di layar utama, jadi catatan arisan dapat dilihat saat pertemuan berlangsung.',
      ],
    ],
    related: [
      '/aplikasi-kocok-arisan-online',
      '/panduan/arisan-pkk',
      '/aplikasi-kas-pkk-dasawisma',
      '/aplikasi-iuran-anggota',
      '/buku-kas-rt-excel',
      '/aplikasi-iuran-kas-rt-rw',
      '/aplikasi-simpan-pinjam-warga',
    ],
  },
  {
    path: '/buku-kas-rt-excel',
    group: 'Panduan',
    type: 'article',
    title: 'Buku Kas RT Excel Gratis: Template + Contoh Pembukuan Kas RT',
    h1: 'Buku Kas RT Excel: Template Gratis dan Contoh Pembukuan',
    shortTitle: 'Buku Kas RT Excel',
    description:
      'Unduh 2 template buku kas RT Excel gratis tanpa login. Lengkap dengan contoh pembukuan kas RT, susunan kolom, dan laporan keuangan RT yang terisi otomatis.',
    datePublished: '2026-10-09',
    dateModified: '2026-12-29',
    changefreq: 'monthly',
    priority: '0.85',
    eyebrow: 'Template & Contoh Pembukuan',
    tldr:
      'Buku kas RT minimal memuat lima kolom: tanggal, uraian, uang masuk, uang keluar, dan saldo. Saldo dihitung dari saldo sebelumnya ditambah uang masuk dikurangi uang keluar. Di halaman ini ada dua template Excel gratis: buku kas bulanan yang sederhana, dan buku kas tahunan yang laporan keuangannya terisi sendiri.',
    unduhan: {
      judul: 'Unduh Template Buku Kas RT (Excel)',
      isi: 'Gratis, tanpa login. Buku kas bulanan cocok untuk transaksi yang sedikit dan memuat rekap iuran per warga. Buku kas tahunan cocok kalau Anda ingin laporan bulanan dan rekap setahun terhitung sendiri.',
      berkas: [
        { path: '/unduhan/buku-kas-rt-tahunan.xlsx', label: 'Buku Kas Tahunan + Laporan' },
        { path: '/template-buku-kas-rt-danawarga.xlsx', label: 'Buku Kas Bulanan' },
      ],
    },
    sections: [
      {
        heading: 'Kolom yang Wajib Ada di Buku Kas RT',
        tabel: {
          caption: 'Susunan kolom buku kas RT',
          headers: ['Kolom', 'Isinya'],
          polos: true,
          rows: [
            ['Tanggal', 'Hari uang benar-benar diterima atau dibayarkan'],
            ['Uraian', 'Keterangan singkat, misalnya "Iuran November, 32 KK"'],
            ['Masuk', 'Jumlah uang yang diterima'],
            ['Keluar', 'Jumlah uang yang dibayarkan'],
            ['Saldo', 'Saldo sebelumnya + masuk - keluar'],
          ],
        },
        paragraphs: [
          'Lima kolom ini sudah cukup untuk memulai. Tambahkan nomor bukti supaya nota mudah dicari, dan pos supaya pengeluaran bisa dikelompokkan, misalnya kebersihan atau dana sosial.',
        ],
      },
      {
        heading: 'Contoh Pembukuan Kas RT',
        paragraphs: [
          'Contoh ini memakai RT dengan 40 KK dan iuran Rp50.000 per bulan. Saldo awal November Rp4.250.000. Nama dan angkanya hanya contoh.',
        ],
        tabel: {
          caption: 'Contoh pembukuan kas RT bulan November 2026 (dalam rupiah)',
          headers: ['Tanggal dan uraian', 'Masuk', 'Keluar', 'Saldo'],
          ringkas: true,
          polos: true,
          rows: [
            ['1 Nov: Saldo awal', '-', '-', '4.250.000'],
            ['5 Nov: Iuran November, 32 KK', '1.600.000', '-', '5.850.000'],
            ['6 Nov: Honor petugas kebersihan', '-', '600.000', '5.250.000'],
            ['10 Nov: Iuran rapel November-Desember, 4 KK', '400.000', '-', '5.650.000'],
            ['12 Nov: Lampu jalan LED, 2 buah', '-', '170.000', '5.480.000'],
            ['15 Nov: Konsumsi kerja bakti', '-', '225.000', '5.255.000'],
            ['20 Nov: Santunan warga sakit', '-', '300.000', '4.955.000'],
            ['25 Nov: Listrik pos ronda', '-', '150.000', '4.805.000'],
            ['28 Nov: Donasi warga', '500.000', '-', '5.305.000'],
            ['Jumlah', '2.500.000', '1.445.000', '5.305.000'],
          ],
        },
        gambar: [{ path: '/panduan-gambar/contoh-pembukuan-kas-rt.webp', lebar: 1000, tinggi: 274, alt: 'Contoh pembukuan kas RT di Excel dengan kolom tanggal, nomor bukti, uraian, pos, masuk, keluar, dan saldo', keterangan: 'Contoh yang sama di template Buku Kas Tahunan.' }],
      },
      {
        heading: 'Cara Mengisi Buku Kas RT di Excel',
        steps: [
          'Isi saldo awal dari uang tunai dan saldo rekening yang sudah dihitung.',
          'Catat transaksi pada hari yang sama, satu transaksi satu baris, tanpa melewati baris.',
          'Beri nomor pada nota, lalu tulis nomornya di buku kas.',
          'Biarkan kolom saldo terhitung sendiri. Jangan mengetik angka di atas rumusnya.',
          'Di akhir bulan, cocokkan saldo dengan uang tunai dan rekening.',
        ],
        catatan:
          'Bedakan tanggal bayar dan bulan iuran. Pada contoh tadi, 4 KK membayar iuran Desember pada bulan November. Uangnya dicatat masuk di November, sedangkan status lunasnya ditulis untuk Desember.',
      },
      {
        heading: 'Laporan Keuangan RT yang Benar',
        paragraphs: [
          'Buku kas mencatat setiap transaksi, sedangkan laporan keuangan merangkumnya supaya warga cepat paham. Laporan yang baik menjawab empat hal: uang awalnya berapa, masuk dari mana, keluar untuk apa, dan sisanya berapa.',
          'Dari contoh tadi: saldo awal Rp4.250.000, pemasukan Rp2.500.000, pengeluaran Rp1.445.000, sehingga saldo akhirnya Rp5.305.000. Uang tunai Rp1.305.000 dan saldo rekening Rp4.000.000 juga berjumlah Rp5.305.000, jadi selisihnya nol dan laporan siap dibagikan.',
        ],
        bullets: [
          'Kelompokkan pemasukan dan pengeluaran per pos, jangan hanya menulis totalnya.',
          'Pastikan saldo awal sama dengan saldo akhir laporan sebelumnya.',
          'Sebutkan iuran yang belum terkumpul, tanpa mempermalukan warga di grup.',
          'Lampirkan foto nota untuk pengeluaran besar.',
          'Minta ketua RT ikut memeriksa sebelum laporan dibagikan.',
        ],
        gambar: [{ path: '/panduan-gambar/contoh-laporan-keuangan-rt.webp', lebar: 800, tinggi: 857, alt: 'Contoh laporan keuangan RT di Excel berisi saldo awal, pemasukan, pengeluaran per pos, saldo akhir, dan pencocokan uang', keterangan: 'Laporan di template Buku Kas Tahunan. Angkanya terisi dari buku kas.' }],
      },
      {
        heading: 'Kapan Excel Mulai Merepotkan?',
        bullets: [
          'Berkasnya ada beberapa versi dan tidak jelas mana yang terbaru.',
          'Rumus terhapus saat diedit dari HP.',
          'Warga membayar beberapa bulan sekaligus, lalu status iurannya harus dicocokkan satu per satu.',
          'Bukti transfer tersebar di chat dan sulit dicari lagi.',
          'Pengurus berganti dan harus mempelajari banyak lembar.',
        ],
        catatan: 'Kalau transaksinya masih sedikit dan satu orang yang mengurus, Excel sudah cukup. Tidak perlu buru-buru pindah.',
      },
      {
        heading: 'Pindah dari Excel ke Aplikasi Buku Kas RT',
        steps: [
          'Tentukan tanggal mulai, misalnya awal bulan depan.',
          'Cocokkan saldo buku dengan uang tunai dan rekening pada tanggal itu.',
          'Masukkan saldo tersebut sebagai saldo awal. Jangan masukkan lagi transaksi lama, supaya uangnya tidak terhitung dua kali.',
          'Simpan berkas Excel lama sebagai arsip.',
        ],
      },
    ],
    comparisonTable: {
      caption: 'Buku Kas RT Excel atau Aplikasi?',
      headers: ['Kebutuhan', 'Excel', 'Aplikasi DANAWARGA'],
      rows: [
        ['Biaya', 'Template gratis', 'Gratis'],
        ['Tanpa internet', 'Bisa', 'Perlu internet'],
        ['Mengubah susunan kolom', 'Bebas', 'Mengikuti aplikasi'],
        ['Saldo terhitung sendiri', 'Ya, selama rumusnya utuh', 'Ya'],
        ['Status iuran setiap warga', 'Diisi sendiri', 'Ikut berubah saat pembayaran dicatat'],
        ['Warga melihat laporan', 'Berkas dikirim', 'Lewat aplikasi atau PDF'],
        ['Bukti transfer', 'Disimpan terpisah', 'Menempel pada pembayaran'],
        ['Dipakai beberapa pengurus', 'Rawan beda versi', 'Satu catatan bersama'],
      ],
    },
    faqs: [
      [
        'Apakah template buku kas RT Excel ini gratis?',
        'Ya. Kedua berkas .xlsx bisa diunduh tanpa login, lalu diubah, dicetak, dan dibagikan.',
      ],
      [
        'Apakah bisa dibuka di Google Sheets atau HP?',
        'Bisa. Unggah berkasnya ke Google Drive, lalu buka dengan Google Sheets. Mengisi di laptop lebih nyaman karena kolomnya lebar.',
      ],
      [
        'Apa bedanya buku kas dan laporan keuangan RT?',
        'Buku kas mencatat semua transaksi menurut tanggal. Laporan keuangan merangkumnya per bulan atau per tahun, dikelompokkan menurut pos.',
        { path: '/contoh-laporan-kas-rt-bulanan', label: 'Lihat contoh laporan kas RT bulanan' },
      ],
      [
        'Bagaimana kalau saldo buku tidak sama dengan uang yang ada?',
        'Periksa transaksi yang belum dicatat, angka yang salah ketik, dan nota yang tertinggal. Jangan langsung mengubah saldo supaya terlihat cocok.',
        { path: '/cara-mencocokkan-kas-tunai-dan-bank', label: 'Baca cara mencocokkan kas tunai dan bank' },
      ],
      [
        'Adakah aplikasi buku kas RT yang gratis?',
        'Ada. DANAWARGA gratis untuk mencatat kas, iuran, dan laporan RT tanpa batas jumlah warga atau transaksi.',
        { path: '/aplikasi-iuran-kas-rt-rw', label: 'Lihat aplikasi iuran dan kas RT/RW' },
      ],
    ],
    ctaPanel: {
      judul: 'Mau Buku Kas yang Mengisi Status Iuran Sendiri?',
      isi: 'Masuk dengan akun demo untuk melihat buku kas, tagihan, tunggakan, dan laporan RT yang sudah terisi contoh. Gratis.',
    },
    related: [
      '/aplikasi-iuran-kas-rt-rw',
      '/contoh-laporan-kas-rt-bulanan',
      '/cara-mencocokkan-kas-tunai-dan-bank',
      '/contoh-laporan-pertanggungjawaban-bendahara-rt',
      '/contoh-kartu-iuran-rt',
      '/tugas-bendahara-rt',
      '/aplikasi-kas-rt-vs-excel',
      '/panduan-migrasi-excel-ke-danawarga',
    ],
  },
  {
    path: '/iuran-jimpitan-rt-digital',
    group: 'Fitur',
    type: 'article',
    title: 'Aplikasi Jimpitan Warga RT Online Gratis | DANAWARGA',
    shortTitle: 'Aplikasi Jimpitan RT Online',
    description:
      'Aplikasi jimpitan warga RT online gratis (Rp 0, tanpa batas KK & transaksi). Catat setoran rutin lewat koordinator/Dawis, kas, tunggakan, dan laporan PDF QR.',
    datePublished: '2026-05-24',
    dateModified: DEFAULT_DATE_MODIFIED,
    changefreq: 'weekly',
    priority: '0.85',
    eyebrow: 'Aplikasi Jimpitan Digital Gratis',
    tldr:
      'DANAWARGA dapat digunakan sebagai aplikasi jimpitan warga RT online gratis (Rp 0 tanpa biaya langganan, tanpa masa uji coba terbatas, dan tanpa batas KK/transaksi). Pengurus dan koordinator wilayah (Dawis) dapat mencatat setoran rutin warga dari HP, memisahkan kas jimpitan dari kas RT, memantau tunggakan, serta membagikan laporan PDF bertanda tangan QR.',
    sections: [
      {
        heading: 'Fitur Pencatatan Jimpitan Warga di DANAWARGA',
        bullets: [
          'Koordinator wilayah (Dawis) & setoran kolektif untuk pencatatan jimpitan rutin dari pintu ke pintu.',
          'Pemisahan kas jimpitan dari kas RT, keamanan, kebersihan, atau arisan.',
          'Mendukung pencatatan tunai maupun transfer/QRIS dengan unggah bukti foto (approval manual, pencatatan otomatis).',
          'Warga dapat memantau status setoran dan saldo kas jimpitan langsung dari Mode Warga di HP.',
          'Laporan PDF bertanda tangan QR gratis — tidak perlu bayar per unit atau per bulan.',
        ],
      },
      {
        heading: 'Tanpa Trial Terbatas & Tanpa Biaya per KK',
        paragraphs: [
          'Berbeda dari aplikasi jimpitan berbayar yang memakai uji coba 7–30 hari atau tarif per rumah per bulan, DANAWARGA dapat digunakan gratis (Rp 0) tanpa batas jumlah rumah/warga dan tanpa batas transaksi kas.',
          'Catatan jujur: saat ini DANAWARGA berfokus pada pencatatan setoran uang & rekap kolektif oleh pengurus/koordinator (belum menyediakan fitur scan QR fisik per rumah atau pencatatan beras).',
        ],
      },
    ],
    comparisonTable: HOME_COMPARISON_TABLE,
    faqs: [
      [
        'Apakah aplikasi jimpitan warga RT online DANAWARGA gratis?',
        'Ya. DANAWARGA gratis (Rp 0) tanpa batas jumlah warga/KK, tanpa biaya per rumah per bulan, dan tanpa masa uji coba terbatas.',
      ],
      [
        'Siapa yang mencatat setoran jimpitan warga?',
        'Setoran dapat dicatat oleh bendahara, admin RT, atau koordinator wilayah (Dawis) lewat HP, sementara warga dapat mengecek status dan laporan kasnya langsung dari akun masing-masing.',
      ],
      [
        'Apakah kas jimpitan bisa dipisahkan dari kas RT lainnya?',
        'Bisa. DANAWARGA mendukung beberapa kas sehingga kas jimpitan tetap terpisah rapi dari kas RT, arisan, maupun simpan pinjam.',
      ],
    ],
    related: [
      '/aplikasi-iuran-bulanan-warga',
      '/aplikasi-iuran-lingkungan-digital',
      '/aplikasi-iuran-kas-rt-rw',
      '/aplikasi-rt-online-gratis',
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
      '/administrasi-rt',
      '/surat',
      '/aplikasi-pendataan-warga-gratis',
      '/aplikasi-lapor-tamu-rt',
      '/pencatatan-inventaris-barang-rt',
      '/aplikasi-data-warga-rt-digital',
      '/aplikasi-rt-pintar',
      '/aplikasi-iuran-kas-rt-rw',
    ],
  },
  {
    path: '/aplikasi-rt-rw-resmi-indonesia',
    group: 'Edukasi',
    type: 'article',
    title: 'Aplikasi RT RW di Indonesia: Cara Memilih yang Aman & Gratis',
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
    path: '/aplikasi-rt-gratis-proyek-sosial',
    group: 'Brand',
    type: 'article',
    title: 'Aplikasi RT Gratis dari Proyek Sosial Indonesia',
    shortTitle: 'Proyek Sosial DANAWARGA',
    description:
      'DANAWARGA adalah proyek sosial kemasyarakatan: aplikasi RT gratis untuk iuran, kas, dan arisan. Simak siapa pembuatnya, kenapa gratis, dan batasannya.',
    datePublished: '2026-12-23',
    dateModified: '2026-12-23',
    changefreq: 'weekly',
    priority: '0.9',
    eyebrow: 'Proyek Sosial Kemasyarakatan',
    tldr:
      'DANAWARGA adalah proyek sosial nonkomersial dari aktivis kemasyarakatan Indonesia. Bentuknya aplikasi untuk mencatat iuran, kas, arisan, dan administrasi RT/RW atau komunitas. Semua fiturnya gratis, tanpa langganan, tanpa batas anggota, dan tanpa potongan transaksi. Uang warga tidak lewat aplikasi, melainkan tetap di kas atau rekening komunitas.',
    sections: [
      {
        heading: 'Kenapa DANAWARGA Dibuat sebagai Proyek Sosial?',
        paragraphs: [
          'Banyak pengurus RT bekerja sukarela. Mereka mengumpulkan iuran, membayar petugas, lalu membuat laporan di sela pekerjaan utama. Uang yang dikelola milik bersama, tetapi alat mencatatnya sering hanya buku tulis dan ingatan.',
          'DANAWARGA berawal dari kebutuhan mencatat kas di lingkungan sendiri. Setelah terasa manfaatnya, aplikasi ini dibagikan supaya lingkungan lain tidak perlu memulai dari nol. Kas RT sebaiknya dipakai untuk warga, bukan untuk membayar langganan aplikasi.',
        ],
      },
      {
        heading: 'Apa Artinya "Gratis" di DANAWARGA?',
        daftarFitur: true,
        bullets: [
          'Tanpa langganan: tidak ada tagihan bulanan atau tahunan untuk komunitas maupun warga.',
          'Tanpa paket berbayar: laporan PDF, arisan, simpan pinjam, dan fitur lainnya terbuka untuk semua.',
          'Tanpa batas anggota: RT kecil dan perumahan besar memakai aplikasi yang sama.',
          'Tanpa potongan: iuran yang ditransfer warga masuk ke rekening komunitas, tidak melewati DANAWARGA.',
          'Tanpa kartu kredit: mendaftar cukup dari HP atau laptop.',
        ],
      },
      {
        heading: 'Siapa yang Boleh Memakai?',
        bullets: [
          'RT, RW, dan pengelola perumahan.',
          'PKK, dasawisma, dan karang taruna.',
          'Pengurus masjid, mushola, dan kelompok pengajian.',
          'Paguyuban, kelompok arisan, dan komunitas hobi.',
          'Koperasi kecil atau kelompok simpan pinjam yang dananya dari dan untuk anggotanya sendiri.',
        ],
      },
      {
        heading: 'Manfaat yang Ingin Dicapai',
        daftarFitur: true,
        bullets: [
          'Kas lebih terbuka: warga bisa melihat laporan tanpa harus menunggu rapat.',
          'Pengurus lebih terlindungi: setiap pengeluaran punya catatan dan bisa disertai foto nota.',
          'Pergantian pengurus lebih mudah: catatan tidak ikut hilang bersama buku atau HP pengurus lama.',
          'Warga yang tidak memakai HP tetap ikut: iurannya bisa dicatat oleh pengurus atau koordinator.',
        ],
      },
      {
        heading: 'Yang Perlu Diketahui dengan Jujur',
        bullets: [
          'DANAWARGA dikembangkan secara mandiri. Ini bukan aplikasi resmi pemerintah, kelurahan, atau desa.',
          'DANAWARGA bukan bank, bukan dompet digital, dan bukan aplikasi pinjol. Aplikasi hanya mencatat.',
          'Pembayaran transfer dan QRIS tetap diperiksa pengurus. Aplikasi tidak mengecek rekening secara otomatis.',
          'Aplikasi dibuka lewat danawarga.id dan bisa dipasang ke layar utama HP. Belum tersedia di Play Store atau App Store.',
          'Simpan laporan PDF secara berkala. Kebiasaan ini baik untuk catatan digital apa pun.',
        ],
      },
      {
        heading: 'Cara Ikut Membantu Proyek Ini',
        steps: [
          'Pakai di lingkungan Anda, lalu ceritakan bagian yang masih menyulitkan.',
          'Bantu pengurus lain yang belum terbiasa mencatat lewat HP.',
          'Bagikan danawarga.id ke RT, PKK, masjid, atau paguyuban yang membutuhkan.',
          `Kirim saran atau laporan kendala ke ${CONTACT_EMAIL}.`,
        ],
      },
    ],
    comparisonTable: {
      caption: 'DANAWARGA Dibandingkan Aplikasi Berlangganan pada Umumnya',
      polos: true,
      headers: ['Hal', 'DANAWARGA', 'Aplikasi Berlangganan'],
      rows: [
        ['Tujuan', 'Proyek sosial nonkomersial', 'Usaha komersial'],
        ['Biaya', 'Rp0 untuk semua fitur', 'Umumnya per bulan, per unit, atau per paket'],
        ['Jumlah anggota', 'Tidak dibatasi', 'Biasanya mengikuti paket'],
        ['Uang warga', 'Langsung ke kas atau rekening komunitas', 'Tergantung layanan, ada yang lewat penyedia pembayaran'],
        ['Pencocokan pembayaran', 'Diperiksa pengurus dari bukti transfer', 'Sebagian menyediakan pencocokan otomatis'],
        ['Bantuan', 'Lewat email dan panduan di situs', 'Umumnya ada tim layanan pelanggan'],
      ],
    },
    faqs: [
      [
        'Apakah DANAWARGA benar-benar gratis?',
        'Ya. Semua fitur bisa dipakai tanpa langganan, tanpa biaya per anggota, dan tanpa potongan transaksi.',
      ],
      [
        'Siapa yang membuat DANAWARGA?',
        'DANAWARGA adalah proyek sosial dari aktivis kemasyarakatan Indonesia. Awalnya dibuat untuk mencatat kas di lingkungan sendiri, lalu dibagikan dan terus dikembangkan untuk komunitas lain.',
      ],
      [
        'Apakah DANAWARGA aplikasi milik pemerintah?',
        'Bukan. DANAWARGA adalah inisiatif masyarakat yang dikembangkan secara mandiri. Data yang diminta kelurahan atau desa tetap disampaikan lewat jalur resminya.',
      ],
      [
        'Kalau gratis, apakah data warga dijual?',
        'Tidak. DANAWARGA berkomitmen tidak menjual atau menyebarkan data komunitas kepada pihak ketiga tanpa izin. Data setiap komunitas juga dicatat terpisah.',
      ],
      [
        'Apakah uang iuran disimpan oleh DANAWARGA?',
        'Tidak. Uang tetap di kas atau rekening komunitas. DANAWARGA hanya menyimpan catatannya.',
      ],
    ],
    ctaPanel: {
      judul: 'Mau Mencobanya di Lingkungan Anda?',
      isi: 'Lihat dulu isinya dengan akun demo. Kalau cocok, daftarkan komunitas Anda sendiri tanpa biaya.',
    },
    related: [
      '/aplikasi-iuran-warga-rt-yang-aman',
      '/apa-itu-danawarga',
      '/about',
      '/kebijakan-privasi',
      '/danawarga-bukan-aplikasi-pinjol',
      '/aplikasi-bendahara-rt-rw-terlengkap',
      '/aplikasi-kas-pkk-dasawisma',
      '/aplikasi-kas-paguyuban-gratis',
      '/aplikasi-kas-masjid-gratis',
    ],
  },
  {
    path: '/apa-itu-danawarga',
    group: 'Brand',
    type: 'article',
    title: 'Apa Itu DANAWARGA? Proyek Sosial Aplikasi Kas RT Gratis',
    shortTitle: 'Apa Itu DANAWARGA?',
    description:
      'DANAWARGA adalah proyek sosial nonkomersial: aplikasi gratis untuk mencatat iuran, kas, dan arisan RT/RW serta komunitas. Bukan bank dan bukan pinjol.',
    datePublished: '2026-05-12',
    dateModified: '2026-12-23',
    changefreq: 'monthly',
    priority: '0.8',
    eyebrow: 'Tentang DANAWARGA',
    tldr:
      'DANAWARGA adalah proyek sosial nonkomersial dari Indonesia berupa aplikasi gratis untuk mencatat keuangan dan administrasi komunitas, seperti RT/RW, arisan, masjid, PKK, dan paguyuban. DANAWARGA bukan bank, bukan dompet digital, dan bukan aplikasi pinjol. Uang tetap dipegang komunitas masing-masing.',
    sections: [
      {
        heading: 'DANAWARGA adalah Proyek Sosial',
        paragraphs: [
          'DANAWARGA dibuat oleh aktivis kemasyarakatan Indonesia. Berawal dari kebutuhan mencatat kas di lingkungan sendiri, aplikasi ini dibagikan gratis untuk komunitas lain dan terus dikembangkan. Tidak ada langganan, paket berbayar, atau potongan transaksi.',
        ],
      },
      {
        heading: 'Apa Saja yang Bisa Dikelola di DANAWARGA?',
        daftarFitur: true,
        bullets: [
          'Iuran: beberapa jenis iuran, daftar tunggakan, bukti transfer atau QRIS, dan koordinator pengumpul iuran.',
          'Kas: uang masuk dan keluar per kas, foto nota, dan laporan PDF.',
          'Arisan: peserta, setoran, kocokan, dan pencairan pemenang.',
          'Simpan pinjam: tabungan, pinjaman, dan angsuran anggota. Fitur ini bisa dimatikan.',
          'Administrasi: data warga, inventaris, arsip dokumen, pengumuman, dan polling.',
          'Beberapa komunitas: satu akun bisa ikut atau mengelola lebih dari satu komunitas dengan data terpisah.',
        ],
      },
      {
        heading: 'DANAWARGA Hanya Mencatat, Tidak Mengelola Uang',
        paragraphs: [
          'DANAWARGA tidak menyimpan, menyalurkan, atau menjamin uang komunitas. Pembayaran warga langsung masuk ke kas atau rekening komunitasnya.',
          'DANAWARGA juga bukan lembaga keuangan, koperasi, atau penyelenggara pinjaman. Kalau komunitas memakai fitur simpan pinjam, persetujuan, pencairan, dan aturannya ditentukan pengurus dan anggotanya sendiri.',
        ],
      },
      {
        heading: 'Siapa yang Bertanggung Jawab atas Data Komunitas?',
        paragraphs: [
          'Setiap komunitas punya admin yang mengelola akun, data anggota, dan catatan keuangannya. Admin perlu memastikan data yang dimasukkan benar serta menjaga kerahasiaan username dan password.',
          'Data yang dimasukkan adalah milik komunitas. DANAWARGA berkomitmen tidak menjual atau menyebarkannya kepada pihak ketiga tanpa izin. Untuk pengembangan layanan, data dapat dipakai dalam bentuk gabungan dan anonim, tanpa menampilkan identitas anggota atau komunitas.',
        ],
      },
      {
        heading: 'Batasan Penggunaan',
        bullets: [
          'DANAWARGA hanya untuk pengelolaan komunitas yang sah, bukan untuk penipuan, penggelapan dana, atau kegiatan yang melanggar hukum.',
          'Gangguan teknis, pemeliharaan, atau pembaruan sistem dapat terjadi sewaktu-waktu.',
          'Kesalahan input, perselisihan internal, keputusan pinjaman, dan penggunaan dana menjadi tanggung jawab komunitas masing-masing.',
        ],
      },
    ],
    faqs: [
      [
        'Apakah DANAWARGA gratis tanpa biaya langganan?',
        'Ya. DANAWARGA gratis tanpa biaya langganan bulanan, tanpa batas anggota, dan tanpa batas transaksi kas.',
      ],
      [
        'Apakah DANAWARGA menyimpan uang warga?',
        'Tidak. DANAWARGA adalah alat bantu pencatatan. Uang transfer atau QRIS warga langsung masuk ke rekening komunitas masing-masing.',
      ],
      [
        'Apakah DANAWARGA proyek komersial?',
        'Bukan. DANAWARGA adalah proyek sosial nonkomersial dari aktivis kemasyarakatan Indonesia untuk membantu pengurus RT/RW dan komunitas.',
      ],
      [
        'Apakah DANAWARGA sama dengan aplikasi pinjol?',
        'Tidak. DANAWARGA tidak memberi pinjaman kepada siapa pun dan tidak melakukan penagihan. Fitur simpan pinjam hanya mencatat dana milik anggota komunitas itu sendiri.',
      ],
    ],
    ctaPanel: {
      judul: 'Mau Melihat Langsung Isinya?',
      isi: 'Masuk dengan akun demo untuk melihat iuran, kas, arisan, dan laporannya dari HP atau laptop.',
    },
    related: [
      '/aplikasi-rt-gratis-proyek-sosial',
      '/danaku-aplikasi-catatan-keuangan-pribadi',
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
    sections: [
      {
        heading: 'Perbedaan DANAWARGA dengan Aplikasi Pinjol',
        bullets: [
          'Sumber dana: pinjol menyalurkan dana perusahaan/pihak ketiga; di DANAWARGA dana murni berasal dari kas internal komunitas sendiri.',
          'Fungsi aplikasi: DANAWARGA hanya mencatat transaksi simpanan, pinjaman, dan angsuran agar pengurus serta anggota melihat riwayat yang transparan.',
          'Penagihan & akses perangkat: DANAWARGA tidak melakukan penagihan dan tidak meminta akses daftar kontak/telepon HP warga.',
          'Sifat fitur: modul simpan pinjam bersifat opsional dan dapat dimatikan bila komunitas hanya memakai fitur iuran, kas, atau arisan.',
        ],
      },
    ],
    faqs: [
      [
        'Apakah DANAWARGA memberikan pinjaman uang kepada masyarakat umum?',
        'Tidak. DANAWARGA bukan aplikasi pinjol dan tidak menyalurkan pinjaman kepada publik.',
      ],
      [
        'Siapa yang menentukan aturan simpan pinjam di dalam DANAWARGA?',
        'Seluruh aturan, besaran pinjaman, jadwal angsuran, dan keputusan persetujuan sepenuhnya berada di tangan pengurus dan anggota komunitas masing-masing.',
      ],
    ],
    related: [
      '/mengelola-simpan-pinjam-warga-rt',
      '/aplikasi-iuran-warga-rt-yang-aman',
      '/aplikasi-rt-gratis-proyek-sosial',
      '/apa-itu-danawarga',
      '/aplikasi-simpan-pinjam-warga',
      '/about',
    ],
  },
  {
    path: '/aplikasi-sapa-warga-rt-digital',
    group: 'Edukasi',
    type: 'article',
    title: 'Aplikasi Sapa Warga untuk RT: Pengumuman, Polling & Aspirasi',
    shortTitle: 'Sapa Warga & Komunikasi RT',
    description:
      'Cara menyapa warga RT lewat aplikasi: pengumuman ke HP, polling, dan kotak aspirasi. Lengkap dengan contoh pesan siap salin untuk pengurus.',
    datePublished: '2026-05-24',
    dateModified: '2026-12-30',
    changefreq: 'monthly',
    priority: '0.6',
    eyebrow: 'Komunikasi Warga',
    tldr:
      'Grup WhatsApp cocok untuk obrolan cepat, tetapi pengumuman penting mudah tenggelam. Di DANAWARGA, pengurus bisa memasang pengumuman di halaman depan, mengirim notifikasi ke HP warga, membuat polling, dan menerima pesan pribadi dari warga. DANAWARGA bukan aplikasi Sapawarga milik pemerintah daerah.',
    sections: [
      {
        heading: 'Sapawarga Pemerintah atau Aplikasi RT?',
        paragraphs: [
          'Nama Sapawarga dikenal sebagai layanan digital pemerintah, terutama di Jawa Barat. Kalau yang Anda cari layanan itu, gunakan aplikasi resmi pemerintah daerah.',
          'DANAWARGA berbeda. Aplikasi ini dibuat secara independen untuk urusan di dalam RT, RW, atau komunitas: mengabari warga, mencatat iuran, dan membagikan laporan kas.',
        ],
      },
      {
        heading: 'Empat Cara Menyapa Warga dari Aplikasi',
        daftarFitur: true,
        bullets: [
          'Pengumuman di halaman depan: terlihat setiap kali warga membuka aplikasi, jadi tidak tenggelam oleh obrolan.',
          'Broadcast: notifikasi singkat ke HP warga yang sudah masuk dan mengizinkan notifikasi. Isinya sampai 220 huruf.',
          'Polling: warga memilih jawaban, hasilnya terhitung sendiri, dan batas waktunya bisa diatur.',
          'Kata Warga: ada obrolan bersama, dan ada Kata Saya untuk saran atau keluhan yang hanya dibaca pengirim dan pengurus.',
        ],
        gambar: [GAMBAR.appPengumuman],
      },
      {
        heading: 'Kapan Memakai WhatsApp, Kapan Memakai Aplikasi?',
        paragraphs: [
          'Keduanya tidak perlu dipertentangkan. Grup WhatsApp tetap dipakai, sedangkan aplikasi menyimpan hal yang harus mudah dicari lagi.',
        ],
        tabel: {
          caption: 'Pilihan Saluran untuk Setiap Kabar',
          polos: true,
          headers: ['Kabar', 'Saluran yang Cocok', 'Alasannya'],
          rows: [
            ['Air mati, ronda, kejadian mendadak', 'Grup WhatsApp atau telepon', 'Perlu sampai saat itu juga'],
            ['Jadwal kerja bakti atau rapat', 'Pengumuman, lalu ingatkan dengan broadcast', 'Warga bisa mengecek lagi tanggalnya'],
            ['Memilih tanggal atau besaran iuran', 'Polling', 'Jawaban terhitung, tidak perlu merekap chat'],
            ['Keluhan tentang tetangga', 'Kata Saya', 'Tidak dibaca seluruh warga'],
            ['Laporan kas bulanan', 'Laporan di aplikasi, tautan dibagikan ke grup', 'Angkanya sama untuk semua warga'],
          ],
        },
      },
      {
        heading: 'Contoh Pesan Siap Salin',
        paragraphs: ['Pesan yang baik menjawab empat hal: apa, kapan, di mana, dan warga harus berbuat apa. Ganti bagian dalam kurung siku.'],
        quoteBoxes: [
          {
            title: 'Kerja Bakti',
            text: 'Kerja bakti RT [05], Minggu [10 Januari] pukul [07.00]. Kumpul di [balai warga]. Mohon membawa [sapu dan cangkul]. Yang berhalangan boleh mengabari [nama pengurus].',
          },
          {
            title: 'Pengingat Iuran',
            text: 'Iuran bulan [Januari] sudah bisa dibayar, tunai lewat [koordinator] atau transfer. Status pembayaran bisa dicek di menu Iuran. Terima kasih untuk yang sudah membayar.',
          },
          {
            title: 'Menyambut Warga Baru',
            text: 'Selamat datang di RT [05], Bapak/Ibu [nama]. Iuran bulanan Rp[50.000], ronda setiap [Sabtu]. Kalau perlu surat pengantar atau bantuan, hubungi [nama pengurus] di [nomor].',
          },
        ],
      },
      {
        heading: 'Kebiasaan Kecil yang Membuat Warga Membaca',
        bullets: [
          'Satu pesan untuk satu urusan. Pengumuman yang panjang jarang dibaca sampai habis.',
          'Kirim notifikasi seperlunya, misalnya satu atau dua kali seminggu, supaya warga tidak mematikannya.',
          'Tulis hasil keputusan sesudah polling selesai. Warga perlu tahu suaranya dipakai.',
          'Jangan menulis nama penunggak di pengumuman atau grup. Ingatkan orangnya secara pribadi.',
          'Warga lanjut usia yang tidak memakai HP tetap perlu didatangi atau dititipi kabar lewat tetangga.',
        ],
        tautan: ['Untuk menagih tanpa menyinggung, pakai', '/contoh-pesan-tagih-iuran-rt-wa', 'contoh pesan tagih iuran lewat WhatsApp', 'yang sudah disiapkan.'],
      },
    ],
    faqs: [
      [
        'Apakah DANAWARGA sama dengan Sapawarga Jawa Barat?',
        'Tidak. Sapawarga adalah layanan pemerintah, sedangkan DANAWARGA aplikasi independen untuk pengurus dan warga di satu komunitas.',
      ],
      [
        'Apakah broadcast terkirim ke WhatsApp warga?',
        'Tidak. Broadcast muncul sebagai notifikasi aplikasi. Warga perlu masuk ke akunnya dan mengizinkan notifikasi lebih dulu.',
      ],
      [
        'Siapa yang bisa membaca keluhan warga di Kata Saya?',
        'Hanya warga yang menulis dan pengurus. Pengurus bisa membalasnya langsung di aplikasi.',
      ],
      [
        'Apakah pengurus harus membayar untuk mengirim pengumuman?',
        'Tidak. Pengumuman, broadcast, polling, dan Kata Warga gratis.',
      ],
    ],
    related: [
      '/aplikasi-sayang-warga-rt-digital',
      '/contoh-pesan-tagih-iuran-rt-wa',
      '/aplikasi-pendataan-warga-gratis',
      '/aplikasi-lapor-tamu-rt',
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
      `DANAWARGA adalah proyek sosial nonkomersial: aplikasi iuran RT dan kas komunitas 100% gratis untuk pengurus dan warga di Indonesia. Kontak: ${CONTACT_EMAIL}.`,
    datePublished: '2026-05-01',
    dateModified: DEFAULT_DATE_MODIFIED,
    changefreq: 'monthly',
    priority: '0.6',
    eyebrow: 'Dari Warga, untuk Komunitas',
    h1: 'Tentang DANAWARGA',
    tldr:
      'DANAWARGA adalah proyek sosial nonkomersial dari Indonesia: aplikasi pencatatan keuangan komunitas yang membantu pengurus RT/RW, arisan, masjid, paguyuban, dan koperasi kecil mengelola iuran, kas, serta administrasi warga secara transparan dan gratis.',
    sections: [
      {
        heading: 'Kenapa DANAWARGA Gratis?',
        paragraphs: [
          'DANAWARGA adalah proyek sosial nonkomersial dari aktivis kemasyarakatan Indonesia. Berawal dari kebutuhan mencatat kas di lingkungan sendiri, aplikasi ini terus dikembangkan dan dibagikan 100% gratis bagi pengurus RT/RW, masjid, PKK, dan paguyuban di seluruh Indonesia. Aplikasi ini bukan pinjol, tidak menyimpan dana warga, tanpa batas anggota maupun transaksi, dan tidak ada rencana untuk menjadikannya berbayar.',
        ],
      },
    ],
    related: [
      '/aplikasi-rt-gratis-proyek-sosial',
      '/apa-itu-danawarga',
      '/danawarga-bukan-aplikasi-pinjol',
      '/aplikasi-iuran-kas-rt-rw',
      '/download-aplikasi-rt',
    ],
  },
  {
    path: '/panduan',
    group: 'Utama',
    type: 'website',
    schemaType: 'CollectionPage',
    title: 'Semua Panduan Kas, Iuran & Bendahara RT | DANAWARGA',
    h1: 'Semua Panduan DANAWARGA',
    shortTitle: 'Semua Panduan',
    description:
      'Kumpulan panduan gratis untuk pengurus RT/RW dan komunitas: iuran warga, kas, laporan bendahara, arisan, simpan pinjam, dan administrasi warga.',
    datePublished: '2026-12-23',
    dateModified: '2026-12-23',
    changefreq: 'weekly',
    priority: '0.8',
    eyebrow: 'Panduan',
    daftarPanduan: true,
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
    related: ['/kebijakan-privasi', '/about', '/danawarga-bukan-aplikasi-pinjol'],
  },
  {
    path: '/kebijakan-privasi',
    group: 'Legal',
    type: 'website',
    schemaType: 'WebPage',
    title: 'Kebijakan Privasi DANAWARGA',
    shortTitle: 'Kebijakan Privasi',
    description:
      'Kebijakan privasi DANAWARGA: data warga yang dicatat, siapa yang bisa melihatnya, dan cara meminta data diperbaiki atau dihapus.',
    datePublished: '2026-12-23',
    dateModified: '2027-01-01',
    changefreq: 'monthly',
    priority: '0.5',
    eyebrow: 'Data dan Privasi',
    labelRingkasan: 'Ringkasan',
    tanpaCta: true,
    tldr:
      'DANAWARGA hanya mencatat data yang diperlukan untuk mengelola komunitas. Data itu milik komunitas dan warganya, tidak dijual, dan tidak dipakai untuk iklan. Warga bisa meminta datanya diperbaiki atau dihapus lewat pengurus komunitas atau email pengembang.',
    sections: [
      {
        heading: 'Data yang Dicatat',
        daftarFitur: true,
        bullets: [
          'Data akun: nama, username atau nomor HP, dan password untuk masuk.',
          'Nomor WhatsApp pendaftar komunitas: hanya jika diisi. Dipakai tim DANAWARGA untuk info penting dan menanyakan masukan soal aplikasi, tidak ditampilkan ke warga atau komunitas lain, dan dihapus kalau Anda memintanya.',
          'Data warga: alamat, foto, dan keterangan lain yang diisi warga atau pengurus sesuai kebutuhan komunitas.',
          'Catatan keuangan: iuran, pembayaran, tabungan, pinjaman, arisan, dan foto bukti transaksi.',
          'Isi kegiatan komunitas: pengumuman, polling, inventaris, dan dokumen yang diunggah.',
          'Catatan pribadi Danaku: hanya jika Anda sendiri mengisinya.',
          'Data tamu menginap: nama, asal kota, tanggal menginap, serta nomor HP dan plat kendaraan jika diisi. Hanya di komunitas yang menyalakan fitur ini, dan dihapus otomatis 90 hari setelah tamu pulang. Jika komunitas mewajibkan foto KTP, foto disimpan tertutup, diberi tanda air, dan dihapus 7 hari setelah tamu pulang.',
        ],
      },
      {
        heading: 'Dipakai untuk Apa?',
        bullets: [
          'Mencatat iuran, kas, dan kegiatan komunitas.',
          'Menampilkan status pembayaran dan laporan kepada warga serta pengurus.',
          'Mengirim pemberitahuan ke HP, hanya jika Anda mengizinkannya.',
          'Membantu memperbaiki kendala dan mengembangkan aplikasi. Untuk keperluan ini, data ringkasan dipakai tanpa menampilkan identitas warga.',
        ],
      },
      {
        heading: 'Siapa yang Bisa Melihat?',
        daftarFitur: true,
        bullets: [
          'Warga: data miliknya sendiri dan informasi komunitas yang dibuka untuk anggota, misalnya daftar warga, pengumuman, dan laporan.',
          'Koordinator: data yang diperlukan untuk mengumpulkan iuran kelompoknya.',
          'Data tamu menginap: hanya tuan rumah, admin, dan koordinator wilayahnya. Foto KTP tamu hanya bisa dibuka admin dan koordinator wilayahnya, dan setiap pembukaan dicatat.',
          'Admin dan bendahara: data warga dan catatan keuangan komunitas yang mereka kelola.',
          'Komunitas lain: aplikasi tidak menampilkan data komunitas Anda kepada komunitas lain.',
          'Pengembang: hanya seperlunya, untuk memperbaiki kendala atau membantu permintaan pengguna.',
        ],
      },
      {
        heading: 'Yang Tidak Kami Lakukan',
        bullets: [
          'Tidak menjual data warga atau komunitas.',
          'Tidak memasang iklan di aplikasi.',
          'Tidak meminta akses daftar kontak atau lokasi HP Anda.',
          'Tidak menyimpan uang warga. DANAWARGA hanya mencatat.',
          'Tidak pernah meminta password lewat WhatsApp, telepon, atau email.',
        ],
      },
      {
        heading: 'Penyimpanan dan Keamanan Data',
        paragraphs: [
          'Data disimpan secara online dengan bantuan penyedia layanan yang diperlukan untuk menjalankan aplikasi. Catatan setiap komunitas dipisahkan.',
          'Kami terus berusaha menjaga keamanannya, tetapi tidak ada layanan online yang sepenuhnya bebas risiko. Karena itu, jangan membagikan password dan hindari mengunggah dokumen pribadi seperti foto KTP, selain di formulir yang memang memintanya.',
        ],
      },
      {
        heading: 'Hak Anda atas Data',
        steps: [
          'Lihat data Anda di aplikasi. Kalau ada yang salah, minta pengurus komunitas memperbaikinya.',
          'Kalau ingin data dihapus atau keluar dari komunitas, sampaikan ke admin komunitas.',
          `Kalau tidak bisa diselesaikan bersama pengurus, kirim email ke ${CONTACT_EMAIL} dengan menyebutkan nama komunitas dan permintaan Anda. Jangan sertakan password.`,
        ],
        catatan:
          'Sebagian catatan keuangan mungkin tetap disimpan komunitas sebagai bagian dari pembukuan bersama, misalnya riwayat iuran yang sudah masuk kas.',
      },
      {
        heading: 'Tanggung Jawab Pengurus',
        bullets: [
          'Minta izin warga sebelum mencatat data pribadinya. Untuk data anak, minta izin orang tua atau walinya.',
          'Catat yang diperlukan saja.',
          'Jangan menyebarkan data warga di luar keperluan komunitas.',
          'Cabut akses pengurus lama setelah masa tugasnya selesai.',
        ],
      },
      {
        heading: 'Perubahan Kebijakan',
        paragraphs: [
          'Kebijakan ini berlaku sejak DANAWARGA mulai live pada 30 Juni 2026 dan dapat diperbarui mengikuti perkembangan aplikasi. Versi terbaru selalu ada di halaman ini.',
        ],
      },
    ],
    related: ['/aplikasi-iuran-warga-rt-yang-aman', '/syarat-ketentuan', '/about', '/aplikasi-rt-gratis-proyek-sosial', '/danawarga-bukan-aplikasi-pinjol'],
  },
  ...ARTIKEL_UNDUHAN,
  ...ARTIKEL_TAMU,
  ...ARTIKEL_VERIFIKASI,
  ...ARTIKEL_DATA_MASJID,
  ...ARTIKEL_DATA_WARGA,
  ...ARTIKEL_DATA_WARGA_LANJUTAN,
  ...ARTIKEL_SURAT,
  ...ARTIKEL_TUTORIAL,
  ...ARTIKEL_IPL,
  ...ARTIKEL_ARISAN_PKK,
  ...ARTIKEL_KAPAN_PINDAH,
];

export const SEO_PAGE_MAP = Object.fromEntries(SEO_PAGES.map(page => [page.path, page]));

export function getSeoPage(path) {
  return SEO_PAGE_MAP[path] || null;
}
