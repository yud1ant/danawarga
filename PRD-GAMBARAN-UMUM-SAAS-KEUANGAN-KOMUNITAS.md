# PRD Gambaran Umum SaaS Keuangan Komunitas

Tanggal: 15 Juli 2026  
Status: Konsep produk untuk pembangunan dari nol  
Nama produk: Belum ditentukan

## 1. Ringkasan Produk

Produk ini adalah aplikasi SaaS untuk membantu komunitas kecil mengelola kegiatan keuangan bersama secara sederhana, transparan, dan mudah digunakan dari ponsel.

Aplikasi ditujukan untuk berbagai bentuk komunitas, misalnya lingkungan tempat tinggal, paguyuban, kelompok sosial, komunitas hobi, kelompok keagamaan, koperasi kecil nonformal, dan kelompok arisan.

Produk memiliki tiga modul utama:

1. Iuran.
2. Simpan Pinjam.
3. Arisan.

Setiap komunitas dapat memilih modul yang ingin digunakan. Modul yang tidak diaktifkan tidak perlu tampil di navigasi agar pengalaman pengguna tetap ringkas.

Produk tidak memakai konsep keluarga atau kepala keluarga. Setiap orang dicatat sebagai anggota individual.

## 2. Latar Belakang

Banyak komunitas kecil masih mengelola keuangan melalui buku catatan, spreadsheet, dan percakapan WhatsApp. Cara tersebut mudah dimulai, tetapi semakin sulit dikelola ketika jumlah anggota dan transaksi bertambah.

Masalah yang sering terjadi:

- Anggota tidak mengetahui tagihan dan riwayat pembayarannya secara mandiri.
- Admin sulit memantau anggota yang sudah atau belum membayar.
- Bukti transfer tersebar di berbagai percakapan.
- Uang tunai yang dikumpulkan koordinator belum tentu langsung tercatat sebagai setoran ke bendahara.
- Saldo simpanan dan sisa pinjaman sulit dipantau secara konsisten.
- Catatan arisan menjadi rumit ketika satu peserta memiliki lebih dari satu slot.
- Laporan harus direkap ulang secara manual.
- Aplikasi keuangan yang terlalu lengkap terasa berat bagi komunitas kecil.

Produk ini harus memberikan pencatatan yang rapi tanpa membuat pengguna merasa sedang menjalankan sistem akuntansi yang rumit.

## 3. Tujuan Produk

Tujuan utama produk:

- Memudahkan anggota melihat kewajiban dan aktivitas keuangannya sendiri.
- Memudahkan admin mencatat, memverifikasi, dan memantau transaksi komunitas.
- Menyatukan iuran, simpan pinjam, arisan, dan laporan dalam satu aplikasi.
- Mendukung pembayaran tunai, transfer, dan pengumpulan melalui koordinator.
- Menjaga setiap perubahan saldo dapat ditelusuri ke transaksi yang sah.
- Menyediakan pengalaman yang nyaman bagi pengguna nonteknis.
- Melayani banyak komunitas dalam satu platform SaaS dengan data yang terpisah dan aman.

## 4. Prinsip Produk

1. **Mobile-first.** Alur utama harus nyaman digunakan dari layar ponsel.
2. **Sederhana.** Gunakan istilah sehari-hari dan langkah sesedikit mungkin.
3. **Relevan.** Pengguna hanya melihat menu dan informasi yang sesuai dengan perannya.
4. **Modular.** Komunitas dapat mengaktifkan fitur sesuai kebutuhannya.
5. **Transparan.** Setiap uang masuk dan keluar memiliki riwayat yang dapat diperiksa.
6. **Aman.** Pengguna hanya dapat mengakses data komunitas yang menjadi haknya.
7. **Terkendali.** Transaksi yang masih menunggu verifikasi belum boleh memengaruhi saldo final.
8. **Tidak mudah ganda.** Persetujuan atau pengiriman ulang tidak boleh mencatat transaksi yang sama dua kali.

