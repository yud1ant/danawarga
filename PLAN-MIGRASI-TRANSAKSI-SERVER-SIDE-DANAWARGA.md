# Plan Migrasi Transaksi ke Server-Side

## 1. Tujuan

Menghilangkan ketergantungan aplikasi pada pemuatan seluruh ledger transaksi tenant saat startup, tanpa mengubah hasil perhitungan keuangan, alur approval, UX, atau data transaksi yang sudah ada.

Migrasi dilakukan bertahap. Sistem lama tetap menjadi jalur aktif sampai hasil jalur baru terbukti identik.

## Status Ringkas

Terakhir diperbarui: **23 Juli 2026**.

| Tahap | Status | Keterangan |
|---|---|---|
| Audit pemakaian `txns` | SELESAI | Seluruh pemakaian utama sudah dipetakan per modul dan tingkat risiko. |
| Perbaikan batas 1.000 baris | SELESAI | Loader memakai pagination internal dan telah membaca 1.004 transaksi secara lengkap. |
| Baseline keuangan awal | SELESAI | Baseline tenant `mp5qe6rt1c1k` sudah disimpan. |
| RPC snapshot read-only | SELESAI | SQL sudah dipasang di Supabase dan tidak melakukan write. |
| Pembandingan manual RPC vs frontend | SELESAI | Hasil awal `matches: true` dan `differences: []`. |
| Pembanding background | SEDANG OBSERVASI | Aktif melalui feature flag; belum mengubah angka UI. |
| Pengujian transaksi nyata | MENUNGGU | Perlu dilakukan bertahap selama penggunaan normal beberapa hari. |
| Cutover saldo ke RPC | BELUM DIMULAI | Dilarang dilakukan sebelum observasi dinyatakan lulus. |
| Pagination riwayat server-side | BELUM DIMULAI | Pagination UI saat ini masih memakai seluruh transaksi yang sudah dimuat. |
| Query iuran/tunggakan server-side | BELUM DIMULAI | Logic lama masih aktif. |
| Migrasi simpanan, pinjaman, dan arisan | BELUM DIMULAI | Logic lama masih aktif. |
| Laporan server-side | BELUM DIMULAI | Logic lama masih aktif. |
| Menghentikan full ledger saat startup | BELUM DIMULAI | Full ledger tetap dimuat untuk menjaga kompatibilitas. |

Tidak ada tahap yang sudah mengubah UI/UX atau menjadikan RPC snapshot sebagai sumber angka aplikasi.

## 2. Kondisi Saat Ini

- Supabase membatasi satu respons maksimal 1.000 baris.
- Loader sudah diperbaiki dengan pagination internal sehingga seluruh transaksi tetap terbaca dan saldo tidak terpotong.
- Perbaikan tersebut menjaga kebenaran data, tetapi browser masih mengunduh seluruh ledger tenant.
- Riwayat transaksi memang sudah menampilkan pagination di UI, tetapi pagination tersebut dilakukan setelah seluruh transaksi dimuat ke browser.
- Array global `txns` saat ini bukan hanya dipakai untuk riwayat. Array ini juga menjadi input banyak perhitungan dan validasi bisnis.

Artinya, loader sekarang aman untuk ketepatan saldo dalam jangka pendek, tetapi belum ideal untuk pertumbuhan data jangka panjang.

## 3. Prinsip Pengamanan

1. Ledger transaksi tetap menjadi sumber kebenaran.
2. Tidak menghapus, memindahkan, atau menulis ulang transaksi lama.
3. Tidak mengubah RPC write/approval yang sudah berjalan.
4. Tidak langsung mengganti `computeFin()` atau tampilan saldo.
5. Setiap query/RPC baru mula-mula hanya bersifat read-only.
6. Jalur baru dijalankan dalam mode pembanding terhadap hasil lama.
7. Cutover dilakukan per fungsi, bukan sekaligus untuk seluruh aplikasi.
8. Setiap tahap memiliki feature flag dan jalur kembali ke mekanisme lama.
9. Selisih sekecil apa pun harus dianggap gagal sampai penyebabnya diketahui.
10. Kegagalan mengambil data tidak boleh diam-diam dianggap sebagai data kosong atau saldo nol.

## 4. Hasil Audit Pemakaian `txns`

### A. Ringkasan saldo dan dashboard

Pemakai utama:

- `src/utils.js` melalui `deriveSpFundSaldo()`, `filterFinanceFunds()`, dan `computeFin()`.
- `src/store/appStore.js` melalui `getFin()` dan rekonsiliasi saldo fund.
- `src/pages/Dashboard.jsx`.
- `src/pages/LaporanPage.jsx`.
- `src/pages/LaporanRTPage.jsx`.
- `src/pages/SettingsPage.jsx`.
- Beberapa modal transaksi melalui `store.getFin()`.

