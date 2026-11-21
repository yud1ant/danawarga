# Fitur Alih Tugas

## Ringkasan

**Alih Tugas** adalah fitur untuk membuat paket serah terima pengurus dari pengurus lama ke pengurus baru. Fitur ini tidak mengganti alur operasional harian dan tidak meminta admin mencatat ulang data yang sudah ada.

Fitur ini mengambil data dari modul Danawarga yang sudah berjalan, lalu menyusunnya menjadi rekap resmi kondisi terakhir komunitas pada tanggal tertentu.

Contoh penggunaan:

```text
Bendahara lama selesai masa tugas -> buka Alih Tugas -> pilih tanggal serah terima -> sistem membuat rekap saldo, transaksi, tunggakan, inventaris, pinjaman/simpanan, arsip, dan berita acara.
```

## Tujuan

- Membantu pengurus lama menyerahkan kondisi keuangan dan administrasi secara rapi.
- Membantu pengurus baru memahami posisi terakhir tanpa harus mengecek semua menu satu per satu.
- Menjadi bukti formal bahwa data, saldo, aset, dan catatan penting sudah diserahkan.
- Meningkatkan akuntabilitas dan kepercayaan warga.

## Posisi Menu

Rekomendasi posisi:

```text
Setting / Administrasi -> Alih Tugas
```

Alternatif:

```text
Kearsipan -> Alih Tugas
```

Kalau ingin fitur ini terasa sebagai proses resmi pengurus, posisi terbaik adalah di **Setting / Administrasi**.

## Konsep Utama

Alih Tugas adalah fitur berbasis snapshot.

Saat admin membuat dokumen Alih Tugas, sistem menyimpan kondisi data pada tanggal tertentu:

- saldo kas
- ringkasan transaksi
- tunggakan warga
- data warga/KK aktif
- pinjaman aktif
- simpanan aktif
- arisan aktif
- inventaris
- arsip penting
- catatan dan lampiran
- daftar pengurus lama dan pengurus baru

Snapshot ini penting supaya dokumen serah terima tetap konsisten walaupun data operasional berubah setelah pengurus baru mulai bekerja.

## Alur Penggunaan

### 1. Mulai Alih Tugas

Admin membuka menu **Alih Tugas**, lalu klik:

```text
Buat Alih Tugas Baru
```

Form awal:

- tanggal serah terima
- periode kepengurusan lama
- nama/jabatan pengurus yang menyerahkan
- nama/jabatan pengurus yang menerima
- lokasi serah terima
- catatan umum

### 2. Sistem Menarik Data Otomatis

Setelah tanggal dipilih, sistem menampilkan rekap otomatis:

- saldo kas per tanggal serah terima
- total pemasukan periode berjalan
- total pengeluaran periode berjalan
- jumlah warga/KK aktif
- total tunggakan
- jumlah warga menunggak
- daftar pinjaman aktif
- daftar simpanan aktif
- daftar aset/inventaris
- arsip penting yang dipilih

### 3. Admin Review

Admin bisa mengecek hasil rekap sebelum dokumen dikunci.

Yang bisa diedit:

- catatan serah terima
- lampiran tambahan
- daftar arsip yang ikut diserahkan
- keterangan selisih kas jika ada

Yang sebaiknya tidak diedit manual:

- angka saldo
- total transaksi
- total tunggakan
- data pinjaman/simpanan

Jika ada angka salah, admin diarahkan memperbaiki data di modul asal, bukan mengubah angka di Alih Tugas.

### 4. Kunci Snapshot

Setelah data benar, admin klik:

```text
Kunci Alih Tugas
```

Setelah dikunci:

- snapshot tidak berubah
- dokumen bisa dicetak/export
- revisi hanya bisa dilakukan dengan membuat versi baru atau membuka kunci oleh role tertentu

### 5. Export Dokumen

Output utama:

- PDF Berita Acara Alih Tugas
- Lampiran Rekap Kas
- Lampiran Tunggakan
- Lampiran Inventaris
- Lampiran Pinjaman/Simpanan jika ada

## Isi Dokumen PDF

### Halaman 1: Berita Acara

Isi:

- judul: Berita Acara Alih Tugas Pengurus
- nama komunitas/RT/RW
- tanggal dan tempat
- pengurus yang menyerahkan
- pengurus yang menerima
- pernyataan serah terima
- ringkasan saldo dan administrasi
- tanda tangan pihak yang menyerahkan
- tanda tangan pihak yang menerima
- tanda tangan saksi/ketua jika diperlukan

### Lampiran 1: Ringkasan Keuangan

Isi:

- saldo awal periode
- total pemasukan
- total pengeluaran
- saldo akhir per tanggal serah terima
- kas tunai
- rekening/bank/e-wallet jika tersedia
- catatan selisih kas jika ada

