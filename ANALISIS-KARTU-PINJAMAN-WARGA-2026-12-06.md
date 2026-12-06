# Analisa: Kartu Pinjaman per Warga di tab Pinjaman

Tanggal: 6 Desember 2026. Status: **analisa, belum ada kode yang diubah.**
Dirilis satu deploy bersama Buku Tabungan (branch `buku-tabungan`, belum di-commit).

## 1. Permintaan dan keputusan

Di `/simpan-pinjam` tab **Pinjaman**, bos ingin melihat riwayat per warga: total semua pinjaman, total yang aktif, dan riwayat cicilan. Satu warga bisa punya beberapa pinjaman (aktif dan lunas).

Keputusan (memakai usulan):
1. Ada saklar **Per Pinjaman** (tampilan sekarang) | **Per Warga** (baru).
2. Riwayat cicilan menampilkan pokok, dan jasa/admin bila datanya ada. Sisa dihitung dari pokok.
3. Pinjaman **ditolak** tampil di daftar warga, tetapi tidak ikut total dipinjam.
4. Dirilis bersama Buku Tabungan dalam satu deploy.

## 2. Kondisi sekarang (fakta kode)

| Hal | Temuan |
|---|---|
| Lokasi | `src/pages/PinjamanPage.jsx` (382 baris), tab "Pinjaman" di `SimpanPinjamPage.jsx`. |
| Daftar | Satu baris per pinjaman, filter status (SEMUA, PENDING, DISETUJUI, AKTIF, TERLAMBAT, LUNAS, DITOLAK; bendahara dengan persetujuan 2 tahap punya MENUNGGU_BENDAHARA), 10 per halaman, terbaru di atas. |
| Siapa melihat apa | Admin dan bendahara melihat semua pinjaman. Warga hanya pinjamannya sendiri (`loans.filter(warga_id)`). |
| Klik pinjaman | Membuka `PinjamanDetail` (lewat `setModal({ type: 'pinjaman_detail' })`): ringkasan, tombol setujui/cairkan/bayar/restrukturisasi, dan **Riwayat Pembayaran per pinjaman** dari tabel `payments`. |
| Nominal cicilan | `PinjamanDetail.getPaymentAmount` mengambil nilai pertama yang > 0 dari `jumlah_bayar`, `jumlah`, `total_bayar`, `pokok`, `nominal`. |
| Bayar sebelum aplikasi | `PinjamanDetail` sudah menghitung `paidBeforeSystem = jumlah − sisa − total payments` untuk pinjaman migrasi. |
| Data di aplikasi | `loans`, `payments`, dan `txns` sudah dimuat lengkap. **Tidak perlu query atau tabel baru.** |

## 3. Data live (MCP, hitungan saja)

| Hitungan | Nilai |
|---|---|
| Pinjaman | 47: AKTIF 18, LUNAS 24, DITOLAK 5 |
| Warga dengan lebih dari 1 pinjaman | 11 (paling banyak 6 pinjaman untuk satu warga) |
| Pinjaman tanpa warga | 0 |
| LUNAS tapi sisa ≠ 0 | 0 |
| Baris `payments` (cicilan) | 104, **semuanya** punya `loan_id` dan pinjamannya ada |
| Nominal cicilan | Semua ada di kolom `jumlah`; `jumlah_bayar` selalu kosong; `admin_fee_bayar` tidak pernah > 0 |
| Pinjaman (aktif/lunas) yang `jumlah − sisa` = total cicilan | 33 |
| Pinjaman yang sebagian dibayar **sebelum aplikasi** (`jumlah − sisa` > total cicilan) | 9 |
| Pinjaman yang cicilannya melebihi `jumlah − sisa` | 0 |
| Baris ANGSURAN di transaksi | 118, 91 di antaranya **tanpa** `loan_id` (dipecah per dompet) → tidak dipakai |
| Catatan "Pendapatan Jasa Admin" | 14, semuanya punya warga, hanya **1** yang punya `loan_id` |

Kesimpulan data:
- **Cicilan pokok** diambil dari `payments` (lengkap dan cocok dengan sisa pinjaman).
- **Jasa/admin** tidak bisa dipasangkan ke pinjaman tertentu dengan andal (13 dari 14 tanpa `loan_id`). Jadi jasa ditampilkan sebagai **total per warga**, bukan per cicilan.
- Pinjaman migrasi (9) diberi baris "Dibayar sebelum aplikasi", sama seperti `PinjamanDetail`.

