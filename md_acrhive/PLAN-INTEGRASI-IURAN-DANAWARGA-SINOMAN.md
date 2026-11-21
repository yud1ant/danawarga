# Plan Integrasi Iuran DANAWARGA ke SINOMAN

Dokumen ini menjelaskan rencana menghubungkan pembayaran iuran di DANAWARGA dengan status iuran anggota di SINOMAN.

## Tujuan

Ada satu jenis iuran yang secara real adalah iuran yang sama, tetapi saat ini dicatat di dua tempat:

- DANAWARGA
- SINOMAN

Target integrasi:

- Pembayaran cukup dicatat dari DANAWARGA.
- SINOMAN bisa membaca/mengambil status pembayaran iuran dari DANAWARGA.
- Status iuran di SINOMAN bisa muncul per anggota sinoman.
- Tidak ada pencatatan ganda manual untuk iuran yang sama.

## Masalah Utama

Saat ini model pembayaran berbeda:

- Di DANAWARGA, iuran sinoman dibayar oleh kepala keluarga secara gabungan.
- Di SINOMAN, status iuran idealnya per anggota sinoman.

Contoh:

- Kepala keluarga A.
- Anggota keluarga: A, C, D, E.
- Semua adalah anggota sinoman.
- Nominal iuran sinoman Rp 3.000 per anggota.

Di model lama:

```text
A bayar iuran sinoman Rp 12.000
```

Di model baru yang dibutuhkan SINOMAN:

```text
A - Jun 2026 - Rp 3.000
C - Jun 2026 - Rp 3.000
D - Jun 2026 - Rp 3.000
E - Jun 2026 - Rp 3.000
```

Jadi kunci integrasinya bukan hanya total pembayaran, tetapi breakdown per anggota.

## Prinsip Desain

1. DANAWARGA menjadi sumber utama pencatatan pembayaran.
2. SINOMAN membaca/mengambil data pembayaran dari DANAWARGA.
3. Relasi warga DANAWARGA ke anggota SINOMAN memakai nomor anggota sinoman.
4. Jangan mencocokkan berdasarkan nama, karena nama bisa dobel/beda ejaan.
5. Import ke SINOMAN dimulai manual dulu, bukan otomatis penuh.
6. Data transaksi DANAWARGA tidak diubah oleh SINOMAN.
7. Semua integrasi harus bisa diaudit dari transaksi sumber.

## Istilah

- `tenant_id`: ID komunitas di DANAWARGA.
- `id_iuran_danawarga`: ID jenis iuran/fund iuran di DANAWARGA yang akan dihubungkan ke SINOMAN.
- `no_anggota_sinoman`: nomor anggota unik di SINOMAN.
- `family allocation`: rincian pembayaran iuran per anggota keluarga.

## Perubahan Data DANAWARGA

### 1. Gunakan Custom Field Nomor Anggota Sinoman di Warga

Di DANAWARGA sebenarnya sudah ada fitur field khusus/custom field warga. Jadi nomor anggota SINOMAN tidak perlu ditambahkan sebagai kolom hardcoded baru terlebih dahulu.

Admin bisa membuat custom field:

```text
Nama field: Nomor Anggota Sinoman
Key/slug: no_anggota_sinoman
Tipe: text
```

Sifat:

- Opsional.
- Diisi hanya untuk warga yang merupakan anggota SINOMAN.
- Bisa diisi lewat fitur field khusus warga yang sudah ada.
- Bisa diisi untuk kepala keluarga maupun anggota keluarga.
- Admin/bendahara/koordinator dapat mengisi jika role/fitur saat ini memang sudah mengizinkan edit data warga.
- Idealnya unique dalam satu tenant/komunitas, tetapi tahap awal cukup validasi duplikat di UI/import.

Catatan:

- Integrasi harus membaca nomor anggota dari custom field, bukan dari kolom tetap.
- Perlu ada standar key/slug agar sistem tahu field mana yang dipakai.
- Rekomendasi key: `no_anggota_sinoman`.

### 2. Tambah Metadata/Setting Pada Jenis Iuran

Pada setting iuran di DANAWARGA, tambahkan opsi:

```text
Terhubung ke SINOMAN
```

Dan opsi:

```text
Hitung per anggota keluarga
```

Kemungkinan field:

```js
{
  linked_sinoman: true,
  per_family_member: true,
  require_sinoman_member_no: true
}
```

Makna:

- `linked_sinoman`: iuran ini dipakai untuk integrasi SINOMAN.
- `per_family_member`: nominal dihitung per anggota keluarga.
- `require_sinoman_member_no`: hanya anggota keluarga yang punya nomor anggota sinoman yang dihitung.

## Perubahan UI DANAWARGA

### 1. Form Warga

Tambahkan input:

```text
Nomor Anggota Sinoman
```

Lokasi:

- Form tambah/edit warga.
- Detail anggota keluarga jika ada form khusus.

Validasi:

- Boleh kosong.
- Jika diisi, trim spasi.
- Beri warning jika nomor sudah dipakai warga lain dalam tenant yang sama.

### 2. Form Setting Iuran

Pada jenis iuran, tambahkan opsi:

```text
Hubungkan ke SINOMAN
```

Jika aktif, tampilkan opsi:

```text
Tagihkan per anggota keluarga yang punya nomor anggota SINOMAN
```

Catatan UX:

- Jangan memaksa semua iuran memakai model ini.
- Hanya iuran tertentu yang dihubungkan.
- Tampilkan penjelasan singkat agar admin paham bahwa total tagihan kepala keluarga akan dihitung dari jumlah anggota sinoman di keluarganya.

### 3. Form Input Iuran Admin/Bendahara/Koordinator

Jika iuran yang dipilih adalah iuran linked SINOMAN dan mode per anggota keluarga aktif:

1. Saat memilih warga/kepala keluarga, aplikasi membaca anggota keluarga.
2. Aplikasi mencari anggota yang punya `no_anggota_sinoman`.
3. Aplikasi menghitung total:

```text
nominal_iuran x jumlah_anggota_sinoman
```

4. UI menampilkan breakdown:

```text
Iuran Sinoman Jun 2026
4 anggota x Rp 3.000 = Rp 12.000

- A / S001 / Rp 3.000
- C / S002 / Rp 3.000
- D / S003 / Rp 3.000
- E / S004 / Rp 3.000
```

5. Saat disimpan, transaksi menyimpan rincian anggota.

### 4. Halaman Pembayaran Warga

Untuk akun kepala keluarga:

- Iuran SINOMAN tampil sebagai tagihan keluarga.
- Tampilkan jumlah anggota yang dihitung.
- Detail bisa expand/collapse.

Contoh:

```text
Iuran Sinoman
Rp 12.000
4 anggota

A, C, D, E
```

Untuk anggota biasa:

- Tidak perlu membayar sendiri jika pembayaran memang dikelola kepala keluarga.
- Tapi status iuran bisa tetap terlihat jika dibutuhkan.

## Struktur Penyimpanan Transaksi DANAWARGA

### Opsi A: Metadata Allocation Dalam Satu Transaksi

Satu transaksi tetap mencatat total pembayaran, tetapi metadata menyimpan rincian anggota.

Contoh:

```js
{
  jenis_txn: 'IURAN',
  dana: 'ID_IURAN_SINOMAN',
  jumlah: 12000,
  warga_id: 'ID_KEPALA_KELUARGA',
  bulan: '2026-06',
  metadata: {
    sinoman_linked: true,
    family_iuran: true,
    allocations: [
      {
        warga_id: 'WARGA_A',
        nama: 'A',
        no_anggota_sinoman: 'S001',
        amount: 3000,
        bulan: '2026-06'
      },
      {
        warga_id: 'WARGA_C',
        nama: 'C',
        no_anggota_sinoman: 'S002',
        amount: 3000,
        bulan: '2026-06'
      }
    ]
  }
}
```

Kelebihan:

- Perubahan lebih tipis.
- Total transaksi tetap satu seperti flow lama.
- Cocok untuk tahap awal.

Kekurangan:

- Query laporan per anggota lebih bergantung pada parsing metadata.
- Perlu hati-hati jika nanti butuh filter SQL langsung.

### Opsi B: Transaksi Item Per Anggota

Setiap anggota menjadi satu transaksi iuran sendiri.

Contoh:

```text
Iuran Sinoman A Rp 3.000
Iuran Sinoman C Rp 3.000
Iuran Sinoman D Rp 3.000
Iuran Sinoman E Rp 3.000
```

Kelebihan:

- Laporan per anggota lebih natural.
- SINOMAN lebih mudah membaca.

Kekurangan:

- Bisa mengubah banyak flow existing.
- Total pembayaran kepala keluarga perlu tetap digroup supaya UI tidak terlalu ramai.

### Rekomendasi Tahap Awal

Gunakan **Opsi A: metadata allocation dalam satu transaksi**.

Alasan:

- Risiko lebih kecil.
- Flow pembayaran lama tetap aman.
- SINOMAN tetap bisa membaca breakdown.
- Nanti bisa dimigrasi ke item table jika kebutuhan laporan makin kompleks.

## Perubahan SINOMAN

### 1. Setting Integrasi

Tambahkan setting di SINOMAN:

```text
Integrasi DANAWARGA
```

Field:

```text
Tenant ID DANAWARGA
ID Iuran DANAWARGA
Mode import: Manual
```

Catatan keputusan:

- Admin tidak perlu memasukkan ID custom field nomor SINOMAN secara manual.
- Sistem akan auto-detect custom field warga DANAWARGA yang label-nya mengandung kata `Sinoman`.
- Satu-satunya penghubung anggota adalah nomor anggota SINOMAN, bukan NIK, No KK, nama, atau alamat.
- Jika field nomor SINOMAN tidak ditemukan, import harus berhenti dengan pesan yang jelas.

Contoh:

```js
{
  danawarga_tenant_id: 'mp5qe6rt1c1k',
  danawarga_iuran_id: 'FMPxxxx',
  import_mode: 'manual'
}
```

### 2. Tombol Import

Tambahkan tombol:

```text
Ambil Iuran dari DANAWARGA
```

Filter:

- Periode/bulan.
- Tenant ID.
- ID iuran.

Flow:

1. Admin SINOMAN memilih bulan.
2. Klik tombol import.
3. Sistem cek tenant DANAWARGA.
4. Sistem cek ID iuran DANAWARGA.
5. Sistem auto-detect custom field yang mengandung kata `Sinoman`.
6. Sistem membaca transaksi DANAWARGA yang sudah final/approved.
7. Sistem mengambil `metadata.allocations`.
8. Sistem cocokkan nomor SINOMAN dari custom field dengan anggota SINOMAN.
9. Sistem menampilkan preview.
10. Operator menekan tombol `Masukkan ke Kas Koordinator`.
11. Data masuk ke kas koordinator SINOMAN sebagai iuran belum disetor ke bendahara.

Jika tenant DANAWARGA tidak ditemukan, tampilkan pesan:

```text
Komunitas RW Anda belum menggunakan DANAWARGA.
Import iuran dari DANAWARGA hanya tersedia jika komunitas sudah terdaftar dan aktif di DANAWARGA.
```

Jika field nomor SINOMAN tidak ditemukan, tampilkan pesan:

```text
Field "No Sinoman" belum ditemukan di data warga DANAWARGA.
Buat custom field warga dengan nama yang mengandung kata "Sinoman", lalu isi nomor anggota pada data warga.
```

### 3. Preview Import

Sebelum import final, tampilkan preview:

```text
Periode: Jun 2026
Sumber: DANAWARGA
Status setelah masuk: Kas Koordinator - Belum Disetor

Siap masuk: 30 anggota
Sudah ada/dilewati: 5 anggota
Tidak ditemukan: 2
Duplikat: 0
Total siap masuk: Rp 90.000
Total dilewati: Rp 15.000
```

Tabel:

```text
No Anggota | Nama Danawarga | Nama Sinoman | Bulan    | Nominal | Status
S001       | A              | A            | Jun 2026 | 3.000   | Siap masuk
S002       | C              | C            | Jun 2026 | 3.000   | Siap masuk
S003       | D              | D            | Jun 2026 | 3.000   | Sudah ada, dilewati
S999       | X              | -            | Jun 2026 | 3.000   | Tidak ditemukan
```

Preview ini sekaligus menjadi validasi. Tidak perlu tombol validasi terpisah pada fase awal. Jika nanti kasus error banyak, tombol `Cek Koneksi` bisa ditambahkan belakangan.

### 4. Simpan Hasil Import

Saat operator menekan tombol `Masukkan ke Kas Koordinator`, tampilkan konfirmasi:

