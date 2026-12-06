# Analisa: Kunci Pengajuan Pinjaman bagi Warga yang Sering Telat Bayar Cicilan

Tanggal: 6 Desember 2026. Status: **sudah dikerjakan, belum di-commit; SQL 16 belum dijalankan** (lihat §10).
Rencana rilis: ikut deploy yang sama dengan Buku Tabungan, Kartu Pinjaman, dan Tunggakan (branch `buku-tabungan`).

## 1. Latar belakang

Pinjaman di komunitas berasal dari uang warga dan diberikan tanpa bunga. Pernyataan komitmen sudah ada di form pengajuan (warga mengetik "SAYA SETUJU"), dan himbauan juga sudah disampaikan langsung, tetapi masih ada warga yang berulang kali telat membayar cicilan.

Bos ingin aplikasi **otomatis mengunci pengajuan pinjaman berikutnya** bagi warga yang tercatat telat 2 kali atau lebih. Kunci hanya bisa dibuka oleh admin.

## 2. Keputusan bos

| # | Hal | Keputusan |
|---|---|---|
| K1 | Masa tenggang | **3 hari** setelah jatuh tempo. Bayar sampai hari ke-3 tepat waktu; hari ke-4 dihitung telat. Berlaku juga untuk tampilan tunggakan. |
| K2 | Batas kunci | Telat **2 kali atau lebih** → otomatis terkunci. Telat 1 kali tidak terkunci. |
| K3 | Cakupan hitungan | **Semua riwayat** pinjaman warga, dijumlah lintas pinjaman (contoh: pinjaman A telat 1× + pinjaman B telat 1× = 2× → terkunci). |
| K4 | Pinjaman lama | Pinjaman **tanpa tanggal cair** (data lama/migrasi, sudah hampir semua lunas) **diabaikan**. |
| K5 | Sedang nunggak | Tidak perlu aturan khusus: warga tidak bisa punya dua pinjaman aktif sekaligus (pengaturan "pinjaman ganda" mati). |
| K6 | Buka kunci | Tombol **"Buka Kunci"** khusus admin, dengan alasan wajib. Disimpan di database (perlu SQL). |
| K7 | Reset | Setelah admin membuka kunci, **hitungan kembali nol**. |
| K8 | Peringatan dini (telat 1×) | **Tidak dipakai.** |

## 3. Aturan hitung

Untuk satu warga (peminjam = kepala keluarga, sesuai aturan pinjaman yang sudah ada):

1. Ambil semua pinjaman warga itu yang **sudah cair dan tercatat tanggal cairnya** (`tanggal_dicairkan` terisi; status AKTIF, TERLAMBAT, atau LUNAS).
2. Buat jadwal cicilan seperti di analisa Tunggakan: jatuh tempo bulanan mulai 1 bulan setelah tanggal cair, pembayaran diisikan ke cicilan tertua dulu.
3. Satu cicilan dihitung **telat** bila:
   - sudah lunas tetapi tanggal pelunasannya **lebih dari 3 hari** setelah jatuh tempo, atau
   - belum lunas dan hari ini sudah lebih dari 3 hari setelah jatuh tempo.
4. Hanya cicilan dengan **jatuh tempo setelah tanggal buka kunci terakhir** yang dihitung (reset K7). Bila belum pernah dibuka kunci, semua dihitung.
5. **Terkunci** bila jumlah cicilan telat ≥ batas (bawaan 2).

Fungsi murni di `src/lib/tunggakanPinjaman.js` (atau berkas baru `kunciPinjaman.js`), memakai `getJadwalCicilan` yang sudah ada, supaya hitungannya sama persis dengan yang tampil di jadwal cicilan.

## 4. Simulasi data live (MCP, per 6 Des 2026, hanya hitungan, tanpa nama)

Tenggang 3 hari, hanya pinjaman yang tercatat tanggal cairnya:

| Hitungan | Warga |
|---|---|
| Langsung **terkunci** (telat ≥ 2×) | **1** |
| Telat 1× (belum terkunci) | 7 |

Sebagai pembanding: bila pinjaman lama tanpa tanggal cair ikut dihitung (tenggang 1 hari), yang terkunci menjadi 10 warga. Karena itu K4 penting supaya tidak salah kunci.

## 5. Tampilan

### 5.1 Warga yang terkunci, saat membuka tab Pinjaman

Menggantikan tombol/form "Ajukan Pinjaman", bentuknya sama dengan kotak "Fasilitas Pinjaman Terbatas" (syarat tabungan):

> 🔒 **Pengajuan Pinjaman Dikunci Sementara**
>
> Berdasarkan riwayat pembayaran cicilan sebelumnya, Bapak/Ibu tercatat **terlambat 2 kali** melewati jatuh tempo:
> • Pinjaman Ags 2026, cicilan ke-1: jatuh tempo 11 Sep, dibayar 8 Okt (terlambat 27 hari)
> • Pinjaman Ags 2026, cicilan ke-2: jatuh tempo 11 Okt, dibayar 12 Nov (terlambat 32 hari)
>
> Dana pinjaman ini adalah **uang bersama warga** dan dipinjamkan **tanpa bunga**, sehingga ketepatan membayar sangat penting agar warga lain juga bisa terbantu.
>
> Untuk sementara pengajuan pinjaman belum dapat dilakukan. **Silakan hubungi admin.**

Rincian diambil dari jadwal cicilan. Cicilan yang belum dibayar ditulis "belum dibayar (lewat N hari)".

Urutan pemeriksaan di tab Pinjaman tetap: bukan kepala keluarga → syarat tabungan → **kunci telat** → masih ada pinjaman berjalan → form.

### 5.2 Admin dan bendahara

- **Per Warga** (tab Pinjaman): label **🔒 Terkunci · telat 2×** di baris warga.
- **Kartu Pinjaman** warga: kotak rincian keterlambatan yang sama, tombol **"Buka Kunci"** (khusus admin) dengan isian alasan wajib, dan riwayat buka kunci (tanggal, oleh siapa, alasan).
- **Detail pengajuan** (PENDING) dari warga yang terkunci, misalnya pengajuan yang masuk sebelum aturan dinyalakan: catatan kuning "Warga ini tercatat telat N kali". Persetujuan tidak diblokir; keputusan tetap di admin.
- Admin dan bendahara tidak terkena kunci saat menginput pinjaman (sama seperti syarat tabungan).

### 5.3 Pengaturan (admin)

Di bagian pinjaman, dekat "Syarat pinjaman menabung":

> ☐ **Kunci pengajuan pinjaman bila terlambat bayar cicilan ≥ [2] kali**
> Keterlambatan dihitung bila cicilan dibayar lebih dari 3 hari setelah jatuh tempo. Admin dapat membuka kunci per warga.

**Bawaan mati.** Di live ada 51 komunitas; tidak ada yang terpengaruh sampai admin komunitasnya menyalakan.

## 6. Perubahan database (SQL 16, dijalankan bos di SQL Editor)

Tidak menyentuh saldo, dana, transaksi, pinjaman, maupun cicilan. Hanya menambah:

1. Kolom pengaturan di tabel `settings`:
   - `kunci_pinjaman_telat boolean not null default false`
   - `kunci_pinjaman_telat_batas integer not null default 2` (minimal 1)
2. Tabel baru `loan_unlocks` (catatan buka kunci):
   - `id text primary key`, `tenant_id text not null`, `warga_id text not null`, `tanggal date not null`, `alasan text not null`, `created_by text`, `created_by_nama text`, `created_at timestamptz default now()`
   - indeks `(tenant_id, warga_id, tanggal)`
   - RLS dan izin mengikuti pola tabel yang ada (`loans`, `payments`, `settings`).
   - Hanya tambah; tidak ada ubah/hapus dari aplikasi, supaya riwayatnya utuh.