## 4. Usulan tampilan

**Saklar** di atas filter status: `Per Pinjaman` | `Per Warga`. Hanya untuk admin dan bendahara; warga langsung melihat kartunya sendiri (§4.3).

### 4.1 Ringkasan komunitas (Per Warga)
```
Total pernah dipinjam   Rp 120.000.000   (42 pinjaman, tanpa yang ditolak)
Sisa pinjaman aktif     Rp  28.413.421   (18 pinjaman · 15 peminjam)
```

### 4.2 Daftar per warga
Urutan: sisa aktif terbesar dulu, lalu total dipinjam terbesar. 10 per halaman, dengan kotak cari nama.
```
Warga Contoh                                        Sisa Rp 5.000.000 ›
3 pinjaman · 1 aktif · 2 lunas · total dipinjam Rp 12.000.000
```
Filter status yang sudah ada tetap berlaku: misal "AKTIF" hanya menampilkan warga yang punya pinjaman aktif.

### 4.3 Kartu Pinjaman (klik nama warga)
```
🤝 KARTU PINJAMAN — Warga Contoh                    (angka contoh)
Total dipinjam Rp 12.000.000 · Sudah dibayar Rp 7.000.000 · Sisa Rp 5.000.000
3 pinjaman: 1 aktif · 2 lunas (· 1 ditolak, tidak dihitung)
Jasa/admin dibayar: Rp 240.000

PINJAMAN
6 Nov 2026  Rp 5.000.000  Usaha     AKTIF   terbayar 0%    sisa 5.000.000 ›
2 Mar 2026  Rp 4.000.000  Sekolah   LUNAS   terbayar 100%              ›
5 Jan 2026  Rp 3.000.000  Lainnya   LUNAS   terbayar 100%              ›

RIWAYAT CICILAN (paling lama di atas)
Tanggal      Untuk pinjaman        Bayar         Sisa pinjaman itu
—            5 Jan 2026 (3 jt)     1.000.000     2.000.000   dibayar sebelum aplikasi
10 Feb 2026  5 Jan 2026 (3 jt)     2.000.000             0   lunas
...
Jumlah                             7.000.000
```
- Klik satu pinjaman membuka `PinjamanDetail` yang sudah ada, jadi semua tombol (setujui, cairkan, bayar, restrukturisasi) tetap di satu tempat.
- Klik satu cicilan menampilkan rincian cicilan (tanggal, metode, keterangan, bukti).
- **Warga** melihat kartu yang sama untuk dirinya sendiri di atas daftar pinjamannya.

## 5. Teknis (rencana)

- `src/lib/kartuPinjaman.js` (fungsi murni):
  - `getKartuPinjaman(loans, payments, txns, wargaId)` → ringkasan, daftar pinjaman, riwayat cicilan dengan sisa berjalan **per pinjaman**, baris "dibayar sebelum aplikasi", total jasa/admin warga.
  - `getRekapPinjamanPerWarga(loans, payments)` → baris daftar per warga dan ringkasan komunitas.
  - Nominal cicilan memakai aturan yang sama dengan `PinjamanDetail.getPaymentAmount` (dipindah ke lib supaya satu sumber).
- `src/components/KartuPinjaman.jsx` — ringkasan, daftar pinjaman, riwayat cicilan, dan jendelanya.
- `src/pages/PinjamanPage.jsx` — saklar, daftar per warga, kartu untuk warga.
- Tes: hitungan (beberapa pinjaman, lunas/aktif/ditolak, migrasi, urutan, jumlah = `jumlah − sisa`) dan render.

## 6. Dampak dan risiko

| # | Hal | Penilaian |
|---|---|---|
| D1 | Saldo, pinjaman, cicilan | **Tidak berubah.** Hanya membaca data yang sudah dimuat. Tidak ada SQL dan tidak ada tulis ke database. |
| D2 | Kerahasiaan | Daftar per warga hanya untuk admin dan bendahara (sama dengan yang sekarang sudah melihat semua pinjaman). Warga hanya melihat kartunya sendiri. |
| D3 | Tombol aksi pinjaman | Tetap di `PinjamanDetail`, tidak diduplikasi. Alur setujui/cairkan/bayar tidak berubah. |
| D4 | Jasa/admin | Ditampilkan sebagai total per warga karena hanya 1 dari 14 catatan punya `loan_id`. Tidak dipaksa dipasangkan ke pinjaman. |
| D5 | Pinjaman migrasi | 9 pinjaman sebagian dibayar sebelum aplikasi. Ditampilkan sebagai satu baris "dibayar sebelum aplikasi" supaya jumlahnya tetap cocok dengan sisa. |
| D6 | Kinerja | 47 pinjaman dan 104 cicilan; perhitungan di aplikasi ringan. |
| D7 | Deploy | Satu deploy bersama Buku Tabungan. |

