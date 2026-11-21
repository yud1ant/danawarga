# Plan Perbaikan Rekonsiliasi Saldo DANAWARGA

Tanggal catatan: 8 Juli 2026

Revisi terakhir: 22 Juli 2026

## Latar Belakang

Setelah aplikasi berjalan beberapa bulan, ditemukan selisih antara saldo real rekening/kas dengan saldo yang tampil di aplikasi. Gejalanya paling terlihat di laporan periode: beberapa dompet iuran menampilkan `Saldo Awal Periode` minus, padahal dompet tersebut tidak semestinya punya saldo awal minus.

Masalah ini bukan satu bug kecil, tetapi indikasi desain saldo yang perlu dirapikan agar transaksi ledger menjadi sumber kebenaran utama.

## Indikasi Masalah

### 1. Saldo awal

- Sebagian saldo awal lama kemungkinan pernah tersimpan langsung di `funds.saldo`.
- Versi sekarang sudah memiliki transaksi `SALDO_AWAL`, tetapi belum terlihat jelas di UI.
- Akibatnya, sulit membedakan:
  - saldo awal resmi dari transaksi `SALDO_AWAL`;
  - saldo bawaan lama yang hanya hidup di `funds.saldo`;
  - selisih karena saldo fund tertinggal.

### 2. Transaksi tidak selalu mengupdate saldo fund

- Ada indikasi transaksi sudah tercatat di tabel `transaksi`, tetapi `funds.saldo` tertinggal.
- Ini membuat laporan periode menghitung `Saldo Awal Periode` secara tidak wajar.
- Jika `funds.saldo` dipakai sebagai saldo akhir, laporan bisa salah walaupun transaksi ledger sudah benar.

### 3. PWA lama

- Device yang belum update bisa tetap menjalankan logic lama.
- PWA lama berpotensi submit/approve/sync dengan cara lama.
- Walaupun aplikasi baru sudah diperbaiki, data tetap bisa kotor jika client lama masih menulis ke database.

### 4. Format laporan

- Laporan saat ini mencampur:
  - saldo akhir dari `funds.saldo`;
  - mutasi dari `transaksi`.
- Kalau dua sumber ini berbeda, selisih dilempar menjadi `Saldo Awal Periode`.
- Transaksi `SALDO_AWAL` juga belum tampil jelas sebagai audit trail.

## Prinsip Perbaikan

1. Transaksi ledger harus menjadi sumber kebenaran utama.
2. `funds.saldo` sebaiknya hanya cache/ringkasan, bukan sumber kebenaran utama.
3. Saldo awal harus tercatat sebagai transaksi khusus, bukan input tersembunyi di settings.
4. PWA lama tidak boleh bisa merusak saldo final.
5. Data lama harus diaudit dulu sebelum dilakukan update massal.
6. Selisih saldo tidak boleh diperbaiki dengan mengubah `funds.saldo` tanpa transaksi ledger pasangan.

## Rencana Perbaikan Bertahap

### Tahap 1 — Perbaiki tampilan laporan

Tujuan: laporan tidak lagi menciptakan kesan saldo awal minus dari selisih tersembunyi.

Rencana:

- Tampilkan saldo awal secara jelas.
- Pisahkan komponen laporan:
  - Saldo Awal;
  - Pemasukan;
  - Pengeluaran;
  - Saldo Akhir Ledger.
- Hindari menghitung saldo awal dari selisih antara `funds.saldo` dan transaksi periode.
- Untuk dompet iuran, gunakan ledger transaksi sebagai dasar saldo laporan.

### Tahap 2 — Jadikan ledger sebagai dasar saldo

Tujuan: dashboard/laporan tidak bergantung penuh pada `funds.saldo`.

Rencana:

- Hitung saldo dompet dari transaksi ledger.
- Perlakukan `funds.saldo` sebagai cache.
- Setelah ledger awal selesai direkonsiliasi, hitung ulang seluruh `funds.saldo` dari ledger.
- Frontend tidak boleh lagi mengubah `funds.saldo` secara langsung.
- Semua transaksi keuangan baru harus dikirim satu kali melalui Supabase RPC dengan idempotency key.
- Supabase RPC harus menyimpan ledger dan perubahan status bisnis dalam satu database transaction agar seluruh proses berhasil atau seluruhnya dibatalkan.
- Dashboard dan laporan membaca saldo hasil ledger. Jika `funds.saldo` tetap disimpan sebagai cache, hanya database yang boleh memperbaruinya.
- Pisahkan transaksi yang tidak mengubah saldo tercatat:
  - angsuran pinjaman;
  - pencairan pinjaman, karena menjadi piutang.

### Tahap 3 — Tambahkan Saldo Awal dan Penyesuaian Saldo di transaksi admin

Tujuan: saldo awal dan koreksi rekonsiliasi punya audit trail yang jelas serta dapat dialokasikan ke setiap dompet dana.

Rencana:

- Disable lalu hilangkan input saldo awal dari Settings karena alur tersebut tidak terlihat dalam detail transaksi normal.
- Jangan menghapus record `SALDO_AWAL` lama yang sudah tersimpan di tabel transaksi.
- Tambahkan dua tindakan terpusat di menu Admin > Transaksi > Dana Masuk:
  - `Saldo Awal`;
  - `Penyesuaian Saldo`.
- Dua tindakan tersebut bukan menu terpisah yang digandakan di setiap jenis iuran. Form harus otomatis menampilkan seluruh jenis iuran dan dompet dana aktif agar admin dapat memilih tujuan dana.
- Jika diperlukan, `Penyesuaian Saldo` dapat mengalokasikan satu total selisih ke beberapa jenis iuran/dompet. Total alokasi harus sama dengan total selisih.

Aturan `Saldo Awal`:

- Dipakai untuk dana yang memang sudah ada sebelum komunitas mulai menggunakan aplikasi.
- Setiap dompet hanya boleh memiliki satu transaksi `SALDO_AWAL` aktif.
- Saldo awal boleh diberi tanggal mundur untuk migrasi data lama.
- Transaksi saldo awal tercatat sebagai:
  - `jenis_txn = SALDO_AWAL`;
  - `jenis = MASUK`;
  - `dana = fund_id`;
  - `jumlah = nominal`.
- Tampilkan transaksi `SALDO_AWAL` di riwayat dan detail transaksi admin.
- Jika saldo awal lama perlu dikoreksi setelah transaksi lain berjalan, jangan menimpa record lama. Gunakan reversal atau `Penyesuaian Saldo`.

Aturan `Penyesuaian Saldo`:

- Dipakai hanya untuk selisih real yang masih tersisa setelah ledger, pinjaman, uang tunai, dan rekening selesai diperiksa.
- Bukan pengganti transaksi normal yang hilang. Jika transaksi asal dapat diketahui, catat transaksi asal tersebut.
- Admin memilih arah `Dana Masuk` atau `Dana Keluar`, dompet tujuan, tanggal cut-off, nominal, dan alasan.
- Bukti atau referensi rekonsiliasi dapat dilampirkan.
- Transaksi penyesuaian tercatat sebagai:
  - `jenis_txn = PENYESUAIAN_REKONSILIASI`;
  - `jenis = MASUK` atau `KELUAR`;
  - `dana = fund_id`;
  - `jumlah = nominal`;
  - alasan, pembuat, dan waktu pencatatan wajib disimpan.
- Tampilkan penyesuaian di riwayat dan detail transaksi admin.
- Penyesuaian tidak boleh dihapus langsung. Koreksi dilakukan menggunakan reversal yang mereferensikan transaksi asal.

### Tahap 4 — Tambah guard untuk PWA lama

Tujuan: data tetap aman walaupun ada client lama.

Rencana:

