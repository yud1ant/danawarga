# Analisa: Tunggakan Cicilan Pinjaman

Tanggal: 6 Desember 2026. Status: **sudah dikerjakan, belum di-commit** (lihat §9).
Rencana rilis: satu deploy bersama Buku Tabungan, Kartu Pinjaman, dan perbaikan syarat tabungan (branch `buku-tabungan`).

## 1. Permintaan dan keputusan

Bos ingin melihat warga yang menunggak cicilan. Jatuh tempo dihitung per bulan dari tanggal pinjaman.
Contoh: pinjam 3 Sep, cicilan pertama dibayar terlambat 6 Okt, November dan Desember belum disetor.

Keputusan bos:
1. **Masa tenggang 3 hari** setelah jatuh tempo (sempat diubah ke 1 hari, lalu dikembalikan bos ke 3 hari).
2. Jatuh tempo dihitung dari **tanggal cair** (`tanggal_dicairkan`). Kalau kosong (data lama/migrasi), pakai tanggal pinjaman.
3. **Warga melihat tunggakannya sendiri** di "Kartu Pinjaman Saya".

## 2. Kondisi sekarang (fakta kode dan data)

| Hal | Temuan |
|---|---|
| Kolom pinjaman | `tanggal`, `tanggal_dicairkan`, `jenis_pelunasan` (`angsur`/`sekaligus`), `jumlah_cicilan`, `jumlah`, `sisa`. Tidak ada kolom jatuh tempo atau jadwal cicilan. |
| `siklus_angsuran` | Diisi aplikasi (`bulanan`), tetapi **bukan kolom di database**, jadi tidak tersimpan. Semua dianggap bulanan. |
| Status TERLAMBAT | Ada di filter dan tampilan, tetapi **tidak ada kode yang mengisinya**. Tidak ada pinjaman berstatus TERLAMBAT di live. |
| Cicilan | Tabel `payments` per pinjaman (lihat analisa Kartu Pinjaman). Total dibayar = `jumlah − sisa` (cocok dengan payments, ditambah bayar sebelum aplikasi untuk data migrasi). |

Pinjaman aktif di live (18): angsur 1× (3), 2× (2), 3× (1), 4× (9), 12× (1), sekaligus (2). **6 pinjaman aktif tanpa tanggal cair** → memakai tanggal pinjaman.

## 3. Aturan hitung

Untuk pinjaman berstatus AKTIF atau TERLAMBAT:

- **Mulai** = `tanggal_dicairkan`, atau `tanggal` bila kosong.
- **Jumlah jatuh tempo** n = `jumlah_cicilan` untuk angsur (minimal 1); **1** untuk sekaligus.
- **Jatuh tempo ke-k** = mulai + k bulan (k = 1..n). Bila tanggalnya tidak ada di bulan itu (misal 31), dipakai tanggal terakhir bulan tersebut.
- **Nominal cicilan ke-k** = jumlah ÷ n, dibulatkan ke rupiah. Selisih pembulatan masuk ke cicilan terakhir, supaya totalnya tepat sama dengan nominal pinjaman.
- **Dianggap lewat** bila hari ini **lebih dari 3 hari** setelah jatuh tempo. Contoh: jatuh tempo 3 Des, masih tenggang sampai 6 Des, dan mulai 7 Des dihitung nunggak.
- **Wajib dibayar sampai hari ini** = jumlah nominal cicilan yang sudah lewat.
- **Sudah dibayar** = `jumlah − sisa`.
- **Tunggakan** = wajib − sudah dibayar (minimal 0). **Berapa kali** = jumlah cicilan lewat yang belum tertutup.
- **Lama terlambat** = hari sejak jatuh tempo tertua yang belum tertutup.
- **Jadwal**: pembayaran diisikan ke cicilan berurutan dari yang tertua. Tiap cicilan diberi status: lunas tepat waktu, lunas terlambat (tanggal pelunasan > jatuh tempo + 3 hari), sebagian, belum (lewat), atau belum jatuh tempo.

