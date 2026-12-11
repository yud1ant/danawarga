# Analisa: pengaman dari HP yang memakai data lama (11 Des 2026)

Lanjutan dari `ANALISIS-PINJAMAN-TERTIMPA-2026-12-11.md`.

## 1. Masalah

Aplikasi menyimpan data di HP dan menampilkannya lebih dulu. Selain itu, aplikasi yang lama di background bisa kehilangan sambungan realtime tanpa ketahuan. Sebagian aksi lalu mengirim **seluruh daftar** dari HP ke server, sehingga data server tertimpa versi lama.

PWA tidak memaksa update. Banner "Perbarui" hanya muncul, dan versi lama tetap jalan sampai tombolnya ditekan. Jadi perbaikan di kode aplikasi **tidak menjangkau HP yang belum update**. Satu-satunya pengaman yang berlaku untuk semua versi adalah pengaman di database.

## 2. Jalur yang mengubah pinjaman & penarikan (hasil pemetaan)

| Data | Jalur | Arah perubahan sah |
|---|---|---|
| Pinjaman | RPC 09 (laporan transfer), RPC 17 (Multi Payment) | sisa turun, AKTIF/TERLAMBAT → LUNAS, admin_fee_lunas → true |
| Pinjaman | RPC pencairan (SQL 11) | DISETUJUI → AKTIF |
| Pinjaman | HP: ajukan/edit/setujui/tolak | hanya selama belum cair (PENDING/MENUNGGU_BENDAHARA/DISETUJUI) |
| Pinjaman | HP: angsuran jalur lama (`addPayment`) | sisa turun |
| Penarikan | HP: ajukan, setujui (DISETUJUI), tolak | PENDING → DISETUJUI/DITOLAK |
| Penarikan | HP: cairkan biasa | DISETUJUI → APPROVED **+ HP mencatat transaksi PENARIKAN** |
| Penarikan | RPC 15 (cairkan dengan talangan) | DISETUJUI → APPROVED |

Hasil pengecekan:
- Tidak ada fitur sah yang **menaikkan sisa**, mengubah **LUNAS → AKTIF**, atau mengubah pokok/proporsi pinjaman yang sudah cair. Hapus transaksi angsuran pun tidak mengembalikan sisa.
- Pengajuan pinjaman/penarikan yang ditolak tidak pernah dibuka lagi; ajukan ulang membuat baris baru.
- Pengaman lama `guard_disbursed_loan_status` (SQL 11) hanya mencegah pinjaman yang sudah cair kembali ke status pengajuan. **LUNAS → AKTIF dan kenaikan sisa tidak dicegah.** Inilah yang terjadi 11 Des.

**Risiko baru yang ditemukan: penarikan dobel.** Pencairan penarikan biasa dikerjakan di HP. Kalau HP dengan data lama mengembalikan status APPROVED ke DISETUJUI, tombol "Cairkan" muncul lagi. Kalau ditekan, transaksi PENARIKAN tercatat dua kali dan uang keluar dua kali.

## 3. Rancangan SQL 19 (`supabase-pengaman-status-19-install.sql`)

Trigger `BEFORE UPDATE`, berlaku untuk semua komunitas. Gayanya sama dengan pengaman SQL 11: perubahan terlarang **diabaikan diam-diam** (nilai lama dipertahankan), tidak memunculkan error. Dengan begitu, HP versi lama yang mengirim banyak baris sekaligus tidak gagal total; hanya bagian berbahaya yang dibuang.

Pinjaman yang sudah cair (status lama AKTIF/TERLAMBAT/LUNAS):
- `sisa` tidak boleh naik.
- LUNAS tidak boleh kembali ke AKTIF/TERLAMBAT.
- `admin_fee_lunas` tidak boleh kembali dari true ke false.
- `jumlah` (pokok) dan `proporsi` (sumber dana) tidak boleh berubah.

Pinjaman DITOLAK: status tetap DITOLAK.

Penarikan:
- APPROVED (sudah cair) bersifat final. Status, jumlah, alokasi, warga, jenis simpanan, tanggal cair, dan bukti tetap.
- DITOLAK bersifat final.

