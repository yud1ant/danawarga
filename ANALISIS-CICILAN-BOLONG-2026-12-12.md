# Analisa: satu setoran telat hanya menutup satu bulan bolong (12 Des 2026)

## Kasus
Contohnya pinjaman Rp3 jt, 4× cicilan, cair 3 Sep. Setoran yang masuk:
- 6 Okt: Rp750.000
- 12 Des: Rp475.000

Kartu pinjaman menampilkan Ke-2 **dan** Ke-3 sebagai "Telat, baru dibayar 12 Des". Satu setoran dipakai untuk dua bulan.

## Aturan lama (analisa tunggakan 6 Des)
Bulan bolong mencari setoran pertama sesudah batasnya. Bulan berikutnya juga memakai setoran yang sama kalau setoran itu masuk di jendelanya. Akibatnya satu setoran bisa menutup dua bulan.

## Aturan baru (keputusan bos 12 Des)
- Setoran dialokasikan berurutan. **Setiap setoran menutup bulan yang belum tertutup paling awal.**
- Setoran telat menutup bulan bolong tertua dulu, bukan bulan tempat setoran itu masuk.
- Satu setoran menutup lebih dari satu bulan **hanya bila jumlah kumulatifnya cukup**: total dibayar ≥ cicilan × ke. Contohnya setor Rp1,5 jt sekaligus untuk dua bulan.
- Bayar di muka (total sudah cukup sebelum batas) tetap tampil "Tertutup pembayaran sebelumnya".
- Cicilan terakhir (pelunasan) tidak berubah: dinilai dari sisa lunas atau belum.

## Dampak
- **Saldo, sisa pinjaman, data: tidak berubah.** Ini hanya perhitungan tampilan (`src/lib/tunggakanPinjaman.js`).
- **Kartu pinjaman** (warga dan admin): label per cicilan berubah. Contoh kasus di atas jadi:
  - Ke-2: telat, dibayar 12 Des, Rp475.000;
  - Ke-3: belum ada pembayaran.
- **Badge "Nunggak" dan ringkasan tunggakan admin:** warga yang bolong dua bulan lalu bayar sekali sekarang tercatat nunggak 1×. Sebelumnya tidak terhitung nunggak.
- **Kunci pinjaman telat** (kalau diaktifkan):
  - Contoh kasus di atas: tetap 2 kali telat, sama seperti sebelumnya.
  - Kasus "bolong sebulan, lalu bayar di bulan berikutnya": sebelumnya 1 telat, sekarang 2 (bulan bolong telat, dan bulan berikutnya belum terbayar). Kunci bisa lebih cepat aktif. Ini memang konsekuensi aturan baru.
- Tes `test-tunggakan-pinjaman` kasus "Bolong satu bulan" disesuaikan dengan aturan baru.
