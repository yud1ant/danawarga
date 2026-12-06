# Analisa: Buku Tabungan per Warga di halaman Simpan Pinjam

Tanggal: 6 Desember 2026. Status: **analisa, belum ada kode yang diubah.**

## 1. Permintaan

Di halaman `/simpan-pinjam`, tab Simpanan, daftar **Rekap Simpanan per Warga**: kalau satu nama diklik, muncul rincian riwayat warga itu, mirip buku tabungan. Isinya:
- tanggal,
- setoran simpanan (nominal),
- pengambilan atau penarikan (nominal),
- jumlah setoran dan penarikan.

## 2. Kondisi sekarang (fakta kode)

| Hal | Temuan |
|---|---|
| Lokasi | `src/pages/SimpananPage.jsx`, bagian "Admin view" (baris ±296–345). Dipakai oleh `SimpanPinjamPage.jsx` tab "Simpanan". |
| Siapa yang melihat | Admin dan bendahara (`canManageSimpanan`). Warga melihat tampilan lain (kartu saldo dan "Mutasi Tabungan" miliknya sendiri). |
| Rumus rekap | Setor = jumlah `transaksi` SIMPANAN, MASUK, dana SP, warga itu. Tarik = jumlah `transaksi` PENARIKAN, dana SP, warga itu. Saldo = Setor − Tarik. |
| Baris daftar | Hanya teks, belum bisa diklik. Ada paging 10 per halaman. |
| Data riwayat | Semua transaksi komunitas sudah dimuat ke aplikasi (`selectAll`, per 1.000 baris sampai habis). **Tidak perlu query atau tabel baru.** |
| Komponen yang bisa dipakai ulang | `TxnDetailModal` (detail satu transaksi beserta bukti), `fmt`, `fmtDate`. Tampilan warga "Mutasi Tabungan" sudah punya pola daftar riwayat yang mirip. |
| Koreksi | Tombol "Koreksi Nominal" dinonaktifkan, jadi baris SIMPANAN/PENARIKAN tidak berubah nominal setelah tercatat. |
| Daftar serupa | `LaporanPage.jsx` baris ±808 punya "Rekap Simpanan per Warga" juga (per periode). |

## 3. Data live (MCP, hitungan saja)

| Hitungan | Nilai |
|---|---|
| Baris SIMPANAN | 157 |
| Baris PENARIKAN | 10 |
| SIMPANAN/PENARIKAN bukan dana SP | 0 |
| SIMPANAN yang bukan MASUK | 0 |
| Baris tanpa warga | 0 |
| Baris simpanan keluarga (`jenis_simpanan = keluarga`) | 11 |
| Komunitas yang punya data simpanan | 4 |
| Baris terbanyak untuk satu warga | 12 (rata-rata 4,5) |
| Penarikan menunggu (PENDING/DISETUJUI) | 0 |
| Penarikan ditolak | 2 |
| Penarikan keluarga yang dibagi ke beberapa anggota | 1 |

Datanya bersih dan kecil, jadi buku tabungan cukup dihitung di aplikasi.

## 4. Usulan tampilan

Klik nama warga di Rekap, lalu muncul jendela **Buku Tabungan**:

```
📒 BUKU TABUNGAN — Warga Contoh            (angka contoh, bukan data asli)
Total setor Rp 2.000.000 (3×) · Total tarik Rp 300.000 (1×) · Saldo Rp 1.700.000

Tanggal      Keterangan                 Setor        Tarik        Saldo
05 Jan 2026  Setoran simpanan           500.000                   500.000
05 Feb 2026  Setoran simpanan           500.000                 1.000.000
12 Mar 2026  Setoran 🏠 keluarga      1.000.000                 2.000.000
20 Apr 2026  Penarikan: bayar sekolah              300.000      1.700.000
──────────────────────────────────────────────────────────────────────
Jumlah                                2.000.000    300.000      1.700.000

⏳ Penarikan menunggu pencairan: Rp 0   (hanya tampil kalau ada)
```

- **Urutan:** paling lama di atas, seperti buku tabungan, dengan kolom **Saldo berjalan**. Baris dengan tanggal sama diurutkan menurut waktu input.
- **Klik satu baris** membuka `TxnDetailModal` yang sudah ada (siapa yang input, metode, bukti foto).
- **Label keluarga:** setoran berjenis keluarga diberi tanda 🏠, sama seperti di tampilan warga.
- **Di HP:** kolom Setor/Tarik digabung menjadi satu kolom (+ hijau / − merah), dengan saldo berjalan di bawahnya, supaya tidak perlu geser ke samping.
- Penarikan yang masih menunggu atau ditolak **tidak** masuk kolom saldo (belum ada uang keluar). Yang menunggu ditampilkan sebagai catatan di bawah tabel.

## 5. Teknis (rencana)

