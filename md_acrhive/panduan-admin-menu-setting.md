# Panduan Admin DANAWARGA

Panduan ini membantu admin memahami cara mengatur komunitas, mendaftarkan warga/anggota, mengatur iuran, role, dan menggunakan menu operasional seperti Arisan, Polling, Broadcast, Inventaris, Keluarga, dan lainnya.

Bagian pertama menjelaskan menu **Pengaturan Sistem**. Bagian berikutnya menjelaskan pekerjaan admin di menu lain.

Setelah mengubah pengaturan di menu **Pengaturan Sistem**, selalu tekan tombol **Simpan Perubahan** di kanan atas agar perubahan tersimpan.

---

# Bagian A - Pengaturan Sistem

---

## 1. Umum

Tab **Umum** berisi identitas dasar komunitas.

Fungsi utama:

* **Nama Komunitas**: nama komunitas yang tampil di aplikasi.
* **Identitas (RT/RW)**: identitas wilayah, misalnya `RT 01 / RW 05`.
* **Jenis Komunitas**: memilih tipe komunitas, seperti RT/RW, arisan, koperasi, masjid, atau lainnya.
* **Sebutan Anggota**: menyesuaikan istilah anggota, misalnya Warga, Anggota, atau Nasabah.
* **Sebutan Koordinator**: menyesuaikan istilah koordinator, misalnya Koordinator, Ketua Blok, atau PIC Wilayah.
* **Kode Undangan / ID**: kode komunitas untuk dibagikan kepada warga yang ingin bergabung.

Gunakan tab ini pertama kali setelah komunitas dibuat.

---

## 2. Anggota

Tab **Anggota** mengatur data tambahan dan lencana komunitas.

### Data Dinamis Anggota

Admin dapat menambah kolom data tambahan untuk anggota.

Contoh penggunaan:

* NIK
* Pekerjaan
* Alamat asal
* Status rumah
* Nomor rumah

Tipe data yang tersedia:

* **Teks Bebas**: untuk isian umum.
* **Angka**: untuk data numerik.
* **Tanggal**: untuk tanggal lahir atau tanggal tertentu.
* **Pilihan (Dropdown)**: untuk pilihan yang sudah ditentukan admin.

### Lencana Komunitas

Lencana digunakan sebagai identitas publik warga, misalnya:

* Ketua
* Sekretaris
* Bendahara
* Humas
* Tokoh warga

Catatan: lencana tidak mengubah hak akses aplikasi. Hak akses tetap diatur dari data pengguna/role.

---

## 3. Finansial

Tab **Finansial** adalah pusat pengaturan dompet, iuran, cadangan, arisan, dan pembayaran.

### Kelola Kantong Dana (Dompet)

Dompet adalah tempat dana dicatat dan ditampilkan di dashboard saldo.

Contoh dompet:

* Kas Utama
* Dana Sampah
* Dana Kematian
* Dana Sosial
* Dana Keamanan

Fungsi penting:

* **Tambah Dompet**: membuat kantong dana baru.
* **Set Saldo Awal**: mencatat saldo awal dompet sebagai transaksi masuk.
* **Bisa dipinjam?**: menentukan apakah dana di dompet tersebut dapat digunakan untuk pinjaman.
* **Cadangan Kas (%)**: menentukan persentase dana yang ditahan sebagai cadangan.

Hati-hati saat menghapus dompet. Pastikan dompet tersebut tidak sedang digunakan untuk iuran atau transaksi penting.

### Kelola Jenis Iuran

Jenis iuran menentukan tagihan apa saja yang bisa dibayar warga.

Contoh:

* Iuran Bulanan
* Iuran Sampah
* Iuran Keamanan
* Iuran Sosial

Setiap iuran perlu dihubungkan ke dompet tujuan. Misalnya Iuran Sampah masuk ke dompet Dana Sampah.

Pengaturan **Berlaku Untuk**:

* **Kepala Keluarga**: iuran ditujukan ke kepala keluarga.
* **Anggota Keluarga**: iuran juga dapat ditujukan ke anggota keluarga.

### Kebijakan Keuangan Umum

* **Potongan Dana Cadangan (%)**: potongan otomatis dari iuran masuk ke dana cadangan.
* **Bulan Mulai Penagihan Iuran**: bulan dasar perhitungan iuran, tunggakan, dan saldo awal.
* **Aktifkan Dana Lain-Lain**: membuka penggunaan dana lain-lain.

### Modul Arisan

Mengaktifkan atau mematikan menu Arisan untuk warga.

Jika aktif, warga dapat melihat dan mengikuti alur arisan sesuai pengaturan komunitas.