```text
Pastikan nominal dari DANAWARGA sudah sesuai dengan nominal yang Anda terima.

Data ini akan dimasukkan ke Kas Koordinator SINOMAN dan berstatus belum disetor ke Bendahara.

Lanjutkan?
```

Jika dikonfirmasi, SINOMAN menyimpan:

- status iuran anggota sebagai tercatat/lunas untuk periode tersebut;
- item kas koordinator / koleksi koordinator;
- status setoran `belum disetor ke bendahara`;
- referensi transaksi DANAWARGA untuk audit.

Penting:

- Import DANAWARGA hanya menggantikan input manual iuran di SINOMAN.
- Import tidak berarti uang sudah masuk bendahara SINOMAN.
- Koordinator SINOMAN tetap harus menyetor ke bendahara lewat flow setoran SINOMAN.

Contoh metadata:

```js
{
  source: 'danawarga',
  danawarga_tenant_id: 'mp5qe6rt1c1k',
  danawarga_txn_id: 'TXNxxx',
  danawarga_iuran_id: 'FMPxxxx',
  imported_at: '2026-06-10T...',
  imported_by: 'USERxxx',
  status: 'kas_koordinator_belum_disetor'
}
```

Tujuannya:

- Bisa audit dari mana data berasal.
- Bisa mencegah import dobel.
- Bisa trace ke transaksi asli.
- Bisa tetap mengikuti flow kas koordinator -> bendahara di SINOMAN.

## Pencegahan Doble Import

Aturan utama:

```text
Tidak boleh ada orang yang sama + bulan yang sama terimport dua kali.
```

Kunci anti-double utama:

```text
no_anggota_sinoman + bulan + sumber_iuran_sinoman
```

Bukan berdasarkan nama, nominal, tanggal import, atau `danawarga_txn_id` saja.

Saat preview:

- Jika belum ada di SINOMAN, status `Siap masuk`.
- Jika sudah ada orang dan bulan yang sama, status `Sudah ada, dilewati`.
- Jika nomor SINOMAN duplikat, status `Duplikat, perlu diperbaiki`.
- Jika nominal berbeda dengan data yang pernah diimport, status `Sudah ada, nominal berbeda, perlu koreksi manual`.

Saat klik `Masukkan ke Kas Koordinator`, yang diproses hanya item:

```text
Siap masuk
```

Item `Sudah ada`, `Duplikat`, atau `Tidak ditemukan` tidak boleh masuk ulang.

Dengan aturan ini, import bisa dilakukan berkali-kali sewaktu-waktu. Data lama dilewati otomatis, sementara data baru dari DANAWARGA tetap bisa masuk.

## Edge Case Yang Harus Dipikirkan

### 1. Nomor Anggota Kosong

Jika anggota keluarga belum punya `no_anggota_sinoman`, jangan dihitung sebagai tagihan sinoman jika setting `require_sinoman_member_no` aktif.

Tampilkan warning:

```text
Ada anggota keluarga yang belum punya nomor anggota SINOMAN.
```

### 2. Nomor Anggota Duplikat

Jika dua warga DANAWARGA memakai nomor anggota SINOMAN yang sama, tampilkan warning dan jangan import otomatis untuk nomor tersebut.

### 3. Nama Berbeda

Jika nomor anggota cocok tetapi nama berbeda, tetap bisa match berdasarkan nomor anggota, tetapi tampilkan warning ringan di preview.

### 4. Keluarga Berubah

Jika anggota pindah keluarga setelah transaksi lama, transaksi lama tetap mengikuti metadata saat pembayaran dibuat.

### 5. Pembayaran Kurang/Lebih

Jika pembayaran total tidak sama dengan allocation:

- Tampilkan warning.
- Jangan auto import sampai admin review.

### 6. Refund/Koreksi Transaksi

Jika transaksi DANAWARGA dibatalkan/diedit, perlu strategi:

- Tahap awal: import tidak otomatis berubah.
- Admin SINOMAN bisa re-import/reconcile manual.
- Ke depan: buat status `voided/reconciled`.

### 7. Pembayaran Transfer Menunggu Approval

SINOMAN hanya mengambil transaksi yang sudah final/disetujui, bukan yang masih menunggu approval.

## Step-by-Step Implementasi

### Fase 1: Field Nomor Anggota SINOMAN di DANAWARGA