## 7. Temuan lain (di luar permintaan, belum diubah)

**Syarat tabungan untuk mengajukan pinjaman ikut menghitung angsuran.** Di `PinjamanPage.jsx` (±baris 127–131), saldo warga untuk syarat "minimal saldo tabungan" dihitung dari **semua** transaksi MASUK dana SP milik warga, termasuk ANGSURAN pinjaman. Ini masalah yang sama dengan rekap Laporan yang baru diperbaiki.

Akibatnya: warga yang rajin mengangsur tampak punya tabungan lebih besar, sehingga bisa lolos syarat minimal saldo padahal tabungannya kurang. Ini hanya berpengaruh kalau komunitas menyalakan "syarat pinjaman menabung".

Usulan: hitung dengan rumus buku tabungan (SIMPANAN dikurangi PENARIKAN). Ini mengubah siapa yang boleh mengajukan pinjaman, jadi **perlu keputusan bos terpisah**.

## 8. Yang perlu diputuskan

1. Perbaiki juga syarat tabungan untuk pengajuan pinjaman (§7) dalam deploy yang sama?

## 9. Keputusan dan status (6 Des 2026)

- Bos memilih **Kartu Pinjaman saja dulu**. Syarat tabungan untuk pengajuan pinjaman (§7) **belum** diubah.
- Koreksi §3: catatan jasa/admin yang lengkap ada di dompet `JASA_ADMIN` (25 baris, 22 punya warga, 9 punya `loan_id`), bukan hanya yang berketerangan "Pendapatan Jasa Admin" (14). Kartu menjumlahkan transaksi MASUK dompet `JASA_ADMIN` milik warga.
- Diimplementasikan:
  - `src/lib/kartuPinjaman.js` — `getKartuPinjaman`, `getRekapPinjamanPerWarga`, `getPaymentAmount` (dipakai juga oleh `PinjamanDetail`).
  - `src/components/KartuPinjaman.jsx` — isi kartu dan jendelanya (z-index 90, di bawah modal aplikasi supaya detail pinjaman tampil di atasnya).
  - `src/pages/PinjamanPage.jsx` — saklar Per Pinjaman | Per Warga (admin/bendahara), ringkasan komunitas, cari nama, 10 per halaman, filter status tetap berlaku; warga melihat "Kartu Pinjaman Saya".
- Tes `npm run test:kartu-pinjaman` (26 cek). Semua 17 paket tes lulus, build berhasil. Lint file baru bersih; error lama di `PinjamanDetail` (2) tidak bertambah.
- Belum: dicoba di browser dengan data asli, commit, deploy (satu deploy bersama Buku Tabungan).

## 10. Perbaikan syarat tabungan pengajuan pinjaman (§7) — disetujui 6 Des 2026

- Bos mengonfirmasi kasusnya nyata: ada warga dengan tabungan sekitar 20 rb yang lolos mengajukan pinjaman lagi.
- Live: 3 komunitas menyalakan `syarat_pinjaman_menabung`, minimal saldo Rp 0 – Rp 50.000.
- `PinjamanPage.jsx`: `mySaldo` sekarang `getSaldoTabunganGabungan(txns, savingScopeIds)` (baru, di `src/lib/bukuTabungan.js`), yaitu jumlah saldo buku tabungan tiap anggota cakupan. Angsuran dan pencairan pinjaman tidak ikut.
- Aturan keluarga tidak berubah: kepala keluarga memakai akumulasi tabungan anggota keluarga yang aktif; anggota bukan kepala keluarga tetap tidak bisa mengajukan; admin tetap bebas syarat.
- Pinjaman yang sudah berjalan atau sudah diajukan tidak terpengaruh. Syarat hanya dicek di layar (tombol "Ajukan Pinjaman"); pengecekan di server belum ada (pekerjaan terpisah).
- Tes ditambah di `test-buku-tabungan` (37 cek).