- Fungsi murni baru di `src/lib/` (misal `getBukuTabungan(txns, withdrawals, wargaId)`): menyaring baris SIMPANAN MASUK dan PENARIKAN dana SP milik warga, mengurutkan, menghitung saldo berjalan dan jumlah. Rumusnya **sama persis** dengan rekap sekarang, jadi saldo akhir di buku = angka di daftar rekap.
- Komponen baru `BukuTabunganModal.jsx`.
- `SimpananPage.jsx`: baris rekap bisa diklik (kursor tangan dan tanda ›) dan membuka modal.
- Tes: fungsi saldo berjalan (urutan, tanggal sama, keluarga, saldo akhir sama dengan rekap) dan tes render modal, seperti tes talangan.

## 6. Dampak dan risiko

| # | Hal | Penilaian |
|---|---|---|
| D1 | Saldo dan transaksi | **Tidak berubah.** Fitur ini hanya membaca data yang sudah dimuat. Tidak ada SQL, tidak ada tulis ke database. |
| D2 | Kerahasiaan | Hanya admin dan bendahara yang membuka buku warga lain, sama dengan yang sekarang sudah melihat rekap. Warga tidak melihat buku orang lain. |
| D3 | Angka berbeda dengan tampilan warga | Tampilan warga sudah mengurangi penarikan yang **disetujui tapi belum cair**, sedangkan rekap admin tidak. Buku tabungan mengikuti rekap (hanya yang sudah cair) dan menampilkan yang menunggu sebagai catatan terpisah, supaya selisihnya terlihat jelas. Saat ini selisih ini 0 karena tidak ada penarikan yang menunggu. |
| D4 | Penarikan keluarga | Penarikan dari tabungan keluarga dicatat per anggota yang menyetor. Buku seorang anggota bisa berisi penarikan yang diajukan anggota lain. Keterangannya sudah berisi nama penarik, jadi tetap bisa dibaca. |
| D5 | Kinerja | Paling banyak 12 baris per warga sekarang. Penyaringan di aplikasi ringan. |
| D6 | Deploy | Perlu satu kali deploy (hemat kredit Netlify). Bisa digabung dengan perubahan lain. |

## 7. Yang perlu diputuskan

1. **Urutan:** paling lama di atas (seperti buku tabungan) atau terbaru di atas?
2. **Laporan:** apakah daftar "Rekap Simpanan per Warga" di halaman Laporan juga bisa diklik dengan buku yang sama?
3. **Tampilan warga:** apakah "Mutasi Tabungan" milik warga sendiri juga diberi kolom saldo berjalan, supaya sama dengan buku yang dilihat admin?
4. **Cetak/unduh:** perlu tombol cetak atau unduh (PDF/CSV) untuk buku satu warga, atau cukup dilihat di layar dulu?

## 8. Keputusan (6 Des 2026)

Bos memakai usulan: (1) paling lama di atas; (2) Laporan juga bisa diklik; (3) Mutasi Tabungan warga diberi saldo berjalan; (4) cetak/unduh nanti.

## 9. Temuan saat implementasi: rekap di Laporan tercampur pinjaman

"Rekap Simpanan per Warga" di `LaporanPage.jsx` (±baris 239) menghitung **semua** transaksi dana SP milik warga:
- MASUK dihitung sebagai Setor, termasuk **ANGSURAN** pinjaman (live: 86 baris);
- KELUAR dihitung sebagai Tarik, termasuk **pencairan pinjaman** (live: 23 baris).

Akibatnya setor, tarik, dan saldo warga yang pernah meminjam di Laporan berbeda dengan rekap di SIMPIN. Saldo dompet tidak terpengaruh; ini hanya angka tampilan laporan.

Usulan: samakan rumus Laporan dengan SIMPIN (hanya SIMPANAN dan PENARIKAN), dengan batas "sampai akhir periode" tetap dipakai, lalu baris Laporan membuka buku yang sama (sampai akhir periode). **Disetujui bos 6 Des 2026 dan sudah diterapkan.** Laporan kini memakai `getBukuTabungan(..., { sampaiBulan: endMonth })`, sama dengan buku. Tambalan lama `Math.max(transaksi, pengajuan APPROVED)` dibuang karena di live 10 penarikan cair = 10 baris PENARIKAN dengan total sama. Angka berubah untuk 24 warga di 3 komunitas (yang pernah meminjam).

## 10. Status implementasi

- `src/lib/bukuTabungan.js` — hitung buku (urutan, saldo berjalan, jumlah, penarikan menunggu termasuk porsi keluarga).
- `src/components/BukuTabungan.jsx` — ringkasan, daftar, dan jendela buku; klik baris membuka `TxnDetailModal`.
- `src/pages/SimpananPage.jsx` — rekap admin/bendahara bisa diklik; Mutasi Tabungan warga memakai buku yang sama, pengajuan yang belum cair/ditolak dipindah ke kartu "Pengajuan Penarikan".
- `src/pages/LaporanPage.jsx` — rekap memakai rumus buku sampai akhir periode; baris bisa diklik ke buku "Sampai akhir <bulan>".
- Tes `npm run test:buku-tabungan` (32 cek). Semua 16 paket tes lulus, build berhasil. Error lint LaporanPage tetap 9 (semua lama).
- Belum: dicoba di browser dengan data asli, commit, deploy.
