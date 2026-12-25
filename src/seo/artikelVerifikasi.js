// Artikel tentang verifikasi pembayaran manual, 26 Des 2026. Digabung ke SEO_PAGES di seoCatalog.js.
// Isinya harus cocok dengan alur bayar transfer/QRIS (src/pages/TransferPaymentPage.jsx).

const TGL = '2026-12-26';

export const ARTIKEL_VERIFIKASI = [
  {
    path: '/perlukah-verifikasi-pembayaran-iuran-rt-otomatis',
    group: 'Panduan',
    type: 'article',
    title: 'Perlukah Verifikasi Pembayaran Iuran RT Otomatis?',
    tagline: 'Tidak semua harus otomatis: sisi manusia di iuran RT',
    shortTitle: 'Perlukah Verifikasi Iuran Otomatis?',
    description:
      'Untuk kebanyakan RT, tidak perlu. Biarkan aplikasi yang menghitung dan mencatat, sementara bendahara tetap memeriksa uang dan menyapa warganya.',
    datePublished: TGL,
    dateModified: TGL,
    changefreq: 'monthly',
    priority: '0.7',
    eyebrow: 'Cerita di Balik DANAWARGA',
    labelRingkasan: 'Jawaban singkat',
    tldr:
      'Kebanyakan RT tidak memerlukan verifikasi pembayaran otomatis. Jumlah pembayarannya masih sanggup diperiksa satu orang, dan obrolan singkat saat konfirmasi justru menjaga hubungan antarwarga. Yang lebih penting: catatan rapi, tidak ada laporan yang terlewat, dan ada orang yang memastikan uangnya benar-benar masuk.',
    sections: [
      {
        heading: '"Bu, Saya Sudah Transfer Ya"',
        paragraphs: [
          'Bayangkan percakapan ini. Seorang warga mengirim pesan, "Bu, saya sudah transfer iuran ya." Bu Bendahara membalas, "Siap Pak, sudah masuk. Eh, cucunya sudah sehat?"',
          'Urusan iurannya selesai dalam satu kalimat. Sisanya adalah alasan orang betah tinggal di satu lingkungan. Kabar keluarga, rencana kerja bakti, sampai cerita bahwa bulan ini sedang berat, sering muncul dari obrolan seperti itu.',
          'Kalau semuanya otomatis, pesan itu tidak perlu lagi dikirim. Memang lebih cepat, tetapi ada yang ikut hilang.',
        ],
      },
      {
        heading: 'Biar Aplikasi yang Mencatat, Biar Manusia yang Menyapa',
        paragraphs: [
          'Bukan berarti semua harus kembali ke buku tulis. Menghitung tunggakan satu per satu tidak membuat warga lebih akrab, hanya membuat bendahara lelah. Pekerjaan berulang seperti itu memang sebaiknya diserahkan ke aplikasi.',
          'Memeriksa uang, menyapa, dan memaklumi berbeda. Di situlah peran pengurus.',
        ],
      },
      {
        heading: 'Kenapa Diperiksa Orang Justru Cocok untuk RT?',
        daftarFitur: true,
        bullets: [
          'Ada yang bertanggung jawab: bendahara melihat sendiri uangnya masuk sebelum pembayaran dicatat. Warga tahu harus bertanya kepada siapa.',
          'Uang langsung ke rekening komunitas: tanpa perantara pembayaran, tidak ada potongan layanan per transaksi dan tidak ada saldo yang tertahan.',
          'Lebih luwes: warga yang salah nominal, membayar rapel, atau menitip lewat tetangga bisa dibicarakan baik-baik.',
          'Lebih sederhana: tidak ada layanan tambahan yang harus didaftarkan, dibayar, dan diurus saat pengurus berganti.',
        ],
      },
      {
        heading: 'Kalau Bendahara Sibuk atau Lupa?',
        paragraphs: [
          'Ini kekhawatiran yang wajar, dan di sinilah aplikasi membantu. Di DANAWARGA, laporan pembayaran yang belum diperiksa tetap ditandai di aplikasi pengurus sampai diproses. Jadi laporannya tidak tenggelam seperti pesan di grup.',
          'Warga juga melihat pembayarannya berstatus "Menunggu", jadi tahu bahwa laporannya sudah masuk. Kalau dirasa terlalu lama, tinggal kirim pesan ke bendahara. Kembali lagi ke obrolan tadi.',
        ],
      },
      {
        heading: 'Cara Kerjanya di DANAWARGA',
        steps: [
          'Warga memilih iuran yang mau dibayar, lalu transfer atau scan QRIS milik komunitas.',
          'Warga mengunggah foto bukti dan mengirim laporannya.',
          'Admin atau bendahara mencocokkannya dengan mutasi rekening, lalu menyetujui. Kalau tidak cocok, laporan ditolak disertai alasannya.',
          'Setelah disetujui, kas dan status iuran warga langsung ikut diperbarui.',
          'Bukti setoran bisa dikirim ke warga lewat WhatsApp.',
        ],
        catatan: 'Jadi yang manual hanya satu langkah, yaitu memastikan uangnya masuk. Pencatatan sesudahnya berjalan sendiri.',
      },
      {
        heading: 'Kapan Verifikasi Otomatis Memang Cocok?',
        paragraphs: [
          'Ada tempat yang memang membutuhkannya. Misalnya perumahan dengan ratusan rumah, kantor pengelola dengan karyawan, dan pembayaran yang masuk setiap jam. Di sana, memeriksa satu per satu akan menghabiskan waktu, dan biaya layanannya bisa dibagi ke banyak rumah.',
          'Tanyakan tiga hal sebelum memutuskan: berapa pembayaran yang masuk setiap bulan, siapa yang menanggung biaya layanannya, dan siapa yang mengurus kalau sistemnya bermasalah. Kalau jawabannya "puluhan", "warga", dan "tidak ada", memeriksa sendiri kemungkinan lebih cocok.',
        ],
      },
      {
        heading: 'Rukun Tetangga, Bukan Sekadar Tagihan',
        paragraphs: [
          'RT adalah singkatan dari Rukun Tetangga. Iuran hanya salah satu urusannya, sedangkan rukunnya dijaga dari sapaan kecil yang berulang setiap bulan.',
          'Karena itu kami memilih jalan ini: aplikasi yang mencatat, warga yang tetap saling menyapa.',
        ],
      },
    ],
    comparisonTable: {
      caption: 'Mana yang Diserahkan ke Aplikasi, Mana yang Tetap Dipegang Pengurus?',
      polos: true,
      headers: ['Biar aplikasi', 'Biar manusia'],
      rows: [
        ['Menghitung siapa yang belum membayar', 'Bertanya kabar sebelum menagih'],
        ['Mencatat pembayaran ke kas dan status iuran', 'Memastikan uangnya benar-benar masuk'],
        ['Mengirim pengingat tanggal bayar', 'Memberi kelonggaran kalau ada yang kesulitan'],
        ['Menyusun rekap bulanan', 'Menjelaskannya di pertemuan warga'],
      ],
    },
    faqs: [
      [
        'Apakah aman kalau pembayaran diperiksa manual?',
        'Aman selama yang diperiksa adalah mutasi rekening, bukan hanya fotonya. Setiap laporan juga menyimpan bukti dan statusnya, jadi bisa ditelusuri kembali kalau ada pertanyaan.',
      ],
      [
        'Bagaimana kalau bukti transfernya palsu atau salah?',
        'Jangan setujui sebelum uangnya terlihat di rekening. Kalau tidak cocok, tolak laporannya dan tulis alasannya supaya warga bisa memperbaiki. Tanyakan dulu baik-baik, karena sering kali penyebabnya hanya salah unggah foto.',
      ],
      [
        'Berapa lama warga menunggu pembayarannya disetujui?',
        'Biasanya hanya beberapa menit. Bendahara menerima notifikasi dana masuk dari aplikasi bank atau QRIS, lalu mencocokkannya dengan laporan pembayaran warga. Kalau nominalnya sama, tinggal disetujui. Saat bendahara sedang repot, mungkin perlu satu atau dua jam.',
      ],
      [
        'Bagaimana dengan warga yang membayar tunai?',
        'Tidak perlu mengunggah apa pun. Pengurus mencatat uang yang diterima, lalu bukti setorannya bisa dikirim lewat WhatsApp.',
      ],
      [
        'Apakah pengingat tagihan di DANAWARGA otomatis?',
        'Bisa. Bendahara cukup mengatur tanggalnya, lalu warga yang belum membayar dan menyalakan notifikasi mendapat pengingat di HP. Mengingatkan boleh otomatis, sedangkan menyapa tetap urusan kita.',
      ],
    ],
    ctaPanel: {
      judul: 'Catatannya Rapi, Sapaannya Tetap Ada',
      isi: 'Masuk dengan akun demo untuk mencoba DANAWARGA. Gratis, karena ini proyek sosial.',
    },
    related: [
      '/aplikasi-kas-rt-tanpa-warga-pakai-aplikasi',
      '/aplikasi-iuran-warga-rt-yang-aman',
      '/aplikasi-pengingat-tagihan-iuran-otomatis',
      '/cara-mengatasi-warga-menunggak-iuran-rt',
      '/aplikasi-rt-gratis-proyek-sosial',
      '/tugas-bendahara-rt',
    ],
  },
];
