# Analisa: angsuran tercatat dobel karena data pinjaman tertimpa (11 Des 2026)

## 1. Kejadian

Pinjaman `msok6piba4qi`: Rp2.000.000, cicilan Rp500.000 per bulan, biaya admin Rp20.000.

| Waktu (WIB) | Kejadian |
|---|---|
| 11 Des 16.20 | Laporan transfer `mxis00qcg0rk` disetujui lewat RPC 09: angsuran Rp500.000 + biaya admin Rp20.000. Pinjaman jadi **LUNAS**, sisa 0. |
| 11 Des 16.26 | Ada pengajuan pinjaman baru di komunitas yang sama. |
| 11 Des **16.28** | **Ke-43 pinjaman komunitas ter-update bersamaan.** Satu HP mengirim ulang seluruh daftar pinjaman versi lamanya, sehingga pinjaman ini kembali **AKTIF dengan sisa Rp500.000** dan biaya admin dianggap belum dibayar. |
| 11 Des 19.04 | Warga mengirim laporan transfer kedua `mxixud8vv3az`, juga Rp520.000. Aplikasi warga melihat pinjaman masih aktif. |
| 11 Des 19.12 | Laporan kedua disetujui. Pengecekan RPC 09 lolos karena status di database AKTIF dan sisa Rp500.000. Pinjaman LUNAS lagi. |

Hasil akhirnya, 5 pembayaran × Rp500.000 = Rp2.500.000 untuk pinjaman Rp2.000.000. Ada **lebih bayar Rp500.000 + biaya admin Rp20.000**.

## 2. Dampak ke saldo (dikonfirmasi bos: warga transfer SEKALI, bukti sama)

- Uang yang benar-benar masuk hanya Rp520.000. Pencatatan kedua **fiktif**:
  - ANGSURAN SP Rp500.000. Di pengaman saldo SQL 10, efek angsuran ke saldo SP = 0, jadi **saldo SP tidak ikut naik**. Hanya catatan pembayaran pinjaman yang dobel.
  - Biaya admin Rp20.000 masuk JASA_ADMIN, jadi **saldo JASA_ADMIN kelebihan Rp20.000**.
- Pengembalian talangan SP (SQL 15) tidak terpicu. Laporan kedua hanya menghasilkan 2 transaksi.
- Sudah dicek: **tidak ada pinjaman AKTIF/TERLAMBAT lain** yang sisanya tidak cocok dengan total pembayarannya. Tujuh pinjaman LUNAS lain yang total bayarnya di bawah pokok adalah data migrasi lama ("terbayar sebelum sistem"), tidak terkait kejadian ini.

## 3. Penyebab di kode

`setLoans` di `src/store/appStore.js` menyimpan daftar pinjaman lalu memanggil `sync.loans(newL)`. Fungsi itu meng-upsert **semua** pinjaman milik HP tersebut ke Supabase, termasuk kolom `sisa`, `status`, dan `admin_fee_lunas`.

Yang memakai `setLoans`: `submitLoan` (warga mengajukan), `editLoan`, `restructureLoan`, `deleteLoan`, setujui admin, setujui bendahara, dan tolak. Jadi setiap aksi pinjaman mana pun menimpa **seluruh** pinjaman komunitas dengan salinan di HP itu. Kalau HP itu belum memuat ulang setelah ada pembayaran lewat RPC (09 atau 17), pembayaran itu "terhapus" dari pinjaman: sisa naik lagi, status kembali AKTIF.

Ini pola yang sama dengan kasus arisan yang pernah diperbaiki (f3822dc, "cegah data grup tertimpa versi lama").

Akibat lain yang mungkin muncul: angsuran yang dicatat RPC tidak mengurangi sisa, kunci pinjaman telat salah, dan warga bisa membayar pinjaman yang sebenarnya sudah lunas.

## 4. Perbaikan kode (dikerjakan 11 Des, belum di-commit/deploy)

