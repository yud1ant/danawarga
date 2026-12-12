# Analisa: bulan mulai iuran per warga (12 Des 2026)

## Masalah
Tunggakan iuran semua warga dihitung dari `settings.iuran_mulai` komunitas (Juni 2026). Warga yang baru gabung belakangan, misalnya Oktober, tetap dianggap menunggak Juni sampai September.

Belum ada data "mulai ditagih sejak bulan apa" per warga. Tanggal daftar warga (`created_at`) tidak bisa dipakai: hanya 4 dari 244 warga aktif yang tercatat daftar setelah Juni, karena kebanyakan data diinput sekaligus di awal.

Dari data, warga yang pernah bayar iuran memulai pembayaran pertamanya di bulan:
- Juni: 70 warga
- Agustus: 1 warga
- Oktober: 1 warga

Mungkin juga ada warga baru yang belum pernah bayar sama sekali.

## Tempat yang menghitung bulan iuran (harus seragam)

| Tempat | Fungsi |
|---|---|
| `TunggakanPage.jsx` | Daftar tunggakan dan total, termasuk pengingat |
| `adminMultiPayment.js` (`buildAdminIuranItems`, `countUnpaidIuranMonths`) | Multi Payment admin: bulan belum bayar dan tanda nunggak |
| `IuranWargaPage.jsx` | Halaman iuran milik warga (status per bulan) |
| `TransferPaymentPage.jsx` / `IuranForm.jsx` | Pilihan bulan saat bayar |
| `LaporanPage.jsx` | Rekap iuran |

## Usulan
1. **Kolom "Mulai ditagih iuran" (bulan) di form warga.**
   - Kosong berarti ikut bulan mulai komunitas, jadi perilaku sekarang tidak berubah.
   - Satu nilai berlaku untuk semua jenis iuran warga itu.
   - Disimpan di data iuran warga yang sudah ada (`warga.iuran`), sehingga **tidak perlu SQL**.
2. **Satu fungsi bersama** `getIuranStartMonth(warga, jenis, settings)`, dipakai di semua tempat di tabel atas. Bulan sebelum tanggal mulai dianggap "tidak ditagih", bukan tunggakan.
3. **Jalan pintas di Daftar Tunggakan** (admin/bendahara): pada warga yang bulan bayar pertamanya lebih lambat dari bulan mulai komunitas, muncul tombol "Mulai ditagih sejak Okt 2026?". Sekali ketuk, bulan mulai tersimpan dan tunggakan lamanya hilang.

## Dampak
- **Saldo dan transaksi tidak berubah.** Ini hanya hitungan tagihan.
- Total tunggakan dan jumlah warga yang dikirimi pengingat akan berkurang untuk warga baru.
- Kalau warga terlanjur membayar bulan sebelum tanggal mulainya, pembayaran itu tetap tercatat dan tampil.