### Rekening Bank & Pembayaran

Digunakan untuk menampilkan informasi pembayaran transfer kepada warga.

Isi yang dapat diatur:

* Nama bank
* Nomor rekening
* Atas nama rekening
* QRIS pembayaran

Jika fitur transfer bank tidak diaktifkan, informasi rekening tidak ditampilkan kepada warga.

---

## 4. Simpan Pinjam

Tab **Simpan Pinjam** mengatur apakah modul simpan pinjam aktif dan bagaimana aturan pinjaman berjalan.

Fungsi utama:

* **Aktifkan Modul Simpan Pinjam (SP)**: menghidupkan atau membekukan proses simpan pinjam.
* **Admin Fee Pinjaman / Jasa Pengelola**: biaya admin saat pinjaman dicairkan.
* **Persentase Fee**: persentase biaya admin dari pinjaman.
* **Minimal Fee**: batas minimal biaya admin.
* **Approval 2 Tahap**: pinjaman harus disetujui admin, lalu dicairkan bendahara.
* **Wajib Pernah Menabung**: hanya warga dengan saldo tabungan yang dapat mengajukan pinjaman.
* **Minimal Saldo Tabungan**: batas saldo minimal agar warga boleh mengajukan pinjaman.

Catatan penting: DANAWARGA hanya membantu pencatatan. Keputusan pinjaman, pencairan, penagihan, dan pengelolaan dana tetap menjadi tanggung jawab komunitas.

---

## 5. Koordinator

Tab **Koordinator** digunakan jika komunitas memakai sistem koordinator, dawis, ketua blok, atau PIC wilayah.

Fungsi utama:

* Mengaktifkan atau menonaktifkan sistem koordinator.
* Menambah daftar koordinator.
* Mengubah nama koordinator.
* Menghapus koordinator.

Koordinator dapat membantu pengurus mengelompokkan warga atau memudahkan pengelolaan wilayah.

---

## 6. Informasi

Tab **Informasi** berisi teks informasi yang dibaca warga.

### Tentang Aplikasi

Berisi penjelasan umum tentang aplikasi atau komunitas.

### FAQ

Admin dapat membuat daftar pertanyaan dan jawaban yang sering ditanyakan warga.

Contoh:

* Bagaimana cara bayar iuran?
* Bagaimana cara melihat saldo?
* Bagaimana cara mengajukan pinjaman?

### Syarat & Ketentuan Pinjaman dan Penabung

Admin dapat menulis aturan khusus komunitas untuk:

* Pinjaman
* Penabung

Isi bagian ini sebaiknya dibuat jelas, singkat, dan sesuai kesepakatan pengurus.

---

## 7. Konten

Tab **Konten** mengatur isi yang tampil di halaman utama warga.

### Template Ucapan Ulang Tahun

Mengatur pesan otomatis untuk warga yang ulang tahun.

Gunakan `{nama}` untuk memunculkan nama warga.

Contoh:

`Selamat ulang tahun untuk {nama}. Semoga sehat, berkah, dan selalu guyub bersama warga.`

### Pengumuman Dashboard

Pengumuman yang tampil di dashboard warga.

Contoh:

* Jadwal rapat warga
* Pengumuman pembayaran iuran
* Informasi kegiatan

### Banner Slideshow

Banner gambar yang tampil di halaman utama warga.

Saran:

* Gunakan gambar landscape.
* Tambahkan caption jika perlu.
* Hindari gambar terlalu kecil atau buram.

---

## 8. Cloud Sync

Tab **Cloud Sync** digunakan untuk sinkronisasi data dengan Supabase Cloud.

Fungsi utama:

* **Cek Koneksi**: memastikan Supabase terhubung.
* **Migrasi Data ke Cloud**: mengirim data dari browser ke Supabase. Biasanya digunakan saat migrasi awal.
* **Tarik Data dari Cloud**: mengambil data dari Supabase ke browser yang sedang dipakai.
* **Info Teknis**: menampilkan tenant ID dan status konfigurasi Supabase.

Gunakan fitur ini dengan hati-hati. Saat menarik data dari cloud, data lokal di browser dapat ditimpa.

---

## 9. Sistem

Tab **Sistem** berisi fitur teknis dan tindakan berisiko.

### Backup & Restore Data

* **Download Backup Cloud (.json)**: mengunduh cadangan data komunitas dari cloud.
* **Pulihkan dari Cadangan**: memulihkan data dari file `.json`.

Peringatan: restore akan menimpa data yang ada. Pastikan file cadangan benar sebelum digunakan.

### Ganti Password Admin