Sebelum SQL dijalankan, aplikasi tetap aman: sinkron pengaturan sudah melewati kolom yang belum ada, dan bila tabel `loan_unlocks` belum ada, daftar buka kunci dianggap kosong.

## 7. Teknis (rencana)

| Berkas | Perubahan |
|---|---|
| `supabase-kunci-pinjaman-16-install.sql` | Kolom pengaturan dan tabel `loan_unlocks` (lihat §6). |
| `src/lib/kunciPinjaman.js` (baru) | `getRiwayatTelat(loans, payments, wargaId, { sejak, today })` dan `getStatusKunci(...)` → `{ terkunci, kali, batas, rincian[], bukaTerakhir }`. |
| `src/store/appStore.js`, `src/lib/supabaseSync.js` | Muat dan simpan `loan_unlocks`; aksi `bukaKunciPinjaman(wargaId, alasan)` (khusus admin). |
| `src/pages/PinjamanPage.jsx` | Kotak 🔒 untuk warga; label di Per Warga. |
| `src/components/KartuPinjaman.jsx` | Rincian keterlambatan, tombol Buka Kunci, riwayat buka kunci. |
| `src/components/PinjamanDetail.jsx` | Catatan kuning untuk pengajuan dari warga terkunci. |
| `src/pages/SettingsPage.jsx`, `src/constants.js` | Pengaturan hidup/mati dan batas. |
| Tes | `scripts/test-kunci-pinjaman.mjs`: telat tepat hari ke-3/ke-4, 1× tidak terkunci, 2× lintas pinjaman terkunci, pinjaman tanpa tanggal cair diabaikan, reset setelah buka kunci, pengaturan mati, tampilan kotak 🔒; tes SQL membaca berkas SQL 16. |

## 8. Dampak dan risiko

| # | Hal | Penilaian |
|---|---|---|
| D1 | Saldo, dana, pinjaman, cicilan | **Tidak berubah.** Kunci hanya menahan pengajuan baru. |
| D2 | Salah kunci karena tanggal input | Tanggal bayar adalah tanggal bendahara menginput. Menurut bos jarang mundur (kebanyakan transfer; manual biasanya diinput hari yang sama atau besoknya). Masa tenggang 3 hari ikut meredam. |
| D3 | Penegakan | Kunci dijalankan di aplikasi, sama seperti syarat tabungan dan larangan pinjaman ganda. Database memang mengizinkan aplikasi menulis langsung (pola yang sudah ada). Cukup untuk warga biasa. |
| D4 | Komunitas lain | Bawaan mati; tidak berpengaruh sampai dinyalakan. |
| D5 | Kerahasiaan | Warga hanya melihat rincian dirinya sendiri; admin/bendahara melihat semua. Tidak ada daftar penunggak untuk umum. |
| D6 | Saat dinyalakan pertama kali | 1 warga langsung terkunci (data 6 Des). Sebaiknya bos sudah tahu siapa sebelum menyalakan. |
| D7 | Deploy | Ikut deploy yang sama. SQL 16 dijalankan dulu, baru deploy. |

## 9. Keputusan tambahan

1. Yang boleh membuka kunci: **hanya admin**. Bendahara melihat status dan rincian, tanpa tombol.

## 10. Status pengerjaan (6 Des 2026)

