# Plan Portal Publik Sinoman

## Tujuan

Mengubah `danawarga.id/sinoman` dari halaman login langsung menjadi portal publik Yayasan Sinoman Rajawali RW 4.

Portal ini menjadi halaman depan untuk warga dan calon anggota, sedangkan login pengurus tetap tersedia melalui tombol khusus di header.

## Konsep Utama

- `/sinoman` menjadi halaman publik.
- Halaman publik dibuat sebagai landing page modern/futuristik, bukan halaman teks standar.
- Header menampilkan logo, nama yayasan, navigasi, dan tombol `Login Pengurus`.
- Navigasi utama:
  - `Yayasan`
  - `Keanggotaan`
- Navigasi harus terlihat sebagai menu halaman, bukan action button besar.
- CTA utama hanya untuk aksi penting:
  - `Cek Keanggotaan`
  - `Daftar Anggota`
  - `Login Pengurus`
- Login lama dipindahkan ke halaman/mode khusus pengurus.
- Akses anggota tidak lagi lewat role `Anggota` di login lama, tetapi lewat alur `Cek Keanggotaan`.

## Arah Visual Landing Page

Halaman `/sinoman` perlu terlihat seperti profil resmi yayasan dan gerbang layanan anggota.

Prinsip desain:

- Modern, profesional, dan sedikit futuristik.
- Tetap hangat dan serius karena konteksnya yayasan sosial dan layanan pemakaman.
- Tidak monoton teks.
- Menggunakan foto kegiatan asli yayasan.
- Animasi dan efek kecil dipakai secukupnya, tidak berlebihan.
- Tetap ringan dan nyaman di HP warga.

Elemen visual:

- Hero full visual dengan foto kegiatan yayasan.
- Overlay gelap tipis agar teks tetap terbaca.
- Headline besar: `Yayasan Sinoman Rajawali RW 4`.
- Subheadline singkat tentang gotong royong, pemakaman, keanggotaan, dan dana sosial.
- CTA utama:
  - `Cek Keanggotaan`
  - `Daftar Anggota`
- Tombol `Login Pengurus` berada di header kanan atas.

Efek kecil:

- Header transparan saat di hero, berubah solid saat scroll.
- Section reveal halus saat masuk viewport.
- Accordion expand/collapse dengan transisi height/fade.
- Icon chevron rotate saat section dibuka.
- Button hover/lift ringan.
- Background pattern atau glass panel tipis, bukan dekorasi ramai.

## Asset Foto

Foto kegiatan yayasan sudah tersedia dan akan digunakan untuk membuat halaman lebih hidup.

Jenis foto yang akan dipakai:

- Foto kegiatan pengelolaan makam.
- Foto pengurusan anggota meninggal.
- Foto kegiatan pengurus/yayasan.
- Foto suasana area makam atau kegiatan warga.

Rekomendasi penempatan:

- Hero utama: foto paling representatif dan hangat.
- Section Prakata: foto kegiatan kebersamaan/yayasan.
- Section Pengurus: foto rapat atau kegiatan pengurus.
- Section Hak dan Kewajiban: foto pelayanan anggota.
- Section Keuangan: foto pencatatan/rapat/laporan jika ada.
- Section Keanggotaan: foto administrasi atau layanan warga.

Rekomendasi path asset:

- `public/sinoman/hero.jpg`
- `public/sinoman/kegiatan-makam.jpg`
- `public/sinoman/pengurusan-meninggal.jpg`
- `public/sinoman/pengurus.jpg`
- `public/sinoman/keanggotaan.jpg`

## Struktur Halaman

### Header Publik

Elemen:

- Logo Sinoman
- Nama: `Sinoman Rajawali RW 4`
- Nav link:
  - `Yayasan`
  - `Keanggotaan`
- Tombol kanan atas: `Login Pengurus`

Aksi tombol:

- Mengarah ke login lama, misalnya `/sinoman/login`
- Login lama hanya menampilkan role pengurus/koordinator/bendahara/admin sesuai sistem sekarang
- Role `Anggota` dihilangkan dari halaman login pengurus

Catatan UI:

- Desktop memakai nav link di header.
- Mobile bisa memakai nav ringkas atau bottom navigation kecil.
- Jangan membuat `Yayasan` dan `Keanggotaan` terlihat seperti CTA besar.
- CTA besar hanya untuk aksi: cek, daftar, login.

### Section Yayasan

Memakai konten yang sudah dibuat di portal warga:

1. Prakata
2. Daftar Pengurus
3. Hak dan Kewajiban
4. Keuangan

Catatan UI:

- Tiap section bisa collapse/expand.
- Default bisa tampil ringkasan pendek.
- Detail lengkap muncul saat section dibuka.
- Section title besar dan jelas.
- Paragraf rata kanan-kiri.
- Daftar pengurus compact seperti tabel.
- Setiap section bisa memiliki foto/thumbnail pendamping.
- Footer `Powered by danawarga.id`.

### Section Keanggotaan

Berisi dua section utama:

1. Cek Keanggotaan
2. Pendaftaran Anggota

#### Cek Keanggotaan

Fungsi:

- Untuk warga yang sudah terdaftar.
- Mengarah ke form verifikasi yang sekarang.

Alur:

