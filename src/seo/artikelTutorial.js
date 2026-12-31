// Halaman daftar isi video tutorial YouTube, 29 Des 2026. Digabung ke SEO_PAGES di seoCatalog.js.
// Video baru: tambahkan satu baris di section yang sesuai (no = nomor tutorial, id = kode video YouTube).
// Langkahnya mengikuti deskripsi video; nama menu harus sama dengan yang ada di aplikasi.

const TGL = '2026-12-29';

export const videoUrl = id => `https://www.youtube.com/watch?v=${id}`;
export const nomorTutorial = no => String(no).padStart(2, '0');

export const ARTIKEL_TUTORIAL = [
  {
    path: '/tutorial-danawarga',
    group: 'Panduan',
    type: 'article',
    title: 'Tutorial DANAWARGA: Petunjuk Penggunaan dan Pengaturan',
    shortTitle: 'Tutorial & Petunjuk Penggunaan',
    description:
      'Petunjuk penggunaan DANAWARGA dari daftar komunitas, atur iuran, catat kas, sampai laporan. Pilih topiknya, baca langkah singkatnya, lalu tonton videonya.',
    datePublished: TGL,
    dateModified: '2026-12-31',
    changefreq: 'weekly',
    priority: '0.8',
    eyebrow: 'Video Tutorial',
    tldr:
      'Semua video tutorial DANAWARGA tersedia gratis di YouTube dan durasinya singkat. Pengurus baru cukup mulai dari Tutorial 01 sampai 04: pasang aplikasi, daftarkan komunitas, tambah warga, lalu catat iuran. Sisanya bisa ditonton saat fiturnya diperlukan.',
    sections: [
      {
        heading: 'Mulai dari Mana?',
        paragraphs: ['Tidak perlu menonton semuanya. Cari peran Anda, lalu ketuk nomor videonya sesuai urutan.'],
        jalur: [
          { untuk: 'Admin atau pengurus baru', nomor: [1, 2, 32, 3, 15, 16] },
          { untuk: 'Bendahara', nomor: [4, 6, 7, 17, 22, 29] },
          { untuk: 'Koordinator (Dawis)', nomor: [5] },
          { untuk: 'Warga', nomor: [1, 6, 9, 27] },
          { untuk: 'Pengurus masjid atau mushola', nomor: [24, 2, 7] },
        ],
      },
      {
        heading: 'Mulai Memakai DANAWARGA',
        video: [
          { no: 1, id: 'NdzWDx9I17Q', judul: 'Cara pasang di Android dan iPhone', isi: 'Buka danawarga.id di Chrome (Android) atau Safari (iPhone), lalu tambahkan ke layar utama. Tidak perlu Play Store atau App Store.' },
          { no: 2, id: 'zGJ2xs8PVac', judul: 'Daftar komunitas dan atur iuran bulanan', isi: 'Isi nama dan identitas, buat akun admin, pilih fitur, atur jenis iuran, lalu catat saldo awal. Saldo awal hanya bisa dicatat sekali untuk setiap kas, jadi periksa dulu.' },
          { no: 3, id: '11G8Kszyrm8', judul: 'Menambah warga, termasuk yang tidak memakai aplikasi', isi: 'Buka menu Warga. Ketuk Undang untuk membagikan link, atau Tambah untuk mencatat sendiri warga yang tidak memakai aplikasi.' },
          { no: 32, id: 'iAoswXc8ClY', judul: 'Pindah dari buku, Excel, atau aplikasi lain', isi: 'Di kartu Mulai di sini, pilih Lanjut dari catatan lama. Pilih tanggal mulai, isi saldo akhir, lalu sebutkan berapa yang tunai dan di bank. Daftar warga bisa diimpor dari Excel.' },
          { no: 25, id: 'Cw4fB2w2XLs', judul: 'Satu akun untuk beberapa komunitas', isi: 'Ketuk nama komunitas di kiri atas untuk membuat komunitas baru atau berpindah. Kas dan data setiap komunitas terpisah.' },
        ],
      },
      {
        heading: 'Iuran dan Pembayaran',
        video: [
          { no: 4, id: 'sD8k7cFdD4Q', judul: 'Mencatat iuran yang dibayar tunai', isi: 'Buka Transaksi, Dana Masuk, lalu Multi Payment. Pilih nama warga, Tunai, bulan, dan jenis iurannya, kemudian simpan.' },
          { no: 5, id: 'Zs-P2aFIW2M', judul: 'Setoran iuran lewat koordinator', isi: 'Uang yang dikumpulkan koordinator baru masuk kas resmi setelah disetor dan diterima bendahara di aplikasi.' },
          { no: 6, id: 'CqddNl2E2Sg', judul: 'Bayar lewat transfer atau QRIS dan kirim bukti', isi: 'Warga membuka Transaksi, Lapor Bayar / Transfer, lalu mengunggah bukti. Bendahara mencocokkan dengan mutasi sebelum menyetujui.' },
          { no: 9, id: 'GnWiE0VWGBs', judul: 'Beberapa pembayaran dalam satu transfer', isi: 'Iuran, arisan, angsuran, tabungan, dan donasi bisa dilaporkan sekaligus. Masing-masing tetap tercatat di posnya.' },
          { no: 16, id: '5LvqjHZ2INY', judul: 'Memasang rekening dan QRIS komunitas', isi: 'Buka Setting, Cara bayar. Isi rekening, unggah gambar QRIS kalau ada, lalu simpan. Uang warga langsung masuk ke rekening itu.' },
          { no: 15, id: 'd3r2tCc96jc', judul: 'Tarif khusus, bebas iuran, dan warga pindah', isi: 'Semuanya diatur lewat data warga masing-masing, tanpa mengubah tarif warga lain.' },
          { no: 21, id: '1fde6AloHF8', judul: 'Tunggakan dan pengingat otomatis', isi: 'Lihat siapa yang belum membayar di menu Tunggakan. Pengingat otomatis juga bisa diatur admin atau bendahara dari menu itu.' },
          { no: 26, id: 'S8OKvnaEBYc', judul: 'Kenapa pembayaran diperiksa bendahara?', isi: 'Penjelasan kenapa verifikasinya manual, dan untuk komunitas seperti apa cara ini cocok.' },
        ],
      },
      {
        heading: 'Kas, Pengeluaran, dan Laporan',
        video: [
          { no: 7, id: 'lBkPygE0bHg', judul: 'Mencatat pengeluaran beserta nota', isi: 'Buka Transaksi, Dana Keluar. Pilih sumber dana, isi jumlah dan jenisnya, unggah foto nota, lalu simpan.' },
          { no: 8, id: 'G5XB02AAPKk', judul: 'Mencatat sumbangan atau dana dari luar warga', isi: 'Buka Transaksi, Dana Masuk, lalu Lain-Lain. Pilih Donasi untuk sumbangan.' },
          { no: 22, id: '0AGekE2fQgM', judul: 'Transfer antar dompet dan salah catat', isi: 'Memindahkan uang antar kas tidak mengubah total kas. Video ini juga membahas iuran yang tercatat ganda.' },
          { no: 17, id: 'zlz3kM6buv0', judul: 'Laporan kas untuk pengurus dan warga', isi: 'Buka Laporan, Kas bulanan, lalu pilih periodenya. Pengurus bisa membuat PDF dan menerbitkannya ke warga.' },
          { no: 29, id: 'OJEvOA8Nqiw', judul: 'Mencocokkan kas tunai dan bank', isi: 'Nyalakan Kas & Bank untuk mencatat uang ada di mana, lalu cocokkan catatannya dengan uang tunai dan saldo rekening.' },
        ],
      },
      {
        heading: 'Simpan Pinjam',
        paragraphs: ['Fitur ini opsional. Aturannya ditentukan oleh komunitas, bukan oleh DANAWARGA.'],
        video: [
          { no: 10, id: 'ttNu0HNi8M8', judul: 'Menentukan dompet yang boleh dipinjam', isi: 'Nyalakan di Setting, Fitur aktif. Lalu buka Daftar kas untuk memilih kas dan mengatur dana cadangannya.' },
          { no: 11, id: 'o8z6dI6YaAg', judul: 'Mengatur syarat dan batas pinjaman', isi: 'Buka Setting, Aturan pinjaman, untuk mengatur plafon, angsuran, biaya jasa, penjamin, dan persetujuan.' },
          { no: 12, id: '1Y2Y0s7DLgg', judul: 'Dari pengajuan sampai dana cair', isi: 'Langkah untuk warga, admin, dan bendahara. Admin bisa mengajukan atas nama warga yang tidak memakai aplikasi.' },
          { no: 19, id: 'j5RDw_P9bik', judul: 'Bayar angsuran dan pelunasan', isi: 'Buka pinjamannya, ketuk Bayar Angsuran. Untuk melunasi, ubah nominal pokok menjadi seluruh sisanya.' },
          { no: 18, id: 'x1JaptPYlt8', judul: 'Menabung dan menarik simpanan', isi: 'Warga mengetuk Setor atau Tarik di bagian Simpanan. Setoran bertambah ke saldo setelah disetujui pengurus.' },
          { no: 20, id: 'e3xMR6iaDjE', judul: 'Talangan saat kas simpan pinjam kurang', isi: 'Penarikan tabungan bisa ditalangi kas lain yang diizinkan, lalu dikembalikan dari angsuran yang masuk.' },
        ],
      },
      {
        heading: 'Arisan',
        video: [
          { no: 13, id: 'DASh__6BfPg', judul: 'Membuat grup arisan dan mengatur slot', isi: 'Nyalakan Arisan di Setting, Fitur aktif. Buat grup, tentukan setoran dan pemenang, lalu tambah peserta. Satu warga boleh punya lebih dari satu slot.' },
        ],
      },
      {
        heading: 'Data Warga, Tamu, dan Pengurus',
        video: [
          { no: 23, id: 'h6hMXQva9DQ', judul: 'Pendataan keluarga dan unduh Excel', isi: 'Admin memilih kolom di Setting, Data Warga. Warga mengisi datanya sendiri, lalu admin memeriksa dan mengunduhnya.' },
          { no: 28, id: 'JROM5tmWgS4', judul: 'Lapor tamu menginap', isi: 'Warga melapor dari HP, atau mengirim link supaya tamu mengisi sendiri. Admin menyalakannya di Setting, Fitur aktif.' },
          { no: 30, id: 'bMYHFqe5nwE', judul: 'Data warga yang diisi warga sendiri', isi: 'Warga melengkapi data keluarganya dari HP, lalu pengurus memeriksanya. Datanya bisa dicari dan diunduh ke Excel.' },
          { no: 31, id: 'w-rlsxxqP6I', judul: 'Surat pengantar dan domisili dari HP', isi: 'Warga mengajukan surat, lalu pengurus memeriksa dan menyetujuinya. Surat jadi bisa diunduh, dan nomornya dibuat otomatis.' },
          { no: 14, id: 'KylfeA_gsLg', judul: 'Menambah admin dan serah terima pengurus', isi: 'Buka Setting, Pengurus. Pilih Tambah admin kalau admin lama masih bertugas, atau Serahkan admin kalau digantikan.' },
        ],
      },
      {
        heading: 'Masjid dan Catatan Pribadi',
        video: [
          { no: 24, id: 'hDwZ18YtlqA', judul: 'DANAWARGA untuk masjid dan mushola', isi: 'Pilih jenis komunitas Masjid / Mushola saat mendaftar. Tersedia kas masjid dan Laporan Jumat.' },
          { no: 27, id: 'sfSXicODjbQ', judul: 'Danaku, catatan keuangan pribadi', isi: 'Catat pengeluaran harian di menu Danaku. Catatannya terpisah dari kas komunitas dan tidak bisa dibuka pengurus.' },
        ],
      },
      {
        heading: 'Pengaturan yang Sering Dicari',
        paragraphs: ['Menu Setting hanya bisa dibuka admin. Setelah mengubah, jangan lupa ketuk Simpan.'],
        tabel: {
          polos: true,
          headers: ['Yang ingin diatur', 'Buka di Setting'],
          rows: [
            ['Nama, alamat, dan ketua', 'Profil komunitas'],
            ['Jenis dan nominal iuran', 'Iuran bulanan'],
            ['Nama kas dan dana cadangan', 'Daftar kas'],
            ['Rekening dan QRIS', 'Cara bayar'],
            ['Pengingat iuran', 'Pengingat otomatis'],
            ['Menyalakan arisan, simpan pinjam, atau tamu', 'Fitur aktif'],
            ['Syarat dan batas pinjaman', 'Aturan pinjaman'],
            ['Menambah atau mengganti admin', 'Pengurus'],
            ['Mengganti password sendiri', 'Ganti password'],
            ['Mengunduh salinan data', 'Backup data'],
          ],
        },
      },
    ],
    faqs: [
      [
        'Di mana menonton semua video tutorial DANAWARGA?',
        'Di YouTube, pada playlist Tutorial DANAWARGA. Di dalam aplikasi, buka menu Tutorial untuk langsung menuju playlist itu.',
      ],
      [
        'Apakah saya bisa berlatih tanpa mengubah data komunitas sendiri?',
        'Bisa. Masuk dengan akun demo. Datanya hanya contoh, jadi bisa dipakai sambil mengikuti video.',
      ],
      [
        'Bagaimana menambah bendahara?',
        'Buka menu Warga, pilih orangnya, centang peran bendahara, lalu simpan. Yang bisa melakukannya hanya admin.',
      ],
      [
        'Bagaimana kalau warga lupa password?',
        'Minta admin komunitas mengatur ulang. Admin membuka data warga itu, mengisi password baru, lalu menyimpannya. DANAWARGA tidak pernah meminta password lewat WhatsApp atau telepon.',
      ],
      [
        'Kenapa ada menu di video yang tidak muncul di HP saya?',
        'Menu mengikuti peran Anda dan fitur yang dinyalakan admin. Misalnya, menu Arisan baru muncul setelah fiturnya aktif. Letak tombol juga bisa sedikit berubah saat aplikasi diperbarui.',
      ],
      [
        'Saya lebih suka membaca. Ada panduan tertulisnya?',
        'Ada. Halaman panduan berisi artikel tentang iuran, laporan, tugas bendahara, arisan, dan simpan pinjam.',
        { path: '/panduan', label: 'Lihat semua panduan' },
      ],
    ],
    ctaPanel: {
      judul: 'Tonton Sambil Langsung Mencoba',
      isi: 'Masuk dengan akun demo, putar videonya, lalu ikuti langkahnya. Datanya hanya contoh, jadi tidak perlu takut salah.',
    },
    related: [
      '/download-aplikasi-rt',
      '/apa-itu-danawarga',
      '/tugas-bendahara-rt',
      '/cara-pindah-catatan-manual-ke-digital',
      '/cara-mencocokkan-kas-tunai-dan-bank',
      '/aplikasi-kas-rt-tanpa-warga-pakai-aplikasi',
    ],
  },
];
