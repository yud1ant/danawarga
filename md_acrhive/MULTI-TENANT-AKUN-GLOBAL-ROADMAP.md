# Roadmap Multi-Komunitas DanaWarga

Dokumen ini merangkum hasil diskusi tentang arah DanaWarga sebagai aplikasi multi-komunitas: satu akun dapat tergabung di banyak komunitas, dengan role yang berbeda di masing-masing komunitas.

## Tujuan

DanaWarga tidak hanya dipakai untuk satu RT atau satu tenant. Satu orang bisa memiliki satu akun global, lalu tergabung di beberapa komunitas:

- RT 08 RW 04 sebagai warga
- Pengajian sebagai admin
- Arisan sebagai anggota
- Paguyuban sebagai bendahara
- Sinoman sebagai pengurus

User tidak perlu membuat username baru untuk setiap komunitas.

## Prinsip Dasar

1. Username tetap unik secara global.
2. Satu akun bisa punya banyak komunitas.
3. Role disimpan per komunitas, bukan melekat tunggal ke akun.
4. Hub menjadi pusat untuk memilih komunitas aktif.
5. Undangan dan pembuatan komunitas baru harus sama-sama memakai konsep multi-komunitas.
6. Data masing-masing komunitas tetap terpisah sesuai `tenant_id`.

## Kondisi Saat Ini

Saat ini sistem sudah punya beberapa fondasi multi-tenant:

- `tenant_id`
- `activeCommunityId`
- `dw_communities`
- Hub untuk memilih komunitas
- Data localStorage per tenant, misalnya `dw_<tenant_id>_warga`
- Tabel Supabase memakai `tenant_id`
- Form pendaftaran komunitas sudah ada
- Fitur undangan sudah ada, tapi masih terlalu spesifik ke warga eksternal/penabung

Kekurangan utama saat ini:

- Akun login dan profil warga komunitas masih bercampur di data `warga`.
- Login masih cenderung mencari satu username sebagai satu user tenant.
- Undangan lama masih memakai istilah penabung/eksternal.
- Pembuatan komunitas baru hanya tersedia dari kondisi logout.

## Target Konsep Ideal

Struktur yang paling rapi untuk jangka panjang:

```text
accounts
- id
- username
- password
- nama
- no_hp
- created_at

communities
- id
- nama
- jenis
- created_by_account_id
- created_at

memberships
- id
- account_id
- community_id
- role
- status
- profile_name
- joined_at
```

Artinya:

- `accounts` adalah identitas login global.
- `communities` adalah data komunitas.
- `memberships` adalah hubungan akun dengan komunitas, termasuk role.

Contoh:

```text
account: yudianto

membership:
- RT 08 RW 04: warga
- Pengajian Al Ikhlas: admin
- Sinoman Rajawali: pengurus
```

## Strategi Transisi

Untuk mengurangi risiko, implementasi bisa dilakukan bertahap tanpa langsung membongkar semua tabel.

### Tahap 1 - Transisi Cepat

Tetap memakai tabel/list `warga` sebagai profil keanggotaan per tenant.

Username yang sama boleh ada di beberapa tenant:

```text
Tenant RT:
- hp: yudianto
- roles: ['warga']

Tenant Pengajian:
- hp: yudianto
- roles: ['admin']
```

Catatan penting:

- Password harus sama untuk username yang sama.
- Login harus bisa menemukan semua tenant yang punya username tersebut.
- Hub harus menampilkan semua komunitas yang ditemukan.
- Saat user memilih komunitas, session harus memakai row warga dari tenant yang dipilih agar role sesuai.

### Tahap 2 - Buat Komunitas Baru dari Hub

Tambahkan flow pembuatan komunitas baru untuk user yang sudah login.

UI:

- Tombol `Buat Komunitas Baru` di Hub.
- Reuse form pendaftaran komunitas yang sudah ada.
- Step info komunitas tetap sama.
- Step akun admin tidak perlu input username/password.

Logic:

1. User sudah login.
2. Klik `Buat Komunitas Baru`.
3. Isi data komunitas menggunakan form existing.
4. Sistem membuat `tenant_id` baru.
5. Sistem membuat komunitas baru.
6. Sistem membuat row `warga` di tenant baru dengan:
   - username dari akun login sekarang
   - nama dari akun login sekarang
   - password dari session/user sekarang
   - role `admin`
   - status `approved`
   - aktif `true`