1. Cek fitur custom field warga yang sudah ada.
2. Pastikan admin bisa membuat field `Nomor Anggota Sinoman`.
3. Standarkan key/slug yang akan dibaca sistem, rekomendasi `no_anggota_sinoman`.
4. Pastikan nilai custom field bisa diisi untuk kepala keluarga dan anggota keluarga.
5. Tambahkan helper untuk membaca nilai custom field `no_anggota_sinoman` dari data warga.
6. Tambahkan validasi duplikat nomor dalam tenant saat import/sync.
7. Test input nomor anggota untuk kepala keluarga dan anggota keluarga.

### Fase 2: Setting Iuran Linked SINOMAN

1. Cek struktur jenis iuran/funds/settings finansial.
2. Tambahkan flag `linked_sinoman`.
3. Tambahkan flag `per_family_member`.
4. Tambahkan flag `require_sinoman_member_no`.
5. Tambahkan UI toggle di setting iuran.
6. Tambahkan teks bantuan singkat di UI.
7. Pastikan iuran lain tidak terpengaruh.

### Fase 3: Hitung Iuran Per Anggota Keluarga

1. Cek `IuranForm.jsx`.
2. Cek `TransferPaymentPage.jsx`.
3. Cek flow admin/bendahara/koordinator input iuran.
4. Jika iuran linked SINOMAN, ambil family group dari warga terpilih.
5. Hitung anggota keluarga yang punya nomor anggota sinoman.
6. Nominal iuran = nominal per anggota x jumlah anggota.
7. Tampilkan breakdown di UI.
8. Pastikan bulan yang sudah dibayar tidak bisa dibayar dobel.
9. Pastikan approval transfer juga membawa breakdown yang sama.

### 3A. Aturan Nominal Iuran Kepala Keluarga

Untuk iuran biasa, nominal manual tetap berjalan seperti sekarang.

Untuk iuran yang:

```text
linked_sinoman = true
per_family_member = true
```

nominal pembayaran kepala keluarga harus dihitung otomatis berdasarkan anggota keluarga yang punya nomor anggota SINOMAN.

Rumus:

```text
Total tagihan = nominal iuran per anggota x jumlah anggota keluarga yang punya no_anggota_sinoman
```

Contoh:

```text
Nominal iuran Sinoman: Rp 3.000 / anggota

Keluarga A:
- A punya no anggota SINOMAN
- C punya no anggota SINOMAN
- D punya no anggota SINOMAN
- E belum punya no anggota SINOMAN

Total tagihan:
3 anggota x Rp 3.000 = Rp 9.000
```

Di UI kepala keluarga/admin, pembayaran tetap tampil sebagai satu tagihan gabungan:

```text
Iuran Sinoman Jun 2026
Rp 9.000
3 anggota
```

Tetapi harus bisa menampilkan rincian:

```text
A / S001 / Rp 3.000
C / S002 / Rp 3.000
D / S003 / Rp 3.000
```

Catatan:

- Anggota keluarga yang belum punya nomor anggota SINOMAN tidak dihitung dulu.
- Tampilkan warning jika ada anggota keluarga yang belum punya nomor anggota SINOMAN.
- Nominal total untuk iuran linked SINOMAN sebaiknya otomatis/terkunci agar tidak mismatch dengan SINOMAN.
- Jika nanti dibutuhkan, mode koreksi nominal bisa dibuat sebagai fitur khusus admin, bukan default.

### Fase 4: Simpan Allocation di Transaksi

1. Saat menyimpan transaksi iuran linked SINOMAN, buat metadata allocation.
2. Pastikan metadata tersimpan ke local state dan Supabase.
3. Pastikan backup CSV tetap aman.
4. Tambahkan kolom/format CSV untuk metadata atau minimal ringkasan allocation.
5. Pastikan detail transaksi bisa menampilkan breakdown.

### Fase 5: Setting Integrasi di SINOMAN

1. Cek `src/pages/sinoman/`.
2. Tentukan lokasi setting integrasi.
3. Tambahkan field `danawarga_tenant_id`.
4. Tambahkan field `danawarga_iuran_id`.
5. Jangan minta ID custom field nomor SINOMAN secara manual.
6. Saat import, auto-detect custom field DANAWARGA yang label-nya mengandung `Sinoman`.
7. Simpan setting di state/storage/Supabase SINOMAN.
8. Tambahkan validasi field wajib sebelum import.