1. Warga klik tombol `Cek Keanggotaan`.
2. Sistem menampilkan form verifikasi:
   - RT
   - Blok rumah
   - Nama salah satu anggota
3. Jika cocok, warga masuk ke portal anggota.
4. Portal anggota menampilkan:
   - daftar anggota di alamat tersebut
   - kartu e-Sinoman
   - status
   - tanggal lahir yang bisa diperbarui sendiri
   - riwayat pembayaran

#### Pendaftaran Anggota

Fungsi:

- Untuk warga yang belum terdaftar sebagai anggota Sinoman.
- Form pendaftaran akan dibuat bertahap.
- Data pendaftaran masuk ke antrian approval pengurus.

Rencana field awal:

- Nama lengkap
- RT
- Blok rumah
- Tanggal lahir
- Nomor HP
- Alamat
- Nama ahli waris
- HP ahli waris
- Catatan tambahan

Status awal:

- `pending`
- Belum menjadi anggota aktif sebelum disetujui pengurus

## Route Yang Disarankan

### `/sinoman`

Portal publik utama.

Isi:

- Header publik
- Hero landing page dengan foto kegiatan yayasan
- Navigasi `Yayasan`
- Navigasi `Keanggotaan`
- CTA `Cek Keanggotaan`
- CTA `Daftar Anggota`
- Footer `Powered by danawarga.id`

### `/sinoman/login`

Halaman login pengurus.

Isi:

- Login lama
- Role anggota tidak ditampilkan

### `/sinoman/cek-keanggotaan`

Opsional.

Bisa dibuat sebagai halaman terpisah untuk form verifikasi anggota, atau tetap sebagai mode di `/sinoman`.

Rekomendasi awal:

- Pakai mode di `/sinoman` dulu supaya perubahan lebih ringan.

### `/sinoman/pendaftaran`

Opsional untuk tahap berikutnya.

Bisa dibuat setelah form pendaftaran anggota siap.

## Dampak Database

### Tahap 1: Portal publik dan cek keanggotaan

Tidak perlu perubahan database.

Yang dipakai tetap:

- `members`
- `settings`
- `dues`
- `graves`
- `maintenanceBills`
- session/local state yang sudah ada

### Tahap 2: Pendaftaran anggota baru

Kemungkinan masih bisa tanpa perubahan tabel baru jika memakai pola request/approval existing.

Opsi implementasi:

- memakai struktur request yang sudah ada jika cocok
- atau menambah tipe request baru di data existing

Perlu dicek lagi sebelum implementasi tahap pendaftaran.

## Tahapan Implementasi

### Tahap 1: Pisahkan Portal Publik dan Login Pengurus

- Jadikan `/sinoman` sebagai portal publik.
- Tambahkan tombol `Login Pengurus`.
- Pindahkan login lama ke `/sinoman/login` atau mode internal.
- Hapus role `Anggota` dari pilihan login pengurus.
- Pastikan role pengurus/koordinator tetap berjalan seperti sekarang.

### Tahap 2: Pindahkan Konten Yayasan ke Portal Publik

- Copy section `Yayasan` yang sudah dibuat.
- Ubah section menjadi accordion/collapse-expand.
- Tambahkan ringkasan pendek untuk state collapsed.
- Tambahkan foto/thumbnail pendamping jika asset sudah siap.
- Pastikan UI mobile tetap rapi.
- Tambahkan footer `Powered by danawarga.id`.

### Tahap 3: Buat Navigasi dan Section Keanggotaan

- Tambahkan section `Cek Keanggotaan`.
- Tambahkan section placeholder `Pendaftaran Anggota`.
- Tombol `Cek Keanggotaan` membuka form verifikasi saat ini.
- Tombol `Pendaftaran Anggota` sementara bisa menampilkan status `Segera tersedia` atau form awal jika langsung digarap.
- Pastikan `Yayasan` dan `Keanggotaan` tampil sebagai navigasi, bukan tombol aksi besar.

### Tahap 4: Rapikan Alur Portal Anggota

- Setelah verifikasi berhasil, tampilkan portal anggota seperti sekarang.
- Tab bawah tetap:
  - `Yayasan`
  - `Keanggotaanku`
- Pastikan tombol kembali/ganti alamat tetap tersedia.

### Tahap 5: Pendaftaran Anggota Baru

- Buat form pendaftaran anggota.
- Simpan sebagai usulan/pending.
- Tambahkan card atau menu approval di pengurus.
- Setelah disetujui, data menjadi anggota aktif.

## Catatan Keamanan

Untuk komunitas kecil, alur berikut sudah cukup masuk akal:

- Login global pengurus tetap memakai sistem lama.
- Warga masuk lewat verifikasi:
  - RT
  - blok rumah
  - nama salah satu anggota
- Nama dicocokkan secara fleksibel, tidak harus persis.
- Jika gagal beberapa kali, ada jeda sementara.

Ke depan bisa ditingkatkan dengan:

- password anggota dari pengaturan
- kode keluarga
- OTP WhatsApp
- verifikasi 4 digit HP

## Prioritas

Urutan paling aman:

1. Portal publik `/sinoman`
2. Login pengurus terpisah
3. Cek keanggotaan warga
4. UI tab Keanggotaan
5. Pendaftaran anggota baru
6. Approval pendaftaran oleh pengurus
