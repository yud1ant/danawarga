# Analisa Dampak: Batas Cash Pencairan Pinjaman (2026-12-09)

## Aturan baru
- Pengajuan pinjaman **di atas Rp500.000** → metode pencairan wajib **Transfer**, Cash tidak bisa dipilih.
- **Rp500.000 ke bawah** → Cash dan Transfer tetap bebas dipilih seperti sekarang.
- Tepat Rp500.000 masih boleh Cash ("ke bawah" = termasuk 500.000).

## Jalur yang menyimpan `metode` pinjaman

| Jalur | File | Perlu dijaga? |
|---|---|---|
| Form "Ajukan Pinjaman" (warga) | `src/components/PinjamanForm.jsx` (modal `pinjaman_baru`) | **Ya** – tampilan + validasi submit |
| Simpan pengajuan | `submitLoan` di `src/store/appStore.js` | **Ya** – pagar kedua, tolak Cash > batas |
| Edit pengajuan (form yang sama, modal `pinjaman_edit`) | `editLoan` di `src/store/appStore.js` | **Ya** – pagar kedua |
| Pencairan admin | modal `pinjaman_cairkan` di `src/components/Modal.jsx` | Tidak – admin tidak memilih metode, cuma upload bukti; metode diambil dari pengajuan |
| Input Pinjaman Awal (migrasi) | `importInitialLoan` | Tidak – metode `migrasi`, bukan pencairan baru |
| Restrukturisasi | `restructureLoan` | Tidak – tidak mengubah metode/jumlah pokok yang dicairkan |

## Dampak ke saldo
**Tidak ada.** Aturan ini hanya membatasi pilihan `metode` (cash/transfer) di data pengajuan. Jumlah, sisa, dana, dan transaksi pencairan tidak berubah. Pencairan tetap lewat RPC yang sama (`disburseLoan`).

## Dampak ke data lama
- Pengajuan PENDING lama yang sudah Cash > Rp500.000 **tidak diubah otomatis**; admin tetap bisa menyetujui/mencairkan seperti biasa (aturan tidak dipasang di pencairan agar tidak mengunci data lama).
- Kalau pengajuan lama itu **diedit** warga, form otomatis memindah ke Transfer dan meminta data rekening.
- Tidak ada perubahan SQL, tidak ada kolom baru.

## Perilaku di form
1. Jumlah > batas → tombol Cash nonaktif (abu-abu) dengan keterangan "Pinjaman di atas Rp500.000 wajib Transfer".
2. Warga sudah pilih Cash lalu menaikkan jumlah di atas batas → metode otomatis pindah ke Transfer, muncul pemberitahuan, kolom rekening muncul.
3. Jumlah diturunkan lagi ke ≤ batas → metode tetap Transfer (tidak dipindah balik diam-diam), Cash bisa dipilih lagi.
4. Submit Cash > batas → ditolak (alert) di form dan di store.

## Batas bisa diatur per komunitas (disetujui bos)
- Kolom baru `settings.pinjaman_batas_cash` (bigint, default 500.000, wajib > 0) lewat `supabase-batas-cash-pinjaman-18-install.sql`. Hanya menambah kolom; aman dijalankan ulang.
- Isian "Batas Pencairan Cash (Rp)" di Pengaturan > Simpan Pinjam. Kosong/0/negatif → disimpan 500.000.
- Helper `getBatasCashPinjaman` membaca kolom itu; bila kosong pakai 500.000.
- **Urutan aman:** jalankan SQL 18 dulu, baru deploy. Kalau terbalik pun tidak error: sync Pengaturan otomatis melewati kolom yang belum ada, tapi nilai batas yang diubah admin tidak tersimpan ke server dan kembali ke 500.000 setelah muat ulang.
- Mengubah batas tidak mengubah pengajuan yang sudah ada; hanya berlaku untuk pengajuan/edit berikutnya.

## File yang diubah
- `src/lib/batasCashPinjaman.js` (baru, helper murni)
- `src/components/PinjamanForm.jsx`
- `src/store/appStore.js` (`submitLoan`, `editLoan`)
- `src/pages/SettingsPage.jsx` (isian batas)
- `src/constants.js` (default `pinjaman_batas_cash: 500000`)
- `supabase-batas-cash-pinjaman-18-install.sql` (baru, dijalankan bos)
