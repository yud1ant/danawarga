# Analisa: Status Setoran Arisan salah hitung (8 Des 2026)

## Gejala
Arisan PKK, Desember 2026: halaman Arisan menampilkan "33 lunas" dengan total Rp 3.500.000,
sedangkan Transaksi (filter Iuran, Bulan Iuran Des 2026) hanya 32 transaksi.

## Penyebab
`getPaymentRows` di `src/pages/ArisanPage.jsx` menjumlahkan semua transaksi di dompet arisan
untuk warga dan bulan itu, tanpa melihat jenis transaksi. Pencairan ke pemenang
(PENGELUARAN, dompet arisan yang sama, atas nama pemenang, kolom bulan kosong sehingga bulan
diambil dari tanggal) ikut terhitung sebagai setoran.

Data live (hitungan saja):
- IURAN bulan Des: 32 transaksi, Rp 1.750.000 (29 × 50 rb + 3 × 100 rb).
- Pencairan 8 Des: 2 transaksi, Rp 1.750.000 (900 rb + 850 rb).
- Satu pemenang belum setor Desember, tapi tampil lunas karena pencairannya terhitung.

## Perbaikan
Hitungan status setoran hanya memakai transaksi `jenis_txn === 'IURAN'`.
Seluruh setoran arisan di database (234 transaksi, semua komunitas) memang berjenis IURAN/MASUK;
jenis lain di dompet arisan hanya PENGELUARAN (pencairan) dan TRANSFER_ANTAR_DANA.

## Dampak
- Hanya tampilan halaman Arisan (kartu Status Setoran dan ringkasan di daftar arisan).
- Saldo, transaksi, dan pencairan tidak tersentuh.
- Modal pencairan (`PayoutModal`) sudah memfilter PENGELUARAN, tidak berubah.
- Setelah perbaikan, Arisan PKK Des 2026: 32 lunas, 1 belum bayar, Rp 1.750.000.
