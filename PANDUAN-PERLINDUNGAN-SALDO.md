# Pengaman saldo untuk transaksi berikutnya

Target: seluruh dompet komunitas `mp5qe6rt1c1k`.

## Yang tetap dipertahankan

- Saldo setiap dompet saat pemasangan, termasuk saldo awal lama yang tidak mempunyai transaksi eksplisit.
- Seluruh transaksi lama: nominal, tanggal, keterangan, dan metadata tidak diubah.
- Aturan saldo buku pinjaman: pencairan pokok dan angsuran pokok tidak menambah/mengurangi kekayaan dompet.
- Tidak ada transaksi koreksi atau rekonstruksi saldo otomatis.

Script memeriksa saldo dan isi transaksi sebelum/sesudah instalasi di dalam satu transaksi SQL. Jika berbeda, instalasi dibatalkan seluruhnya. Batas tunggu lock 5 detik: bila database sedang sibuk, instalasi gagal tanpa perubahan; ulangi saat sepi.

## Urutan pemasangan

1. Ambil backup database melalui fasilitas Supabase yang biasa digunakan. Pilih waktu sepi dan hentikan sementara input/approval pada seluruh perangkat pengurus.
2. Di SQL Editor Supabase, jalankan seluruh `supabase-financial-balance-guard-10-install.sql`. Jangan menjalankan potongan terpisah.
3. Periksa hasil akhir: `saldo_tetap` sama dengan saldo sebelum pemasangan, `selisih` nol, status `AKTIF`. Tidak perlu menjalankan SQL koreksi saldo lama lagi.
4. Jalankan `supabase-financial-balance-guard-10-verify.sql` untuk pemeriksaan read-only. Semua dompet harus `OK`, tiga trigger aktif (`O`), dan RPC tersedia.
5. Build/deploy source aplikasi yang menyertai perubahan ini, lalu muat ulang aplikasi pengurus. Build belum dijalankan dalam pekerjaan ini.
6. Uji satu transaksi nyata yang memang perlu dicatat, sesuai otorisasi pengurus. Cek kenaikan/penurunan saldo tepat sekali dan refresh dari perangkat kedua. Jangan membuat transaksi fiktif di produksi untuk pengujian.

SQL dipasang sebelum deploy aplikasi. PWA lama tidak dapat menimpa saldo dengan nilai absolut lagi, tetapi tampilannya mungkin sementara belum konsisten sampai diperbarui. Setelah deploy, uji alur input manual, approval, pencairan arisan, transfer antar-dompet, dan penarikan pada lingkungan uji.

## Perilaku setelah aktif

- Insert transaksi memperbarui saldo sesuai efeknya; update hanya selisihnya; delete membalik efeknya. Semua dilakukan di transaksi database yang sama.
- Upsert ulang ID yang sama dengan data sama tidak menambah saldo dua kali. Dua transaksi berbeda ID tetap dianggap dua transaksi; ini bukan pendeteksi otomatis semua bentuk input ganda.
- Pengaturan/nama dompet disimpan tanpa mengirim saldo browser.
- Dompet baru mulai nol. Saldo awal harus melalui transaksi `SALDO_AWAL`; penyesuaian melalui menu penyesuaian yang mencatat transaksi.
- Perubahan `funds.saldo` langsung, termasuk SQL koreksi absolut lama, akan ditahan. Jangan menonaktifkan trigger untuk memaksa koreksi; gunakan transaksi penyesuaian yang dapat diaudit.
- Menu reset data tetap tindakan destruktif yang terpisah. Pengosongan baseline hanya boleh setelah seluruh transaksi, pinjaman, pembayaran, dan penarikan komunitas dikosongkan oleh alur reset tersebut; instalasi/refresh tidak memanggilnya.
- Impor backup/seed lama yang hanya menulis angka saldo tanpa transaksi tidak boleh dianggap sebagai cara mengisi saldo dompet terlindungi. Perlu prosedur impor khusus yang ditinjau sebelum digunakan.

## Cakupan pengujian

Semua tes memakai data sintetis; tidak menghubungi Supabase produksi.

```powershell
node scripts/test-financial-realtime.mjs
node scripts/test-financial-balance-guard-sql.mjs
```

Tes SQL memakai PostgreSQL lokal PGlite dari `scratch/balance-guard-test`. Jika dependensi tes belum tersedia:

```powershell
npm.cmd install --prefix scratch/balance-guard-test --no-save --package-lock=false @electric-sql/pglite
```

Tercakup: saldo/riwayat lama tidak berubah saat install dan reinstall, kiriman saldo usang, retry, koreksi, pindah dompet, hapus, pencairan arisan, aturan SP, metadata dompet, rollback, isolasi tenant, RPC asli 01/04/08/09, dan event realtime terbalik/duplikat.

Belum tercakup: uji dua koneksi PostgreSQL serentak, perangkat/PWA nyata, RLS dan trigger tambahan yang ada di produksi. Locking database digunakan, tetapi tes lokal satu sesi tidak membuktikan seluruh kondisi konkurensi produksi. Jika muncul deadlock, PostgreSQL membatalkan transaksi terkait, bukan menyimpan sebagian saldo; transaksi gagal perlu diperiksa sebelum dicoba ulang.

Tidak ada SQL yang dieksekusi pada produksi oleh perubahan source ini. Memasang SQL dan deploy adalah dua langkah terpisah.