Digunakan untuk mengganti password admin lokal.

Admin perlu memasukkan:

* Password lama
* Password baru
* Konfirmasi password baru

### Mulai Dari Nol (Hard Reset)

Fitur ini menghapus seluruh data transaksi, pinjaman, penarikan, dan saldo.

Gunakan hanya jika benar-benar ingin memulai pembukuan dari awal.

Peringatan: tindakan ini tidak bisa dibatalkan.

---

## Alur Aman Untuk Admin Baru

1. Buka tab **Umum**, isi identitas komunitas.
2. Buka tab **Anggota**, tambahkan data tambahan jika diperlukan.
3. Buka tab **Finansial**, buat dompet dan jenis iuran.
4. Jika memakai transfer, aktifkan rekening bank dan QRIS.
5. Jika memakai simpan pinjam, buka tab **Simpan Pinjam** dan atur syaratnya.
6. Buka tab **Konten**, tambahkan pengumuman atau banner jika perlu.
7. Tekan **Simpan Perubahan**.
8. Cek hasilnya dari halaman warga.
9. Buat backup dari tab **Sistem** secara berkala.

---

## Catatan Penting

* Jangan ubah banyak pengaturan sekaligus jika belum paham dampaknya.
* Selalu tekan **Simpan Perubahan** setelah selesai mengatur.
* Gunakan **Backup** sebelum melakukan restore atau reset.
* Hindari reset data jika masih ada transaksi aktif.
* Pastikan pengurus memahami bahwa DANAWARGA hanya alat pencatatan dan pengelolaan administrasi, bukan pihak yang mengelola dana komunitas.

---

# Bagian B - Pendaftaran Warga, Anggota, dan Role

## 10. Mendaftarkan Warga/Anggota

Admin dapat mendaftarkan warga melalui menu **Warga**.

Alur umum:

1. Buka menu **Warga**.
2. Tekan tombol **+ Tambah Warga**.
3. Isi data utama warga, seperti nama, username/HP, alamat, tanggal lahir, koordinator, dan data tambahan lain.
4. Atur role jika warga punya tugas khusus.
5. Atur iuran warga jika diperlukan.
6. Simpan data.

Warga yang sudah dibuat dapat login menggunakan username/HP dan password yang ditentukan admin. Jika warga lupa password, admin dapat membuka data warga lalu mengisi password baru.

## 11. Import Warga dari CSV

Menu **Warga** juga menyediakan alat import.

Alur import:

1. Buka menu **Warga**.
2. Tekan tombol **Import**.
3. Unduh template CSV.
4. Isi data warga sesuai kolom template.
5. Upload file CSV.
6. Cek pratinjau data.
7. Jalankan import.

Kolom penting:

* `nama`: nama warga.
* `nik`: NIK jika diperlukan.
* `no_kk`: nomor kartu keluarga untuk pengelompokan keluarga.
* `role_keluarga`: gunakan `admin` untuk kepala keluarga dan `member` untuk anggota.
* `tanggal_lahir`: untuk ucapan ulang tahun otomatis.

Import dapat menambah warga baru sekaligus memperbarui data warga yang sudah ada.

## 12. Role Pengguna

Role menentukan hak akses dan menu yang tersedia.

Role yang umum:

* **Admin**: pengurus utama komunitas. Mengatur sistem, warga, transaksi, iuran, laporan, dan fitur lain.
* **Bendahara**: membantu pengelolaan transaksi, laporan, dan pencairan/approval keuangan sesuai alur komunitas.
* **Koordinator**: mengelola atau memantau warga dalam wilayah/kelompok tertentu.
* **Warga**: anggota internal komunitas.
* **Penabung**: pengguna yang fokus pada simpanan/tabungan.
* **Penabung Eksternal**: penabung dari luar komunitas dengan akses terbatas.
* **Fotografer**: lencana/role khusus untuk identitas publik di fitur yang relevan.

Catatan:

* Role dapat lebih dari satu, misalnya warga sekaligus bendahara.
* Lencana komunitas berbeda dengan role. Lencana hanya identitas publik, bukan hak akses.
* Perubahan role sebaiknya dilakukan oleh admin yang memahami struktur pengurus.

## 13. Mengatur Iuran Warga

Ada dua tingkat pengaturan iuran:

1. **Jenis iuran global** di menu **Pengaturan > Finansial > Kelola Jenis Iuran**.
2. **Nominal dan status iuran per warga** di menu **Warga**, tombol **Iuran** pada data warga.

Alur aman mengatur iuran:

1. Buat dompet tujuan di **Pengaturan > Finansial > Kelola Kantong Dana**.
2. Buat jenis iuran di **Kelola Jenis Iuran**.
3. Tentukan dompet tujuan untuk iuran tersebut.
4. Tentukan apakah iuran berlaku untuk kepala keluarga, anggota keluarga, atau keduanya.
5. Buka menu **Warga**.
6. Pilih warga, tekan tombol **Iuran**.
7. Aktifkan/nonaktifkan jenis iuran untuk warga tersebut.
8. Isi nominal iuran sesuai kesepakatan komunitas.

Setelah iuran diatur, warga dapat melihat status iuran di menu **Iuran**. Admin dapat mencatat pembayaran melalui menu transaksi/iuran.

## 14. Pembayaran Iuran

Iuran dapat dicatat oleh admin melalui alur transaksi.

Kemampuan penting:

* Warga dapat membayar beberapa iuran sekaligus.
* Pembayaran dapat dicatat sebagai cash.
* Jika transfer aktif, warga dapat mengunggah bukti transfer dan menunggu verifikasi admin.
* Sistem membaca bulan mulai iuran dari pengaturan **Bulan Mulai Penagihan Iuran**.
* Menu **Tunggakan** membantu melihat warga yang belum membayar.

Untuk menghindari data rancu, pastikan jenis iuran, nominal per warga, dan bulan mulai penagihan sudah benar sebelum mencatat transaksi besar.

---

# Bagian C - Menu Operasional Admin

## 15. Transaksi

Menu **Transaksi** dipakai untuk mencatat dan memverifikasi pergerakan dana.

Fungsi utama:

* Mencatat iuran masuk.
* Mencatat simpanan.
* Mencatat dana masuk lain.
* Mencatat pengeluaran.
* Mencatat angsuran pinjaman.
* Memverifikasi bukti transfer warga.

Tips:

* Selalu pilih warga dan jenis transaksi yang benar.
* Gunakan keterangan yang jelas agar laporan mudah dibaca.
* Jika memakai transfer, cek bukti sebelum menyetujui.

## 16. Tunggakan

Menu **Tunggakan** membantu admin melihat kewajiban iuran yang belum dibayar.

Fungsi utama:

* Melihat warga yang masih memiliki tunggakan.
* Melihat jenis iuran dan bulan yang belum dibayar.
* Mengirim pengingat tunggakan jika notifikasi tersedia.

Data tunggakan dihitung dari:

* Bulan mulai penagihan.
* Jenis iuran aktif.
* Nominal iuran warga.
* Riwayat pembayaran iuran.

## 17. Simpan Pinjam

Menu **Simpan Pinjam** dipakai untuk mengelola tabungan, pinjaman, angsuran, penarikan, dan status pengajuan.

Hal yang perlu admin pahami:

* Modul ini bisa diaktifkan/nonaktifkan dari **Pengaturan > Simpan Pinjam**.
* Pengajuan pinjaman dapat membutuhkan approval admin dan/atau bendahara.
* Admin fee/jasa pengelola dapat dipotong saat pencairan jika diaktifkan.
* Syarat wajib menabung dan minimal saldo dapat diatur.
* Penarikan simpanan harus diperiksa agar tidak melebihi saldo dan kas tersedia.

Catatan penting: keputusan pinjaman, pencairan, dan penagihan tetap tanggung jawab pengurus komunitas.

## 18. Arisan

Menu **Arisan** digunakan untuk membuat dan mengelola arisan digital.

Fungsi umum:

* Membuat grup arisan.
* Mengundang peserta.
* Menambah peserta.
* Mencatat pembayaran arisan.
* Melakukan kocokan/pengundian.
* Mencatat pemenang.

Sebelum dipakai:

1. Aktifkan modul arisan di **Pengaturan > Finansial > Modul Arisan**.
2. Buat grup arisan.
3. Tambahkan atau undang peserta.
4. Pastikan pembayaran peserta tercatat.
5. Lakukan kocokan sesuai kesepakatan komunitas.

## 19. Polling

Menu **Polling** digunakan untuk pengambilan keputusan bersama.

Fungsi umum:

* Membuat polling baru.
* Menentukan pertanyaan.
* Menambahkan beberapa opsi jawaban.
* Warga dapat memilih opsi.
* Hasil polling dapat dilihat bersama.
* Polling dapat ditutup atau dihapus.

Contoh penggunaan:

* Menentukan tanggal kerja bakti.
* Memilih prioritas kegiatan.
* Menyetujui opsi penggunaan dana.

## 20. Broadcast

Menu **Broadcast** digunakan admin untuk mengirim pengumuman kepada warga.