Koreksi resmi oleh bos tetap bisa dilakukan lewat SQL dengan `SET LOCAL danawarga.koreksi_status = 'on'` di dalam transaksi.

Dampak ke saldo: tidak ada. Trigger tidak menyentuh tabel transaksi, dompet, maupun saldo, dan tidak mengubah data yang sudah ada. Pengaman hanya berlaku untuk perubahan berikutnya.

## 4. Perubahan aplikasi pendamping

1. Penarikan diubah seperti pinjaman: HP hanya mengirim penarikan yang berubah. Perubahan status hanya berlaku kalau status di server masih sama.
2. Pencairan penarikan biasa mengecek status di server dulu (harus DISETUJUI) dan mengunci status ke APPROVED **sebelum** transaksi PENARIKAN dicatat. Kalau gagal, tidak ada uang yang dicatat keluar.
3. Tombol aksi uang dikunci sampai data terbaru dari server selesai dimuat, setelah aplikasi dibuka atau kembali dari background.
4. Mode update wajib: server menyimpan versi minimal. HP yang versinya lebih lama menampilkan layar "Perbarui dulu". Ini hanya berlaku untuk HP yang sudah memasang versi yang punya fitur ini; HP versi lama dilindungi oleh SQL 19.

## 5. Temuan tambahan saat mengerjakan

- **Penyebab data basi di HP admin**: saat aplikasi kembali dari background lebih dari 1 menit, yang dimuat ulang hanya saldo dan transaksi. **Data pinjaman dan penarikan tidak ikut dimuat ulang**; perubahan hanya masuk lewat realtime, yang sering diputus HP saat di background. Ini cocok dengan kejadian 16.28. Sudah diperbaiki: saat kembali dari background atau saat sinyal kembali, pinjaman, pembayaran, penarikan, dan laporan transfer ikut dimuat ulang.
- Kolom `alasan_tolak` dan `tanggal_ditolak` pinjaman ada di database tetapi tidak pernah ikut dikirim. Sekarang ikut dikirim.
- Dua tes lama (`test-loan-disbursement-sql`, `test-financial-balance-guard-sql`) rusak karena mengimpor PGlite dari folder `scratch/` yang sudah tidak ada. Impornya diperbaiki dan keduanya kembali lulus.

## 6. Yang dikerjakan (11 Des, belum commit/build)

| Bagian | Berkas |
|---|---|
| SQL 19: pengaman status pinjaman & penarikan + tabel versi minimal | `supabase-pengaman-status-19-install.sql` |
| Penarikan hanya kirim yang berubah; cair mengunci status di server dulu | `src/lib/loanSyncDiff.js`, `src/lib/supabaseSync.js`, `src/store/appStore.js` |
| Penanda data segar (`loanDataFreshAt`, 15 menit) + kunci 10 aksi pinjaman/penarikan | `src/store/appStore.js` |
| Muat ulang data pinjaman saat kembali dari background / sinyal kembali | `src/store/appStore.js` |
| Mode update wajib | `src/components/ForceUpdateGate.jsx`, `src/lib/appVersion.js`, `src/App.jsx`, `vite.config.js` (nomor build + `dist/version.json`) |

Tes:
- `test-pengaman-status-sql` (18 cek).
- `test-loan-sync-diff` (32 cek).
- RPC 11, 15, dan 17 tetap lulus dengan SQL 19 terpasang.
- Semua 40 skrip tes lulus.
- Lint bersih, build berhasil.

Belum diuji di HP sungguhan. Aksi pinjaman/penarikan juga tidak dicoba di aplikasi, supaya tidak menulis ke data live.

## 7. Cara pakai update wajib (setelah SQL 19 jalan)

1. Build lalu deploy seperti biasa. Nomor build ada di `dist/version.json`, misalnya `{"build":"20261211133642845"}`.
2. Setelah deploy, kalau ingin memaksa semua HP pindah ke versi ini, jalankan:
   `UPDATE public.app_min_version SET min_build = '20261211133642845', updated_at = now() WHERE id = 1;`
3. Untuk mematikan paksaan: `UPDATE public.app_min_version SET min_build = '' WHERE id = 1;`

HP yang masih memakai versi sebelum fitur ini tidak bisa dipaksa. HP itu tetap dilindungi SQL 19.
