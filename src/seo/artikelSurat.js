// Klaster surat dan administrasi RT, 30 Des 2026. Digabung ke SEO_PAGES di seoCatalog.js. Pembagian perannya:
// - /surat: "aplikasi surat RT", "surat RT online", "template surat RT". Alamatnya sama dengan menu Surat di aplikasi.
// - /contoh-surat-pengantar-rt: contoh teks dan Word surat pengantar (umum, nikah, SKTM).
// - /contoh-surat-keterangan-domisili-rt: domisili warga tetap, kos, dan kontrakan.
// - /contoh-surat-keterangan-rt-tidak-masuk-kerja: surat RT untuk izin kerja.
// - /contoh-nomor-surat-rt: nomor, kop, stempel, dan buku surat keluar.
// - /surat-pengantar-rt-masih-wajib: masih perlu, masa berlaku, biaya, diwakilkan.
// - /administrasi-rt: induk, buku administrasi dan pembagian tugas, mengarah ke halaman lain.
// Klaim fitur harus cocok dengan src/components/surat/ dan src/lib/surat/siapPakai.js.

const TGL = '2026-12-30';
const DASAR = { group: 'Edukasi', type: 'article', datePublished: TGL, dateModified: TGL, changefreq: 'monthly' };

const DUKCAPIL = {
  judul: 'Dukcapil Kemendagri: Syarat dan Prosedur Layanan Pendaftaran Penduduk (PDF)',
  url: 'https://dukcapil.kemendagri.go.id/files/2023/1680205930Syarat%20dan%20Prosedur%20Layanan%20Pendaftaran%20Penduduk.pdf',
};
const KONTAN = {
  judul: 'Kontan: dokumen yang masih perlu surat pengantar RT/RW menurut Dukcapil DKI (Juli 2025)',
  url: 'https://nasional.kontan.co.id/news/ada-2-dokumen-yang-masih-perlu-surat-pengantar-rtrw-menurut-dukcapil-apa-saja',
};
const JAKARTA = { judul: 'Peraturan Gubernur DKI Jakarta 171 Tahun 2016 tentang Pedoman RT dan RW (PDF)', url: 'https://jdih.jakarta.go.id/link/download-fulltext/11314' };
const SAMARINDA = {
  judul: 'Peraturan Wali Kota Samarinda 1 Tahun 2024 tentang Rukun Tetangga (PDF)',
  url: 'https://cdn.samarindakota.go.id/backup/samarindakota/public/plugin/jdih/produk/peraturan-wali-kota-samarinda-nomor-1-tahun-2024-tentang-rukun-tetangga1.pdf',
};
const SURABAYA = { judul: 'Peraturan Wali Kota Surabaya 112 Tahun 2022 tentang RT, RW, dan LPMK (PDF)', url: 'https://jdih.surabaya.go.id/uploads/peraturan/2022perwali3578112.pdf' };
const PERMENDAGRI = { judul: 'Permendagri 18 Tahun 2018 tentang Lembaga Kemasyarakatan Desa, Pasal 7 (PDF)', url: 'https://peraturan.go.id/files/bn569-2018.pdf' };

const DIRI = `Nama lengkap: ........................
NIK: ........................
Tempat, tanggal lahir: ........................
Jenis kelamin: ........................
Agama: ........................
Pekerjaan: ........................
Alamat: ........................`;
const BUKA = 'Yang bertanda tangan di bawah ini, Ketua RT ... RW ... Kelurahan ............, Kecamatan ............, menerangkan bahwa:';
const TUTUP = `Demikian surat ini dibuat dengan sebenarnya untuk dipergunakan sebagaimana mestinya.

............, ............ 20...
Ketua RT ...

(........................)`;
const salin = (title, isi) => ({ title, text: `${title.toUpperCase()}\nNomor: ........................\n\n${BUKA}\n\n${isi}\n\n${TUTUP}`, tombol: 'Salin surat' });