Pinjaman yang sudah lewat jatuh tempo terakhir dan belum lunas ditandai **"Lewat jatuh tempo akhir"**.

### Contoh (pinjaman Rp 3 jt, 4×, cair 3 Sep 2026)

| Jatuh tempo | Status per 6 Des 2026 |
|---|---|
| 3 Okt (Rp 750.000) | Lunas, dibayar 6 Okt (hari terakhir tenggang 3 hari, jadi masih tepat waktu) |
| 3 Nov (Rp 750.000) | **Belum**, terlambat 33 hari |
| 3 Des (Rp 750.000) | Masih tenggang (habis 6 Des) |
| 3 Jan (Rp 750.000) | Belum jatuh tempo |

Hasil per 6 Des: **Nunggak 1× · Rp 750.000 · 33 hari**; mulai 7 Des menjadi 2× · Rp 1.500.000 (dihitung dari jatuh tempo tertua yang belum dibayar, 3 Nov).

## 4. Simulasi data live (MCP, per 6 Des 2026, hanya hitungan)

Angka di tabel memakai tenggang 1 hari (simulasi awal). **Dengan tenggang 3 hari yang berlaku sekarang: 11 pinjaman menunggak, total Rp 9.803.200.**

| Hitungan | Nilai |
|---|---|
| Pinjaman aktif | 18 |
| Lancar (tidak ada tunggakan) | 6 |
| Menunggak | **12** (11 nunggak 1×, 1 nunggak 2×) |
| Total tunggakan | **Rp 10.803.200** |
| Lewat jatuh tempo akhir, belum lunas | 5 |
| Belum punya jatuh tempo yang lewat | 2 |

(Tenggang 3 hari: 11 menunggak, Rp 9.803.200, dicek ulang 6 Des.)

Angkanya cukup besar. Sebaiknya bos memeriksa beberapa nama di tampilan sebelum dipakai untuk menagih, terutama 6 pinjaman tanpa tanggal cair (data lama) dan pinjaman "angsur 1×" (3).

## 5. Usulan tampilan

1. **Filter NUNGGAK** di tab Pinjaman (Per Pinjaman dan Per Warga), di samping filter status yang ada. Ini filter hitungan, bukan status database.
2. **Label merah** "⚠️ Nunggak 1× · Rp 750.000 · 33 hari" di baris pinjaman, di daftar Per Warga (dijumlah per warga), dan di Kartu Pinjaman.
3. **Ringkasan** di Per Warga: kartu ketiga "Tunggakan", berisi total tunggakan dan jumlah penunggak.
4. **Jadwal Cicilan** per pinjaman di Kartu Pinjaman, seperti tabel contoh di §3.
5. **Warga** melihat label dan jadwal yang sama di "Kartu Pinjaman Saya".
6. Urutan Per Warga ketika filter NUNGGAK aktif: tunggakan terbesar dulu.

## 6. Teknis (rencana)

- `src/lib/tunggakanPinjaman.js` (fungsi murni, tanggal "hari ini" bisa dikirim supaya bisa dites):
  - `getJadwalCicilan(loan, payments, today)` → daftar jatuh tempo dengan nominal, status, tanggal pelunasan.
  - `getTunggakan(loan, payments, today)` → `{ nunggak, kali, nominal, hariTerlambat, lewatAkhir }`.
  - Konstanta `MASA_TENGGANG_HARI = 1` (satu tempat, mudah diubah).
- Tanggal dihitung sebagai tanggal kalender lokal (pakai helper tanggal lokal yang sudah ada), supaya tidak bergeser karena zona waktu.
- `kartuPinjaman.js`: rekap per warga dan kartu memakai hasil tunggakan.
- `KartuPinjaman.jsx` dan `PinjamanPage.jsx`: label, filter, ringkasan, jadwal.
- Tes: contoh Rydo per 4, 5, dan 6 Des, tenggang tepat 3 hari, tanggal 31, sekaligus, data tanpa tanggal cair, pembayaran lebih awal, lunas, pembulatan.