7. Komunitas baru muncul di Hub.
8. User bisa langsung masuk ke komunitas baru.

Catatan:

- Jangan validasi username sebagai duplikat global untuk flow ini, karena user memang memakai akun yang sama.
- Validasi duplikat cukup memastikan user belum menjadi anggota tenant baru tersebut.

### Tahap 3 - Login Multi-Komunitas

Login harus berubah dari “cari satu user” menjadi “cari semua membership username”.

Untuk localStorage:

1. Cari semua `dw_<tenant_id>_warga`.
2. Ambil row yang `hp === username` dan `aktif !== false`.
3. Cocokkan password.
4. Cache semua komunitas yang cocok ke `dw_communities`.
5. Arahkan user ke Hub.

Untuk Supabase:

Saat ini login memakai pola yang berisiko jika username ada di beberapa tenant:

```js
.eq('hp', username)
.neq('aktif', false)
.maybeSingle()
```

Perlu diganti menjadi query banyak row:

```js
.eq('hp', username)
.neq('aktif', false)
```

Lalu:

1. Cocokkan password.
2. Ambil semua tenant dari hasil tersebut.
3. Load data komunitas masing-masing dari tabel `komunitas`.
4. Cache ke localStorage.
5. Masuk ke Hub.

Jika hanya satu komunitas, tetap boleh masuk Hub agar pola konsisten.

### Tahap 4 - Switch Komunitas yang Lebih Solid

Saat user memilih komunitas di Hub:

1. Set `activeCommunityId`.
2. Cari row warga untuk username yang sedang login di tenant tersebut.
3. Update session user memakai row tenant tersebut.
4. Role aktif mengikuti row tenant tersebut.
5. Masuk ke `/home`.

Ini penting karena user yang sama bisa punya role berbeda:

```text
RT: warga
Pengajian: admin
```

### Tahap 5 - Undangan Netral

Status: sebagian sudah dikerjakan di `JoinPage.jsx`.

Yang sudah dibenahi:

- Hilangkan kata `penabung` dan `eksternal` di sisi orang yang diundang.
- Judul form menjadi `Bergabung ke Komunitas`.
- Form undangan disederhanakan menjadi:
  - Nama
  - Username
  - No HP
  - Password
  - Konfirmasi Password
- Orang yang diundang masuk sebagai anggota/warga biasa dulu.
- Data awal dibuat dengan:
  - `roles: ['warga']`
  - `status: 'pending_join'`
  - `aktif: false`
- Setelah admin menyetujui, user menjadi warga/anggota biasa.
- Role khusus seperti admin, bendahara, koordinator, penabung, fotografer, dan lainnya diatur belakangan oleh admin melalui edit anggota.

Flow undangan untuk user yang belum login:

1. User menerima link undangan.
2. Tampil form sederhana:
   - Nama
   - Username
   - No HP
   - Password
   - Konfirmasi Password
3. Sistem membuat row/member pending di tenant tujuan:
   - role `warga`
   - status `pending_join`
   - aktif `false`
   - invited_by/referrer tersimpan
4. Admin menyetujui atau menolak.
5. Setelah disetujui, user menjadi anggota komunitas tersebut.

Flow undangan yang masih perlu dikerjakan untuk user yang sudah login:

1. User sudah login di komunitas lain.
2. User membuka link undangan dari komunitas tujuan.
3. Jangan minta username/password lagi.
4. Tampilkan:
   `Anda diundang oleh <nama> untuk bergabung ke <komunitas>.`
5. Tombol:
   `Ajukan Bergabung dengan Akun Ini`
6. Sistem membuat row/member pending di tenant tujuan dengan akun yang sama:
   - role `warga`
   - status `pending_join`
   - aktif `false`
   - invited_by/referrer tersimpan
7. Admin menyetujui atau menolak.
8. Setelah disetujui, komunitas muncul di Hub.

### Tahap 6 - Migrasi ke Accounts dan Memberships

Setelah flow transisi stabil, lakukan migrasi struktur.