Kebutuhan sebenarnya:

- Saldo per fund.
- Total kas dan kas efektif.
- Piutang total dan piutang per fund.
- Cadangan serta kapasitas pinjaman.
- Reservasi simpanan jangka pendek.
- Daftar fund yang benar-benar aktif/relevan.

Risiko migrasi: **sangat tinggi**, karena memengaruhi angka utama aplikasi.

### B. Riwayat transaksi

Pemakai utama:

- `src/pages/TransaksiPage.jsx`.
- Modal rincian transaksi.

Kebutuhan sebenarnya:

- Daftar transaksi terbaru berdasarkan filter dan halaman.
- Jumlah total hasil filter.
- Satu transaksi lengkap untuk rincian.

Risiko migrasi: **sedang**. Cocok untuk pagination server-side, tetapi validasi approval yang berada di halaman yang sama harus dipisahkan lebih dahulu.

### C. Iuran dan tunggakan

Pemakai utama:

- `src/components/IuranForm.jsx`.
- `src/pages/IuranWargaPage.jsx`.
- `src/pages/TunggakanPage.jsx`.
- Modal riwayat iuran warga.
- `src/pages/LaporanPage.jsx`.

Kebutuhan sebenarnya:

- Status lunas per warga, jenis iuran, dan bulan.
- Pencegahan pembayaran ganda.
- Rekap tunggakan berdasarkan periode.

Risiko migrasi: **sangat tinggi**, karena menyangkut validasi pembayaran dan approval.

### D. Approval transfer dan Dawis

Pemakai utama:

- `src/pages/TransaksiPage.jsx`.
- `src/pages/TransferPaymentPage.jsx`.
- `src/components/layout/AppLayout.jsx`.

Kebutuhan sebenarnya:

- Apakah laporan transfer sudah pernah menghasilkan transaksi.
- Apakah item iuran tertentu sudah lunas.
- Deteksi idempotensi berdasarkan `source_report_id`, metadata, dan marker lama.

Risiko migrasi: **sangat tinggi**. Pengecekan ini tidak boleh bergantung pada transaksi yang kebetulan sedang dimuat di browser. Validasi final tetap harus dilakukan di RPC/database transaction.

### E. Simpanan dan penarikan

Pemakai utama:

- `src/pages/SimpananPage.jsx`.
- `src/components/TarikSimpananForm.jsx`.
- `src/pages/PinjamanPage.jsx`.

Kebutuhan sebenarnya:

- Saldo simpanan per warga dan jenis simpanan.
- Riwayat simpanan/penarikan per warga.
- Dana yang boleh ditarik.

Risiko migrasi: **tinggi**, karena angka menjadi dasar persetujuan penarikan.

### F. Pinjaman

Pemakai utama:

- `src/pages/PinjamanPage.jsx`.
- `src/components/PinjamanDetail.jsx`.
- `src/pages/TransferPaymentPage.jsx`.

Kebutuhan sebenarnya:

- Keberadaan simpanan warga.
- Status pembayaran jasa admin.
- Ringkasan saldo dan kapasitas pinjaman.

Risiko migrasi: **tinggi**.

### G. Arisan

Pemakai utama:

- `src/pages/ArisanPage.jsx`.

Kebutuhan sebenarnya:

- Pembayaran per anggota/slot/periode.
- Transaksi pencairan pemenang.
- Jumlah transaksi dan saldo per dana arisan.

Risiko migrasi: **tinggi** karena perhitungan tersebar pada beberapa tampilan dan modal.

### H. Laporan dan backup

Pemakai utama:

- `src/pages/LaporanPage.jsx`.
- `src/pages/LaporanRTPage.jsx`.
- `src/pages/BackupPage.jsx`.
- Proses export/restore di `src/store/appStore.js`.

Kebutuhan sebenarnya:

- Laporan: agregasi berdasarkan periode, fund, warga, dan jenis transaksi.
- Backup: seluruh data, tetapi hanya saat pengguna secara eksplisit meminta export.

Risiko migrasi laporan: **sangat tinggi**. Risiko migrasi backup: **sedang**, karena full fetch masih wajar dilakukan khusus saat export dan tidak perlu terjadi pada startup.

## 5. Target Arsitektur

### Saat startup

Aplikasi hanya memuat:

- Data master yang dibutuhkan navigasi dan formulir.
- Ringkasan keuangan tenant dari query/RPC read-only.
- Data pending yang membutuhkan tindakan admin.
- Transaksi terbaru dalam jumlah kecil bila memang dibutuhkan layar awal.