## 7. Dampak dan risiko

| # | Hal | Penilaian |
|---|---|---|
| D1 | Saldo, pinjaman, cicilan, status | **Tidak berubah.** Hanya dihitung untuk tampilan. Status tetap AKTIF; tidak ada SQL dan tidak ada tulis ke database. |
| D2 | Akurasi data lama | 6 pinjaman aktif tanpa tanggal cair dan pinjaman migrasi bisa terlihat menunggak padahal kesepakatannya berbeda. Ditampilkan apa adanya menurut aturan; admin bisa memeriksa lewat jadwal. |
| D3 | Kerahasiaan | Admin dan bendahara melihat semua; warga hanya tunggakannya sendiri. |
| D4 | Ketergantungan tanggal perangkat | "Hari ini" diambil dari perangkat pengguna. Jam perangkat yang salah bisa menggeser hitungan. |
| D5 | Filter TERLAMBAT lama | Diganti filter NUNGGAK (lihat §8). |
| D6 | Deploy | Ikut deploy yang sama. |

## 8. Keputusan tambahan

1. Filter **TERLAMBAT** (selalu kosong) diganti filter **NUNGGAK**.
2. Ringkasan tunggakan di **Dashboard** dikerjakan sekarang, **khusus admin dan bendahara**. Warga tetap hanya melihat tunggakannya sendiri di "Kartu Pinjaman Saya".

## 9. Status pengerjaan (6 Des 2026)

| Bagian | Isi |
|---|---|
| `src/lib/tunggakanPinjaman.js` | Baru. `MASA_TENGGANG_HARI = 1`, `getJadwalCicilan`, `getTunggakan`, `getRingkasanTunggakan`. |
| `src/components/KartuPinjaman.jsx` | Label `TunggakanBadge` per pinjaman dan total di kartu; tombol "Lihat jadwal cicilan" untuk pinjaman berjalan. |
| `src/pages/PinjamanPage.jsx` | Filter NUNGGAK menggantikan TERLAMBAT; label di baris pinjaman; Per Warga: kartu "Tunggakan" (klik = filter NUNGGAK), urut tunggakan terbesar. Kartu Pinjaman Saya (warga) ikut menampilkan tunggakan dan jadwal. |
| `src/pages/Dashboard.jsx` | Bagian "⚠️ Tunggakan Cicilan" (admin/bendahara): total, jumlah penunggak dan pinjaman, yang lewat jatuh tempo akhir, 5 penunggak terbesar, tautan ke Simpan Pinjam. Bila tidak ada: "✓ Semua cicilan lancar". |
| Tes | `scripts/test-tunggakan-pinjaman.mjs` (32 cek): contoh Rydo per 3/6/7 Des, tenggang tepat 3 hari (bayar hari ke-3 tepat waktu, hari ke-4 terlambat), tanggal cair ditampilkan, tanggal 31, sekaligus, tanpa tanggal cair, bayar sebagian, bayar di muka, status non-aktif, pembulatan, ringkasan, tampilan label & jadwal. |
| Verifikasi | 18 suite tes lulus, lint bersih untuk berkas yang diubah, build berhasil. Belum dicek di browser dengan data live. |

| Tanggal tampil | Koreksi dari bos: tanggal yang ditampilkan di kartu, daftar pinjaman, dan detail sebelumnya `tanggal` (pengajuan). Sekarang pinjaman yang sudah cair menampilkan **"Cair <tanggal cair>"**; detail menampilkan "Diajukan … · Cair …"; jadwal menulis "Dihitung dari tanggal cair …". Hitungan jatuh tempo sejak awal sudah memakai tanggal cair. Data live: 12 dari 18 pinjaman aktif punya tanggal cair (2 di antaranya berbeda dari tanggal pengajuan), cocok dengan tanggal transaksi pencairannya. |

Tidak ada SQL, tidak ada tulis ke database, saldo dan status pinjaman tidak berubah.

## 10. Revisi aturan: cicilan boleh tidak penuh (6 Des 2026)

