// Kapan waktu yang tepat beralih ke DANAWARGA, 1 Jan 2027. Digabung ke SEO_PAGES di seoCatalog.js.
// Peran halaman: menjawab KAPAN. Langkah rinci tetap di /cara-pindah-catatan-manual-ke-digital (buku) dan
// /panduan-migrasi-excel-ke-danawarga (Excel). Isi mengikuti kartu "Mulai di sini" (src/lib/pindahBuku.js, PindahWarga.jsx,
// OnboardingCard.jsx, ArisanLama.jsx). Angka contoh diuji di scripts/test-artikel-unduhan.mjs.

const TGL = '2027-01-01';

export const ARTIKEL_KAPAN_PINDAH = [
  {
    path: '/kapan-waktu-tepat-beralih-ke-danawarga',
    group: 'Panduan',
    type: 'article',
    title: 'Kapan Waktu yang Tepat Beralih ke DANAWARGA?',
    shortTitle: 'Kapan Beralih ke DANAWARGA',
    description:
      'Beralih ke DANAWARGA bisa di akhir bulan atau kapan saja. Ini waktu yang pas dan cara memindahkan kas, iuran, simpan pinjam, dan arisan.',
    datePublished: TGL,
    dateModified: TGL,
    changefreq: 'monthly',
    priority: '0.85',
    eyebrow: 'Persiapan Pindah',
    tldr:
      'Waktu paling mudah adalah akhir bulan: tutup buku lama, lalu mulai mencatat di DANAWARGA tanggal 1. Di tengah bulan pun bisa. Isi saldo kas sampai kemarin, tandai warga yang iurannya sudah lunas, lalu catat transaksi mulai hari ini. Transaksi lama tidak perlu diketik ulang. Simpan pinjam dipindah per nama, sedangkan arisan dipindah setelah kocokan terakhir selesai dan uangnya diserahkan.',
    sections: [
      {
        heading: 'Akhir Bulan atau Kapan Saja?',
        gambar: [
          {
            path: '/panduan-gambar/waktu-beralih-ke-danawarga.webp', lebar: 1000, tinggi: 1142,
            alt: 'Perbandingan beralih ke DANAWARGA di akhir bulan dan di tengah bulan',
            keterangan: 'Akhir bulan atau tengah bulan sama-sama bisa. Yang penting, tanggal di buku lama dan di aplikasi tidak bertumpuk.',
          },
        ],
        paragraphs: [
          'Keduanya bisa. Bedanya hanya pada tanggal tutup buku dan berapa hal yang perlu dicocokkan. Pilih yang sesuai dengan keadaan pengurus sekarang.',
        ],
        tabel: {
          caption: 'Perbandingan waktu mulai memakai DANAWARGA',
          headers: ['Waktu', 'Cocok kalau', 'Yang dilakukan'],
          polos: true,
          rows: [
            ['Akhir bulan', 'Laporan bulanan rutin dibuat', 'Tutup buku di hari terakhir, mulai mencatat tanggal 1'],
            ['Tengah bulan', 'Ingin segera mulai', 'Isi saldo sampai kemarin, mulai mencatat hari ini'],
            ['Akhir tahun', 'Ada laporan tahunan ke warga', 'Pakai saldo di laporan tahunan sebagai saldo awal'],
            ['Ganti pengurus', 'Ada serah terima bendahara', 'Pakai saldo di berita acara serah terima'],
          ],
        },
      },
      {
        heading: 'Kenapa Akhir Bulan Paling Mudah?',
        bullets: [
          'Saldo akhir di buku biasanya sudah dihitung dan dicocokkan.',
          'Iuran bulan itu sudah jelas: siapa yang lunas dan siapa yang belum.',
          'Laporan bulan lama utuh di buku, laporan bulan baru utuh di aplikasi.',
          'Warga mudah mengingatnya, misalnya "mulai Februari iuran dicatat di DANAWARGA".',
        ],
        catatan: 'Komunitasnya boleh didaftarkan lebih awal. Nama warga dan jenis iuran bisa disiapkan dulu, lalu saldonya diisi setelah buku lama ditutup.',
      },
      {
        heading: 'Kalau Beralih di Tengah Bulan',
        paragraphs: ['Tidak perlu menunggu tanggal 1. Misalnya hari ini tanggal 15 Februari:'],
        steps: [
          'Transaksi sampai tanggal 14 tetap di buku lama. Hitung saldo akhirnya.',
          'Isi saldo itu sebagai saldo awal di DANAWARGA.',
          'Tandai warga yang iuran Februarinya sudah dibayar sebagai lunas sampai Februari.',
          'Mulai tanggal 15, semua uang masuk dan keluar dicatat di aplikasi.',
        ],
        catatan: 'Iuran Februari yang sudah diterima jangan dicatat lagi, karena uangnya sudah ada di saldo awal. Untuk laporan Februari, gunakan dua sumber: buku lama sampai tanggal 14 dan aplikasi sejak tanggal 15.',
      },
      {
        heading: 'Apa Saja yang Dipindahkan?',
        paragraphs: ['Yang dibawa hanya keadaan terakhirnya. Riwayat lama cukup disimpan di buku atau Excel sebagai arsip.'],
        tabel: {
          caption: 'Data yang dipindahkan ke DANAWARGA',
          headers: ['Bagian', 'Yang dibawa', 'Waktu yang pas'],
          polos: true,
          rows: [
            ['Kas', 'Saldo akhir setiap kas', 'Setelah uang cocok dengan buku'],
            ['Iuran', 'Lunas sampai bulan apa, per warga', 'Setelah iuran bulan itu direkap'],
            ['Simpan pinjam', 'Tabungan dan sisa pinjaman per warga', 'Setelah angsuran terakhir dicatat'],
            ['Arisan', 'Peserta dan siapa yang sudah dapat', 'Setelah uang kocokan diserahkan'],
          ],
        },
      },
      {
        heading: 'Memindahkan Kas',
        gambar: [
          {
            path: '/panduan-gambar/pilih-bulan-mulai-danawarga.webp', lebar: 585, tinggi: 1234, hp: true,
            alt: 'Layar DANAWARGA untuk memilih lanjut dari catatan lama dan bulan mulai mencatat',
            keterangan: 'Pilih Lanjut dari catatan lama, lalu bulan mulainya.',
          },
          {
            path: '/panduan-gambar/isi-saldo-awal-kas-rt.webp', lebar: 585, tinggi: 1309, hp: true,
            alt: 'Layar isi saldo akhir buku lama untuk Kas RT, Kas Keamanan, dan Kas Sosial beserta uang tunai dan bank',
            keterangan: 'Saldo akhir diisi per kas, lengkap dengan jumlah tunai dan bank. Angka di gambar hanya contoh.',
          },
        ],
        steps: [
          'Hitung uang tunai dan cek saldo rekening. Jumlahnya harus sama dengan saldo di buku.',
          'Di kartu Mulai di sini, pilih Lanjut dari catatan lama, lalu pilih bulan mulainya.',
          'Isi saldo akhir setiap kas. Kalau di buku hanya ada satu saldo, isi di satu kas saja.',
          'Sebutkan berapa yang tunai dan berapa yang di bank. Bagian ini boleh diisi nanti.',
        ],
        catatan: 'Saldo awal hanya diisi sekali untuk setiap kas, jadi periksa angkanya sebelum disimpan. Kalau ada kas yang belum jelas jumlahnya, pilih Belum tahu dan isi nanti.',
      },
      {
        heading: 'Memindahkan Iuran dan Tunggakan',
        gambar: [
          {
            path: '/panduan-gambar/iuran-lunas-sampai-bulan.webp', lebar: 585, tinggi: 1306, hp: true,
            alt: 'Layar lunas sampai bulan apa dengan satu warga menunggak dua bulan dan satu warga bayar di muka',
            keterangan: 'Cukup ubah warga yang berbeda. Di contoh ini satu warga menunggak Rp40.000; nama dan angka hanya contoh.',
          },
        ],
        paragraphs: [
          'Setelah nama warga masuk, aplikasi menanyakan iurannya sudah lunas sampai bulan apa. Isi sekali untuk semua warga, lalu ubah yang berbeda saja.',
        ],
        daftarFitur: true,
        bullets: [
          'Warga yang lunas: ditagih mulai bulan berikutnya.',
          'Warga yang menunggak: pilih, tunggakannya dimasukkan ke aplikasi atau tetap ditagih lewat buku lama.',
          'Warga yang bayar di muka: isi bulan terakhir yang sudah dibayar, jadi tidak ditagih sebelum waktunya.',
        ],
        catatan: 'Mengisi bagian ini tidak mengubah saldo kas. Saldo baru bertambah saat tunggakannya benar-benar dibayar.',
      },
      {
        heading: 'Memindahkan Simpan Pinjam',
        gambar: [
          {
            path: '/panduan-gambar/pindah-simpan-pinjam-warga.webp', lebar: 585, tinggi: 1927, hp: true,
            alt: 'Layar pindah simpan pinjam berisi total tabungan, sisa pinjaman, uang yang dipegang, dan selisihnya',
            keterangan: 'Aplikasi menghitung uang yang seharusnya ada dan selisihnya. Angkanya sama dengan tabel contoh di halaman ini.',
          },
        ],
        paragraphs: ['Simpan pinjam dicatat per nama, bukan satu angka total. Kerjakan berurutan, dan boleh dicicil:'],
        steps: [
          'Masukkan semua warga yang menabung atau meminjam.',
          'Catat saldo tabungan setiap warga.',
          'Catat pinjaman yang belum lunas: pokok, yang sudah dibayar, dan sisa bunga kalau ada.',
          'Hitung uang simpan pinjam yang benar-benar dipegang, tunai ditambah bank.',
        ],
        tabel: {
          caption: 'Contoh hitungan simpan pinjam saat pindah (ilustrasi)',
          headers: ['Keterangan', 'Jumlah'],
          polos: true,
          rows: [
            ['Total tabungan warga', 'Rp12.000.000'],
            ['Dikurangi sisa pinjaman', 'Rp5.000.000'],
            ['Uang yang seharusnya ada', 'Rp7.000.000'],
            ['Uang yang benar-benar dipegang', 'Rp7.400.000'],
            ['Selisih lebih', 'Rp400.000'],
          ],
        },
        catatan: 'Selisih lebih biasanya berasal dari jasa atau bunga yang terkumpul. Kalau uangnya justru kurang, periksa lagi tabungan dan pinjamannya di buku lama.',
      },
      {
        heading: 'Memindahkan Arisan yang Sedang Berjalan',
        gambar: [
          {
            path: '/panduan-gambar/pindah-arisan-berjalan.webp', lebar: 585, tinggi: 2009, hp: true,
            alt: 'Layar pindah arisan dengan enam peserta, dua di antaranya sudah dapat',
            keterangan: 'Peserta yang sudah dapat ditandai dan tidak ikut dikocok lagi. Nama di gambar hanya contoh.',
          },
        ],
        paragraphs: [
          'Arisan tidak harus menunggu satu putaran selesai. Pindahkan setelah kocokan terakhir selesai dan uangnya sudah diserahkan ke pemenang.',
        ],
        steps: [
          'Buat grup arisan, lalu isi setoran dan bulan kocokan berikutnya.',
          'Centang semua peserta, termasuk yang sudah dapat, karena mereka tetap menyetor.',
          'Tandai yang sudah dapat supaya tidak ikut dikocok lagi.',
          'Kalau sudah ada setoran untuk kocokan berikutnya, catat atas nama pesertanya.',
        ],
        catatan: 'Kalau tinggal satu atau dua kocokan lagi, putarannya boleh diselesaikan dulu di buku lama. Putaran baru langsung dimulai di aplikasi.',
      },
      {
        heading: 'Kapan Sebaiknya Ditunda Dulu?',
        bullets: [
          'Uang yang dipegang belum cocok dengan saldo di buku.',
          'Uang kocokan arisan belum diserahkan ke pemenang.',
          'Pengurus sedang serah terima dan angkanya belum disepakati.',
        ],
        catatan: 'Yang ditunda hanya bagian yang belum jelas. Misalnya arisan belum selesai dikocok, kas dan iuran tetap bisa jalan lebih dulu.',
      },
      {
        heading: 'Pengumuman untuk Warga Siap Salin',
        paragraphs: ['Ganti bagian dalam kurung siku sebelum dikirim ke grup WhatsApp.'],
        quoteBoxes: [
          {
            title: 'Pengumuman Mulai Memakai DANAWARGA',
            tombol: 'Salin Pengumuman',
            text: 'Bapak/Ibu warga [nama RT],\n\nMulai [tanggal], kas dan iuran kita dicatat di aplikasi DANAWARGA. Catatan sampai [tanggal tutup buku] tetap disimpan di buku lama.\n\nSaldo kas yang dipindahkan: [jumlah].\n\nJumlah iuran dan cara membayarnya tetap sama. Warga yang tidak memakai aplikasi tetap dicatat oleh pengurus.\n\nKalau ada catatan iuran yang belum sesuai, silakan kabari [nama bendahara].\n\nTerima kasih.',
          },
        ],
      },
      {
        heading: 'Lihat Cara Pindahnya di Video',
        video: [
          { no: 32, id: 'iAoswXc8ClY', judul: 'Pindah dari buku, Excel, atau aplikasi lain', isi: 'Memilih waktu mulai, mengisi saldo akhir, dan memasukkan daftar warga.' },
        ],
        tautan: ['Catatan Anda ada di Excel? Ikuti', '/panduan-migrasi-excel-ke-danawarga', 'panduan pindah dari Excel', 'untuk menyiapkan kolom dan menghitung saldonya.'],
      },
    ],
    faqs: [
      ['Apakah harus menunggu awal bulan?', 'Tidak. Di tengah bulan pun bisa. Isi saldo sampai kemarin, tandai warga yang sudah membayar iuran bulan ini, lalu catat transaksi mulai hari ini.'],
      ['Apakah transaksi lama harus diketik ulang?', 'Tidak. Cukup saldo akhirnya. Kalau transaksi lama ikut diketik, uangnya terhitung dua kali.', { path: '/cara-pindah-catatan-manual-ke-digital', label: 'Lihat cara pindah dari buku' }],
      ['Apakah semua bagian harus dipindah sekaligus?', 'Tidak. Mulailah dari kas dan iuran. Simpan pinjam dan arisan bisa menyusul, masing-masing di waktu yang pas.'],
      ['Apakah warga harus memasang aplikasi dulu?', 'Tidak. Pengurus bisa memasukkan nama warga dan mencatat iurannya. Warga yang ingin melihat sendiri bisa diundang kapan saja.', { path: '/aplikasi-kas-rt-tanpa-warga-pakai-aplikasi', label: 'Baca caranya' }],
      ['Apakah buku lama masih diperlukan?', 'Ya, simpan sebagai arsip. Rincian transaksi sebelum pindah tetap dilihat di sana. Selama satu atau dua bulan pertama, pengurus juga boleh mencatat di dua tempat untuk membandingkan hasilnya.'],
      ['Apakah beralih ke DANAWARGA dikenai biaya?', 'Tidak. DANAWARGA gratis, termasuk saat memindahkan kas, iuran, simpan pinjam, dan arisan.'],
    ],
    ctaPanel: {
      judul: 'Mau Mencoba Sebelum Pindah?',
      isi: 'Masuk dengan akun demo untuk melihat kas, iuran, simpan pinjam, dan arisannya. Kalau sudah cocok, daftarkan komunitas Anda dan pilih waktu mulainya.',
    },
    related: [
      '/cara-pindah-catatan-manual-ke-digital',
      '/panduan-migrasi-excel-ke-danawarga',
      '/aplikasi-kas-rt-vs-excel',
      '/contoh-berita-acara-serah-terima-bendahara-rt',
      '/aplikasi-simpan-pinjam-warga',
      '/aplikasi-arisan-gratis',
    ],
  },
];