Langkah migrasi:

1. Buat tabel `accounts`.
2. Buat tabel `memberships`.
3. Scan semua tenant dan semua row `warga`.
4. Untuk setiap username unik, buat satu `account`.
5. Untuk setiap row `warga`, buat `membership`:
   - `account_id`
   - `tenant_id`
   - role/status dari row warga
6. Tambahkan `account_id` ke row warga atau profil anggota.
7. Ubah login agar membaca `accounts`.
8. Ubah Hub agar membaca `memberships`.
9. Ubah undangan agar menambah membership, bukan membuat akun duplikat.
10. Setelah aman, password hanya disimpan di `accounts`.

## Dampak ke Sistem

Yang berubah:

- Login
- Hub
- Register komunitas
- Undangan
- Approval anggota
- Switch komunitas
- Struktur penyimpanan identitas user
- Perilaku ganti password dan data profil

Yang tidak perlu berubah besar:

- Transaksi
- Iuran
- Simpan pinjam
- Arisan
- Kas
- Inventaris
- Galeri
- Kearsipan
- Laporan

Modul-modul tersebut tetap memakai `tenant_id` seperti sekarang.

## Profil dan Password

Keputusan penting:

- Password bersifat global.
- Username bersifat global.
- Role dan detail keanggotaan tetap per komunitas.
- UI profil tidak harus dipisah menjadi menu baru. User tetap boleh mengubah password dari halaman profil komunitas aktif.

Artinya, secara tampilan user bisa tetap membuka menu `Profil`, lalu mengubah data seperti biasa. Namun di balik layar ada dua scope data:

```text
Data akun global:
- username
- password
- nama akun utama
- no HP utama

Data profil komunitas:
- nama tampilan di komunitas aktif
- alamat
- dawis/koordinator
- foto profil komunitas
- role komunitas
- status anggota
- pengaturan iuran anggota
```

Perilaku yang disepakati:

1. Jika user mengganti password dari halaman profil komunitas mana pun, password berubah di akun global dan berlaku untuk semua komunitas.
2. Jika user mengubah data komunitas seperti alamat, dawis, role, status, atau pengaturan iuran, perubahan hanya berlaku untuk komunitas aktif.
3. Jika nanti username bisa diubah, perubahan username juga harus dianggap global dan wajib divalidasi unik global.
4. Untuk menghindari kebingungan, bagian ganti password bisa diberi teks kecil:
   `Password ini dipakai untuk semua komunitas yang Anda ikuti.`

Dengan pendekatan ini, warga tidak perlu tahu ada pemisahan `accounts` dan `memberships`. Pengalaman mereka tetap sederhana, sementara struktur data di belakang layar tetap rapi.

## Catatan Keamanan

1. Kode tenant tidak boleh menjadi kunci masuk bebas.
2. Undangan lebih aman daripada “gabung pakai kode tenant”.
3. Semua pendaftaran lintas komunitas harus masuk status pending.
4. Admin komunitas tujuan tetap harus approve.
5. Harus ada jejak siapa yang mengundang.
6. Role default dari undangan adalah anggota/warga biasa.
7. Role admin hanya diberikan lewat pembuatan komunitas baru atau pengaturan admin.

## Rekomendasi Urutan Eksekusi

1. Undangan netral untuk user belum login: sudah dikerjakan di `JoinPage.jsx`.
2. Tambahkan flow undangan untuk user yang sudah login.
3. Ubah login agar mendukung username yang sama di beberapa tenant.
4. Pastikan Hub switch session sesuai tenant terpilih.
5. Aktifkan tombol `Buat Komunitas Baru` dari Hub.
6. Reuse form register komunitas untuk user login.
7. Setelah stabil, rancang SQL `accounts` dan `memberships`.
8. Migrasi data lama ke struktur baru.

## Keputusan Sementara

Untuk implementasi dekat:

- Tetap pakai struktur existing dulu.
- Username yang sama boleh muncul di beberapa tenant sebagai row warga/profil.
- Setiap row membawa role masing-masing.
- Login dan Hub harus dibuat paham multi-komunitas.
- Migrasi `accounts + memberships` dilakukan setelah flow bisnisnya terbukti jalan.
