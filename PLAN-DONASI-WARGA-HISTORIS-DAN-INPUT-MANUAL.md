# Plan Donasi Warga Historis dan Input Manual

Status: BELUM DIEKSEKUSI

Tanggal catatan: 9 September 2026

## Tujuan

Menampilkan riwayat donasi warga pada akun warga tanpa mengubah saldo dana yang sudah berjalan atau sudah dipakai. Untuk donasi baru, sistem harus otomatis menghubungkan transaksi donasi ke akun warga dan menyimpan metode pembayaran secara terstruktur.

## Kondisi Saat Ini

- Donasi yang dibuat warga dari menu Donasi Warga akan menjadi laporan transfer dan, setelah disetujui, dicatat sebagai transaksi masuk ke dompet `DONASI`.
- Sejumlah donasi cash lama dicatat admin sebagai transaksi `LAIN_LAIN` ke dompet `LL` atau Dana Lain-Lain.
- Transaksi cash lama biasanya sudah memiliki `warga_id` atau Pihak Terkait serta nama donatur dalam keterangan.
- Namun transaksi lama belum memiliki kategori donasi dan metode pembayaran yang dapat dibaca secara konsisten oleh aplikasi.
- Kartu akun warga saat ini hanya menampilkan kontribusi iuran. Belum ada kartu Donasi Saya.

Preview awal tenant `mp5qe6rt1c1k` menemukan 9 kandidat:

| Sumber Kandidat | Jumlah Transaksi | Total Nominal |
| --- | ---: | ---: |
| Dompet Donasi | 3 | Rp560.000 |
| Lain-Lain berdasarkan keterangan | 6 | Rp2.350.000 |
| Total | 9 | Rp2.910.000 |

Hasil tersebut hanya kandidat. Nominal, warga, tanggal, dan metode harus dicocokkan dulu dengan catatan bendahara sebelum ada perubahan data.

## Prinsip Pengamanan

1. Tidak membuat transaksi dana masuk baru untuk donasi lama.
2. Tidak mengubah `jumlah`, `tanggal`, `jenis`, `dana`, atau `funds.saldo` pada transaksi historis.
3. Penandaan donasi lama hanya bersifat klasifikasi atau metadata untuk kebutuhan histori warga.
4. Transaksi Lain-Lain tidak boleh otomatis dianggap donasi hanya berdasarkan pencarian kata. Admin harus menyetujui kandidatnya.
5. Jika metode pembayaran lama tidak dapat dipastikan, simpan sebagai `BELUM_DIKETAHUI`; jangan menebak Cash atau Transfer.
6. Donasi sukarela tidak digabungkan dengan total iuran wajib atau status lunas iuran.
7. Donasi dari laporan warga baru masuk total Donasi Saya setelah approval berhasil, bukan saat masih menunggu verifikasi.

## Rencana Bertahap

### Tahap 0 - Verifikasi Kandidat Historis

Status: SEDANG MENUNGGU PENGECEKAN CATATAN BENDAHARA.

1. Jalankan `supabase-preview-donation-history-candidates.sql` untuk tenant `mp5qe6rt1c1k`.
2. Cocokkan setiap kandidat dengan catatan bendahara:
   - nama warga;
   - nominal;
   - tanggal;
   - tujuan donasi;
   - metode Cash, Transfer, atau belum diketahui.
3. Susun daftar `transaction_id` yang disetujui dan daftar kandidat yang harus dikecualikan.
4. Jangan menjalankan SQL update sebelum daftar tersebut disetujui.

Artefak yang sudah tersedia:

- `supabase-preview-donation-history-candidates.sql`: daftar per transaksi.
- `supabase-preview-donation-history-summary.sql`: total per sumber kandidat.

### Tahap 1 - Penandaan Donasi Historis

Status: BELUM DIMULAI.

1. Audit kolom yang tersedia di tabel `transaksi`, khususnya apakah metadata JSON sudah tersedia di tenant produksi.
2. Buat SQL update yang eksplisit berdasarkan daftar `transaction_id` terverifikasi, bukan berdasarkan pencarian kata massal.
3. Tambahkan klasifikasi setara dengan contoh berikut pada transaksi yang sudah ada:

```json
{
  "kontribusi": {
    "jenis": "DONASI",
    "metode": "CASH",
    "status": "HISTORIS",
    "ditandai_pada": "2026-09-09"
  }
}
```

4. Jika metadata belum dapat digunakan, siapkan kolom/kumpulan data pendamping yang tidak memiliki dampak saldo dan tetap mengacu ke `transaction_id` asli.
5. SQL harus mengembalikan preview sebelum dan hasil setelah update, termasuk cek bahwa nominal transaksi dan saldo fund tidak berubah.