- Di aplikasi baru, semua tampilan saldo memakai ledger.
- Arahkan seluruh pencatatan transaksi finansial melalui Supabase RPC dengan idempotency key.
- Tolak direct insert/update/delete transaksi finansial dari frontend melalui kebijakan database setelah cut-over.
- Jadikan ledger append-only; koreksi transaksi menggunakan reversal.
- Tambah rekonsiliasi otomatis setelah perubahan transaksi yang sah.
- Gunakan SQL view atau function Supabase untuk menghitung saldo dari ledger. `funds.saldo` hanya boleh menjadi cache yang dikelola database.
- Tambah mekanisme update prompt PWA agar user terdorong memakai versi terbaru.
- Update prompt hanya lapisan UX; keamanan final tetap ditegakkan oleh database agar client lama gagal secara aman.

### Tahap 5 — Audit dan koreksi data lama

Tujuan: data lama dibersihkan tanpa menambah saldo awal dobel.

Rencana:

- Jangan langsung tambah saldo awal baru.
- Audit total ledger vs saldo rekening real.
- Karena rekening hanya satu, rekonsiliasi dilakukan secara total terlebih dahulu, bukan per dompet.
- Bedakan `Saldo Buku Dana`, `Kas/Rekening Real`, dan `Piutang Pinjaman` sebelum menentukan selisih.
- Selisih antara `funds.saldo` dan ledger yang transaksinya sudah ada harus diperbaiki dengan membangun ulang cache, bukan dengan transaksi saldo awal atau penyesuaian baru.
- Setelah ledger dan kondisi real sudah benar, baru sinkronkan `funds.saldo` ke ledger.
- Jika masih ada selisih real yang sumbernya tidak dapat direkonstruksi, catat melalui `PENYESUAIAN_REKONSILIASI` dengan alasan dan tanggal cut-off.
- Jika ledger tidak cocok dengan rekening real, cari penyebab:
  - transaksi hilang;
  - transaksi dobel;
  - saldo awal dobel;
  - pengeluaran salah klasifikasi;
  - pencairan pinjaman/angsuran yang salah masuk hitungan saldo.

### Urutan Cut-Over

1. Backup seluruh data Supabase.
2. Tentukan waktu cut-off dan hentikan transaksi finansial sementara.
3. Audit saldo ledger, `funds.saldo`, rekening/tunai real, dan piutang.
4. Perbaiki cache yang tertinggal dari transaksi yang sudah ada tanpa membuat ledger baru.
5. Gunakan `Saldo Awal` hanya untuk dana historis yang memang belum pernah tercatat.
6. Gunakan `Penyesuaian Saldo` hanya untuk selisih real tersisa yang sudah diverifikasi.
7. Hitung ulang seluruh `funds.saldo` dari ledger.
8. Aktifkan dashboard dan laporan berbasis ledger.
9. Aktifkan Supabase RPC dan idempotency key untuk seluruh transaksi finansial.
10. Cabut akses direct write client lama dan buka kembali transaksi pengguna.

## Catatan Investigasi Teknis

- `SALDO_AWAL` sudah ada di store sebagai transaksi khusus.
- Penginputan `SALDO_AWAL` saat ini masih melalui Settings dan belum tampil jelas sebagai transaksi normal yang dapat diaudit.
- Laporan saat ini mengecualikan `SALDO_AWAL` dari daftar mutasi periode.
- Rekonsiliasi ledger di utilitas utama saat ini lebih eksplisit untuk `SP`, sementara dompet iuran masih berisiko bergantung pada `funds.saldo`.
- Ini perlu dibereskan hati-hati agar tidak mengubah makna piutang pinjaman dan kapasitas pinjam.

## Status

Belum dieksekusi penuh. Sebagian mekanisme `SALDO_AWAL` dan rekonsiliasi khusus dana `SP` sudah ada, tetapi alur admin, laporan berbasis ledger untuk seluruh dana, penyesuaian rekonsiliasi, dan Supabase RPC permanen belum selesai.
