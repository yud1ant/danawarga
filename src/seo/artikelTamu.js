// Artikel lapor tamu menginap, 25 Des 2026. Dipisah dari seoCatalog.js supaya mudah dirawat;
// digabung ke SEO_PAGES di sana. Isinya harus cocok dengan fitur Tamu Menginap (src/lib/tamu.js).

const TGL = '2026-12-25';

const GAMBAR_TAMU = {
  daftar: {
    path: '/panduan-gambar/aplikasi-lapor-tamu-rt.webp', lebar: 585, tinggi: 1230, hp: true,
    alt: 'Daftar tamu menginap di aplikasi DANAWARGA dengan tombol catat tamu dan kirim link ke tamu',
    keterangan: 'Daftar tamu yang dilihat pengurus, memakai data demo.',
  },
  formulir: {
    path: '/panduan-gambar/formulir-lapor-tamu-online.webp', lebar: 585, tinggi: 1230, hp: true,
    alt: 'Formulir data tamu menginap yang diisi tamu lewat link tanpa membuat akun',
    keterangan: 'Formulir yang dibuka tamu lewat link, memakai data demo.',
  },
};

export const ARTIKEL_TAMU = [
  {
    path: '/aplikasi-lapor-tamu-rt',
    group: 'Panduan',
    type: 'article',
    title: 'Aplikasi Lapor Tamu RT: Tamu 1x24 Jam Wajib Lapor',
    shortTitle: 'Aplikasi Lapor Tamu RT',
    description:
      'Tamu 1x24 jam wajib lapor? Kini warga cukup melapor dari HP, atau kirim link supaya tamu mengisi sendiri. Pengurus RT langsung melihat datanya.',
    datePublished: TGL,
    dateModified: '2026-12-28',
    changefreq: 'weekly',
    priority: '0.9',
    eyebrow: 'Lapor Tamu Menginap',
    tldr:
      'Dengan DANAWARGA, tamu menginap bisa dilaporkan dari HP lewat tiga cara: tuan rumah mengisi sendiri, tamu mengisi lewat link tanpa membuat akun, atau pengurus yang mencatat. Data dihapus otomatis 90 hari setelah tamu pulang. Fitur ini gratis dan dinyalakan sendiri oleh admin komunitas.',
    sections: [
      {
        heading: 'Papan "Tamu 1x24 Jam Wajib Lapor" yang Sering Terlewat',
        paragraphs: [
          'Hampir setiap gang punya papan bertuliskan "Tamu 1x24 jam wajib lapor". Tujuannya baik: pengurus tahu siapa yang sedang berada di lingkungan, terutama saat ada keadaan darurat.',
          'Kendalanya ada di caranya. Tamu datang malam hari, Pak RT sedang tidak di rumah, dan buku tamu tersimpan di pos ronda. Akhirnya laporan ditunda, lalu terlupa. Kalau melapor cukup beberapa ketukan di HP, alasan untuk menundanya jauh berkurang.',
        ],
      },
      {
        heading: 'Tiga Cara Lapor Tamu di DANAWARGA',
        paragraphs: ['Pilih cara yang paling mudah. Satu laporan bisa memuat beberapa nama, dan setiap tamu juga boleh mengisi laporannya sendiri.'],
        daftarFitur: true,
        bullets: [
          'Tuan rumah melapor: buka menu Tamu, tekan Lapor tamu, lalu isi datanya. Admin mendapat pemberitahuan kalau notifikasinya aktif.',
          'Tamu mengisi sendiri: tuan rumah atau pengurus membuat link dan mengirimnya lewat WhatsApp. Tamu tidak perlu memasang aplikasi atau membuat akun.',
          'Pengurus mencatat: cocok untuk warga yang tidak memakai aplikasi. Pilih tuan rumahnya, isi data tamu, dan laporan langsung tercatat.',
        ],
        gambar: [GAMBAR_TAMU.daftar],
      },
      {
        heading: 'Cara Memakainya',
        steps: [
          'Admin membuka Pengaturan, masuk ke bagian fitur, lalu menyalakan Tamu menginap. Bawaannya mati.',
          'Sesuaikan himbauan untuk tamu kalau perlu, misalnya jam tenang atau aturan parkir.',
          'Saat ada tamu, tuan rumah mengisi laporan atau mengirim link kepada tamunya.',
          'Admin atau koordinator wilayah memeriksa laporan, lalu menekan Diketahui.',
          'Kalau tamu menginap lebih lama, perpanjang tanggalnya. Kalau sudah pulang, tandai Sudah pulang.',
        ],
        catatan: 'Link untuk tamu berlaku 24 jam dan bisa dipakai beberapa tamu di rumah yang sama. Himbauan tampil di formulir, dan tamu menyetujuinya sebelum mengirim.',
        gambar: [GAMBAR_TAMU.formulir],
      },
      {
        heading: 'Data Apa Saja yang Diminta?',
        paragraphs: [
          'Isinya seperlunya: nama tamu dewasa, jumlah anak, asal kota, hubungan dengan tuan rumah, tanggal datang, dan perkiraan pulang. Nomor HP, plat kendaraan, dan catatan boleh dikosongkan. NIK tidak diminta.',
          'Foto KTP adalah pilihan tambahan. Pengurus yang merasa perlu bisa mewajibkannya untuk tamu utama. Fotonya diberi tanda air, disimpan tertutup, hanya bisa dibuka pengurus, dan dihapus otomatis 7 hari setelah tamu pulang.',
        ],
        catatan: 'Data tamu bukan pengumuman. Tuan rumah hanya melihat tamunya sendiri, sedangkan admin dan koordinator melihat sesuai wilayah tugasnya. Jangan menyebarkannya di grup warga.',
      },
      {
        heading: 'Dari Mana Aturan 1x24 Jam Berasal?',
        paragraphs: [
          'Banyak yang mengira ini aturan nasional. Menurut penelusuran Hukumonline, Permendagri 18/2018 tidak mengaturnya secara khusus. Ketentuannya ada di peraturan daerah masing-masing.',
          'Contohnya, Pergub DKI Jakarta 22/2022 meminta orang yang berkunjung untuk menginap memberi tahu ketua RT paling lambat 1x24 jam. Kabupaten Lumajang punya Perda 9/2007 tentang wajib lapor tamu, lengkap dengan sanksinya. Di daerah lain, ketentuannya bisa berbeda.',
          'Karena itu, tanyakan aturan yang berlaku ke kelurahan atau desa sebelum mencantumkan sanksi di papan pengumuman. Kewajiban melapor juga tidak sama dengan izin: laporan tamu dipakai untuk mendata, bukan untuk memilih siapa yang boleh berkunjung.',
        ],
      },
      {
        heading: 'Contoh Pengumuman Wajib Lapor Tamu',
        paragraphs: ['Salin, sesuaikan bagian dalam kurung siku, lalu kirim ke grup warga.'],
        quoteBoxes: [
          {
            title: 'Pengumuman untuk Grup Warga',
            tombol: 'Salin Pengumuman',
            text: `Yth. Bapak/Ibu warga RT [05],

Demi keamanan bersama, tamu yang menginap mohon dilaporkan paling lambat 1x24 jam sejak datang.

Caranya mudah, pilih salah satu:
1. Buka DANAWARGA, menu Tamu, lalu tekan Lapor tamu.
2. Kirim link formulir supaya tamu mengisi sendiri.
3. Hubungi pengurus di [nomor HP] untuk dibantu mencatat.

Data hanya dipakai untuk keamanan lingkungan dan tidak disebarkan.

Terima kasih.
Pengurus RT [05]`,
          },
          {
            title: 'Format Lapor Manual lewat WhatsApp',
            tombol: 'Salin Format',
            text: `LAPOR TAMU MENGINAP

Tuan rumah: [nama dan alamat]
Nama tamu: [nama semua tamu dewasa]
Jumlah anak: [0]
Asal kota: [kota]
Hubungan: [saudara/teman/lainnya]
Datang: [tanggal]
Perkiraan pulang: [tanggal]
Plat kendaraan: [boleh kosong]`,
          },
        ],
      },
    ],
    comparisonTable: {
      caption: 'Buku Tamu, Pesan WhatsApp, atau DANAWARGA?',
      polos: true,
      headers: ['Kebutuhan', 'Buku tamu', 'Pesan WhatsApp', 'DANAWARGA'],
      rows: [
        ['Melapor malam hari', 'Harus datang ke pos atau rumah RT', 'Bisa', 'Bisa'],
        ['Tamu mengisi sendiri', 'Bisa, di tempat', 'Diketik bebas', 'Lewat link, isiannya sudah tersedia'],
        ['Melihat siapa yang masih menginap', 'Membuka halaman satu per satu', 'Mencari di riwayat chat', 'Ada di satu daftar'],
        ['Rekap bulanan', 'Dihitung manual', 'Dihitung manual', 'Terhitung otomatis'],
        ['Siapa yang bisa melihat', 'Siapa pun yang membuka buku', 'Seluruh anggota grup', 'Tuan rumah dan pengurus terkait'],
        ['Penghapusan data lama', 'Tidak otomatis', 'Tidak otomatis', '90 hari setelah tamu pulang'],
      ],
    },
    faqs: [
      [
        'Apakah tamu harus memasang aplikasi atau membuat akun?',
        'Tidak. Tamu cukup membuka link dari tuan rumah atau pengurus, mengisi formulir, lalu mengirimnya. Halamannya terbuka di browser HP.',
      ],
      [
        'Kalau tamunya lima orang, apakah semuanya dikirimi link?',
        'Boleh. Link yang sama bisa diisi oleh setiap tamu selama masih berlaku, yaitu 24 jam. Bisa juga satu orang mengisi nama semua tamu dewasa dan jumlah anak yang ikut.',
      ],
      [
        'Apakah foto KTP tamu wajib?',
        'Tergantung keputusan pengurus. Bawaannya tidak diminta. Kalau diwajibkan, tamu utama di setiap laporan yang melampirkan. Yang tidak punya KTP bisa memakai SIM atau paspor.',
      ],
      [
        'Apakah laporan di DANAWARGA menggantikan laporan resmi ke kelurahan?',
        'Tidak. DANAWARGA membantu pendataan di tingkat RT dan tidak terhubung ke sistem pemerintah. Kalau kelurahan atau desa meminta laporan tersendiri, tetap ikuti ketentuannya.',
      ],
      [
        'Bagaimana dengan penghuni kos atau pengontrak baru?',
        'Fitur ini untuk tamu yang menginap sementara, paling lama 90 hari untuk satu laporan. Penghuni kos dan pengontrak lebih tepat dicatat sebagai warga di data komunitas.',
      ],
      [
        'Apakah fitur lapor tamu berbayar?',
        'Tidak. Fitur ini bagian dari DANAWARGA yang 100% gratis sebagai proyek sosial. Admin cukup menyalakannya di Pengaturan.',
      ],
    ],
    sumber: [
      { judul: 'Hukumonline: Aturan tentang Tamu 1x24 Jam Wajib Lapor', url: 'https://www.hukumonline.com/klinik/a/aturan-tentang-tamu-1x24-jam-wajib-lapor-lt55657d1e1d23d/' },
      { judul: 'Hukumonline: Bolehkah Ketua RT Mengatur Penerimaan Tamu Warganya?', url: 'https://www.hukumonline.com/klinik/a/bolehkah-ketua-rt-mengatur-penerimaan-tamu-warganya-lt668369005a7b3' },
    ],
    catatanAkhir: 'Halaman ini berisi penjelasan umum, bukan nasihat hukum. Aturan di daerah Anda bisa berbeda atau sudah berubah, jadi tanyakan ke kelurahan atau desa.',
    ctaPanel: {
      judul: 'Siap Menerima Laporan Tamu dari HP?',
      isi: 'Masuk dengan akun demo untuk melihat DANAWARGA lebih dulu. Setelah komunitas Anda terdaftar, admin bisa menyalakan fitur Tamu menginap kapan saja.',
    },
    related: [
      '/administrasi-rt',
      '/surat',
      '/aplikasi-data-warga-rt-digital',
      '/kebijakan-privasi',
      '/aplikasi-kas-rt-tanpa-warga-pakai-aplikasi',
      '/sistem-informasi-manajemen-rt',
      '/aplikasi-rt-pintar',
      '/download-aplikasi-rt',
    ],
  },
];
