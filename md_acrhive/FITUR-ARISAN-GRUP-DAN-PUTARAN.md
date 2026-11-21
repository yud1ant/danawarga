# Fitur Arisan: Grup Baru dan Putaran Ulang

Dokumen ini merangkum desain fitur arisan untuk dua kebutuhan:

1. Membuat grup arisan baru.
2. Mengulang arisan lama sebagai putaran baru dengan peserta dan dompet yang sama.

Tujuannya supaya arisan yang sudah berjalan offline tetap bisa dilanjutkan di aplikasi tanpa mencampur riwayat, pembayaran, dan pemenang antar putaran.

## Prinsip Utama

- Grup arisan adalah wadah utama, misalnya `Arisan PKK`.
- Putaran arisan adalah siklus di dalam grup, misalnya `Putaran 1`, `Putaran 2`, dan seterusnya.
- Satu grup arisan hanya boleh punya satu putaran aktif.
- Jika arisan lama selesai lalu diulang lagi, tidak perlu membuat dompet baru.
- Dompet lama tetap dipakai selama memang arisan yang sama.
- Riwayat pemenang harus dipisah per putaran.
- Pembayaran arisan tetap satu pintu lewat menu pembayaran iuran.
- Jalur pembayaran langsung dari menu arisan sebaiknya tetap ditutup agar tidak ada bulan pembayaran yang tidak sinkron.

## Grup Arisan Baru

Grup arisan baru dipakai jika arisannya benar-benar berbeda.

Contoh:

- `Arisan PKK`
- `Arisan RT 03`
- `Arisan Ibu-Ibu Blok A`

Saat admin membuat grup arisan baru, sistem perlu membuat atau menghubungkan data berikut:

- Data grup arisan.
- Daftar peserta.
- Dompet arisan.
- Jenis iuran arisan.
- Putaran pertama.

Alur yang disarankan:

1. Admin klik `+ Grup Baru`.
2. Admin mengisi nama arisan, nominal, tanggal kocok, dan peserta.
3. Sistem membuat grup arisan dengan status awal `RECRUITING` atau `ACTIVE`.
4. Sistem membuat dompet arisan, misalnya `Arisan: Arisan PKK`.
5. Sistem membuat jenis iuran arisan yang terhubung ke dompet tersebut.
6. Pembayaran peserta muncul di menu pembayaran iuran.

Catatan:

- Jika peserta belum final, gunakan status `RECRUITING`.
- Jika peserta sudah final dan arisan siap berjalan, gunakan status `ACTIVE`.
- Dompet arisan tidak boleh dicampur dengan dompet arisan lain yang berbeda grup.

## Putaran Ulang Arisan Lama

Putaran ulang dipakai jika arisan yang sama ingin dimulai lagi setelah selesai.

Contoh:

- `Arisan PKK - Putaran 1` selesai.
- Peserta ingin lanjut `Arisan PKK - Putaran 2`.
- Dompet tetap `Arisan: Arisan PKK`.
- Jenis iuran tetap `Arisan PKK`.
- Peserta bisa dicopy dari putaran sebelumnya.

Alur yang disarankan:

1. Semua peserta putaran lama sudah menang, atau admin menutup putaran secara manual.
2. Status putaran lama menjadi `CLOSED`.
3. Admin klik `Mulai Putaran Baru`.
4. Sistem memeriksa syarat aman:
   - Saldo dompet arisan bernilai `0`.
   - Tidak ada laporan transfer arisan yang masih `DRAFT` atau `MENUNGGU_KONFIRMASI`.
   - Tidak ada setoran arisan yang belum diproses.
5. Sistem membuat putaran baru di grup arisan yang sama.
6. Peserta dari putaran lama dicopy ke putaran baru.
7. Riwayat pemenang putaran baru kosong.
8. Status grup kembali `ACTIVE`.

Catatan penting:

- Riwayat putaran lama tidak boleh dihapus.
- Riwayat pemenang harus punya penanda putaran.
- Pembayaran arisan setelah putaran baru dimulai harus tercatat untuk putaran aktif.
- Peserta dari putaran lama boleh dicopy dulu sebagai draft, lalu admin masih bisa menyesuaikan sebelum putaran baru aktif.

## Status Arisan

Status yang disarankan:

- `RECRUITING`: peserta masih disusun.
- `ACTIVE`: arisan sedang berjalan.
- `CLOSED`: putaran selesai.

Aturan status:

- Jika semua peserta dalam putaran aktif sudah menang, sistem boleh otomatis mengubah status menjadi `CLOSED`.
- Jika masih ada saldo di dompet arisan, grup yang `CLOSED` tetap tampil di dashboard.
- Jika saldo sudah `0`, grup closed boleh disembunyikan dari area aktif, tapi tetap tersedia di riwayat atau arsip.
- Grup closed tidak otomatis mengulang sendiri. Admin tetap harus klik `Mulai Putaran Baru`.

Catatan status:

- Status grup dan status putaran sebaiknya dibedakan.
- Grup arisan adalah identitas jangka panjang, misalnya `Arisan PKK`.
- Putaran arisan adalah periode berjalan, misalnya `Putaran 1` atau `Putaran 2`.
- Status `ACTIVE` dan `CLOSED` lebih tepat ditempelkan ke putaran aktif.
- Grup boleh tetap ada walaupun putaran terakhir sudah `CLOSED`.

## Model Putaran

Karena dompet arisan lama bisa dipakai ulang, sistem harus bisa membedakan transaksi antar putaran.

Aturan model putaran:

- Satu grup arisan memiliki `current_round`.
- Satu grup arisan hanya boleh punya satu putaran aktif.
- Setiap riwayat pemenang wajib memiliki `round_no`.
- Setiap pembayaran arisan wajib dikaitkan ke `round_no`.
- Saat putaran baru dimulai, `current_round` bertambah satu.
- Riwayat pemenang putaran baru mulai kosong.
- Peserta boleh dicopy dari putaran sebelumnya.

Contoh:

```text
Arisan PKK
current_round: 2

Putaran 1: CLOSED
Putaran 2 | ACTIVE
```

Dengan model ini, dompet tetap sama, tapi monitoring pembayaran dan pemenang tetap bisa dipisah per putaran.

## Dompet Arisan

Untuk putaran ulang arisan lama:

- Tetap gunakan dompet lama.
- Dompet tidak dibuat ulang.
- Saldo dompet harus `0` sebelum putaran baru dimulai.

Alasan:

- Arisannya masih sama.
- Dashboard tidak penuh dengan dompet lama yang sebenarnya hanya putaran sebelumnya.
- Laporan lebih mudah dibaca.

Untuk grup arisan baru:

- Buat dompet baru.
- Dompet baru hanya untuk grup tersebut.

## Jenis Iuran Arisan

Untuk putaran ulang arisan lama:

- Jenis iuran lama boleh tetap dipakai.
- Nominal bisa diperbarui jika putaran baru punya nominal berbeda.
- Pembayaran tetap lewat menu iuran.
- Saat dibayar, jenis iuran harus mengikat pembayaran ke putaran aktif.

Untuk grup arisan baru:

- Buat jenis iuran baru.
- Jenis iuran harus terhubung ke dompet arisan yang benar.

Aturan tambahan:

- Jika grup arisan `CLOSED`, jenis iuran arisan sebaiknya tidak muncul lagi di daftar pembayaran.
- Saat putaran baru dimulai, jenis iuran dimunculkan kembali.
- Jika ada pembayaran pending, jenis iuran jangan langsung ditutup sebelum admin menyelesaikan pending tersebut.

## Menandai Peserta Sudah Menang

Karena ada arisan yang sudah berjalan offline sebelum masuk aplikasi, admin perlu fitur:

- `Tandai Sudah Menang`
- `Batalkan Tanda Menang`

Aturan:

- Peserta yang sudah ditandai menang tidak boleh ikut kocokan lagi di putaran yang sama.
- Tanda menang masuk ke riwayat putaran.
- Jika semua peserta sudah ditandai menang, status putaran bisa menjadi `CLOSED`.
- Penandaan manual harus jelas di riwayat, misalnya `Ditandai manual oleh admin`.

## Flagging Arisan Lama yang Disistemkan

Untuk arisan yang sudah berjalan offline lalu baru dimasukkan ke aplikasi, sistem perlu mode penyesuaian awal.

Tujuannya:

- Peserta yang sudah pernah mendapat arisan secara offline tidak ikut kocokan lagi.
- Riwayat lama tetap bisa dicatat secara ringkas.
- Admin tidak perlu membuat transaksi atau migrasi pembayaran lama secara penuh.

Fitur yang dibutuhkan:

- `Tandai Sudah Pernah Dapat`
- `Batalkan Pernah Dapat`
- `Tandai Beberapa Peserta`
- Input opsional tanggal/periode saat peserta mendapat arisan.
- Input opsional catatan, misalnya `Riwayat offline sebelum aplikasi`.

Aturan:

- Flag ini hanya berlaku untuk putaran aktif saat arisan lama mulai disistemkan.
- Peserta yang sudah diberi flag dianggap sudah menang pada putaran tersebut.
- Peserta yang sudah diberi flag tidak masuk daftar kandidat kocokan.
- Flag harus tampil jelas di daftar peserta.
- Jika semua peserta sudah pernah dapat, putaran bisa ditutup menjadi `CLOSED`.
- Untuk arisan offline yang pesertanya banyak, admin boleh melakukan bulk flagging agar tidak perlu menandai satu per satu.

Contoh tampilan peserta:

```text
Imam Cahyono
Sudah pernah dapat | Offline | Mei 2026

Yudianto
Belum dapat
```

Secara data, flagging ini sebaiknya masuk ke riwayat pemenang juga, dengan penanda khusus:

```text
source: manual_offline
round_no: 1
winner_id: ...
date: ...
note: Riwayat offline sebelum aplikasi
```

Dengan cara ini, logic kocokan tetap sederhana: siapa pun yang sudah ada di riwayat pemenang putaran aktif tidak boleh menang lagi.

## Migrasi Ringan Arisan Lama

Untuk arisan yang sudah ada di sistem sebelum fitur putaran dibuat, tidak perlu migrasi besar-besaran.

Backfill ringan yang disarankan:

- Set `current_round = 1`.
- Riwayat pemenang lama diberi `round_no = 1`.
- Peserta yang sudah pernah dapat secara offline diberi riwayat dengan `source: manual_offline`.
- Dompet lama tetap dipakai.
- Jenis iuran lama tetap dipakai.

Jika belum ada riwayat pemenang:

- Admin bisa membuka daftar peserta.
- Admin menandai peserta yang sudah pernah dapat.
- Sistem menyimpan penandaan itu sebagai riwayat putaran 1.

## Pembayaran Arisan

Pembayaran arisan sebaiknya tetap satu pintu:

- Warga membayar lewat menu iuran.
- Admin melihat status pembayaran arisan dari menu arisan.
- Menu arisan hanya menampilkan monitoring pembayaran, peserta, dan kocokan.

Yang perlu dihindari:

- Pembayaran arisan langsung dari menu arisan.
- Bulan pembayaran arisan yang bisa berbeda dengan bulan iuran.
- Satu peserta tercatat bayar dua kali untuk bulan dan putaran yang sama.

## Validasi Anti Double

Sistem perlu mencegah pembayaran dobel untuk kombinasi:

- Tenant.
- Grup arisan.
- Putaran.
- Warga.
- Bulan pembayaran.
- Jenis iuran arisan.

Jika sudah ada transaksi disetujui:

- Warga tidak boleh membuat pembayaran baru untuk bulan yang sama.

Jika sudah ada laporan transfer pending:

- Warga tidak boleh membuat laporan transfer baru untuk bulan yang sama.

## Metadata Wajib Pembayaran Arisan

Karena dompet arisan bisa dipakai ulang untuk putaran berikutnya, pembayaran arisan wajib membawa metadata yang jelas.

Metadata minimal:

```text
arisan_id
round_no
jenis_iuran_id
fund_id
warga_id
bulan
```

Aturan:

- Transaksi arisan wajib memiliki `arisan_id`.
- Transaksi arisan wajib memiliki `round_no`.
- Transfer report pending arisan juga wajib memiliki `arisan_id` dan `round_no`.
- Monitoring arisan harus membaca pembayaran berdasarkan `arisan_id` dan `round_no`, bukan hanya dari `fund_id`.
- `fund_id` tetap dipakai untuk pembukuan saldo dompet.
- `round_no` dipakai untuk memisahkan status pembayaran antar putaran.

Tanpa metadata ini, pembayaran putaran lama dan putaran baru bisa tercampur karena memakai dompet yang sama.

## Tampilan yang Disarankan

Di card arisan:

- Nama arisan.
- Status.
- Putaran aktif.
- Jumlah peserta.
- Jumlah yang sudah menang.
- Jumlah yang belum menang.
- Total pembayaran bulan aktif.

Contoh:

```text
Arisan PKK
Putaran 2 | ACTIVE
35 peserta | 8 sudah menang | 27 belum menang
Pembayaran Jun 2026: 31/35
```