### Lampiran 2: Daftar Tunggakan

Isi:

- nama warga/KK
- bulan/periode tunggakan
- nominal tunggakan
- total tunggakan

### Lampiran 3: Inventaris

Isi:

- nama barang
- jumlah
- kondisi
- lokasi
- keterangan

### Lampiran 4: Pinjaman/Simpanan Aktif

Isi jika modul digunakan:

- daftar pinjaman aktif
- sisa pokok
- status pembayaran
- daftar simpanan aktif
- saldo simpanan

### Lampiran 5: Arsip dan Dokumen

Isi:

- daftar dokumen penting
- kategori arsip
- tanggal dokumen
- keterangan

## Data yang Dibutuhkan

Data dari modul yang sudah ada:

- transaksi/kas
- iuran/tunggakan
- warga/keluarga/KK
- inventaris
- kearsipan
- simpan pinjam
- arisan jika diperlukan
- setting komunitas
- data role/pengurus

Data tambahan khusus Alih Tugas:

- tanggal serah terima
- periode kepengurusan
- pengurus lama
- pengurus baru
- saksi
- catatan serah terima
- status draft/kunci
- tanggal dikunci
- pembuat dokumen

## Status Dokumen

Rekomendasi status:

```text
Draft
Dikunci
Dibatalkan
Revisi
```

Penjelasan:

- **Draft**: masih bisa dicek dan dilengkapi.
- **Dikunci**: snapshot resmi, siap export/cetak.
- **Dibatalkan**: dokumen tidak dipakai.
- **Revisi**: dokumen baru yang menggantikan versi sebelumnya.

## Role dan Akses

Rekomendasi akses:

- Admin: bisa membuat draft dan export.
- Bendahara/Ketua: bisa mengunci dokumen.
- Super Admin/Owner komunitas: bisa membuka kunci jika benar-benar diperlukan.
- Warga biasa: tidak bisa mengakses menu ini.

## Struktur Data Awal

Contoh tabel:

```sql
alih_tugas (
  id,
  community_id,
  handover_date,
  period_start,
  period_end,
  outgoing_officers,
  incoming_officers,
  witnesses,
  location,
  notes,
  snapshot,
  status,
  locked_at,
  locked_by,
  created_by,
  created_at,
  updated_at
)
```

Kolom `snapshot` bisa menyimpan JSON hasil rekap:

```json
{
  "cash": {
    "opening_balance": 0,
    "income": 0,
    "expense": 0,
    "closing_balance": 0
  },
  "arrears": {
    "total_amount": 0,
    "household_count": 0,
    "items": []
  },
  "inventory": {
    "total_items": 0,
    "items": []
  },
  "loans": {
    "active_count": 0,
    "remaining_amount": 0,
    "items": []
  },
  "savings": {
    "total_balance": 0,
    "items": []
  },
  "archives": {
    "items": []
  }
}
```

## MVP

Versi awal yang cukup berguna:

- menu Alih Tugas
- form tanggal, periode, pengurus lama, pengurus baru, saksi, catatan
- rekap saldo kas
- rekap tunggakan
- rekap inventaris
- export PDF berita acara
- status draft dan dikunci

## Versi Lanjutan

Pengembangan berikutnya:

- tanda tangan digital sederhana
- lampiran foto/barcode dokumen
- riwayat revisi
- compare sebelum/sesudah revisi
- template berita acara yang bisa disesuaikan
- arsip otomatis ke modul Kearsipan
- share PDF ke WhatsApp

## Catatan Implementasi

- Jangan membuat admin mengisi ulang angka yang sudah ada di sistem.
- Angka rekap harus ditarik dari modul asal.
- Jika angka salah, perbaikan dilakukan di modul asal sebelum snapshot dikunci.
- Setelah dikunci, snapshot harus tetap sama walaupun transaksi baru ditambahkan.
- Dokumen Alih Tugas sebaiknya otomatis tersimpan ke Kearsipan setelah dikunci.

## Checklist Eksekusi

- [ ] Tentukan posisi menu Alih Tugas
- [ ] Buat tabel penyimpanan dokumen/snapshot
- [ ] Buat fungsi pembentuk snapshot dari modul kas, tunggakan, inventaris, dan simpan pinjam
- [ ] Buat halaman daftar Alih Tugas
- [ ] Buat halaman form/draft Alih Tugas
- [ ] Buat preview rekap sebelum dikunci
- [ ] Buat aksi kunci snapshot
- [ ] Buat export PDF Berita Acara Alih Tugas
- [ ] Simpan PDF atau record dokumen ke Kearsipan
- [ ] Batasi akses berdasarkan role