### Saat halaman dibuka

- Riwayat transaksi meminta satu halaman data dari server.
- Tunggakan meminta status/rekap iuran untuk periode yang dipilih.
- Simpanan meminta ringkasan atau riwayat warga yang sedang dilihat.
- Arisan meminta transaksi untuk arisan/periode yang sedang dibuka.
- Laporan meminta agregasi server berdasarkan periode dan filter.

### Saat backup diminta

Seluruh transaksi boleh diambil dengan pagination khusus export. Proses ini terpisah dari startup normal.

## 6. Tahapan Eksekusi

### Tahap 0 - Baseline dan kontrak hasil

Status: **SELESAI untuk baseline awal; perluasan skenario dan tenant dilakukan selama observasi**.

Artefak baseline:

- `audit-baselines/financial-baseline-mp5qe6rt1c1k.json`
- Skrip pengambilan ulang: `npm run audit:financial-baseline -- mp5qe6rt1c1k`

Baseline ini merupakan snapshot pada waktu pengambilan. Setelah ada transaksi baru, baseline tidak diperbarui otomatis agar tetap dapat menjadi bukti pembanding historis.

Pekerjaan:

- [x] Catat output `computeFin()` tenant uji sebagai baseline.
- [x] Catat saldo per fund, kas efektif, piutang, cadangan, kapasitas pinjaman, dan reservasi simpanan jangka pendek.
- [x] Tambahkan pemeriksaan bahwa jumlah transaksi hasil full pagination sama dengan jumlah database.
- [ ] Verifikasi transaksi nyata baru yang mencakup iuran, saldo awal/penyesuaian, simpanan, penarikan, pinjaman, angsuran, donasi, arisan, dan approval transfer.
- [ ] Tambahkan tenant pembanding jika tersedia agar fungsi generik tidak hanya dibuktikan dengan satu tenant.

Tidak ada perubahan database atau UX.

### Tahap 1 - RPC snapshot keuangan read-only

Status: **SEDANG OBSERVASI; instalasi dan pengujian awal selesai, pengujian transaksi nyata belum lengkap**.

Artefak:

- `supabase-financial-snapshot-rpc-07-install.sql`
- `src/lib/financialSnapshot.js`
- `src/lib/financialSnapshotCompare.js`
- `scripts/test-financial-snapshot.mjs`
- `scripts/compare-financial-snapshot.mjs`

Hasil verifikasi tenant `mp5qe6rt1c1k` pada 23 Juli 2026:

- Transaksi frontend: 1.004.
- Transaksi snapshot server: 1.004.
- Seluruh angka utama dan angka per fund cocok dalam toleransi Rp0,01.
- Hasil pembanding: `matches: true`, `differences: []`.
- Perintah pengujian ulang: `npm run audit:financial-snapshot -- mp5qe6rt1c1k`.
- Mode background berjalan setelah pemuatan cloud dan refresh manual jika `VITE_FINANCIAL_SNAPSHOT_COMPARE_ENABLED=true`.
- Error atau selisih hanya dicatat di console dan tidak mengganti angka UI.

Pekerjaan:

- [x] Buat RPC read-only yang menghasilkan ringkasan keuangan yang setara dengan `computeFin()`.
- [x] Pastikan RPC tidak melakukan `INSERT`, `UPDATE`, atau `DELETE`.
- [x] Pertahankan dashboard dan seluruh angka UI pada logic lama.
- [x] Panggil RPC hanya jika feature flag pembanding aktif.
- [x] Bandingkan setiap field RPC dengan hasil lama dan log selisih yang mudah dibaca.
- [x] Pastikan error pembanding tidak menggagalkan startup atau transaksi.
- [ ] Observasi hasil background setelah beberapa jenis transaksi nyata.
- [ ] Dokumentasikan dan selesaikan setiap `DIFFERENCE` jika ditemukan.
- [ ] Nyatakan tahap observasi lulus sebelum melakukan cutover apa pun.

Kriteria lulus:

- Seluruh angka identik untuk tenant uji.
- Tidak ada perubahan pada approval, transaksi, atau saldo database.
- Error RPC tidak mengubah angka UI.

### Tahap 2 - Cutover ringkasan keuangan

Status: **BELUM DIMULAI dan sengaja ditunda selama masa observasi**.

Pekerjaan:

- Dashboard dan komponen `getFin()` membaca snapshot server setelah tahap pembanding stabil.
- Jalur lama tetap tersedia sebagai fallback sementara.
- Realtime transaksi memicu refresh snapshot, bukan memuat ulang seluruh ledger.