**Keputusan bos:** cicilan boleh dibayar kurang dari nominal jadwal. Yang penting setiap bulan **ada pembayaran, berapa pun**. Kekurangannya boleh ditutup saat pelunasan.

**Contoh kasus:** pinjaman Rp 2 jt, 4×, dibayar Rp 400 rb (2 Okt), Rp 400 rb (1 Nov), Rp 450 rb (2 Des). Aturan lama (penuh, isi cicilan tertua dulu) mencatat telat 2×. Aturan baru: telat 0×.

**Aturan baru** (batas = jatuh tempo + 3 hari tenggang):
1. **Cicilan ke-k selain yang terakhir** dianggap tepat waktu bila:
   - ada pembayaran berapa pun dengan tanggal setelah batas cicilan sebelumnya dan paling lambat batas cicilan ini (untuk ke-1: sejak cair); atau
   - total yang sudah dibayar sampai batas ini sudah ≥ k × nominal (sudah bayar di muka, atau pinjaman sudah lunas).
2. Jika lewat batas tanpa itu:
   - **telat, sudah dibayar** bila setelahnya ada pembayaran;
   - **belum** bila sejak batas sebelumnya belum ada pembayaran sama sekali (= nunggak).
3. **Cicilan terakhir (pelunasan)**: sisa pinjaman harus lunas paling lambat batasnya.
   - lunas tepat waktu;
   - lunas terlambat;
   - **belum** (= nunggak sebesar sisa).
4. **Kunci pinjaman** menghitung: telat-sudah-dibayar, belum, dan pelunasan yang terlambat atau belum lunas.
5. **Nunggak (Dashboard/kartu)**:
   - cicilan berstatus *belum*;
   - nominal = nominal jadwal tiap cicilan *belum* (untuk cicilan terakhir: sisa pinjaman), paling besar sebesar sisa pinjaman.

**Dampak:**
- Hanya cara menghitung dan tampilan; data dan saldo tidak berubah.
- Warga yang rutin bayar walau kurang tidak lagi dianggap telat atau nunggak, kecuali di pelunasan.
- Angka live dihitung ulang setelah kode selesai (§11).

## 11. Status revisi §10 (6 Des 2026)

**Kode yang diubah:**
- `getJadwalCicilan` memakai aturan §10. Status baru: `dibayar` (bisa `tertutup` oleh bayar di muka), `telat_dibayar`, `belum`; cicilan terakhir: `lunas`, `lunas_telat`, `belum`.
- Tunggakan hanya menghitung status `belum`.
- Kunci pinjaman menghitung `telat_dibayar`, `lunas_telat`, dan `belum`.
- Tampilan jadwal per bulan: "✓ Dibayar 2 Okt · Rp 400.000", "⚠️ Belum ada pembayaran", "⚠️ Sisa Rp … belum lunas". Cicilan terakhir diberi tanda "(pelunasan)".
- Tanggal tampil pinjaman yang sudah cair tanpa tanggal cair = tanggal pinjaman (label "Cair").

**Tes:**
- `test:tunggakan-pinjaman`: 41 cek, termasuk contoh kasus 400/400/450 rb.
- `test:kunci-pinjaman`: 12 + 40 cek.
- Semua 19 kelompok tes lulus. Belum di-build atau di-commit (permintaan bos).

**Simulasi live** (MCP, hitungan saja, per 6 Des 2026, aturan baru dalam SQL):

| | Aturan lama | Aturan baru |
|---|---|---|
| Pinjaman nunggak | 11 · Rp 9.803.200 | **8 · Rp 7.753.200** (5 komunitas) |
| Terkunci, hanya pinjaman bertanggal cair | 1 warga (7 telat 1×) | **1 warga** (5 telat 1×) |
| Terkunci, bila pinjaman non-migrasi tanpa tanggal cair ikut | – | **2 warga** (7 telat 1×) |

**Keputusan bos:** pinjaman non-migrasi tanpa tanggal cair ikut dihitung (tanggal pinjaman = tanggal cair) → 2 warga terkunci.