Fungsi umum:

* Membuat judul dan pesan pengumuman.
* Memilih tipe broadcast.
* Memilih target penerima.
* Mengirim notifikasi jika push notification aktif.

Gunakan broadcast untuk informasi penting, bukan untuk pesan yang terlalu sering agar warga tidak mengabaikan notifikasi.

## 21. Inventaris

Menu **Inventaris** digunakan untuk mencatat aset komunitas dan listing barang warga.

### Inventaris Komunitas

Hanya admin yang dapat menambah, mengubah, dan menghapus barang inventaris komunitas.

Data yang biasanya dicatat:

* Nama barang.
* Kondisi.
* Lokasi.
* Asal barang.
* Penyumbang/pemilik.
* Foto barang.

### Barang Warga

Warga dapat menambahkan listing barang jika fitur ini digunakan untuk kebutuhan komunitas.

## 22. Keluarga

Menu **Keluargaku/Keluarga** menghubungkan kepala keluarga dan anggota keluarga.

Fungsi utama:

* Membuat keluarga.
* Mengundang anggota keluarga yang sudah punya akun.
* Membuat sub-akun anak tanpa nomor HP.
* Mendaftarkan anggota keluarga baru.
* Mengelola saldo/tabungan keluarga.

Admin dapat membantu memperbaiki data keluarga dari menu Warga atau import CSV dengan kolom `no_kk` dan `role_keluarga`.

## 23. Warga / Direktori

Menu **Warga** untuk admin berfungsi sebagai manajemen data anggota.

Menu **Direktori/Warga** untuk warga berfungsi sebagai daftar warga yang dapat dilihat sesuai hak akses.

Gunakan lencana komunitas, foto profil, dan data yang relevan agar direktori tetap berguna tanpa membocorkan data sensitif.

## 24. Nomor Penting

Menu **No Penting** berisi direktori nomor telepon penting.

Contoh:

* Ketua RT/RW.
* Keamanan.
* Ambulans.
* Pemadam kebakaran.
* Petugas kebersihan.

Admin atau pengguna yang diberi akses dapat menambah, mengubah, atau menghapus nomor sesuai kebutuhan.

## 25. Kata Warga

Menu **Kata Warga** adalah ruang pesan/aspirasi warga.

Fungsinya untuk:

* Menyampaikan masukan.
* Memberi kabar.
* Menanyakan hal komunitas.

Admin sebaiknya memantau menu ini agar masukan warga tidak terlewat.

## 26. Pengumuman, FAQ, dan Banner

Pengumuman, FAQ, dan banner diatur dari **Pengaturan > Informasi** dan **Pengaturan > Konten**.

Gunakan:

* **FAQ** untuk pertanyaan yang sering berulang.
* **Pengumuman Dashboard** untuk informasi penting.
* **Banner Slideshow** untuk kegiatan atau informasi visual.

## 27. Undang Teman / Join Komunitas

Menu **Undang Teman** dipakai untuk membuat atau membagikan link undangan jika komunitas membuka akses warga eksternal/penabung.

Jika ada warga yang mendaftar dari komunitas lain atau link undangan, admin perlu memeriksa status pendaftaran sebelum menyetujui.

---

# Bagian D - Urutan Setup Komunitas Dari Nol

1. Isi identitas komunitas di **Pengaturan > Umum**.
2. Tentukan sebutan anggota dan koordinator.
3. Buat dompet dana di **Pengaturan > Finansial**.
4. Buat jenis iuran dan hubungkan ke dompet.
5. Atur bulan mulai penagihan.
6. Aktifkan transfer bank/QRIS jika digunakan.
7. Tambahkan warga lewat menu **Warga** atau import CSV.
8. Atur iuran per warga.
9. Atur role pengurus seperti bendahara dan koordinator.
10. Aktifkan modul yang diperlukan: Simpan Pinjam, Arisan, Dana Lain-Lain.
11. Tambahkan FAQ, pengumuman, dan banner jika perlu.
12. Cek dashboard dan laporan.
13. Buat backup awal.

---

# Bagian E - Tips Untuk Admin

* Mulai dari fitur inti dulu: Warga, Iuran, Transaksi, Laporan.
* Jangan langsung mengaktifkan semua modul jika pengurus belum siap.
* Pisahkan dompet dana sesuai kebutuhan agar laporan mudah dibaca.
* Gunakan nama iuran yang jelas.
* Cek data warga sebelum mulai penagihan.
* Buat backup sebelum import besar, restore, atau reset.
* Jelaskan kepada warga bahwa DANAWARGA adalah alat pencatatan, bukan pengelola dana.