Kriteria lulus:

- Saldo setelah transaksi langsung, approval iuran, Dawis, penyesuaian, simpanan, angsuran, dan pencairan tetap benar.
- Refresh browser dan PWA lama/baru memberikan angka yang sama.

### Tahap 3 - Pagination riwayat transaksi yang benar-benar server-side

Status: **BELUM DIMULAI**.

Pekerjaan:

- Query menerima `tenant_id`, nomor halaman/cursor, ukuran halaman, filter tanggal, fund, jenis transaksi, warga, dan kata pencarian.
- Server mengembalikan data halaman serta jumlah total atau indikator halaman berikutnya.
- Modal detail mengambil transaksi berdasarkan ID jika datanya belum tersedia.
- Hapus ketergantungan halaman riwayat pada seluruh `store.txns` hanya setelah pengecekan approval dipindahkan ke query khusus.

Kriteria lulus:

- Membuka riwayat tidak mengunduh seluruh transaksi.
- Filter dan urutan identik dengan perilaku lama.
- Data baru dari realtime muncul tanpa menduplikasi daftar.

### Tahap 4 - Query status iuran dan validasi approval

Status: **BELUM DIMULAI**.

Pekerjaan:

- Buat query ringkasan pembayaran per warga, fund, dan bulan.
- Form iuran memakai query tersebut untuk tampilan status lunas.
- RPC approval tetap menjadi penjaga final terhadap duplikasi dan idempotensi.
- Deteksi laporan transfer yang sudah diproses dipindah ke query/RPC database, bukan pencarian array browser.
- Tunggakan membaca agregasi periode dari server.

Kriteria lulus:

- Tidak ada iuran ganda meskipun dua admin memproses hampir bersamaan.
- PWA lama warga dan PWA baru admin tetap kompatibel.
- Status lunas/tunggakan sama dengan laporan lama.

### Tahap 5 - Simpanan, pinjaman, dan arisan

Status: **BELUM DIMULAI**.

Pekerjaan:

- Buat ringkasan simpanan per warga dan jenis simpanan.
- Buat query riwayat simpanan/penarikan per warga.
- Pindahkan deteksi jasa admin dan keberadaan simpanan ke query terarah.
- Buat ringkasan pembayaran dan pencairan per arisan.

Kriteria lulus:

- Saldo yang dapat ditarik sama dengan perhitungan lama.
- Piutang dan batas pinjaman tidak berubah.
- Status pembayaran/pemenang arisan tidak berubah.

### Tahap 6 - Laporan server-side

Status: **BELUM DIMULAI**.

Pekerjaan:

- Pindahkan agregasi laporan per periode/fund/warga ke query atau RPC read-only.
- Pertahankan format dan angka laporan saat ini.
- Full ledger hanya diambil untuk backup/export eksplisit bila masih diperlukan.

Kriteria lulus:

- Total awal, mutasi masuk, mutasi keluar, dan saldo akhir dapat direkonsiliasi.
- Laporan lintas bulan/tahun identik dengan baseline.

### Tahap 7 - Hentikan full ledger pada startup

Status: **BELUM DIMULAI**.

Pekerjaan:

- Hapus `db.selectAll('transaksi', ...)` dari jalur startup normal.
- Pertahankan helper full pagination untuk backup, audit, dan alat rekonsiliasi admin.
- Ubah cache lokal transaksi menjadi cache halaman terbaru saja atau cache terarah.
- Pastikan error loading memiliki status eksplisit dan tidak berubah menjadi array kosong tanpa pemberitahuan.

Kriteria lulus:

- Startup tidak dipengaruhi jumlah total transaksi tenant.
- Dashboard, approval, riwayat, dan laporan tetap berfungsi tanpa global `txns` lengkap.

## 7. Urutan Prioritas

1. Snapshot keuangan read-only dalam mode pembanding.
2. Pagination server-side halaman transaksi.
3. Status iuran dan validasi approval.
4. Simpanan dan penarikan.
5. Pinjaman dan arisan.
6. Laporan.
7. Penghapusan full ledger dari startup.

Urutan ini menjaga angka keuangan terlebih dahulu, lalu mengurangi beban data tanpa menyentuh semua modul bersamaan.

## 8. Perubahan Database yang Diperkirakan

Tahap audit saat ini: **tidak ada perubahan database**.

Tahap berikutnya diperkirakan hanya menambah fungsi RPC/view/index read-only bila dibutuhkan. Tidak perlu menambah tabel transaksi baru dan tidak perlu memindahkan ledger lama.

Setiap SQL harus:

- Dapat diperiksa sebelum dijalankan.
- Terbatas oleh `tenant_id` dan RLS/otorisasi yang sesuai.
- Tidak mencabut akses lama sebelum cutover selesai.
- Tidak mengubah data saat dipasang bila fungsinya read-only.
- Menyertakan query verifikasi dan cara rollback fungsi yang baru ditambahkan.

## 9. Feature Flag yang Disarankan

- `VITE_FINANCIAL_SNAPSHOT_COMPARE_ENABLED`
- `VITE_FINANCIAL_SNAPSHOT_ENABLED`
- `VITE_TRANSACTION_SERVER_PAGINATION_ENABLED`
- `VITE_IURAN_STATUS_QUERY_ENABLED`

Flag pembanding dan flag cutover harus terpisah. Mengaktifkan pembanding tidak boleh mengubah UI.

## 10. Matriks Pengujian Wajib

Uji sedikitnya skenario berikut:

- Saldo awal dan penyesuaian saldo.
- Dana masuk/keluar langsung oleh admin.
- Iuran tunai langsung.
- Iuran transfer menunggu lalu disetujui.
- Laporan berisi beberapa jenis iuran.
- Setoran Dawis lalu finalisasi.
- Simpanan reguler dan jangka pendek.
- Penarikan simpanan.
- Pencairan pinjaman dari satu fund dan beberapa fund.
- Angsuran pokok dan jasa admin.
- Donasi dan transaksi lain-lain.
- Arisan pembayaran dan pencairan pemenang.
- Transaksi dengan tanggal lokal dekat pergantian hari.
- Dua kali submit dengan idempotency key yang sama.
- Tenant dengan lebih dari 1.000, 5.000, dan 10.000 transaksi.
- PWA warga versi lama dengan admin versi baru.

Untuk setiap skenario bandingkan:

- Jumlah transaksi ledger.
- Saldo setiap fund.
- Total kas.
- Piutang dan kas efektif.
- Status lunas/tunggakan.
- Status laporan/approval.

## 11. Rollback

Selama migrasi:

- Matikan feature flag modul yang bermasalah.
- UI kembali membaca mekanisme lama.
- Jangan menghapus RPC lama yang masih dipakai aplikasi yang sudah terpasang.
- Karena RPC tahap awal read-only, rollback cukup dengan mematikan flag; tidak ada data yang perlu dipulihkan.

## 12. Langkah Terdekat

Saat ini tidak perlu melakukan cutover atau perubahan arsitektur tambahan. Langkah terdekat adalah **observasi transaksi nyata** dengan aplikasi tetap memakai logic lama.

Checklist observasi minimum:

- [ ] Dana masuk/keluar langsung oleh admin menghasilkan `MATCH` setelah reload/refresh.
- [ ] Iuran tunai langsung menghasilkan `MATCH`.
- [ ] Iuran transfer setelah approval menghasilkan `MATCH`.
- [ ] Finalisasi setoran Dawis menghasilkan `MATCH`.
- [ ] Simpanan atau penarikan menghasilkan `MATCH`.
- [ ] Angsuran atau pencairan pinjaman menghasilkan `MATCH`.
- [ ] Donasi atau transaksi lain-lain menghasilkan `MATCH`.
- [ ] Pembayaran atau pencairan arisan menghasilkan `MATCH` bila ada aktivitasnya.
- [ ] Tidak ada `DIFFERENCE` yang belum dijelaskan.
- [ ] Tidak ada `ERROR` RPC berulang.

Cara melihat hasil background pada browser console:

- `[Financial Snapshot Compare] MATCH`: hasil RPC dan frontend sama.
- `[Financial Snapshot Compare] DIFFERENCE`: ada angka yang berbeda dan harus diaudit sebelum lanjut.
- `[Financial Snapshot Compare] ERROR`: pembanding gagal dipanggil; UI tetap memakai logic lama.

Perintah verifikasi manual kapan saja:

```powershell
npm run audit:financial-snapshot -- mp5qe6rt1c1k
```

Syarat keluar dari masa observasi:

1. Beberapa jenis transaksi nyata sudah diuji.
2. Hasil sesudah reload/refresh tetap `MATCH`.
3. Tidak ada selisih saldo per fund, piutang, cadangan, atau batas pinjaman.
4. Approval dan PWA lama tetap berjalan normal.

Setelah syarat tersebut terpenuhi, keputusan berikutnya adalah memulai pagination riwayat server-side atau menjalankan uji cutover snapshot terbatas di balik feature flag terpisah. RPC snapshot tetap belum menjadi sumber angka UI sampai ada keputusan eksplisit.
