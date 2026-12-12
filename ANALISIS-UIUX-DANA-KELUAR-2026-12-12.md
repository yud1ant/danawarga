# Analisa UI/UX Dana Keluar, diselaraskan dengan Dana Masuk (12 Des 2026)

## Kondisi sekarang

**Dana Masuk** (admin/bendahara) memakai halaman penuh Multi Payment (`AdminMultiPaymentPage`):
- header dengan tombol ←;
- isian dengan format Rupiah;
- footer tetap di bawah, berisi total dan tombol "Periksa & simpan";
- langkah **Periksa**, lalu halaman **Selesai**;
- pesan error ditampilkan di atas tombol.

**Dana Keluar** masih memakai form lama (`PengeluaranForm.jsx`) dalam modal bawah.

## Masalah UX form lama

| # | Masalah | Akibat |
|---|---|---|
| 1 | Modal bawah, isinya panjang, tombol Simpan tersembunyi di paling bawah | Harus scroll jauh, terasa sempit di HP |
| 2 | Kolom **Tanggal** terlihat bisa diubah, padahal dikunci ke hari ini (min = max = hari ini). Formatnya Inggris ("12 Dec 2026") | Membingungkan, makan tempat |
| 3 | **Jumlah** berupa angka polos tanpa titik ribuan | Rawan salah ketik (500000 dengan 5000000 sulit dibedakan). Ini paling berisiko untuk uang keluar |
| 4 | **Sumber dana** berupa dropdown; saldo baru terlihat setelah dipilih | Harus buka-tutup untuk membandingkan saldo |
| 5 | **Jenis pengeluaran** berupa dropdown, dan "+ Kelola" ada di dalam daftar | Lambat, dan "Kelola" mudah terpencet |
| 6 | **Metode** berupa dropdown, padahal pilihannya cuma 2 (Cash/Transfer) | Ketukan yang tidak perlu |
| 7 | Tombol Simpan abu-abu tanpa penjelasan apa yang kurang | Pengguna bingung kenapa tidak bisa simpan |
| 8 | Peringatan saldo kurang (talangan) muncul sebagai layar pengganti setelah menekan Simpan | Kaget di akhir, tidak terlihat saat mengetik jumlah |
| 9 | Tidak ada ringkasan sebelum simpan, hanya `confirm()` "Apakah Anda sudah yakin…" | Tidak bisa memeriksa ulang dengan nyaman |

## Usulan: halaman penuh "Dana Keluar", gaya sama dengan Multi Payment

**Langkah 1, Isi:**
- Header: ← **Dana Keluar** · "Hari ini, 12 Des 2026". Tanggal tampil sebagai teks, tidak bisa diubah, tetap sesuai aturan sekarang.
- **Sumber dana:** daftar kartu kecil, masing-masing berisi nama dompet dan **saldo efektif**. Ketuk untuk memilih. Dompet SP dan arisan tetap tidak muncul.
- **Jumlah:** kolom besar dengan format Rupiah (titik ribuan), sama seperti Multi Payment. Kalau melebihi saldo, langsung muncul catatan kuning di bawahnya, misalnya "Saldo Kas kurang Rp200.000, akan ditalangi Dana X" atau "saldo jadi minus".
- **Jenis pengeluaran:** tombol-tombol pilihan (chips) dari daftar jenis, plus **Lainnya**. Tautan kecil "Kelola jenis" membuka pengelola yang sama seperti sekarang.
- **Metode:** dua tombol berdampingan, Cash dan Transfer.
- **Keterangan** (wajib untuk Lainnya) dan **Foto nota/bukti**.
- **Footer tetap:** total keluar dan tombol **Periksa & simpan**. Kalau ada yang kurang, pesannya tampil di atas tombol, misalnya "Pilih sumber dana".

**Langkah 2, Periksa:** ringkasan sumber dana, jumlah, jenis, metode, keterangan, foto bukti, dan info talangan kalau ada. Lalu tombol **Simpan pengeluaran**. Langkah ini menggantikan `confirm()` dan layar talangan yang lama.

**Langkah 3, Selesai:** ✓ Pengeluaran tersimpan, dengan pilihan **Catat lagi** atau **Selesai**.

## Yang TIDAK berubah (aman untuk saldo)
- Data yang dikirim **sama persis**: `store.addTxn('PENGELUARAN', dana, jumlah, ket, tgl, …, bukti, { metode, metadata.expense_category, input_by })`.
- Aturan talangan, saldo efektif (saldo dikurangi piutang), larangan tanggal mundur, pengecualian SP dan arisan, serta penyimpanan jenis pengeluaran ke pengaturan: **semuanya sama**, hanya tampilannya yang berubah.
- Hanya admin/bendahara yang bisa membuka (seperti sekarang).
- Form lama `PengeluaranForm.jsx` tidak dihapus dulu, supaya mudah kembali kalau ada masalah.

## Perkiraan berkas
- Baru: `src/components/AdminPengeluaranPage.jsx` (memakai CSS `AdminMultiPaymentPage.css`, dengan sedikit tambahan).
- Ubah: `Modal.jsx` (tipe `pengeluaran` membuka halaman baru).
- Tes: tampilan dan validasi (render SSR), dengan payload `addTxn` dipastikan sama dengan form lama.