- `src/lib/loanSyncDiff.js` (baru), berisi aturan kirim pinjaman:
  - `diffLoans`: membandingkan daftar sebelum dan sesudah aksi. Pinjaman baru dikirim utuh. Pinjaman lama hanya dikirim kolom yang berubah.
  - `sisa` dan `admin_fee_lunas` tidak pernah dikirim dari HP untuk pinjaman yang sudah cair (status selain PENDING/MENUNGGU_BENDAHARA/DISETUJUI).
  - Kalau `status`/`sisa` ikut berubah, update hanya berlaku kalau status di server masih sama dengan yang dilihat HP. Kalau tidak sama, update dilewati dan HP memuat ulang data pinjaman.
- `setLoans` (store) sekarang memakai `diffLoans`, tidak lagi mengirim semua pinjaman.
- `sync.loans` dan `sync.loan` sekarang **hanya menambah** pinjaman baru (`ON CONFLICT DO NOTHING`), jadi tidak pernah menimpa baris yang ada. Ini juga mengamankan sinkron manual, migrasi pinjaman berjalan, dan tombol migrasi di Pengaturan, khusus untuk tabel pinjaman.
- Jalur bayar angsuran lama (`addPayment`, dipakai saat Multi Payment/RPC mati) sekarang menghitung sisa dari data server terbaru lewat `sync.loanPayment`, memakai update bersyarat dan coba ulang maksimal 3 kali. Tidak lagi dari salinan di HP.
- `stripBatchMarker` juga menyembunyikan `[TR:…]` di semua riwayat.
- Tes: `npm run test:loan-sync` (23 cek, termasuk memutar ulang kasus 11 Des). Tes pinjaman, multi payment, dan buku tabungan yang sudah ada tetap lulus.

Belum dicakup:
- Pengaman di database (trigger yang menolak LUNAS kembali ke AKTIF). Ini opsional, butuh SQL baru.
- Tombol migrasi di Pengaturan masih bisa menghidupkan lagi transaksi/pembayaran yang sudah dihapus.

## 5. Koreksi data: `supabase-koreksi-angsuran-dobel-2026-12-11.sql` (dijalankan bos)

Isi SQL ini, dalam satu transaksi:
- Hapus transaksi ANGSURAN Rp500.000 dan biaya admin Rp20.000 dari laporan `mxixud8vv3az`.
- Hapus 1 baris pembayaran Rp500.000 dengan tanda `[TR:mxixud8vv3az]`.
- Ubah status laporan `mxixud8vv3az` jadi DITOLAK dengan alasan "Duplikat". Status ini sengaja bukan DRAFT, karena DRAFT bisa dikirim ulang oleh warga.

Hasil yang diharapkan: saldo SP tetap, JASA_ADMIN turun tepat Rp20.000 (733.275 menjadi 713.275 pada 11 Des), pinjaman tetap LUNAS dengan 4 × Rp500.000 = Rp2.000.000. Laporan pertama tidak disentuh.

Pengamannya: SQL membatalkan semua perubahan kalau ID, nominal, atau status tidak persis seperti hasil pemeriksaan, atau kalau saldo setelah koreksi tidak sesuai. Kalau dijalankan dua kali, jalan kedua gagal tanpa mengubah apa pun. Sudah diuji di Postgres lokal (PGlite) dengan pengaman SQL 10 terpasang.

Catatan: tombol "migrasi ke Supabase" di Pengaturan mengirim ulang semua transaksi dan pembayaran dari HP. HP yang masih menyimpan versi lama bisa menghidupkan lagi baris yang sudah dihapus. Jangan tekan tombol itu di HP admin mana pun.

## 6. Temuan kecil

Riwayat pembayaran di detail pinjaman masih menampilkan tanda `[TR:…]`. Ini hanya tampilan; tandanya perlu disembunyikan seperti `[AMP:…]`.
