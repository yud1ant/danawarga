// Panduan arisan PKK, 29 Des 2026. Digabung ke SEO_PAGES di seoCatalog.js.
// Membidik pengurus yang mencari susunan acara, undangan, dan buku arisan; pencari aplikasi diarahkan ke
// /aplikasi-arisan-gratis dan /aplikasi-kas-pkk-dasawisma. Angka contoh diuji di scripts/test-artikel-unduhan.mjs.
// Isi pasal dicocokkan dengan teks Perpres 99/2017 (Pasal 11) dan Permendagri 36/2020; kata "arisan" tidak ada di keduanya.

const TGL = '2026-12-29';

export const ARTIKEL_ARISAN_PKK = [
  {
    path: '/panduan/arisan-pkk',
    group: 'Edukasi',
    type: 'article',
    title: 'Arisan PKK: Susunan Acara, Undangan WA & Contoh Buku',
    h1: 'Arisan PKK: Cara Mengatur, Susunan Acara, dan Contoh Bukunya',
    shortTitle: 'Panduan Arisan PKK',
    description:
      'Panduan arisan PKK RT: cara mengatur, aturan, susunan acara, contoh undangan WA, teks MC dan sambutan, serta buku arisan Excel gratis.',
    datePublished: TGL,
    dateModified: TGL,
    changefreq: 'monthly',
    priority: '0.85',
    eyebrow: 'Panduan Pengurus PKK',
    tldr:
      'Arisan PKK adalah arisan yang diadakan bersama pertemuan rutin PKK. Setiap peserta menyetor jumlah yang sama, lalu pemenangnya dikocok sampai semua mendapat giliran. Contoh: 26 slot x Rp20.000 terkumpul Rp520.000 per bulan. Kalau pemenangnya dua, masing-masing menerima Rp260.000 dan arisan selesai dalam 13 bulan. Sepakati aturan telat setor dan titip setoran sejak awal, dan pisahkan uang arisan dari kas PKK.',
    sections: [
      {
        heading: 'Apa Itu Arisan PKK?',
        paragraphs: [
          'Arisan PKK adalah arisan anggota PKK, biasanya di tingkat RT, RW, atau dasawisma. Kocokannya dilakukan saat pertemuan rutin, jadi anggota sekaligus mendengar laporan kas dan informasi kegiatan.',
          'PKK sendiri singkatan dari Pemberdayaan dan Kesejahteraan Keluarga. Tujuan arisannya antara lain:',
        ],
        bullets: [
          'Membuat anggota rutin bertemu dan saling mengenal.',
          'Membantu anggota menyisihkan uang secara teratur.',
          'Menjadi waktu untuk menyampaikan program PKK, misalnya posyandu atau kerja bakti.',
        ],
      },
      {
        heading: 'Arisan PKK Masuk Pokja Berapa?',
        paragraphs: [
          'Arisan umumnya dikaitkan dengan Pokja I, karena Pokja I mengelola program gotong royong. Namun, kata "arisan" tidak tertulis di Perpres 99 Tahun 2017 maupun Permendagri 36 Tahun 2020. Jadi, untuk laporan resmi, ikuti format dari TP PKK desa atau kelurahan Anda.',
        ],
        tabel: {
          caption: 'Pembagian 10 program pokok PKK menurut Permendagri 36 Tahun 2020',
          headers: ['Pokja', 'Program yang dikelola'],
          polos: true,
          rows: [
            ['Pokja I', 'Penghayatan dan pengamalan Pancasila; gotong royong'],
            ['Pokja II', 'Pendidikan dan keterampilan; pengembangan kehidupan berkoperasi'],
            ['Pokja III', 'Pangan; sandang; perumahan dan tata laksana rumah tangga'],
            ['Pokja IV', 'Kesehatan; kelestarian lingkungan hidup; perencanaan sehat'],
          ],
        },
      },
      {
        heading: 'Cara Mengatur Arisan PKK',
        steps: [
          'Data peserta dan jumlah slotnya. Satu orang boleh ikut dua slot kalau kelompok setuju.',
          'Sepakati setoran per slot. Pilih jumlah yang ringan untuk semua anggota.',
          'Tentukan jumlah pemenang setiap pertemuan, supaya lama putarannya tidak terlalu panjang.',
          'Tunjuk satu orang yang memegang uang arisan dan satu orang yang mencatat.',
          'Tulis aturannya, bacakan di pertemuan pertama, lalu kirim ke grup WhatsApp.',
        ],
        paragraphs: ['Hitung dulu lamanya satu putaran sebelum mulai. Contoh: 24 orang ikut arisan, dua di antaranya mengambil dua slot, sehingga ada 26 slot.'],
        tabel: {
          caption: 'Contoh hitungan arisan PKK dengan 26 slot (angka hanya contoh)',
          ringkas: true,
          headers: ['Hitungan', '1 pemenang', '2 pemenang'],
          polos: true,
          rows: [
            ['Setoran per slot', 'Rp20.000', 'Rp20.000'],
            ['Terkumpul per bulan', 'Rp520.000', 'Rp520.000'],
            ['Diterima tiap pemenang', 'Rp520.000', 'Rp260.000'],
            ['Lama satu putaran', '26 bulan', '13 bulan'],
          ],
        },
        catatan: 'Peserta dengan dua slot menyetor Rp40.000 per bulan dan mendapat dua kali giliran menang.',
      },
      {
        heading: 'Aturan Arisan PKK yang Perlu Disepakati',
        paragraphs: ['Arisan jarang bermasalah karena kocokannya. Yang sering membuat tidak enak hati adalah hal-hal berikut, jadi bicarakan sebelum putaran dimulai.'],
        bullets: [
          'Batas setor: misalnya sebelum kocokan dimulai.',
          'Tidak hadir: setoran boleh dititipkan ke siapa, dan apakah namanya tetap ikut dikocok.',
          'Telat setor: siapa yang menutup kekurangannya. Hindari memakai kas PKK tanpa persetujuan anggota.',
          'Sudah menang lalu berhenti: setoran tetap dilanjutkan sampai putaran selesai.',
          'Belum menang lalu pindah rumah: slotnya digantikan orang lain atau uangnya dikembalikan di akhir putaran.',
          'Penyerahan uang: langsung di tempat atau paling lambat hari tertentu, dengan tanda terima.',
        ],
        daftarFitur: true,
        catatan: 'Simpan uang arisan terpisah dari kas PKK dan tabungan anggota. Uang arisan milik pemenang bulan itu, bukan milik kas.',
      },
      {
        heading: 'Contoh Susunan Acara Arisan PKK RT',
        paragraphs: ['Susunan ini untuk pertemuan sekitar satu setengah jam. Laporan keuangan ditaruh sebelum kocokan, karena sesudah pemenang diumumkan biasanya sebagian anggota mulai pulang.'],
        tabel: {
          caption: 'Contoh susunan acara arisan PKK RT selama 90 menit',
          headers: ['Waktu', 'Acara dan petugas'],
          polos: true,
          rows: [
            ['15.30 - 15.40', 'Anggota datang, mengisi daftar hadir, dan menyetor arisan (bendahara)'],
            ['15.40 - 15.45', 'Pembukaan dan doa (pembawa acara)'],
            ['15.45 - 15.50', 'Menyanyikan Mars PKK (bersama)'],
            ['15.50 - 16.00', 'Sambutan tuan rumah dan ketua PKK'],
            ['16.00 - 16.15', 'Laporan kas dan setoran yang belum masuk (bendahara)'],
            ['16.15 - 16.30', 'Informasi kegiatan dan usulan anggota (ketua)'],
            ['16.30 - 16.40', 'Kocok arisan dan penyerahan uang (pengurus arisan)'],
            ['16.40 - 16.55', 'Ramah tamah (tuan rumah)'],
            ['16.55 - 17.00', 'Pengumuman tempat bulan depan dan penutup (pembawa acara)'],
          ],
        },
      },
      {
        heading: 'Contoh Undangan Arisan PKK lewat WA',
        paragraphs: ['Kirim undangan tiga sampai lima hari sebelumnya, lalu pengingat singkat sehari sebelum acara. Ganti bagian dalam kurung siku.'],
        quoteBoxes: [
          {
            title: '1. Undangan arisan PKK RT',
            text:
              'Assalamu’alaikum / Selamat pagi Ibu-ibu PKK RT [Nomor].\n\nKami mengundang Ibu untuk hadir di pertemuan rutin dan arisan PKK:\n\nHari/tanggal: [Hari, tanggal]\nPukul: [Jam] sampai selesai\nTempat: Rumah Ibu [Nama], [alamat]\n\nSetoran arisan Rp[Nominal] per slot. Kalau berhalangan hadir, setoran bisa dititipkan ke Ibu [Nama] sebelum acara dimulai.\n\nTerima kasih, kami tunggu kehadirannya.\n[Nama], Ketua PKK RT [Nomor]',
          },
          {
            title: '2. Pengingat sehari sebelumnya',
            text:
              'Ibu-ibu, mengingatkan besok [Hari] pukul [Jam] ada arisan PKK di rumah Ibu [Nama]. Jangan lupa membawa setoran arisan dan iuran bulanan ya. Sampai bertemu besok.',
          },
          {
            title: '3. Pengumuman pemenang sesudah acara',
            text:
              'Terima kasih Ibu-ibu yang sudah hadir hari ini.\n\nPemenang arisan bulan [Bulan]: Ibu [Nama] dan Ibu [Nama]. Selamat!\nUang yang diserahkan: Rp[Nominal] per orang.\n\nPertemuan berikutnya: [Hari, tanggal] di rumah Ibu [Nama].',
          },
        ],
      },
      {
        heading: 'Contoh Teks MC dan Sambutan Tuan Rumah',
        paragraphs: ['Teks yang pendek lebih enak didengar. Kalau biasanya memakai bahasa daerah, sampaikan urutan yang sama dengan bahasa sehari-hari.'],
        quoteBoxes: [
          {
            title: 'Teks MC pembukaan arisan PKK',
            text:
              'Assalamu’alaikum / Selamat sore Ibu-ibu semuanya.\n\nTerima kasih sudah hadir di pertemuan PKK RT [Nomor] bulan [Bulan]. Terima kasih juga kepada Ibu [Nama] yang sudah menyediakan tempat.\n\nAcara kita hari ini: doa pembuka, Mars PKK, sambutan, laporan kas, informasi kegiatan, lalu kocok arisan. Yang belum menyetor, silakan ke Ibu Bendahara sebelum kocokan dimulai.\n\nMari kita mulai dengan berdoa menurut keyakinan masing-masing.',
          },
          {
            title: 'Sambutan singkat tuan rumah',
            text:
              'Assalamu’alaikum / Selamat sore Ibu-ibu.\n\nTerima kasih sudah datang ke rumah kami. Mohon maaf kalau tempat dan hidangannya sederhana. Semoga pertemuan hari ini membuat kita semakin rukun, dan arisannya lancar sampai selesai.\n\nSilakan dinikmati hidangannya. Terima kasih.',
          },
        ],
      },
      {
        heading: 'Cara Mengocok Arisan supaya Semua Percaya',
        steps: [
          'Bacakan nama yang ikut dikocok. Yang sudah menang tidak ikut lagi.',
          'Kocok di depan anggota, satu kali untuk setiap pemenang.',
          'Umumkan namanya, serahkan uangnya, lalu minta tanda terima.',
          'Kirim hasilnya ke grup supaya anggota yang tidak hadir ikut tahu.',
        ],
        tautan: ['Tidak perlu menggulung kertas. Pakai', '/aplikasi-kocok-arisan-online', 'alat Kocok Arisan Online', 'di HP: tulis nama peserta, pilih botol atau roda putar, lalu kirim hasilnya ke WhatsApp. Gratis dan tanpa login. Peserta dengan dua slot cukup ditulis dua kali.'],
      },
      {
        heading: 'Contoh Buku Arisan PKK',
        paragraphs: ['Buku arisan minimal memuat nama, jumlah slot, setoran setiap bulan, dan bulan menang. Dengan begitu, bendahara bisa menjawab dua pertanyaan: siapa yang belum setor dan siapa yang belum mendapat giliran.'],
        gambar: [{ path: '/panduan-gambar/contoh-buku-arisan-pkk.webp', lebar: 1182, tinggi: 388, alt: 'Contoh buku arisan PKK di Excel berisi nama, slot, setoran per bulan, kekurangan, dan bulan menang', keterangan: 'Contoh buku arisan PKK yang sudah terisi. Kolom Mei sampai Desember disembunyikan; nama dan angka hanya contoh.' }],
        unduhan: {
          judul: 'Unduh Buku Arisan PKK (Excel)',
          isi: 'Berisi daftar peserta sampai 50 orang, setoran 12 bulan, dan catatan pemenang dengan kolom tanda tangan. Target, jumlah terkumpul, dan kekurangan setiap peserta terhitung sendiri.',
          berkas: [{ path: '/unduhan/buku-arisan-pkk.xlsx', label: 'Unduh Excel (.xlsx)' }],
        },
      },
      {
        heading: 'Kalau Ingin Dicatat di Aplikasi',
        paragraphs: ['Untuk arisan dengan banyak peserta, catatan di aplikasi memudahkan pengurus berikutnya melanjutkan. Di DANAWARGA, pengurus bisa mengatur slot, mencatat setoran, mengocok pemenang, dan mencatat penyerahan uangnya. Anggota yang punya akun bisa menonton kocokannya dari HP masing-masing.'],
        tautan: ['Lihat', '/aplikasi-arisan-gratis', 'aplikasi arisan gratis', 'untuk fitur lengkapnya. Kalau kas PKK dan setoran dasawisma juga ingin dicatat, baca panduan aplikasi kas PKK di bagian bawah halaman ini.'],
      },
    ],
    sumber: [
      { judul: 'Peraturan Presiden Nomor 99 Tahun 2017 tentang Gerakan PKK (PDF)', url: 'https://peraturan.go.id/files/ps99-2017.pdf' },
      { judul: 'Peraturan Menteri Dalam Negeri Nomor 36 Tahun 2020 (PDF)', url: 'https://peraturan.go.id/files/bn580-2020.pdf' },
    ],
    faqs: [
      ['Arisan PKK singkatan dari apa?', 'PKK adalah singkatan dari Pemberdayaan dan Kesejahteraan Keluarga. Arisan PKK berarti arisan yang diadakan oleh anggota kelompok PKK.'],
      ['Apakah arisan PKK wajib diikuti?', 'Kami tidak menemukan kewajiban ikut arisan di Perpres 99 Tahun 2017 maupun Permendagri 36 Tahun 2020. Ikut atau tidaknya bergantung pada kesepakatan kelompok, jadi anggota yang keberatan sebaiknya tetap boleh hadir di pertemuan.'],
      ['Berapa lama acara arisan PKK?', 'Tidak ada aturan baku. Contoh susunan acara di halaman ini berlangsung 90 menit, termasuk laporan kas dan ramah tamah.'],
      ['Berapa setoran arisan PKK yang pantas?', 'Tidak ada angka baku. Pilih jumlah yang sanggup dibayar anggota setiap bulan sampai putaran selesai, lalu sepakati bersama.'],
      ['Bagaimana kalau ada peserta yang tidak hadir saat kocokan?', 'Ikuti aturan kelompok. Sebagian kelompok tetap mengikutkan namanya selama setoran sudah dititipkan, sebagian lagi mengocok ulang kalau pemenangnya tidak hadir.'],
      ['Bagaimana cara kocok arisan PKK di HP?', 'Tulis nama peserta di alat kocok arisan, pilih botol atau roda putar, lalu tekan Kocok sekarang. Hasilnya bisa dikirim ke grup WhatsApp.', { path: '/aplikasi-kocok-arisan-online', label: 'Buka alat kocok arisan' }],
    ],
    ctaPanel: {
      judul: 'Mau Mencatat Arisan dan Kas PKK dari HP?',
      isi: 'Masuk dengan akun demo untuk melihat daftar peserta, setoran, kocokan, dan laporan kasnya. Gratis untuk PKK, RT, dan komunitas lain.',
    },
    related: ['/aplikasi-kocok-arisan-online', '/aplikasi-kas-pkk-dasawisma', '/aplikasi-arisan-gratis', '/iuran-jimpitan-rt-digital', '/contoh-pesan-tagih-iuran-rt-wa', '/buku-kas-rt-excel'],
  },
];
