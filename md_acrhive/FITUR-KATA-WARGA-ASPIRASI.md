# Fitur Kata Warga: Tab Kata Saya

## Ringkasan

Menu **Kata Warga** tetap menjadi pusat komunikasi warga, tetapi dibagi menjadi dua tab:

```text
[ Kata Warga ] [ Kata Saya ]
```

**Kata Warga** dipakai untuk percakapan bersama seperti chat room saat ini.

**Kata Saya** dipakai untuk saran, kritik, masukan, atau keluhan pribadi yang hanya terlihat oleh warga pengirim dan pengurus.

## Tujuan

- Menjaga Kata Warga tetap terbuka untuk obrolan umum.
- Memberi warga tempat menyampaikan masukan tanpa terlihat oleh warga lain.
- Membuat pengurus bisa membaca dan membalas Kata Saya dari warga secara langsung.
- Menambah nilai menu Kata Warga tanpa membuat menu baru.

## Prinsip MVP

Versi awal dibuat sesederhana mungkin:

- tidak ada kategori
- tidak ada status
- tidak ada mode anonim
- admin selalu melihat nama pengirim
- warga hanya bisa melihat Kata Saya miliknya sendiri
- admin/pengurus bisa melihat semua Kata Saya
- admin/pengurus bisa membalas Kata Saya
- mengikuti pola notifikasi dan badge yang sudah ada di Kata Warga

## Perilaku Akses

### Warga

Warga bisa:

- membuka tab Kata Saya
- menulis saran, kritik, atau masukan
- mengirim Kata Saya
- melihat daftar Kata Saya yang dia kirim sendiri
- melihat balasan pengurus untuk Kata Saya miliknya
- menerima notifikasi/badge saat pengurus membalas Kata Saya miliknya

Warga tidak bisa:

- melihat Kata Saya warga lain
- membalas Kata Saya warga lain
- menghapus atau mengubah balasan pengurus

### Admin/Pengurus

Admin/pengurus bisa:

- membuka tab Kata Saya
- melihat semua Kata Saya warga
- melihat nama pengirim
- melihat waktu kirim
- membalas Kata Saya
- mengubah balasan yang sudah pernah dikirim
- menerima notifikasi/badge saat ada Kata Saya baru dari warga

## Alur UI

### Struktur Halaman

```text
Kata Warga

[ Kata Warga ] [ Kata Saya ]
```

### Tab Kata Warga

Tetap menggunakan fitur chat room yang sudah ada.

Informasi fungsi yang ditampilkan di halaman:

```text
Ruang obrolan bersama warga. Pesan di sini dapat dilihat oleh warga dan pengurus dalam komunitas.
```

Isi:

- daftar pesan chat
- input pesan chat
- perilaku publik/semi-publik seperti saat ini
- notifikasi dan badge seperti yang sudah berjalan saat ini

### Tab Kata Saya untuk Warga

Informasi fungsi yang ditampilkan di halaman:

```text
Tempat menyampaikan saran, kritik, atau masukan pribadi kepada pengurus. Hanya Anda dan pengurus yang dapat melihat pesan di sini.
```

Tampilan sederhana:

```text
Tulis Kata Saya

[ textarea saran/kritik/masukan ]

[ Kirim ]

Daftar Kata Saya

- Isi pesan
  Dikirim: tanggal/jam
  Balasan pengurus: ...
```

Jika belum ada pesan:

```text
Belum ada pesan.
```

Badge pada tab **Kata Saya** untuk warga:

```text
Muncul jika ada balasan pengurus yang belum dibaca.
```

### Tab Kata Saya untuk Admin/Pengurus

Informasi fungsi yang ditampilkan di halaman:

```text
Pesan pribadi dari warga untuk pengurus. Pesan ini tidak terlihat oleh warga lain.
```

Tampilan sederhana:

```text
Kata Saya Warga

- Nama Warga
  Tanggal/jam
  Isi pesan
  Balasan pengurus
  [ Balas / Edit Balasan ]
```

Jika belum ada pesan:

```text
Belum ada pesan masuk.
```

Badge pada tab **Kata Saya** untuk admin/pengurus:

```text
Muncul jika ada Kata Saya baru yang belum dibaca oleh pengurus.
```

## Data Minimal

Contoh struktur data:

```sql
kata_saya (
  id,
  community_id,
  user_id,
  warga_id,
  message,
  admin_reply,
  replied_by,
  replied_at,
  read_by_admin_at,
  reply_read_by_user_at,
  created_at,
  updated_at
)
```

Keterangan:

- `community_id`: komunitas/tenant aktif.
- `user_id`: akun pengirim jika tersedia.
- `warga_id`: data warga pengirim jika tersedia.
- `message`: isi pesan warga.
- `admin_reply`: balasan pengurus.
- `replied_by`: admin/pengurus yang membalas.
- `replied_at`: waktu balasan.
- `read_by_admin_at`: waktu pesan dibaca pengurus.
- `reply_read_by_user_at`: waktu balasan dibaca warga.

Jika sistem notifikasi Kata Warga yang sekarang sudah memakai struktur lain, ikuti pola yang sudah ada agar implementasinya konsisten.

## Aturan Query

Untuk warga biasa:

```text
Ambil Kata Saya dengan community_id aktif dan pengirim adalah user/warga yang sedang login.
```

Badge warga:

```text
Hitung Kata Saya milik warga yang sudah dibalas pengurus tetapi reply_read_by_user_at masih kosong.
```

Untuk admin/pengurus:

```text
Ambil semua Kata Saya pada community_id aktif.
```

Badge admin/pengurus:

```text
Hitung Kata Saya pada community_id aktif yang read_by_admin_at masih kosong.
```

## Validasi

Saat warga mengirim Kata Saya:

- isi pesan wajib diisi
- trim spasi kosong
- batasi panjang teks, misalnya 1.000 sampai 2.000 karakter

Saat admin membalas:

- balasan boleh kosong jika belum dijawab
- jika diisi, simpan `admin_reply`, `replied_by`, dan `replied_at`
- setelah admin membuka/membaca pesan, isi `read_by_admin_at`
- setelah warga membuka/membaca balasan, isi `reply_read_by_user_at`

## Notifikasi dan Badge

Karena Kata Warga sudah punya notifikasi dan badge, Kata Saya sebaiknya memakai pola yang sama.

### Untuk Admin/Pengurus

Trigger:

```text
Warga mengirim Kata Saya baru.
```

Efek:

- badge muncul di menu Kata Warga atau tab Kata Saya
- notifikasi masuk ke pengurus jika sistem notifikasi aktif
- badge hilang setelah pengurus membuka/membaca Kata Saya tersebut

### Untuk Warga

Trigger:

```text
Pengurus membalas Kata Saya.
```

Efek:

- badge muncul di menu Kata Warga atau tab Kata Saya milik warga
- notifikasi masuk ke warga jika sistem notifikasi aktif
- badge hilang setelah warga membuka/membaca balasan

## Rekomendasi Urutan Implementasi

1. Tambahkan state tab di halaman Kata Warga.
2. Pindahkan chat room sekarang ke tab **Kata Warga**.
3. Buat tab **Kata Saya**.
4. Buat informasi fungsi pada masing-masing tab.
5. Buat penyimpanan data Kata Saya.
6. Buat form kirim Kata Saya untuk warga.
7. Buat daftar **Daftar Kata Saya** untuk warga.
8. Buat daftar semua Kata Saya untuk admin.
9. Buat fungsi balas/edit balasan untuk admin.
10. Tambahkan notifikasi/badge untuk Kata Saya baru ke admin.
11. Tambahkan notifikasi/badge untuk balasan pengurus ke warga.
12. Pastikan warga tidak bisa melihat Kata Saya warga lain.

## MVP Selesai Jika

- Menu Kata Warga punya dua tab: Kata Warga dan Kata Saya.
- Masing-masing tab punya informasi singkat tentang fungsinya.
- Tab Kata Warga tetap berjalan seperti chat room sebelumnya.
- Warga bisa mengirim Kata Saya.
- Warga hanya melihat Kata Saya miliknya sendiri.
- Admin bisa melihat semua Kata Saya.
- Admin bisa membalas Kata Saya.
- Warga bisa melihat balasan admin pada Kata Saya miliknya.
- Admin mendapat badge/notifikasi saat ada Kata Saya baru.
- Warga mendapat badge/notifikasi saat Kata Saya miliknya dibalas.

## Pengembangan Lanjutan

Fitur berikut bisa ditambahkan nanti jika memang dibutuhkan:

- kategori aspirasi
- status tindak lanjut
- mode anonim
- lampiran foto
- arsip Kata Saya lama