export const ARTIKEL_SURAT = [
  {
    ...DASAR,
    path: '/surat',
    group: 'Fitur',
    title: 'Aplikasi Surat RT RW Gratis: Pengantar, Domisili, Keterangan',
    h1: 'Aplikasi Surat RT RW Gratis: Pengantar, Domisili, dan Keterangan',
    shortTitle: 'Aplikasi Surat RT/RW',
    description: 'Aplikasi surat RT RW gratis untuk surat pengantar, domisili, dan keterangan. Warga mengajukan dari HP, nomor terisi otomatis, pengurus tinggal mencetak.',
    priority: '0.9',
    eyebrow: 'Surat RT Online',
    tldr: 'Di DANAWARGA, warga mengajukan surat pengantar, domisili, dan keterangan dari HP, lalu melihat hasilnya sebelum dikirim. Admin atau sekretaris memeriksa, menyetujui, lalu mencetak. Nomor dan buku surat keluar terisi sendiri. Tersedia sembilan template, dan semuanya bisa diubah mengikuti format RT Anda.',
    sections: [
      {
        heading: 'Cara Mengajukan Surat RT dari HP',
        steps: [
          'Warga membuka menu Surat dan memilih jenis suratnya.',
          'Isian dilengkapi. Data diri terisi sendiri kalau keluarganya sudah tercatat di Data Warga.',
          'Warga melihat pratinjau suratnya, lalu mengirim permohonan.',
          'Setelah surat siap, warga mendapat kabar beserta waktu dan tempat mengambilnya.',
        ],
        gambar: [{ path: '/panduan-gambar/ajukan-surat-rt-dari-hp.webp', lebar: 585, tinggi: 1065, hp: true, alt: 'Menu Surat di aplikasi surat RT berisi status permohonan dan pilihan jenis surat', keterangan: 'Menu Surat dari sisi warga, memakai data karangan.' }],
      },
      {
        heading: 'Yang Dikerjakan Pengurus RT',
        paragraphs: ['Permohonan masuk ke satu daftar, jadi tidak tercecer di chat pribadi. Admin bisa menunjuk sekretaris untuk ikut memeriksa dan menyetujui.'],
        steps: [
          'Buka permohonan dan cocokkan isinya. Kalau ada yang salah, minta warga memperbaiki.',
          'Setujui. Nomor surat diusulkan berurutan dan masih bisa diubah.',
          'Unduh PDF, cetak, lalu minta tanda tangan dan stempel.',
          'Tandai bisa diambil, lengkap dengan jam dan tempatnya.',
        ],
        gambar: [{ path: '/panduan-gambar/permohonan-surat-rt-masuk.webp', lebar: 585, tinggi: 745, hp: true, alt: 'Daftar permohonan surat warga yang menunggu diperiksa pengurus RT', keterangan: 'Permohonan yang masuk ke pengurus.' }],
      },
      {
        heading: 'Template Surat RT yang Sudah Tersedia',
        paragraphs: ['Sembilan template ini langsung ada saat fitur Surat dibuka. Kalimat, isian, dan tanda tangannya bisa diubah, dan yang tidak dipakai bisa dimatikan.'],
        tabel: {
          caption: 'Sembilan Template Surat',
          polos: true,
          headers: ['Template', 'Biasanya untuk'],
          rows: [
            ['Surat Pengantar', 'Berbagai urusan warga ke kelurahan atau instansi'],
            ['Keterangan Domisili', 'Bukti tempat tinggal untuk kerja atau sekolah'],
            ['Keterangan Tidak Mampu', 'Bantuan, beasiswa, atau keringanan biaya'],
            ['Keterangan Usaha', 'Pengajuan modal atau keterangan tempat usaha'],
            ['Pengantar SKCK', 'Melamar kerja, bila polsek memintanya'],
            ['Pengantar Beasiswa', 'Berkas sekolah atau kampus'],
            ['Pengantar Pindah', 'Catatan warga yang pindah'],
            ['Pengantar Kelahiran', 'Kelahiran di lingkungan RT'],
            ['Pengantar Kematian', 'Warga yang meninggal dunia'],
          ],
        },
        tautan: ['Hanya perlu berkasnya? Unduh', '/contoh-surat-pengantar-rt', 'contoh surat pengantar RT', 'dalam format Word.'],
      },
      {
        heading: 'Format Surat RT Anda Berbeda?',
        paragraphs: ['Setiap daerah punya bentuk surat sendiri. Ada tiga cara menyesuaikannya:'],
        bullets: [
          'Ubah template yang sudah ada.',
          'Foto format surat yang masih kosong. Aplikasi membacanya dan menulis ulang menjadi template yang bisa diperiksa dan dibetulkan. Setiap komunitas mendapat 10 foto.',
          'Tulis sendiri dari kosong, misalnya untuk surat izin kegiatan.',
        ],
        catatan: 'Pakai foto surat yang masih kosong, bukan surat yang sudah berisi data warga.',
      },
      {
        heading: 'Nomor Surat dan Buku Surat Keluar Terisi Sendiri',
        paragraphs: ['Setiap surat yang disetujui langsung masuk buku surat, lengkap dengan nomor, nama, jenis, dan keperluannya. Buku ini bisa dicari dan diunduh ke Excel untuk serah terima pengurus.'],
        gambar: [{ path: '/panduan-gambar/buku-surat-keluar-rt-aplikasi.webp', lebar: 585, tinggi: 1095, hp: true, alt: 'Buku surat keluar RT di aplikasi berisi nomor surat, nama warga, dan statusnya', keterangan: 'Buku surat dalam satu tahun, bisa diunduh ke Excel.' }],
        tautan: ['Belum punya susunan nomor? Lihat', '/contoh-nomor-surat-rt', 'contoh nomor surat RT', 'dan kopnya.'],
      },
      {
        heading: 'Warga yang Tidak Memakai Aplikasi Tetap Dilayani',
        paragraphs: ['Pengurus cukup menekan Buat Surat, memilih nama warga, lalu mengisikannya. Suratnya tetap mendapat nomor dan tercatat di buku yang sama.'],
        gambar: [{ path: '/panduan-gambar/surat-rt-siap-diambil.webp', lebar: 585, tinggi: 1040, hp: true, alt: 'Surat keterangan domisili RT yang sudah disetujui beserta jadwal pengambilannya', keterangan: 'Surat yang sudah selesai, dengan jadwal pengambilan.' }],
      },
    ],
    faqs: [
      ['Apakah aplikasi surat RT ini gratis?', 'Ya. Pengajuan, template, nomor surat, dan buku surat bisa dipakai tanpa biaya. Yang dibatasi hanya membaca foto format surat, yaitu 10 foto untuk setiap komunitas.'],
      ['Apakah suratnya memakai tanda tangan elektronik?', 'Belum. Surat dicetak, lalu ditandatangani dan distempel seperti biasa. Cara ini juga yang umumnya diterima kelurahan dan instansi.'],
      ['Apakah surat ini langsung terhubung ke kelurahan atau Dukcapil?', 'Tidak. DANAWARGA membantu urusan surat di tingkat RT/RW. Urusan berikutnya tetap mengikuti prosedur kelurahan, desa, atau Dukcapil.'],
      ['Siapa yang bisa menyetujui surat?', 'Admin komunitas dan sekretaris yang ditunjuk admin. Kalau ketua RT berhalangan, surat bisa memakai keterangan atas nama dengan nama yang mewakilinya.'],
      ['Siapa yang bisa melihat isi surat warga?', 'Di aplikasi, isi surat hanya terbuka untuk warga yang mengajukan, admin, dan sekretaris yang ditunjuk. Warga lain tidak melihatnya.'],
    ],
    ctaPanel: { judul: 'Siapkan Layanan Surat di RT Anda', isi: 'Isi kop surat sekali, pilih template yang dipakai, lalu warga bisa mulai mengajukan dari HP.' },
    related: ['/contoh-surat-pengantar-rt', '/contoh-surat-keterangan-domisili-rt', '/contoh-nomor-surat-rt', '/administrasi-rt', '/aplikasi-pendataan-warga-gratis', '/aplikasi-lapor-tamu-rt'],
  },
  {
    ...DASAR,
    path: '/contoh-surat-pengantar-rt',
    title: 'Contoh Surat Pengantar RT/RW Word: Umum, Nikah, SKTM',
    h1: 'Contoh Surat Pengantar RT/RW yang Bisa Diunduh dan Disalin',
    shortTitle: 'Contoh Surat Pengantar RT',
    description: 'Contoh surat pengantar RT/RW untuk urusan umum, nikah, dan keterangan tidak mampu. Unduh format Word gratis tanpa login, atau salin teksnya.',
    priority: '0.85',
    eyebrow: 'Contoh Surat RT',
    tldr: 'Surat pengantar RT berisi kop, nomor, data diri warga, keperluan, lalu tanda tangan ketua RT dan biasanya ketua RW. Unduh berkas Word di halaman ini, ganti nama wilayahnya, lalu isi. Ada tiga contoh: pengantar umum, pengantar nikah, dan keterangan tidak mampu.',
    unduhan: { judul: 'Unduh Contoh Surat Pengantar RT (Word)', isi: 'Satu berkas berisi tiga surat ukuran A4. Gratis, tanpa login.', berkas: [{ path: '/unduhan/contoh-surat-pengantar-rt.docx', label: 'Unduh Word (.docx)' }] },
    sections: [
      {
        heading: 'Contoh Surat Pengantar RT untuk Berbagai Keperluan',
        paragraphs: ['Bentuk umum ini cukup untuk sebagian besar urusan. Tulis keperluannya dengan jelas, misalnya "pengantar mengurus SKCK di Polsek", bukan hanya "administrasi".'],
        gambar: [{ path: '/panduan-gambar/contoh-surat-pengantar-rt.webp', lebar: 1001, tinggi: 1190, alt: 'Contoh surat pengantar RT RW format Word berisi kop, nomor, data diri, dan keperluan', keterangan: 'Halaman pertama berkas Word.' }],
        quoteBoxes: [salin('Surat Pengantar', `${DIRI}\nKeperluan: ........................\n\nOrang tersebut benar warga kami yang bertempat tinggal di lingkungan RT ... RW ....`)],
      },
      {
        heading: 'Contoh Surat Pengantar RT untuk Nikah',
        paragraphs: ['Untuk mendaftar nikah, dokumen yang diminta adalah surat pengantar nikah dari desa atau kelurahan. Surat dari RT dipakai sebagai pengantar ke kelurahan, dan tidak semua kelurahan memintanya. Tanyakan dulu supaya tidak bolak-balik.'],
        quoteBoxes: [salin('Surat Pengantar Nikah', `${DIRI}\nStatus perkawinan: ........................\n\nOrang tersebut benar warga kami dan bermaksud menikah dengan:\n\nNama calon: ........................\nAlamat calon: ........................\nRencana tanggal: ........................\n\nSurat ini diberikan untuk mengurus surat pengantar nikah di kelurahan.`)],
      },
      {
        heading: 'Contoh Surat Keterangan Tidak Mampu dari RT',
        paragraphs: ['Surat dari RT biasanya menjadi pengantar untuk mengurus SKTM di desa atau kelurahan. Tulis keadaan yang memang diketahui pengurus, seperti jumlah tanggungan dan perkiraan penghasilan.'],
        quoteBoxes: [salin('Surat Keterangan Tidak Mampu', `${DIRI}\nPenghasilan per bulan: Rp ........................\nJumlah tanggungan: ... orang\n\nSepengetahuan kami, keluarga tersebut tergolong keluarga tidak mampu. Surat ini diberikan untuk keperluan ........................`)],
      },
      {
        heading: 'Cara Membuat Surat Pengantar RT',
        steps: [
          'Minta warga menunjukkan KTP atau KK, lalu tanyakan surat ini diminta oleh siapa.',
          'Pilih contoh yang sesuai dan isi datanya. Cocokkan NIK angka demi angka.',
          'Beri nomor sesuai urutan di buku surat keluar.',
          'Cetak, lalu tanda tangani dan beri stempel RT.',
          'Mintakan tanda tangan RW bila diperlukan, dan catat di buku.',
        ],
        tautan: ['Urutan dan kode nomornya dijelaskan di', '/contoh-nomor-surat-rt', 'contoh nomor surat RT', 'beserta buku Excelnya.'],
      },
      {
        heading: 'Yang Perlu Diperiksa Sebelum Ditandatangani',
        bullets: [
          'Nama, NIK, dan alamat sama dengan KTP atau KK.',
          'Keperluan ditulis jelas, supaya surat tidak dipakai untuk urusan lain.',
          'Jangan menandatangani surat kosong.',
          'Tulis hanya hal yang benar-benar diketahui pengurus.',
        ],
        tautan: ['Kalau warga sering meminta surat, pakai', '/surat', 'aplikasi surat RT', 'supaya mereka mengisi sendiri dari HP.'],
      },
    ],
    faqs: [
      ['Apa isi surat pengantar RT?', 'Kop RT/RW, judul dan nomor surat, data diri warga, keperluan, pernyataan bahwa ia warga setempat, tanggal, lalu tanda tangan dan stempel pengurus.'],
      ['Apakah surat pengantar RT harus ditandatangani RW?', 'Tergantung kebiasaan daerah dan tujuan suratnya. Banyak kelurahan meminta keduanya, jadi contoh di halaman ini menyediakan tempat untuk RT dan RW.'],
      ['Apakah boleh ditulis tangan?', 'Banyak RT masih memakai blangko yang diisi tangan. Yang penting tulisannya terbaca, bernomor, ditandatangani, dan distempel. Pastikan tujuan suratnya menerima.'],
      ['Surat pengantar RT masih diperlukan untuk KTP?', 'Untuk warga yang datanya sudah tercatat, umumnya tidak. Daftar urusan yang masih memerlukannya ada di halaman terpisah.', { path: '/surat-pengantar-rt-masih-wajib', label: 'Kapan surat pengantar RT masih perlu' }],
    ],
    sumber: [
      { judul: 'Detik: syarat administrasi daftar nikah 2025', url: 'https://news.detik.com/berita/d-7771450/syarat-administrasi-daftar-nikah-per-tahun-2025-apa-saja' },
      { ...JAKARTA, judul: `${JAKARTA.judul}, memuat format surat pengantar` },
    ],
    catatanAkhir: 'Contoh ini bentuk umum, bukan format resmi. Kalau kelurahan atau desa memberi format sendiri, pakai format tersebut.',
    ctaPanel: { judul: 'Tidak Mau Mengetik Ulang Setiap Surat?', isi: 'Di DANAWARGA, warga mengisi datanya sendiri. Pengurus tinggal memeriksa, menyetujui, dan mencetak.' },
    related: ['/surat', '/contoh-surat-keterangan-domisili-rt', '/surat-pengantar-rt-masih-wajib', '/contoh-nomor-surat-rt', '/contoh-surat-keterangan-rt-tidak-masuk-kerja', '/administrasi-rt'],
  },
  {
    ...DASAR,
    path: '/contoh-surat-keterangan-domisili-rt',
    title: 'Contoh Surat Keterangan Domisili RT/RW Word',
    h1: 'Contoh Surat Keterangan Domisili dari RT/RW',
    shortTitle: 'Contoh Surat Domisili RT',
    description: 'Contoh surat keterangan domisili RT/RW untuk kerja, sekolah, kos, dan kontrakan. Unduh format Word gratis dan pahami syarat serta kegunaannya.',
    priority: '0.8',
    eyebrow: 'Contoh Surat RT',
    tldr: 'Surat keterangan domisili dari RT menerangkan bahwa seseorang benar tinggal di suatu alamat, terutama bila alamatnya berbeda dari KTP. Isinya data diri, alamat KTP, alamat sekarang, dan sejak kapan tinggal di sana. Unduh dua contoh Word: warga yang menetap dan penghuni kos atau kontrakan.',
    unduhan: { judul: 'Unduh Contoh Surat Domisili RT (Word)', isi: 'Satu berkas berisi dua surat: warga menetap dan penghuni kos atau kontrakan. Gratis, tanpa login.', berkas: [{ path: '/unduhan/contoh-surat-keterangan-domisili-rt.docx', label: 'Unduh Word (.docx)' }] },
    sections: [
      {
        heading: 'Surat Keterangan Domisili RT untuk Apa?',
        paragraphs: ['Surat ini dipakai saat alamat tinggal perlu dibuktikan, misalnya:'],
        bullets: ['Melamar kerja atau melengkapi data karyawan.', 'Mendaftar sekolah, mengikuti aturan sekolah masing-masing.', 'Membuka rekening atau mengurus layanan yang meminta alamat sekarang.', 'Mengurus surat keterangan domisili di kelurahan.'],
        catatan: 'Tanyakan dulu ke pihak yang meminta: cukup surat dari RT/RW, atau harus dari kelurahan.',
      },
      {
        heading: 'Contoh Surat Domisili untuk Warga yang Menetap',
        gambar: [{ path: '/panduan-gambar/contoh-surat-keterangan-domisili-rt.webp', lebar: 1001, tinggi: 1190, alt: 'Contoh surat keterangan domisili RT RW format Word dengan alamat KTP dan alamat tinggal', keterangan: 'Halaman pertama berkas Word.' }],
        quoteBoxes: [salin('Surat Keterangan Domisili', `${DIRI.replace('Alamat:', 'Alamat sesuai KTP:')}\n\nOrang tersebut benar bertempat tinggal di ........................, RT ... RW ..., sejak ............ sampai surat ini dibuat.\n\nSurat ini diberikan untuk keperluan ........................`)],
      },
      {
        heading: 'Contoh Surat Domisili untuk Kos dan Kontrakan',
        paragraphs: ['Untuk penghuni sementara, tambahkan nama pemilik rumah dan rencana lama tinggal. Pengurus juga lebih mudah memastikan kebenarannya ke pemilik.'],
        quoteBoxes: [salin('Surat Keterangan Domisili Sementara', `${DIRI.replace('Alamat:', 'Alamat sesuai KTP:')}\n\nOrang tersebut benar tinggal sementara sebagai penghuni kos/kontrakan:\n\nAlamat tinggal: ........................\nNama pemilik: ........................\nTinggal sejak: ........................\nRencana sampai: ........................\n\nSurat ini diberikan untuk keperluan ........................`)],
      },
      {
        heading: 'Syarat dan Cara Membuat Surat Domisili di RT',
        steps: [
          'Siapkan KTP atau KK. Penghuni kos sebaiknya datang bersama pemilik atau membawa keterangan darinya.',
          'Sampaikan keperluan surat dan siapa yang memintanya.',
          'Pengurus memastikan orangnya memang tinggal di alamat tersebut.',
          'Surat diberi nomor, ditandatangani, distempel, lalu dicatat.',
          'Bawa ke RW atau kelurahan bila diminta.',
        ],
        paragraphs: ['Syarat di tiap daerah bisa berbeda, jadi ikuti ketentuan RT dan kelurahan setempat.'],
        tautan: ['Penghuni baru sebaiknya juga dicatat. Lihat', '/aplikasi-pendataan-warga-gratis', 'aplikasi data warga RT', 'untuk mendata warga tetap dan sementara.'],
      },
      {
        heading: 'Bedanya Domisili dan Pindah Penduduk',
        paragraphs: ['Surat domisili dari RT tidak mengubah alamat di KTP atau KK. Kalau warga memang pindah menetap, urusannya ke Dukcapil. Pedoman Dukcapil mensyaratkan formulir F-1.03 dan fotokopi KK untuk perpindahan, tanpa mencantumkan surat pengantar RT.'],
        tautan: ['Penjelasan lengkapnya ada di', '/surat-pengantar-rt-masih-wajib', 'kapan surat pengantar RT masih perlu', 'untuk setiap urusan.'],
      },
    ],
    faqs: [
      ['Apakah surat domisili cukup dari RT?', 'Tergantung yang meminta. Sebagian perusahaan menerima surat RT/RW, sedangkan urusan lain meminta surat dari kelurahan dengan surat RT/RW sebagai pengantarnya.'],
      ['Berapa lama surat domisili berlaku?', 'Kami tidak menemukan aturan nasional yang menetapkan masa berlaku surat dari RT. Biasanya pihak yang meminta punya batas sendiri, jadi gunakan surat yang baru dibuat.'],
      ['Apakah anak kos boleh meminta surat domisili?', 'Boleh meminta, selama ia benar tinggal di sana. Pengurus biasanya memastikannya lebih dulu ke pemilik kos.'],
      ['Apakah tamu yang menginap perlu surat domisili?', 'Tidak. Tamu cukup melapor ke pengurus RT sesuai aturan setempat.', { path: '/aplikasi-lapor-tamu-rt', label: 'Cara lapor tamu menginap' }],
    ],
    sumber: [DUKCAPIL, KONTAN],
    catatanAkhir: 'Contoh ini bentuk umum. Kalau kelurahan atau desa memberi format sendiri, pakai format tersebut.',
    ctaPanel: { judul: 'Surat Domisili Bisa Diajukan dari HP', isi: 'Template domisili sudah tersedia di menu Surat DANAWARGA. Warga mengisi, pengurus memeriksa dan mencetak.' },
    related: ['/surat', '/contoh-surat-pengantar-rt', '/surat-pengantar-rt-masih-wajib', '/contoh-nomor-surat-rt', '/aplikasi-lapor-tamu-rt', '/aplikasi-pendataan-warga-gratis'],
  },
  {
    ...DASAR,
    path: '/contoh-surat-keterangan-rt-tidak-masuk-kerja',
    title: 'Contoh Surat Keterangan RT Tidak Masuk Kerja',
    h1: 'Contoh Surat Keterangan RT untuk Izin Tidak Masuk Kerja',
    shortTitle: 'Surat RT Tidak Masuk Kerja',
    description: 'Contoh surat keterangan RT untuk izin tidak masuk kerja karena keluarga meninggal atau kejadian di lingkungan. Unduh Word gratis dan lihat cara memintanya.',
    priority: '0.8',
    eyebrow: 'Contoh Surat RT',
    tldr: 'Surat keterangan RT untuk izin kerja menerangkan kejadian yang memang diketahui pengurus, misalnya anggota keluarga meninggal atau rumah kebanjiran. Surat ini bukan pengganti surat dokter, dan keputusan izin tetap di perusahaan. Unduh dua contoh Word, lalu isi sesuai kejadian yang sebenarnya.',
    unduhan: { judul: 'Unduh Contoh Surat RT Izin Kerja (Word)', isi: 'Satu berkas berisi dua surat: keluarga meninggal dan kejadian di lingkungan. Gratis, tanpa login.', berkas: [{ path: '/unduhan/contoh-surat-rt-tidak-masuk-kerja.docx', label: 'Unduh Word (.docx)' }] },
    sections: [
      {
        heading: 'Kapan Surat RT Bisa Dipakai untuk Izin Kerja?',
        tabel: {
          caption: 'Alasan dan Surat yang Sesuai',
          polos: true,
          headers: ['Alasan', 'Surat yang sesuai'],
          rows: [
            ['Anggota keluarga meninggal', 'Surat keterangan RT, atau surat kematian bila perusahaan meminta'],
            ['Rumah kebanjiran atau kebakaran', 'Surat keterangan RT tentang kejadiannya'],
            ['Kegiatan atau tugas di lingkungan', 'Surat keterangan atau undangan dari RT'],
            ['Sakit', 'Surat dokter atau klinik, bukan surat RT'],
          ],
        },
        catatan: 'Setiap perusahaan punya aturan sendiri. Kabari atasan atau HRD lebih dulu dan tanyakan bukti yang diterima.',
      },
      {
        heading: 'Contoh Surat RT karena Keluarga Meninggal',
        gambar: [{ path: '/panduan-gambar/contoh-surat-rt-tidak-masuk-kerja.webp', lebar: 1001, tinggi: 1270, alt: 'Contoh surat keterangan RT untuk izin tidak masuk kerja karena keluarga meninggal dunia', keterangan: 'Halaman pertama berkas Word.' }],
        quoteBoxes: [salin('Surat Keterangan', `Nama lengkap: ........................\nNIK: ........................\nTempat bekerja: ........................\nAlamat: ........................\n\nOrang tersebut benar warga kami dan sedang berduka karena anggota keluarganya meninggal dunia:\n\nNama yang meninggal: ........................\nHubungan keluarga: ........................\nHari, tanggal: ........................\n\nSurat ini diberikan untuk melengkapi izin tidak masuk kerja pada tanggal ............`)],
      },
      {
        heading: 'Contoh Surat RT karena Kejadian di Lingkungan',
        quoteBoxes: [salin('Surat Keterangan Kejadian', `Nama lengkap: ........................\nNIK: ........................\nTempat bekerja: ........................\nAlamat: ........................\n\nOrang tersebut benar warga kami. Pada tanggal ............ terjadi hal berikut di lingkungan kami yang melibatkan orang tersebut:\n\nKejadian: ........................\nTempat: ........................\nWaktu: ........................\n\nSurat ini diberikan untuk melengkapi izin tidak masuk kerja pada tanggal ............`)],
      },
      {
        heading: 'Cara Meminta Surat Izin Kerja ke RT',
        steps: ['Hubungi pengurus RT secepatnya dan ceritakan kejadiannya.', 'Sebutkan tanggal tidak masuk kerja dan nama perusahaan.', 'Periksa nama, tanggal, dan keterangan sebelum surat ditandatangani.', 'Foto surat yang sudah distempel, lalu kirim ke HRD. Simpan surat aslinya.'],
      },
      {
        heading: 'Untuk Pengurus: Tulis yang Benar Saja',
        paragraphs: ['Surat keterangan membawa nama RT dan tanda tangan pengurus. Karena itu, jangan membuat alasan yang tidak terjadi, memundurkan tanggal, atau memberi blangko kosong bertanda tangan. Surat dengan keterangan palsu bisa berakibat hukum bagi yang membuat dan yang memakainya.'],
        tautan: ['Beri nomor dan catat suratnya seperti dijelaskan di', '/contoh-nomor-surat-rt', 'contoh nomor surat RT', 'beserta bukunya.'],
      },
    ],
    faqs: [
      ['Apakah surat RT bisa untuk izin sakit?', 'Untuk sakit, perusahaan umumnya meminta surat dokter atau klinik. Pengurus RT tidak berwenang menerangkan kondisi kesehatan seseorang.'],
      ['Apakah perusahaan wajib menerima surat keterangan RT?', 'Tidak selalu. Surat RT menjadi bukti pendukung, sedangkan keputusannya mengikuti aturan perusahaan.'],
      ['Apakah perlu tanda tangan RW?', 'Untuk izin kerja biasanya cukup RT. Tambahkan RW kalau perusahaan memintanya.'],
      ['Bisakah warga memintanya lewat aplikasi?', 'Bisa, kalau pengurus menambahkan jenis surat ini. Di DANAWARGA, admin bisa membuat template sendiri untuk surat yang belum tersedia.', { path: '/surat', label: 'Lihat aplikasi surat RT' }],
    ],
    catatanAkhir: 'Contoh ini bentuk umum dan perlu disesuaikan dengan kejadian yang sebenarnya.',
    ctaPanel: { judul: 'Surat Mendesak, Pengurus Sedang di Luar?', isi: 'Dengan menu Surat di DANAWARGA, warga bisa mengajukan dari HP dan pengurus melihatnya tanpa menunggu bertemu.' },
    related: ['/surat', '/contoh-surat-pengantar-rt', '/contoh-surat-keterangan-domisili-rt', '/contoh-nomor-surat-rt', '/administrasi-rt'],
  },
  {
    ...DASAR,
    path: '/contoh-nomor-surat-rt',
    title: 'Contoh Nomor Surat RT, Kop, dan Buku Surat Keluar',
    h1: 'Contoh Nomor Surat RT, Kop Surat, dan Buku Surat Keluar',
    shortTitle: 'Contoh Nomor Surat RT',
    description: 'Contoh nomor surat RT dan cara membacanya, susunan kop surat, serta buku surat keluar Excel gratis yang membuat nomornya otomatis.',
    priority: '0.8',
    eyebrow: 'Panduan Sekretaris RT',
    tldr: 'Nomor surat RT umumnya berisi nomor urut, kode jenis surat, RT/RW, bulan romawi, dan tahun. Contohnya 001/SP/RT.05-RW.02/I/2027. Kami tidak menemukan format yang berlaku nasional, jadi pakai format kelurahan kalau ada. Unduh buku surat Excel di bawah, nomornya terisi sendiri.',
    unduhan: { judul: 'Unduh Buku Surat RT (Excel)', isi: 'Berisi lembar Surat Keluar, Surat Masuk, dan Kode Surat. Nomor surat terbentuk dari tanggal dan kode. Gratis, tanpa login.', berkas: [{ path: '/unduhan/buku-surat-rt.xlsx', label: 'Unduh Excel (.xlsx)' }] },
    sections: [
      {
        heading: 'Cara Membaca Nomor Surat RT',
        paragraphs: ['Contoh: 001/SP/RT.05-RW.02/I/2027'],
        tabel: {
          caption: 'Arti Setiap Bagian Nomor',
          polos: true,
          headers: ['Bagian', 'Artinya'],
          rows: [['001', 'Surat pertama di tahun itu'], ['SP', 'Kode jenis surat, di sini Surat Pengantar'], ['RT.05-RW.02', 'RT dan RW yang membuat surat'], ['I', 'Bulan dalam angka romawi, I berarti Januari'], ['2027', 'Tahun surat dibuat']],
        },
      },
      {
        heading: 'Contoh Kode dan Nomor untuk Berbagai Surat',
        paragraphs: ['Kode boleh disesuaikan. Yang penting satu jenis surat selalu memakai kode yang sama.'],
        tabel: {
          caption: 'Contoh Nomor Surat RT 05 RW 02',
          ringkas: true,
          headers: ['Jenis surat', 'Kode', 'Contoh nomor'],
          rows: [
            ['Surat Pengantar', 'SP', '001/SP/RT.05-RW.02/I/2027'],
            ['Keterangan Domisili', 'SKD', '002/SKD/RT.05-RW.02/I/2027'],
            ['Undangan', 'UND', '003/UND/RT.05-RW.02/I/2027'],
            ['Keterangan Tidak Mampu', 'SKTM', '004/SKTM/RT.05-RW.02/II/2027'],
            ['Surat Edaran', 'SE', '005/SE/RT.05-RW.02/II/2027'],
          ],
        },
        catatan: 'Pada contoh ini nomor urut terus berjalan untuk semua jenis surat, lalu kembali ke 001 saat ganti tahun.',
      },
      {
        heading: 'Cara Membuat Nomor Surat yang Tidak Ganda',
        steps: ['Pilih satu susunan nomor dan jangan diubah di tengah tahun.', 'Tunjuk satu orang yang memberi nomor, biasanya sekretaris.', 'Tulis di buku dulu, baru tulis nomornya di surat.', 'Kalau surat batal, tandai batal. Jangan pakai ulang nomornya.', 'Mulai lagi dari 001 setiap awal tahun.'],
      },
      {
        heading: 'Contoh Kop Surat RT dan Stempel',
        paragraphs: ['Kop surat RT cukup memuat RT dan RW, kelurahan atau desa, kecamatan, kota atau kabupaten, serta alamat sekretariat. Tutup dengan garis di bawahnya.'],
        quoteBoxes: [{ title: 'Contoh Kop Surat RT', text: 'RUKUN TETANGGA 05 / RUKUN WARGA 02\nKELURAHAN SUKAMAJU, KECAMATAN CEMPAKA, KOTA CONTOH\nSekretariat: Jl. Melati No. 5, Kode Pos 00000', tombol: 'Salin kop' }],
        bullets: ['Jakarta memberi contoh kop surat dan stempel RT/RW di lampiran Pergub 171 Tahun 2016.', 'Samarinda mencantumkan kop surat, surat pengantar warga, dan stempel sebagai kelengkapan administrasi RT.', 'Sebelum memasang logo pemerintah daerah di kop, tanyakan dulu ke kelurahan.'],
      },
      {
        heading: 'Buku Surat Keluar dan Surat Masuk di Excel',
        paragraphs: ['Isi tanggal dan pilih kodenya, lalu nomor lengkap muncul sendiri. Ganti tulisan RT.05-RW.02 di rumus kolom Nomor lengkap dengan RT Anda, lalu salin ke bawah.'],
        gambar: [{ path: '/panduan-gambar/buku-surat-keluar-rt-excel.webp', lebar: 1001, tinggi: 379, alt: 'Contoh buku surat keluar RT di Excel dengan nomor surat otomatis', keterangan: 'Lembar Surat Keluar dengan empat baris contoh.' }],
        tautan: ['Tidak mau mengurus nomor sendiri? Nomornya terisi otomatis di', '/surat', 'aplikasi surat RT', 'DANAWARGA.'],
      },
    ],
    faqs: [
      ['Nomor surat RT yang mana?', 'Nomor surat berada di bawah judul surat, diawali tulisan "Nomor" atau "No". Bentuknya deretan angka dan kode, misalnya 001/SP/RT.05-RW.02/I/2027.'],
      ['Apakah ada format resmi nomor surat RT?', 'Kami tidak menemukan aturan nasional yang menetapkannya. Beberapa daerah memberi format sendiri, jadi tanyakan ke kelurahan atau desa.'],
      ['Apakah surat RT harus bernomor?', 'Sebaiknya ya. Dengan nomor, pengurus bisa memastikan surat itu memang pernah dibuat saat ada pihak yang bertanya.'],
      ['Apakah nomor surat RT dan RW disatukan?', 'Biasanya terpisah, karena masing-masing punya buku surat. Kalau RW ikut menandatangani, RW dapat memberi nomor sendiri.'],
    ],
    sumber: [JAKARTA, SAMARINDA],
    catatanAkhir: 'Nama wilayah dan warga pada contoh ini karangan.',
    ctaPanel: { judul: 'Nomor Surat Tidak Perlu Dihitung Lagi', isi: 'Di DANAWARGA, nomor diusulkan otomatis saat surat disetujui dan langsung tercatat di buku surat.' },
    related: ['/surat', '/contoh-surat-pengantar-rt', '/administrasi-rt', '/contoh-surat-keterangan-domisili-rt', '/contoh-surat-edaran-iuran-rt'],
  },
  {
    ...DASAR,
    path: '/surat-pengantar-rt-masih-wajib',
    title: 'Apakah Surat Pengantar RT Masih Diperlukan?',
    h1: 'Apakah Surat Pengantar RT/RW Masih Diperlukan?',
    shortTitle: 'Surat Pengantar RT Masih Perlu?',
    description: 'Untuk KTP, KK, dan pindah umumnya tidak perlu surat pengantar RT. Cek urusan yang masih memerlukannya, masa berlaku, biaya, dan cara mewakilkan.',
    priority: '0.8',
    eyebrow: 'Tanya Jawab Warga',
    tldr: 'Untuk banyak urusan Dukcapil, seperti mengganti KTP, mengurus KK, dan pindah, surat pengantar RT umumnya tidak lagi disyaratkan. Surat ini masih diperlukan untuk pencatatan biodata atau NIK pertama kali dan beberapa urusan lain. Instansi di luar Dukcapil bisa punya syarat sendiri, jadi tanyakan sebelum berangkat.',
    sections: [
      {
        heading: 'Urusan yang Perlu dan Tidak Perlu Surat Pengantar RT',
        tabel: {
          caption: 'Ringkasan per Urusan',
          polos: true,
          headers: ['Urusan', 'Surat pengantar RT'],
          rows: [
            ['Biodata atau NIK pertama kali', 'Perlu dari RT dan RW, kecuali bayi yang orang tuanya sudah terdaftar'],
            ['KTP baru atau ganti KTP', 'Tidak tercantum dalam syarat Dukcapil'],
            ['Kartu Keluarga', 'Tidak tercantum dalam syarat Dukcapil'],
            ['Pindah alamat', 'Tidak tercantum. Syaratnya formulir F-1.03 dan fotokopi KK'],
            ['Lahir atau meninggal di rumah', 'Dapat diminta, karena tidak ada surat dari rumah sakit'],
            ['Surat domisili', 'Umumnya masih perlu, termasuk di Jakarta'],
            ['Surat pengantar nikah', 'Tergantung kelurahan atau desa'],
          ],
        },
        catatan: 'Tabel ini ringkasan dari pedoman Dukcapil dan penjelasan pejabatnya di media. Praktik di daerah bisa berbeda.',
      },
      {
        heading: 'Mengapa Banyak Urusan Tidak Perlu Lagi?',
        paragraphs: ['Data penduduk yang sudah tercatat bisa diperiksa langsung di sistem Dukcapil. Perubahan ini mengikuti Perpres 96 Tahun 2018 dan Permendagri 108 Tahun 2019. Surat RT masih berguna untuk hal yang belum tercatat di sistem, seperti seseorang yang baru pertama kali didata.'],
      },
      {
        heading: 'Surat Pengantar RT Berlaku Berapa Lama?',
        paragraphs: ['Kami tidak menemukan aturan nasional yang menetapkan masa berlakunya. Yang menentukan biasanya instansi penerima. Cara paling aman adalah meminta surat saat akan dipakai, lalu menanyakan batas waktunya ke instansi tersebut.'],
      },
      {
        heading: 'Apakah Membuat Surat Pengantar RT Bayar?',
        paragraphs: ['Kami juga tidak menemukan tarif nasional untuk surat dari RT. Kalau diminta membayar, warga boleh menanyakan dasarnya, misalnya hasil musyawarah atau aturan daerah.', 'Di Surabaya, setiap iuran di wilayah RT dan RW wajib berdasar musyawarah warga dan dilaporkan ke lurah untuk dievaluasi.'],
        tautan: ['Bedanya iuran yang sah dan pungutan liar dibahas di', '/iuran-rt-wajib-atau-pungli', 'iuran RT wajib atau pungli', 'beserta aturannya.'],
      },
      {
        heading: 'Apakah Bisa Diwakilkan?',
        paragraphs: ['Tergantung pengurus setempat. Anggota keluarga serumah biasanya lebih mudah diterima. Siapkan KTP yang diwakili dan yang mewakili, dan surat kuasa sederhana bila diminta. Untuk surat yang menerangkan keadaan seseorang, pengurus bisa meminta bertemu langsung.'],
      },
      {
        heading: 'Kalau Ketua RT Sedang Tidak Ada',
        paragraphs: ['Hubungi sekretaris RT. Di Surabaya, misalnya, sekretaris RT menjalankan tugas ketua saat ketua berhalangan sementara. Daerah lain bisa mengatur berbeda, jadi pastikan tujuan suratnya menerima tanda tangan yang mewakili.'],
        tautan: ['Perlu bentuk suratnya? Unduh', '/contoh-surat-pengantar-rt', 'contoh surat pengantar RT', 'dalam format Word.'],
      },
    ],
    faqs: [
      ['Apakah membuat KTP perlu surat pengantar RT?', 'Surat pengantar RT tidak tercantum dalam syarat penerbitan KTP elektronik di pedoman Dukcapil. Kalau petugas memintanya, tanyakan dasarnya dan konfirmasikan ke Dukcapil setempat.'],
      ['Apakah pindah domisili perlu surat pengantar RT?', 'Untuk pindah penduduk, syarat yang tercantum adalah formulir F-1.03 dan fotokopi KK. Tetap kabari RT lama dan RT baru supaya data warga diperbarui.'],
      ['Apakah bikin SKCK perlu surat RT?', 'Syaratnya bisa berbeda di tiap kantor polisi. Tanyakan ke polsek atau polres yang dituju sebelum meminta surat.'],
      ['Bagaimana kalau RT menolak memberi surat?', 'Tanyakan alasannya dengan baik, karena mungkin ada data yang belum cocok. Kalau tetap tidak ada jalan keluar, sampaikan ke RW atau kelurahan.'],
    ],
    sumber: [DUKCAPIL, { judul: 'Detik: urusan Dukcapil yang tidak lagi memerlukan pengantar RT/RW (Juli 2024)', url: 'https://news.detik.com/berita/d-7444560/' }, KONTAN, SURABAYA],
    catatanAkhir: 'Isi halaman ini diperiksa pada 30 Desember 2026. Syarat bisa berubah, jadi pastikan lagi ke kelurahan atau Dukcapil setempat.',
    ctaPanel: { judul: 'Masih Perlu Surat dari RT?', isi: 'Kalau RT Anda memakai DANAWARGA, permohonannya bisa dikirim dari HP dan statusnya bisa dipantau.' },
    related: ['/contoh-surat-pengantar-rt', '/contoh-surat-keterangan-domisili-rt', '/surat', '/iuran-rt-wajib-atau-pungli', '/administrasi-rt'],
  },
  {
    ...DASAR,
    path: '/administrasi-rt',
    title: 'Administrasi RT: Apa Saja, Buku, Tugas & Format Excel',
    h1: 'Administrasi RT: Buku yang Diperlukan, Tugas Pengurus, dan Contohnya',
    shortTitle: 'Administrasi RT Lengkap',
    description: 'Administrasi RT apa saja? Data warga, surat, kas, tamu, inventaris, dan notulen. Lihat pembagian tugasnya dan unduh buku administrasi RT Excel gratis.',
    priority: '0.9',
    eyebrow: 'Panduan Pengurus RT',
    tldr: 'Administrasi RT adalah pencatatan urusan lingkungan: data warga, surat, kas, tamu, barang, dan rapat. RT baru cukup mulai dari tiga buku, yaitu data warga, kas, dan surat keluar. Unduh buku administrasi RT Excel di halaman ini, lalu tambah buku lain sesuai kebutuhan.',
    unduhan: { judul: 'Unduh Buku Administrasi RT (Excel)', isi: 'Satu berkas: daftar buku, surat keluar, surat masuk, buku tamu, inventaris, notulen, agenda kegiatan, dan kode surat. Gratis, tanpa login.', berkas: [{ path: '/unduhan/buku-administrasi-rt.xlsx', label: 'Unduh Excel (.xlsx)' }] },
    sections: [
      {
        heading: 'Administrasi RT Apa Saja?',
        paragraphs: ['Tidak semua buku harus dibuat sekaligus. Mulai dari yang paling sering ditanyakan warga.'],
        tabel: {
          caption: 'Buku Administrasi RT dan Pemegangnya',
          polos: true,
          headers: ['Buku', 'Isi dan pemegangnya'],
          rows: [
            ['Data warga', 'KK, anggota keluarga, dan warga pindah. Sekretaris'],
            ['Kas RT', 'Uang masuk, uang keluar, dan saldo. Bendahara'],
            ['Surat keluar dan masuk', 'Nomor, tanggal, perihal, dan tujuan. Sekretaris'],
            ['Buku tamu', 'Tamu yang menginap di rumah warga. Sekretaris atau keamanan'],
            ['Inventaris', 'Barang milik RT dan peminjamannya. Bendahara atau perlengkapan'],
            ['Notulen', 'Keputusan rapat dan penanggung jawabnya. Sekretaris'],
            ['Agenda kegiatan', 'Rencana dan hasil kegiatan. Sekretaris'],
          ],
        },
        gambar: [{ path: '/panduan-gambar/buku-administrasi-rt-excel.webp', lebar: 1001, tinggi: 379, alt: 'Daftar buku administrasi RT di Excel beserta isi, pemegang, dan tempatnya', keterangan: 'Lembar pertama berkas Excel.' }],
      },
      {
        heading: 'Apakah Ada Daftar Buku yang Wajib?',
        paragraphs: [
          'Kami tidak menemukan satu daftar buku RT yang berlaku untuk seluruh Indonesia. Permendagri 18 Tahun 2018 menyebut tugas RT dan RW membantu kepala desa dalam pelayanan pemerintahan serta menyediakan data kependudukan dan perizinan. Rinciannya diatur daerah.',
          'Contohnya, Samarinda mencantumkan bagan struktur pengurus, kop surat, surat pengantar warga, dan stempel. Tanyakan ke kelurahan atau desa apakah ada format khusus.',
        ],
      },
      {
        heading: 'Tugas Ketua, Sekretaris, dan Bendahara RT',
        paragraphs: ['Peraturan Wali Kota Surabaya 112 Tahun 2022 bisa menjadi gambaran. Di sana, sekretaris RT mengurus surat-menyurat, kearsipan, pendataan, dan laporan, serta menggantikan ketua yang berhalangan sementara.'],
        bullets: ['Ketua RT memeriksa, menandatangani surat, dan mengambil keputusan bersama warga.', 'Sekretaris RT memegang data warga, surat, notulen, dan arsip.', 'Bendahara RT mencatat keuangan dan membuat laporannya.'],
        tautan: ['Rincian pekerjaan keuangan ada di', '/tugas-bendahara-rt', 'tugas bendahara RT', 'dari DANAWARGA.'],
      },
      {
        heading: 'Administrasi Data Warga',
        paragraphs: ['Data warga dipakai hampir di semua urusan: surat, iuran, bantuan, dan laporan ke kelurahan. Perbarui setiap ada yang lahir, meninggal, datang, atau pindah. Batasi siapa yang boleh membuka NIK dan nomor KK.', 'Kalau ingin warga mengisi sendiri dari HP, gunakan aplikasi pendataan yang tautannya ada di bagian akhir halaman ini.'],
        tautan: ['Untuk mencatat di laptop, unduh', '/panduan/data-warga-rt-excel', 'format data warga RT Excel', 'yang sudah berisi formulir dan rekap.'],
      },
      {
        heading: 'Administrasi Surat RT',
        paragraphs: ['Yang paling sering diminta adalah surat pengantar, domisili, dan keterangan tidak mampu. Setiap surat perlu nomor dan dicatat di buku surat keluar, supaya pengurus bisa memeriksanya kembali.'],
        tautan: ['Warga bisa mengajukan sendiri lewat', '/surat', 'aplikasi surat RT', 'supaya bukunya terisi otomatis.'],
      },
      {
        heading: 'Administrasi Kas dan Iuran',
        paragraphs: ['Pisahkan uang RT dari uang pribadi, simpan bukti pengeluaran, dan bagikan laporan setiap bulan. Buku kas cukup memuat tanggal, keterangan, uang masuk, uang keluar, dan saldo.'],
        tautan: ['Contoh dan berkasnya ada di', '/buku-kas-rt-excel', 'buku kas RT Excel', 'yang bisa diunduh gratis.'],
      },
      {
        heading: 'Buku Tamu dan Inventaris RT',
        paragraphs: ['Buku tamu memuat tanggal datang dan pulang, nama tamu, asal, serta rumah yang dituju. Buku inventaris memuat nama barang, jumlah, kondisi, tempat menyimpan, dan peminjamnya. Cocokkan barangnya setidaknya setahun sekali.'],
        tautan: ['Contoh tabel barangnya ada di', '/pencatatan-inventaris-barang-rt', 'pencatatan inventaris barang RT', 'dari DANAWARGA.'],
      },
      {
        heading: 'Cara Memulai Administrasi RT dari Nol',
        steps: ['Minta semua buku, berkas, dan stempel dari pengurus lama. Buat daftar serah terimanya.', 'Tanyakan ke kelurahan format surat dan laporan yang dipakai.', 'Rapikan data warga, lalu cocokkan jumlah KK.', 'Hitung uang kas bersama dan catat sebagai saldo awal.', 'Bagi tugas: siapa memegang data, surat, dan kas.', 'Simpan salinan berkas di tempat kedua, lalu periksa bersama setiap akhir bulan.'],
      },
      {
        heading: 'Buku, Excel, atau Aplikasi?',
        tabel: {
          caption: 'Pilih yang Bisa Dijalankan',
          polos: true,
          headers: ['Cara', 'Cocok bila'],
          rows: [['Buku tulis', 'Warganya sedikit dan pencatatnya satu orang'], ['Excel', 'Pengurus terbiasa memakai laptop dan perlu rekap'], ['Aplikasi', 'Pengurusnya beberapa orang, atau warga ingin melihat dan mengisi dari HP']],
        },
        paragraphs: ['Di DANAWARGA, data warga, surat, tamu, inventaris, arsip, iuran, dan kas ada di satu tempat. Fitur yang belum diperlukan boleh tidak dipakai.'],
        tautan: ['Penjelasan sistemnya ada di', '/sistem-informasi-manajemen-rt', 'sistem informasi manajemen RT', 'dari DANAWARGA.'],
      },
    ],
    faqs: [
      ['Apa yang dimaksud administrasi RT?', 'Administrasi RT adalah kegiatan mencatat, menyimpan, dan melaporkan urusan lingkungan, seperti data warga, surat, keuangan, tamu, barang, dan hasil rapat.'],
      ['Buku administrasi RT ada berapa?', 'Jumlahnya tergantung aturan daerah dan kebutuhan. Yang umum dipakai ada tujuh: data warga, kas, surat, tamu, inventaris, notulen, dan agenda kegiatan.'],
      ['Siapa yang mengurus administrasi RT?', 'Sekretaris biasanya mengurus surat, data, dan arsip, sedangkan bendahara mengurus keuangan. Ketua RT memeriksa dan bertanggung jawab atas keseluruhannya.'],
      ['Apa isi laporan RT ke kelurahan?', 'Umumnya jumlah KK dan jiwa, warga yang lahir, meninggal, datang, atau pindah, serta kegiatan. Ikuti format dari kelurahan bila ada, dan kirim data seperlunya saja.'],
      ['Apakah ada aplikasi administrasi RT yang gratis?', 'DANAWARGA bisa dipakai gratis untuk data warga, surat, tamu, inventaris, iuran, dan kas. Dibuka lewat browser HP atau laptop.', { path: '/aplikasi-pendataan-warga-gratis', label: 'Mulai dari data warga' }],
    ],
    sumber: [PERMENDAGRI, SURABAYA, SAMARINDA],
    catatanAkhir: 'Nama dan data di berkas contoh ini karangan. Sesuaikan kolomnya dengan aturan daerah Anda.',
    ctaPanel: { judul: 'Satu Tempat untuk Administrasi RT', isi: 'Coba akun demo DANAWARGA untuk melihat data warga, iuran, kas, dan laporan dalam satu aplikasi.' },
    related: ['/surat', '/aplikasi-pendataan-warga-gratis', '/panduan/data-warga-rt-excel', '/buku-kas-rt-excel', '/aplikasi-lapor-tamu-rt', '/pencatatan-inventaris-barang-rt', '/contoh-surat-pengantar-rt', '/tugas-bendahara-rt'],
  },
];