Hasil yang diharapkan:

- Transaksi lama tetap satu transaksi yang sama.
- Riwayat donasi dapat dibaca berdasarkan `warga_id` dan klasifikasi donasi.
- Tidak ada pemasukan baru pada laporan dan tidak ada saldo dana yang meningkat.

### Tahap 2 - Tampilan Donasi Saya di Akun Warga

Status: BELUM DIMULAI.

Tambahkan kartu full-width pada halaman Iuran Warga, setelah kartu-kartu iuran:

```text
DONASI SAYA
Rp500.000
1 kali kontribusi - 11 Agu 2026
```

Aturan tampilan:

- Hanya tampil jika warga memiliki donasi yang sudah tercatat atau telah disetujui.
- Total donasi tidak digabung ke total iuran wajib pada panel kontribusi hijau.
- Ketuk kartu membuka riwayat donasi: nominal, tanggal, keterangan, metode, dan petugas pencatat.
- Donasi historis dengan metode belum diketahui tetap tampil, dengan label `Metode belum dicatat`.
- Laporan donasi warga yang masih pending dapat ditampilkan terpisah sebagai `Menunggu verifikasi`, tetapi tidak masuk total.

### Tahap 3 - Donasi Baru dari Menu Warga

Status: BELUM DIMULAI.

Saat admin menyetujui laporan dari menu Donasi Warga:

1. Buat transaksi dana masuk seperti alur yang sudah ada.
2. Pastikan transaksi selalu memiliki:
   - `warga_id` donatur;
   - klasifikasi `DONASI`;
   - metode `TRANSFER` atau `QRIS`;
   - bukti pembayaran;
   - referensi laporan bila struktur database mendukungnya.
3. Kartu Donasi Saya warga langsung diperbarui setelah approval berhasil.
4. Pencegahan duplikasi mengikuti mekanisme approval/idempotensi transaksi yang sudah ada.

### Tahap 4 - Input Manual Admin atau Bendahara

Status: BELUM DIMULAI.

Tambahkan subkategori pada form Dana Masuk Lain-Lain:

```text
Subkategori
- Umum / Lain-Lain
- Donasi / Sumbangan
```

Jika subkategori Donasi / Sumbangan dipilih:

1. Pihak Terkait atau warga wajib dipilih apabila donaturnya warga terdaftar.
2. Metode pembayaran wajib dipilih: `Cash` atau `Transfer`.
3. Bukti pembayaran wajib untuk metode Transfer; bukti Cash bersifat opsional.
4. Klasifikasi donasi disimpan terstruktur pada transaksi.
5. Transaksi langsung muncul di Donasi Saya milik warga terkait.
6. Dompet tetap dapat dipilih bendahara, misalnya Dana Donasi Warga atau Dana Lain-Lain. Kategori donasi, bukan nama dompet, menjadi dasar histori warga.

Jika donaturnya bukan warga terdaftar:

- Admin dapat memilih Donatur Umum tanpa `warga_id`.
- Transaksi tetap masuk laporan donasi, tetapi tidak muncul pada akun warga.

## Hubungan dengan Posisi Kas

Metode Cash/Transfer yang disimpan pada donasi baru akan menjadi fondasi fitur Posisi Kas di masa depan:

- Transfer/QRIS menambah perkiraan rekening.
- Cash menambah kas yang dipegang bendahara.

Fitur Posisi Kas, Tarik Cash dari Rekening, dan Setor Cash ke Rekening berada di luar scope plan ini. Plan donasi hanya menyimpan metode transaksi dengan benar agar data baru siap dipakai kelak.

## Pengujian dan Kriteria Selesai

1. Penandaan satu donasi lama tidak mengubah `jumlah`, `dana`, `jenis`, tanggal, atau saldo fund.
2. Donasi lama yang sudah ditandai muncul hanya pada akun warga yang sesuai.
3. Total iuran dan status lunas iuran tidak berubah setelah fitur Donasi Saya ditambahkan.
4. Donasi melalui menu warga baru muncul di kartu setelah approval, tidak sebelum approval.
5. Input manual Donasi Cash dan Transfer keduanya tersimpan dengan metode yang benar.
6. Donasi manual tanpa warga tidak dapat salah muncul di akun warga lain.
7. Riwayat transaksi, laporan dana, dan approval yang sudah ada tetap berjalan.
8. Jalankan lint, tes finansial terkait, serta build sebelum deploy.

## Di Luar Scope

- Mengubah saldo fund historis.
- Mengubah transaksi lama menjadi transaksi baru.
- Menebak metode pembayaran historis.
- Menggabungkan donasi ke iuran wajib.
- Membangun rekonsiliasi rekening/cash penuh pada tahap ini.