## 5. Model SaaS Komunitas

Satu platform dapat digunakan oleh banyak komunitas. Setiap komunitas memiliki:

- Identitas dan pengaturan sendiri.
- Daftar anggota sendiri.
- Admin dan koordinator sendiri.
- Modul aktif sendiri.
- Catatan transaksi dan laporan sendiri.

Data antar komunitas harus terisolasi. Pengguna yang tergabung dalam lebih dari satu komunitas dapat memilih komunitas yang ingin dibuka tanpa mencampur data satu komunitas dengan komunitas lainnya.

Saat membuat komunitas, pemilik memilih modul aktif, mengundang admin atau anggota, lalu melakukan pengaturan awal. Modul yang dinonaktifkan tidak ditampilkan kepada pengguna.

## 6. Target Pengguna

### 6.1 Pemilik Komunitas

Pemilik membuat komunitas, menentukan fitur yang digunakan, mengatur akses admin, dan mengelola pengaturan utama.

### 6.2 Admin atau Bendahara

Admin menjalankan operasional keuangan sehari-hari, termasuk mengelola anggota, mencatat pembayaran, memverifikasi transfer, mengelola simpan pinjam, menjalankan arisan, dan melihat laporan.

### 6.3 Koordinator

Koordinator adalah peran opsional. Koordinator membantu mengumpulkan pembayaran tunai dari anggota tertentu, mencatat penerimaan, dan menyerahkan hasil pengumpulan kepada admin atau bendahara.

### 6.4 Anggota

Anggota dapat melihat kewajiban dan riwayatnya sendiri, mengirim laporan pembayaran transfer, memantau simpanan atau pinjaman, serta mengikuti arisan sesuai fitur yang diaktifkan komunitas.

## 7. Onboarding Komunitas

Alur awal harus singkat dan dipandu:

1. Pengguna mendaftar atau masuk.
2. Pengguna membuat komunitas dan mengisi identitas dasar.
3. Pengguna memilih modul yang akan diaktifkan.
4. Pengguna menambahkan atau mengimpor anggota.
5. Pengguna mengatur peran admin dan koordinator bila diperlukan.
6. Pengguna melakukan konfigurasi awal untuk modul yang aktif.
7. Pengguna mengundang anggota untuk mengakses aplikasi.

Komunitas boleh mulai memakai satu modul terlebih dahulu dan mengaktifkan modul lain di kemudian hari.

## 8. Modul Utama 1: Iuran

Modul iuran digunakan untuk mencatat kewajiban anggota dan pembayaran ke kas komunitas.

### 8.1 Jenis Iuran

Admin dapat membuat iuran rutin atau sekali bayar, menentukan nominal, periode, tanggal jatuh tempo, dan anggota yang dikenai iuran.

Iuran dapat diberlakukan kepada seluruh anggota atau hanya kelompok anggota tertentu. Setiap anggota dapat melihat tagihan yang berlaku untuk dirinya.

### 8.2 Status Tagihan

Status tagihan minimal:

- Belum bayar.
- Dibayar sebagian.
- Menunggu verifikasi.
- Lunas.

Status berubah berdasarkan pembayaran yang sudah sah. Pembayaran yang masih menunggu verifikasi tidak boleh dianggap lunas secara final.

### 8.3 Pembayaran Langsung

Untuk pembayaran tunai langsung kepada admin:

1. Admin memilih anggota dan tagihan.
2. Admin memasukkan nominal pembayaran.
3. Sistem menampilkan ringkasan untuk dikonfirmasi.
4. Setelah dikonfirmasi, pembayaran tercatat dan saldo kas bertambah.
5. Status tagihan diperbarui sesuai jumlah yang dibayar.

### 8.4 Pembayaran Transfer

Untuk pembayaran melalui transfer:

1. Anggota memilih tagihan yang ingin dibayar.
2. Anggota memasukkan nominal dan informasi pembayaran.
3. Anggota mengunggah bukti transfer.
4. Bukti disimpan melalui Cloudinary.
5. Pembayaran masuk ke daftar verifikasi admin.
6. Admin dapat menyetujui atau menolak pembayaran.
7. Saldo kas dan status tagihan baru berubah setelah pembayaran disetujui.

Satu laporan pembayaran yang sama tidak boleh menghasilkan pencatatan ganda meskipun tombol persetujuan tertekan ulang atau koneksi terputus saat proses berlangsung.

### 8.5 Pembayaran Melalui Koordinator

Koordinator dapat ditugaskan untuk melayani sejumlah anggota.

Alurnya:

1. Koordinator menerima pembayaran tunai dari anggota.
2. Koordinator mencatat anggota, tagihan, nominal, dan tanggal penerimaan.
3. Sistem mencatat uang tersebut sebagai uang yang masih dipegang koordinator.
4. Koordinator membuat setoran kepada admin atau bendahara.
5. Admin memeriksa rincian setoran dan menyetujuinya.
6. Setelah disetujui, uang masuk ke kas utama dan tagihan terkait diperbarui secara final.

Sebelum setoran disetujui, jumlah tersebut harus terlihat sebagai dana yang belum diserahkan dan tidak boleh menambah saldo kas utama.

## 9. Modul Utama 2: Simpan Pinjam

Modul ini dapat diaktifkan dalam salah satu mode berikut:

- Simpanan saja.
- Pinjaman saja.
- Simpanan dan pinjaman.

Menu dan tindakan yang tidak sesuai dengan mode pilihan harus disembunyikan.

### 9.1 Simpanan

Simpanan mencatat dana milik anggota yang dititipkan dan dikelola oleh komunitas.

Kemampuan utama:

- Mencatat setoran simpanan.
- Mencatat penarikan simpanan.
- Menampilkan saldo simpanan per anggota.
- Menampilkan riwayat setoran dan penarikan.
- Mendukung permintaan penarikan yang memerlukan persetujuan admin.

Setoran yang sah menambah saldo simpanan anggota dan kas simpanan. Penarikan yang disetujui mengurangi keduanya. Penarikan tidak boleh diproses jika melebihi saldo simpanan yang tersedia.

### 9.2 Pinjaman

Pinjaman memiliki alur yang jelas dari pengajuan sampai pelunasan:

1. Anggota atau admin membuat pengajuan pinjaman.
2. Admin meninjau nominal, tenor, skema angsuran, dan jasa atau bunga bila digunakan.
3. Admin menyetujui atau menolak pengajuan.
4. Pinjaman yang disetujui belum mengurangi kas sebelum dana benar-benar dicairkan.
5. Saat pencairan dikonfirmasi, kas berkurang dan pinjaman menjadi aktif.
6. Setiap pembayaran angsuran mengurangi sisa kewajiban dan menambah kas.
7. Pinjaman menjadi lunas setelah seluruh kewajiban terpenuhi.

Pokok pinjaman dan jasa atau bunga harus ditampilkan secara terpisah agar anggota dan admin memahami komposisi angsuran. Sistem juga harus mencegah pencairan yang melebihi dana yang tersedia menurut kebijakan komunitas.

Status pinjaman minimal mencakup pengajuan, disetujui, ditolak, siap dicairkan, aktif, terlambat, dan lunas.

## 10. Modul Utama 3: Arisan

Modul arisan membantu komunitas mengelola grup, peserta, pembayaran, putaran, dan pemenang.

Setiap grup arisan dapat memiliki nama, periode, nominal per slot, jadwal, jumlah slot, dan aturan pemilihan pemenang.

Kemampuan utama:

- Membuat lebih dari satu grup arisan.
- Menambahkan peserta ke grup.
- Mengizinkan satu peserta memiliki lebih dari satu slot.
- Mencatat pembayaran iuran arisan per periode.
- Melihat peserta yang sudah dan belum membayar.
- Menjalankan pengundian atau mencatat pemenang yang dipilih di luar sistem.
- Menyimpan riwayat pemenang setiap putaran.
- Mencegah slot yang sudah menang terpilih kembali jika aturan grup melarangnya.
- Menampilkan putaran berjalan dan putaran berikutnya.

Dana arisan harus tercatat terpisah dari kas operasional dan dana simpan pinjam. Dana arisan tidak boleh dipakai untuk membiayai pinjaman anggota.

## 11. Laporan dan Transparansi

Laporan adalah fungsi lintas modul, bukan modul bisnis utama yang berdiri sendiri.

Admin dapat melihat:

- Ringkasan uang masuk, uang keluar, dan saldo.
- Rekap iuran per periode dan per anggota.
- Daftar pembayaran yang menunggu verifikasi.
- Dana yang masih dipegang koordinator.
- Saldo simpanan per anggota.
- Pinjaman aktif, sisa kewajiban, dan keterlambatan.
- Rekap pembayaran serta pemenang arisan.
- Riwayat transaksi dengan filter tanggal, modul, anggota, dan status.

Anggota hanya dapat melihat data miliknya sendiri serta informasi komunitas yang memang ditetapkan untuk dibuka kepada anggota.

Saldo dan laporan harus berasal dari transaksi yang sudah sah. Angka saldo tidak boleh berubah tanpa riwayat yang menjelaskan sumber perubahan tersebut.

## 12. Pengalaman Pengguna

### 12.1 Untuk Anggota

Halaman awal anggota menampilkan informasi yang paling perlu ditindaklanjuti, seperti tagihan belum lunas, pembayaran menunggu verifikasi, saldo simpanan, angsuran terdekat, atau jadwal arisan.

Tindakan utama harus mudah ditemukan:

- Bayar atau laporkan transfer.
- Setor atau tarik simpanan.
- Ajukan atau bayar pinjaman.
- Bayar arisan.
- Lihat riwayat.

### 12.2 Untuk Admin

Dashboard admin berfokus pada pekerjaan harian:

- Pembayaran yang perlu diverifikasi.
- Tagihan yang belum dibayar.
- Setoran koordinator yang menunggu persetujuan.
- Permintaan simpanan atau pinjaman yang perlu diproses.
- Pinjaman jatuh tempo.
- Kegiatan arisan terdekat.
- Posisi kas setiap modul.

Pencatatan transaksi rutin harus dapat dilakukan dengan pencarian anggota yang cepat, formulir singkat, ringkasan sebelum konfirmasi, dan umpan balik yang jelas setelah berhasil.

## 13. Platform Teknis

Produk dibangun sebagai aplikasi web responsif dan dapat dikembangkan menjadi PWA agar nyaman diakses dari ponsel tanpa harus tersedia lebih dahulu di toko aplikasi.

### 13.1 Supabase

Supabase digunakan untuk:

- Autentikasi pengguna.
- Penyimpanan data aplikasi.
- Pemisahan serta pengamanan data antar komunitas.
- Pengelolaan hak akses berdasarkan peran.
- Proses backend yang membutuhkan validasi aman.
- Sinkronisasi data bila fitur real-time diperlukan.

Aturan akses harus diterapkan di sisi backend agar keamanan tidak hanya bergantung pada tampilan aplikasi.

### 13.2 Netlify

Netlify digunakan untuk:

- Hosting aplikasi web.
- Proses build dan deployment.
- Pengelolaan environment variable.
- Domain dan HTTPS.
- Preview deployment untuk pengujian sebelum rilis produksi.

Konfigurasi produksi, staging, dan pengembangan harus dipisahkan agar data pengguna nyata tidak tercampur dengan data pengujian.

### 13.3 Cloudinary