| Bagian | Isi |
|---|---|
| `supabase-kunci-pinjaman-16-install.sql` | Kolom `kunci_pinjaman_telat` (bawaan mati) dan `kunci_pinjaman_telat_batas` (bawaan 2, 1–99); tabel `loan_unlocks` hanya tambah/baca (ubah dan hapus dicabut). Aman dijalankan ulang. Tidak memakai realtime: catatan ikut termuat saat aplikasi dibuka/di-refresh, dan langganan ke tabel yang belum ada tidak dipasang. |
| `src/lib/kunciPinjaman.js` | `getCicilanTelat`, `getStatusKunci`, `getWargaTerkunci`, `getBatasTelat`, `getRiwayatBukaKunci`. |
| `src/components/KunciPinjaman.jsx` | Kotak 🔒 untuk warga, label "🔒 Terkunci · telat N×", bagian kunci di Kartu Pinjaman (rincian, tombol Buka Kunci dengan alasan wajib, riwayat). |
| `src/pages/PinjamanPage.jsx` | Warga terkunci melihat kotak 🔒 menggantikan tombol Ajukan (urutan: bukan KK → syarat tabungan → kunci telat → pinjaman berjalan). Label di Per Warga. Kartu Pinjaman menerima status kunci; tombol hanya untuk admin. |
| `src/components/PinjamanDetail.jsx` | Catatan kuning pada pengajuan (PENDING/MENUNGGU_BENDAHARA/DISETUJUI) dari warga yang terkunci; persetujuan tidak diblokir. |
| `src/store/appStore.js`, `src/lib/supabaseSync.js` | `loanUnlocks` dimuat bersama data komunitas dan data pinjaman; aksi `bukaKunciPinjaman` (cek peran admin, alasan ≥ 3 huruf, simpan ke server dulu baru tampil). Bila SQL 16 belum dijalankan: muncul pesan "Jalankan SQL 16 dulu". |
| `src/pages/SettingsPage.jsx`, `src/constants.js` | Centang "Kunci Pengajuan bagi Warga yang Sering Telat Bayar" dan isian batas. |
| Tes | `scripts/test-kunci-pinjaman-sql.mjs` (12 cek, PGlite) dan `scripts/test-kunci-pinjaman.mjs` (33 cek): telat 1× tidak terkunci, 2× terkunci, hari ke-3 tenggang, lintas pinjaman, tanpa tanggal cair diabaikan, pengaturan mati, batas 3, reset setelah buka kunci, tampilan warga/admin/bendahara. |
| Verifikasi | 19 suite tes lulus, lint bersih (PinjamanDetail tetap 2 error lama), build berhasil. Belum dicoba di browser dengan data live. |

### Urutan rilis

1. Bos menjalankan `supabase-kunci-pinjaman-16-install.sql` di SQL Editor.
2. Commit, push, deploy.
3. Bos menyalakan "Kunci Pengajuan…" di Pengaturan komunitas (bawaan mati). Per 6 Des, 1 warga langsung terkunci.


### Revisi 6 Des 2026 — peringatan jadi pop-up

Atas permintaan bos: tombol **+ Ajukan Pinjaman** tetap tampil bagi warga yang terkunci. Peringatan kunci baru muncul sebagai **pop-up** saat tombol itu ditekan. Pop-up ditutup lewat tombol × atau **Mengerti**, tidak lewat klik di luar. Form pengajuan tidak terbuka. Isi teks peringatan tidak berubah. Komponen: `KunciPinjamanPopup` di `src/components/KunciPinjaman.jsx`.

### Revisi 6 Des 2026 — aturan telat & pinjaman cair manual

- **Telat** mengikuti aturan baru tunggakan (ANALISIS-TUNGGAKAN-CICILAN §10). Cicilan boleh kurang asal tiap bulan ada pembayaran. Yang dihitung telat:
  - bulan yang lewat tenggang tanpa pembayaran;
  - pelunasan (cicilan terakhir) yang terlambat atau belum lunas.
- **Pinjaman cair manual:** keputusan bos, "tanggal pinjaman = tanggal cair". Pinjaman yang sudah cair tanpa `tanggal_dicairkan` kini **ikut dihitung**, memakai tanggal pinjaman.
- **Pengecualian:** data migrasi lama tanpa tanggal cair (keterangan diawali "Migrasi", 14 pinjaman) tetap diabaikan, karena tanggalnya tanggal input.
- **Simulasi live** (6 Des 2026): **2 warga** langsung terkunci saat pengaturan dinyalakan; 7 warga telat 1×.