### Fase 6: Import Manual dari DANAWARGA ke SINOMAN

1. Tambahkan tombol `Ambil Iuran dari DANAWARGA`.
2. Tambahkan filter bulan/periode.
3. Jika tenant DANAWARGA tidak ditemukan, tampilkan info bahwa komunitas RW belum menggunakan DANAWARGA.
4. Query transaksi DANAWARGA berdasarkan tenant dan id iuran.
5. Ambil allocation dari metadata.
6. Cocokkan allocation ke anggota SINOMAN berdasarkan nomor anggota.
7. Cek anti-double berdasarkan nomor anggota + bulan + sumber iuran.
8. Tampilkan preview: siap masuk, sudah ada/dilewati, tidak ditemukan, duplikat, nominal berbeda.
9. Tambahkan tombol `Masukkan ke Kas Koordinator`.
10. Saat tombol ditekan, tampilkan konfirmasi: pastikan nominal dari DANAWARGA sesuai dengan nominal yang diterima.
11. Simpan item yang siap masuk ke data iuran SINOMAN.
12. Masukkan nominal ke Kas Koordinator / koleksi koordinator dengan status belum disetor.
13. Simpan metadata sumber import.
14. Cegah import dobel.

### Fase 7: Audit dan Rekonsiliasi

1. Tambahkan status sumber data di SINOMAN:

```text
Sumber: DANAWARGA
```

2. Tambahkan status kas:

```text
Kas Koordinator - Belum Disetor
```

3. Tampilkan referensi transaksi DANAWARGA jika dibutuhkan.
4. Tambahkan filter:

```text
Manual / Import DANAWARGA
```

5. Buat pengecekan nominal total DANAWARGA vs total yang masuk kas koordinator.
6. Tambahkan tools kecil untuk re-import/reconcile jika ada koreksi.

## Rekomendasi Urutan Eksekusi Aman

Urutan paling aman:

1. Pastikan custom field warga `No Sinoman` tersedia di DANAWARGA.
2. Pastikan admin mengisi nomor anggota SINOMAN di custom field tersebut.
3. Tambah setting iuran linked SINOMAN.
4. Tambah hitung tagihan per anggota keluarga.
5. Simpan metadata allocation.
6. Tampilkan breakdown transaksi.
7. Buat setting integrasi SINOMAN cukup dengan Tenant ID DANAWARGA dan ID Iuran DANAWARGA.
8. Buat import manual dengan preview.
9. Masukkan hasil import ke Kas Koordinator, bukan langsung ke bendahara.
10. Setelah stabil, pikirkan auto-sync.

Jangan langsung mulai dari SINOMAN import sebelum DANAWARGA punya allocation per anggota, karena nanti SINOMAN hanya dapat total keluarga dan tidak tahu anggota mana yang lunas.

## SQL Awal

Untuk tahap awal, kemungkinan tidak perlu SQL kolom baru untuk `no_anggota_sinoman`, karena nomor anggota SINOMAN memakai fitur custom field warga yang sudah ada.

Yang perlu dicek:

- Struktur penyimpanan custom field warga di local state.
- Struktur penyimpanan custom field warga di Supabase.
- Apakah custom field sudah ikut tersync cloud.
- Apakah custom field bisa dibaca konsisten dari kepala keluarga dan anggota keluarga.

Jika ternyata custom field belum tersimpan ke Supabase dengan baik, baru perlu SQL/migrasi untuk memperbaiki struktur custom field, bukan menambah kolom khusus `no_anggota_sinoman`.

## Catatan Akhir

Integrasi ini sebaiknya diperlakukan sebagai sinkronisasi satu arah:

```text
DANAWARGA -> SINOMAN
```

DANAWARGA mencatat pembayaran sumber. SINOMAN membaca hasilnya untuk mengisi iuran anggota dan memasukkannya ke Kas Koordinator sebagai iuran belum disetor. Dengan begitu, input iuran manual di SINOMAN bisa dibypass, tetapi flow operasional SINOMAN tetap berjalan:

```text
Kas Koordinator -> Setor ke Bendahara -> Approve Bendahara -> Kas Bendahara
```

Sumber kebenaran pembayaran tetap dari DANAWARGA, sedangkan SINOMAN tetap menjadi tempat operasional koordinator dan bendahara SINOMAN.