Di detail arisan:

- Tab `Peserta`.
- Tab `Pembayaran`.
- Tab `Riwayat Kocokan`.
- Tombol `Mulai Putaran Baru` hanya muncul jika status `CLOSED`.

## Tampilan untuk Warga dan Admin

Tampilan arisan perlu dibedakan antara warga/peserta dan admin/pengurus.

Untuk warga atau peserta:

- Tampilkan daftar peserta arisan.
- Tampilkan status peserta berdasarkan riwayat pemenang:
  - `Sudah dapat`
  - `Belum dapat`
- Tampilkan tanggal/periode dapat jika ada.
- Tampilkan riwayat kocokan atau hasil arisan.
- Status `Sudah dapat` atau `Belum dapat` default membaca putaran aktif.
- Riwayat putaran sebelumnya boleh ditampilkan sebagai arsip.
- Tidak perlu menampilkan status pembayaran peserta lain.

Untuk admin atau pengurus:

- Tampilkan daftar peserta arisan.
- Tampilkan status `Sudah dapat` atau `Belum dapat`.
- Tampilkan status pembayaran peserta.
- Tampilkan pembayaran pending jika ada.
- Tampilkan aksi `Tandai Sudah Pernah Dapat`.
- Tampilkan aksi `Batalkan Pernah Dapat`.
- Tampilkan aksi kocok arisan.
- Tampilkan aksi `Mulai Putaran Baru`.

Alasan:

- Warga butuh transparansi siapa saja peserta dan siapa yang sudah pernah dapat.
- Status pembayaran adalah data operasional pengurus, jadi tidak perlu ditampilkan ke warga.
- Admin tetap butuh status pembayaran untuk monitoring dan validasi arisan.

## Validasi Tombol Mulai Putaran Baru

Tombol `Mulai Putaran Baru` hanya aktif jika kondisi aman terpenuhi.

Kondisi aman:

- Putaran terakhir sudah `CLOSED`.
- Saldo dompet arisan `0`.
- Tidak ada transfer report arisan berstatus `DRAFT`.
- Tidak ada transfer report arisan berstatus `MENUNGGU_KONFIRMASI`.
- Tidak ada setoran arisan koordinator/dawis yang belum diproses.

Jika belum aman, tombol tetap tampil tapi disabled dengan alasan yang jelas.

Contoh alasan:

```text
Saldo dompet arisan masih Rp 150.000
Selesaikan saldo sebelum mulai putaran baru.
```

```text
Masih ada 2 pembayaran arisan menunggu konfirmasi.
Selesaikan konfirmasi dulu sebelum mulai putaran baru.
```

## Catatan Implementasi

Data yang idealnya tersedia:

- `arisan.id`
- `arisan.nama`
- `arisan.status`
- `arisan.fund_id`
- `arisan.jenis_iuran_id`
- `arisan.current_round`
- `arisan.participants`
- `arisan.history`

Untuk riwayat pemenang:

- `round_no`
- `winner_id`
- `winner_name`
- `date`
- `amount`
- `source`, misalnya `draw` atau `manual`

Untuk pembayaran:

- Transaksi tetap masuk ke dompet arisan.
- Transaksi wajib dikaitkan ke `arisan_id` dan `round_no`, minimal lewat metadata.

Jika belum ingin mengubah struktur database besar-besaran, tahap awal bisa memakai data JSON yang sudah ada, dengan syarat struktur metadata konsisten.

## Rekomendasi Tahap Pengerjaan

Tahap 1:

- Tutup jalur pembayaran arisan dari menu arisan.
- Pastikan monitoring arisan membaca pembayaran dari menu iuran.
- Tambahkan fitur `Tandai Sudah Menang`.
- Tambahkan bulk flagging untuk arisan lama yang disistemkan.

Tahap 2:

- Tambahkan konsep `current_round`.
- Pisahkan riwayat pemenang berdasarkan putaran.
- Wajibkan metadata `arisan_id` dan `round_no` pada pembayaran arisan.
- Tambahkan tombol `Mulai Putaran Baru`.

Tahap 3:

- Validasi saldo dompet harus `0` sebelum putaran baru.
- Validasi tidak ada pembayaran pending.
- Sembunyikan arisan closed dari daftar aktif jika saldo `0`, tapi tetap tampil di arsip.

Tahap 4:

- Rapikan laporan dan dashboard agar bisa membedakan arisan aktif, closed, dan arsip.