Cloudinary digunakan untuk menyimpan dan menyajikan file bukti transaksi, terutama:

- Bukti transfer iuran.
- Bukti setoran koordinator bila diperlukan.
- Bukti setoran atau pembayaran simpan pinjam.
- Bukti pembayaran arisan bila diperlukan.

Unggahan harus dibatasi pada tipe dan ukuran file yang aman. Akses unggah perlu dikendalikan, sedangkan metadata file harus tetap terhubung dengan transaksi terkait. Penggantian atau penghapusan bukti yang sudah diverifikasi harus memerlukan hak akses admin dan meninggalkan jejak perubahan.

## 14. Ruang Lingkup MVP

MVP mencakup:

- Registrasi, login, dan pemulihan akun.
- Pembuatan serta pemilihan komunitas.
- Pengelolaan anggota individual.
- Hak akses pemilik, admin, koordinator, dan anggota.
- Aktivasi modul per komunitas.
- Iuran rutin dan sekali bayar.
- Pembayaran langsung, transfer dengan bukti, dan pembayaran melalui koordinator.
- Simpanan, pinjaman, atau keduanya sesuai pengaturan komunitas.
- Pengajuan, persetujuan, pencairan, angsuran, dan pelunasan pinjaman.
- Grup arisan, slot peserta, pembayaran, putaran, dan pemenang.
- Dashboard dan laporan operasional sederhana.
- Riwayat transaksi yang dapat ditelusuri.
- Penyimpanan bukti transaksi di Cloudinary.
- Deployment aplikasi melalui Netlify.

## 15. Di Luar Ruang Lingkup Awal

Fitur berikut tidak menjadi prioritas pada versi awal:

- Data keluarga, kepala keluarga, atau kartu keluarga.
- Inventaris komunitas.
- Surat-menyurat dan arsip administrasi.
- Polling, forum, galeri, dan media sosial komunitas.
- Broadcast komunikasi yang kompleks.
- Sistem akuntansi formal lengkap.
- Struktur organisasi bertingkat yang kompleks.
- Marketplace atau pembayaran digital otomatis.
- Integrasi bank langsung.
- Aplikasi mobile native.

Fitur tambahan hanya dipertimbangkan setelah tiga modul utama stabil dan benar-benar mudah digunakan.

## 16. Kriteria Keberhasilan

Produk dianggap berhasil apabila:

- Komunitas baru dapat menyelesaikan pengaturan awal tanpa bantuan teknis khusus.
- Admin dapat mencatat pembayaran rutin dalam beberapa langkah singkat.
- Anggota dapat memahami status kewajibannya tanpa harus bertanya kepada admin.
- Bukti transfer tersimpan rapi dan mudah ditemukan dari transaksi terkait.
- Pembayaran yang menunggu verifikasi tidak mengubah saldo final.
- Transaksi yang sama tidak dapat tercatat ganda akibat pengiriman atau persetujuan ulang.
- Saldo, tagihan, simpanan, pinjaman, dan arisan dapat ditelusuri ke riwayat transaksi.
- Data satu komunitas tidak dapat diakses oleh komunitas lain.
- Penggunaan dari ponsel tetap cepat, jelas, dan nyaman.

## 17. Arah Pengembangan

Pembangunan sebaiknya dilakukan bertahap:

1. Fondasi SaaS, autentikasi, komunitas, anggota, dan hak akses.
2. Modul iuran beserta pembayaran langsung, transfer, Cloudinary, dan koordinator.
3. Modul simpan pinjam dengan pilihan mode fitur.
4. Modul arisan.
5. Dashboard, laporan, audit transaksi, dan penyempurnaan pengalaman pengguna.

Dokumen ini mendefinisikan gambaran produk dan aturan bisnis utama. Rancangan database, kontrak API, desain layar rinci, dan rencana implementasi teknis perlu dibuat sebagai dokumen terpisah sebelum proses pembangunan dimulai.
