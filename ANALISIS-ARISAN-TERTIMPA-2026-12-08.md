# Analisa: Data grup arisan tertimpa versi lama (8 Des 2026)

## Kejadian
Arisan PKK, 8 Des 2026 (UTC):
- 12:23–12:24 kocok 2 pemenang Desember (tersimpan di `arisan.history`).
- 12:25–12:26 pencairan Rp 900.000 dan Rp 850.000; `history[].payout_paid` diperbarui.
- 13:48 baris `arisan` tersimpan ulang dari perangkat lain dengan versi lama:
  `payout_paid` kedua pemenang kembali 0 / UNPAID.

Transaksi dan saldo tidak terpengaruh. Modal pencairan menghitung sisa jatah dari transaksi
(`max(payout_paid, total transaksi)`), jadi angka di layar tetap benar.

## Penyebab
1. `setArisans` (appStore) selalu mengirim **semua** baris arisan tenant ke server (upsert penuh:
   peserta, history, status), walau hanya satu grup yang berubah.
2. `checkArisanExpiries` dipanggil setiap halaman Arisan dibuka (admin maupun warga) dan selalu
   memanggil `setArisans`, walau tidak ada undangan yang kedaluwarsa.
3. HP yang baru dibuka memakai cache localStorage dulu sebelum data cloud termuat. Kalau halaman
   Arisan terbuka di masa itu, cache lama langsung menimpa server.

Risiko terburuk: pemenang yang sudah dikocok hilang (bisa dikocok ulang), perubahan peserta/slot
kembali ke versi lama.

## Perbaikan
1. `checkArisanExpiries` hanya menyimpan bila ada undangan yang benar-benar kedaluwarsa.
2. `setArisans` hanya mengirim grup yang berubah (dibandingkan dengan state sebelumnya).
3. Penyimpanan grup yang sudah ada memakai syarat versi: update hanya berhasil bila `updated_at`
   di server masih sama dengan versi yang dipakai perangkat ini. Bila server sudah lebih baru
   (diubah perangkat lain), perubahan tidak ditulis; data grup dimuat ulang dari server dan
   pengguna diminta mengulang langkah terakhir.
   Setelah berhasil simpan, `updated_at` dari server disalin ke data lokal agar perubahan
   berikutnya memakai versi yang benar.
   Grup baru (belum ada di server) tetap disimpan biasa.

## Dampak
- Tidak ada perubahan SQL/skema; trigger `update_arisan_updated_at` sudah ada.
- Saldo dan transaksi tidak tersentuh.
- Bila terjadi bentrok saat kocok: pemenang di layar tidak tersimpan, admin diminta kocok ulang
  dengan data terbaru (lebih aman daripada menimpa). Saat pencairan: transaksi tetap tercatat;
  hanya catatan `payout_paid` di history yang tidak ikut diperbarui, dan sisa jatah tetap benar
  karena dihitung dari transaksi.
- Data history Desember yang sudah tertimpa tidak diubah oleh perbaikan ini.
