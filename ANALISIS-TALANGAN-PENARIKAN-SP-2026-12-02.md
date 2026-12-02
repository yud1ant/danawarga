# Analisa Dampak — Talangan Penarikan Simpanan SP

Tanggal: 2 Desember 2026 · Status: **ANALISA SAJA, belum ada kode yang diubah**

---

## 1. Masalah

Pinjaman boleh mengambil dana dari banyak dompet, sedangkan penarikan tabungan hanya boleh dari kas SP. SP juga boleh dipinjamkan sampai nol, karena tidak ada cadangan untuk SP.

Contoh:
- Kas yang bisa dipinjam 10 jt, di antaranya SP 2 jt.
- Warga ingin menarik tabungannya sendiri 3–5 jt.
- Penarikan **ditolak**, padahal total kas komunitas cukup.

Penolakan terjadi di dua tempat:

| Lokasi | Kapan |
|---|---|
| `src/store/appStore.js:1136` | Warga mengajukan penarikan: nominal dibatasi kas SP |
| `src/store/appStore.js:1179` | Bendahara mencairkan: dicek ulang terhadap kas SP |

Kas SP = saldo buku SP − piutang SP − penarikan yang sedang antre (`src/lib/withdrawalLiquidity.js`).

## 2. Keputusan yang sudah disepakati

1. **Talangan dipilih manual oleh admin** saat menyetujui penarikan.
   - Kekurangan kas SP diambil dari satu atau beberapa dompet yang `bisa_dipinjam`.
   - Batas tiap dompet adalah kapasitas pinjamnya: saldo − cadangan − piutang. Dompet arisan tidak termasuk.
   - Total talangan harus **pas** sama dengan kekurangan.
2. **Bendahara hanya mencairkan.** Uang baru pindah dompet saat dicairkan (dengan bukti), bukan saat disetujui.
3. **Pengembalian talangan otomatis.** Pengembalian diambil hanya dari **bagian SP** setiap angsuran pinjaman, setelah angsuran dibagi sesuai proporsi. Talangan yang paling lama dilunasi lebih dulu (FIFO).
4. **Talangan adalah piutang antar dompet, bukan piutang warga.**
   - Tidak masuk kartu Piutang Dashboard.
   - Tampil di kartu per dompet ("Ditalangkan ke SP" / "Utang talangan") dan di bagian Laporan "Talangan Antar Dana".
5. Setoran tabungan baru **tidak** dipakai untuk melunasi talangan. Opsi 1 dipilih, supaya kas SP untuk penarikan berikutnya tidak tipis lagi.

## 3. Fakta kode yang menentukan desain

| Fakta | Lokasi | Dampak ke desain |
|---|---|---|
| Saldo buku SP **tidak** dihitung dari ANGSURAN dan "pencairan pinjaman"; piutang dihitung terpisah | `utils.js:398` `deriveSpFundSaldo`, SQL `transaction_balance_effect` | Angsuran tidak mengubah saldo buku, tapi menurunkan piutang, sehingga kas SP naik. Transfer talangan **mengubah** saldo buku. Simulasi di §5 sudah memakai aturan ini. |
| Pinjaman mengambil SP dulu, lalu dompet lain, dan menyimpan `proporsi` | `appStore.js:905` | Tidak diubah. Bagian dompet lain tetap kembali otomatis lewat proporsi; itu bukan talangan. |
| Angsuran masuk lewat **2 jalur**: (a) admin input `appStore.js:1057`, (b) RPC server `finalize_multi_payment_report` (laporan transfer warga, file SQL 09) | — | Pengembalian otomatis harus menangkap **kedua jalur**, jadi paling aman dikerjakan di **server**. |
| Transfer antar dompet sudah ada sebagai RPC `post_fund_transfer`: mengunci baris dompet, memakai idempotency key, dan menolak kalau melebihi kas efektif dompet asal | SQL 08, `src/lib/fundTransferRpc.js` | Talangan dan pengembaliannya **memakai jenis transaksi yang sama** (`TRANSFER_ANTAR_DANA`) dengan tambahan `metadata.talangan`. |
| Balance guard server menghitung saldo dompet dari buku besar | SQL 10 | Transfer lewat insert transaksi otomatis aman untuk saldo. |
| Ada "stempel talangan" lama (`txn.talangan`) yang hanya berupa label untuk pengeluaran minus | `appStore.js:416` | **Beda fitur.** Kunci metadata baru memakai nama `talangan_sp`, supaya tidak tertukar dengan kolom `talangan` lama. |
| Tabel `withdrawals` belum punya kolom metadata | cek MCP | Perlu kolom baru `talangan_plan jsonb` untuk rencana talangan dari admin. |

## 4. Data live (MCP, hitungan saja, 2 Des 2026)

| Item | Jumlah |
|---|---|
| Penarikan antre (PENDING/DISETUJUI) | **0**, jadi aman untuk perubahan status |
| Total penarikan sepanjang waktu | 10, dari 2 komunitas |
| Transaksi TRANSFER_ANTAR_DANA | 48, semua di 1 komunitas, yang juga memakai balance guard |
| Transaksi dengan stempel talangan lama | 9, tidak disentuh |
| Pinjaman aktif | 18, di antaranya 4 multi-dompet |
| Dompet SP yang punya cadangan > 0 | 2 dari 26 |
| Komunitas dengan balance guard | 1 |

## 5. Simulasi pencatatan

**Kondisi awal:**

| Dompet | Saldo buku | Piutang | Kas tersedia |
|---|---|---|---|
| SP | 6 jt | 4 jt (pinjaman Budi, 100% SP) | 2 jt |
| Kas RT | 5 jt | 0 | 5 jt |
| Kas Sosial | 3 jt | 0 | 3 jt |

Warga A (tabungan 5 jt) menarik **5 jt**.

**Pengajuan:** status PENDING, belum ada transaksi.

**Admin menyetujui:**
- Status DISETUJUI.
- `talangan_plan = [{dari: Kas RT, 2 jt}, {dari: Kas Sosial, 1 jt}]`
- Belum ada transaksi.

**Bendahara mencairkan** (server mengecek ulang kapasitas dompet penalang):

| # | Jenis | Dompet | Masuk | Keluar |
|---|---|---|---|---|
| 1–2 | TRANSFER_ANTAR_DANA (talangan_sp) | Kas RT → SP | 2 jt | 2 jt |
| 3–4 | TRANSFER_ANTAR_DANA (talangan_sp) | Kas Sosial → SP | 1 jt | 1 jt |
| 5 | PENARIKAN | SP | | 5 jt |

Hasilnya:
- SP: saldo buku 4 jt, piutang 4 jt, kas 0.
- Kas RT: 3 jt. Kas Sosial: 2 jt.
- Talangan yang belum kembali: RT 2 jt, Sosial 1 jt.

**Angsuran Budi 1,5 jt:**
- ANGSURAN SP 1,5 jt. Piutang turun menjadi 2,5 jt, kas SP 1,5 jt.
- Lalu transfer pengembalian SP → Kas RT 1,5 jt.
- Sisa talangan: RT 0,5 jt, Sosial 1 jt.

**Angsuran 1,5 jt:**
- Pengembalian SP → RT 0,5 jt dan SP → Sosial 1 jt.
- Talangan **lunas**.

**Angsuran 1 jt:** tetap di SP.

**Akhir:**
- SP: saldo buku 1 jt, kas 1 jt.
- Kas RT 5 jt dan Kas Sosial 3 jt, keduanya **utuh**.
- Total kas turun 5 jt, sama dengan uang yang diterima Warga A. ✅

**Pinjaman multi-dompet** (SP 50% / RT 50%): angsuran 500 rb dibagi 250 rb ke SP dan 250 rb ke RT seperti sekarang. Hanya 250 rb bagian SP yang dipakai melunasi talangan.

## 6. Rancangan teknis (usulan)

### 6.1 Database (SQL 15, dijalankan bos di SQL Editor)

- `alter table withdrawals add column talangan_plan jsonb`, nullable.
- RPC `dw_cairkan_penarikan_talangan(tenant, withdrawal_id, bukti, actor)`, **satu transaksi atomik**:
  1. Kunci baris penarikan dan dompet terkait.
  2. Pastikan status DISETUJUI.
  3. Cek ulang kapasitas tiap dompet penalang dan saldo tabungan warga.
  4. Insert pasangan transfer talangan dengan idempotency key `TALANGAN:<wd_id>:<fund>`.
  5. Insert PENARIKAN SP dan ubah status menjadi APPROVED.
  6. Kalau satu langkah gagal, **semuanya batal**. Tidak ada kondisi "transfer sudah masuk, penarikan gagal".
- **Trigger** `after insert on transaksi` untuk `jenis_txn='ANGSURAN' and dana='SP'`:
  1. Hitung sisa talangan per dompet dari buku besar (talangan keluar − pengembalian), urut FIFO.
  2. Insert transfer pengembalian sebesar `min(jumlah angsuran, sisa talangan)`, dengan idempotency key `TALANGAN_BALIK:<txn_angsuran_id>:<fund>`.
  3. Trigger ini menangkap kedua jalur angsuran, termasuk jalur RPC 09 dan jalur sinkron dari input admin.
- Fungsi baca `dw_talangan_sp_status(tenant)`: sisa per dompet dan riwayatnya, untuk kartu dan laporan.
- Rollback: drop trigger dan RPC. Kolom `talangan_plan` boleh tetap ada karena tidak dipakai.

### 6.2 Aplikasi

| File | Perubahan |
|---|---|
| `src/lib/withdrawalLiquidity.js` | Tambah `getTalanganCapacity(fin)`: kas SP + kapasitas dompet lain yang bisa dipinjam. |
| `appStore.js` `addWithdrawal` (:1136) | Batas pengajuan warga menjadi **kas SP + kapasitas talangan**. Pesan untuk warga tetap sederhana. |
| `appStore.js` `approveWithdrawal` (:1151) | Menerima `talangan_plan`; wajib diisi kalau nominal > kas SP. |
| `appStore.js` `cairkanWithdrawal` (:1164) | Kalau ada `talangan_plan`, panggil RPC atomik. Kalau tidak ada, jalur lama tidak berubah. |
| `TransaksiPage.jsx` (:1639) | Panel pilih dompet penalang: input per dompet, batas maksimal, total harus pas. |
| `Dashboard.jsx` / `LaporanRTPage.jsx` kartu dompet | Baris "Ditalangkan ke SP" untuk dompet penalang dan "Utang talangan" untuk SP. **Tampilan saja.** |
| `LaporanPage.jsx` | Bagian "Talangan Antar Dana". |
| `utils.js` `computeFin` | Tambah `talanganByFund`, **tanpa** mengubah `totalPiutang` atau `piutangByFund`. |

## 7. Dampak dan risiko

| # | Risiko | Tingkat | Mitigasi |
|---|---|---|---|
| R1 | **Saldo tabungan warga** berubah tanpa sengaja | Kritis | Saldo warga hanya dihitung dari SIMPANAN − PENARIKAN di SP. Transfer tidak punya `warga_id`, jadi saldo warga tidak tersentuh. Akan diuji. |
| R2 | Kas Efektif terpotong dua kali | Tinggi | Talangan **tidak** masuk `piutangByFund` atau `totalPiutang`. Uang sudah benar-benar dipindah lewat transfer. |
| R3 | Transfer sudah masuk tapi penarikan gagal (atau sebaliknya) | Tinggi | Semua langkah dalam satu RPC atomik dengan idempotency key. |
| R4 | Pengembalian dobel karena dua admin input angsuran bersamaan, atau sinkron ulang | Tinggi | Trigger di server, kunci baris dompet SP, idempotency key per transaksi angsuran. |
| R5 | Angsuran yang dihapus atau diedit setelah talangan dibayar | Sedang | Pengembalian **tidak** dibatalkan otomatis. Admin dapat peringatan; koreksi lewat transfer manual. *(Perlu keputusan bos.)* |
| R6 | Aplikasi di HP warga masih versi lama | Sedang | Jalur lama tetap ada. Penarikan tanpa talangan berjalan seperti biasa; versi lama hanya tidak melihat panel talangan. |
| R7 | Laporan pemasukan/pengeluaran ikut menghitung transfer talangan | Sedang | TRANSFER_ANTAR_DANA sudah punya penanganan sendiri. Akan dicek di semua laporan. |
| R8 | Komunitas tanpa balance guard (51 dari 52) | Sedang | Saldo dompet di sana di-update lewat `funds.saldo`. RPC harus meng-update saldo dengan cara yang sama seperti `post_fund_transfer`. Akan diuji di kedua mode. |
| R9 | Dompet penalang ternyata kurang saat dicairkan (dipakai pinjaman lain di antara persetujuan dan pencairan) | Rendah | RPC menolak dengan pesan jelas; admin mengubah rencana talangan. |
| R10 | Tertukar dengan stempel talangan lama | Rendah | Nama kunci berbeda (`talangan_sp`). Data lama (9 transaksi) tidak disentuh. |

**Yang tidak berubah:** aturan pinjaman, proporsi, perhitungan saldo tabungan warga, transaksi lama, penarikan yang tidak butuh talangan, dan total kas komunitas.

## 8. Rencana uji

1. **Uji SQL PGlite** (pola seperti SQL 12–14):
   - Simulasi §5 persis dengan angka di atas.
   - Pinjaman multi-dompet.
   - FIFO lintas dua dompet.
   - Idempotency (pencairan dan angsuran dipanggil dua kali).
   - Rollback kalau satu langkah gagal.
   - Mode dengan dan tanpa balance guard.
   - Saldo tabungan setiap warga sebelum dan sesudah harus identik (kecuali penarik).
2. **Uji unit** untuk `getTalanganCapacity` dan validasi panel (total harus pas, tidak melebihi kapasitas).
3. **Uji lokal** lewat `vite preview`: alur ajukan → setujui dengan talangan → cairkan → angsuran.
4. Setelah SQL 15 live: cek MCP (hitungan saja). Pastikan trigger terpasang, dan sisa talangan = 0 di semua komunitas sebelum fitur dipakai.

## 9. Perlu keputusan bos

1. ~~R5~~ **DIPUTUSKAN (2 Des):** opsi A, peringatan dan koreksi manual lewat transfer. Catatan: aplikasi tidak punya menu hapus transaksi, hanya koreksi.
2. **DIPUTUSKAN (2 Des):** fitur talangan aktif otomatis kalau modul Simpan Pinjam aktif (`sp_aktif`). Tidak ada saklar terpisah.
3. **DIPUTUSKAN (2 Des):** yang memilih talangan hanya **admin**. Bendahara hanya mencairkan.

### Tambahan yang disetujui (2 Des)

1. **Lunasi talangan manual.** Tombol untuk admin, dipakai untuk kasus jarang: pinjaman macet, atau tidak ada pinjaman yang sumbernya SP.
   - Sumber pelunasan dari kas SP yang tersedia, termasuk setoran tabungan.
   - Dicatat sebagai transfer `talangan_sp` jenis pengembalian.
   - Ada info umur talangan, misalnya "sudah 3 bulan belum kembali".
2. **Dompet penalang** yang masih punya talangan tidak boleh diarsip atau dihapus.
3. **Modul SP** tidak bisa dimatikan selama masih ada talangan; muncul peringatan.
4. **Warga** tidak melihat detail talangan. Status penarikan tampil seperti biasa; talangan hanya terlihat di Laporan pengurus.
5. **Batas pengajuan warga** = kas SP + kapasitas talangan dompet lain.
6. **Penarikan ditolak** setelah disetujui: rencana talangan batal. Tidak ada uang yang dibalik, karena belum ada yang pindah.
7. **Backup/ekspor:** `talangan_plan` dan data talangan ikut tersimpan.

## 10. Urutan kerja (setelah disetujui)

0. Bos membuat backup pg_dump sebelum mulai.

1. SQL 15 dan uji PGlite.
2. Kode aplikasi dan uji unit.
3. Build lokal dan uji alur.
4. Bos menjalankan SQL 15 di live, lalu saya cek lewat MCP.
5. Deploy, digabung dengan perubahan lain supaya hemat kredit Netlify.

## 11. Status implementasi (2 Des 2026, branch `talangan-sp`, belum di-commit)

**Database: `supabase-talangan-sp-15-install.sql` (BELUM dijalankan di live)**

- Kolom `withdrawals.talangan_plan`.
- RPC atomik `dw_cairkan_penarikan_talangan`.
- Trigger `zz_talangan_sp_after_angsuran`: pengembalian FIFO otomatis.
  - Tidak pernah menggagalkan angsuran.
  - Idempotent per transaksi angsuran.
- RPC `dw_lunasi_talangan_sp`.
- Semua helper berada di `danawarga_private`, sehingga tidak bisa dipanggil browser.
- Saldo SP untuk pengecekan dihitung dari buku besar (sama dengan aplikasi). Ini penting karena data live menunjukkan 8 dari 26 dompet SP punya `funds.saldo` yang berbeda dari buku besar.
- RPC 09 (laporan transfer warga) tidak bentrok, karena RPC itu hanya menjumlah transaksi miliknya sendiri (`source_report_id`).

**Aplikasi**

| File | Isi |
|---|---|
| `src/lib/withdrawalLiquidity.js` | Kapasitas talangan, validasi rencana, sisa talangan FIFO dari buku besar, riwayat, umur talangan. Penarikan antre yang sudah punya rencana talangan hanya memakan bagian SP-nya. |
| `src/lib/talanganRpc.js` | Pemanggil kedua RPC. |
| `src/store/appStore.js` | Batas pengajuan = kas SP + talangan; `approveWithdrawal(wdId, plan)`; `cairkanWithdrawalTalangan`; `lunasiTalanganManual`. Penarikan tanpa talangan tetap memakai jalur lama. |
| `TalanganPlanPanel.jsx` + `TransaksiPage.jsx` | Panel pilih dompet untuk admin: Setujui + Talangan / Atur / Ubah Talangan. Bendahara melihat ringkasan talangan. |
| `TarikSimpananForm.jsx` | Warga melihat "Dana Siap Ditarik" (total saja). |
| `Dashboard.jsx` | Baris "Ditalangkan ke SP" dan "Utang talangan", hanya untuk admin/bendahara dan hanya sebagai informasi. Kas efektif tidak berubah. |
| `TalanganSpCard.jsx` + `LaporanPage.jsx` | Kartu "Talangan Antar Dana": sisa, umur (peringatan ≥ 90 hari), riwayat, tombol Lunasi manual (admin). |
| `SettingsPage.jsx` | Modul SP tidak bisa dimatikan, dan dompet penalang tidak bisa dihapus atau diarsip, selama masih ada talangan. |

**Tes:** `npm run test:talangan-sp`
- SQL: 106 cek. Simulasi §5 di mode balance guard dan biasa, semua penolakan, idempotency, pelunasan manual, trigger gagal tanpa menggagalkan angsuran, isolasi antar komunitas.
- Logika JS: 25 cek.
- Render UI: 19 cek.
- Semua 15 paket tes proyek lulus. Lint tanpa error baru. Build OK.

**Urutan rilis wajib:** SQL 15 dijalankan di live dan dicek lewat MCP **sebelum** dist baru di-deploy. Kalau dist baru naik lebih dulu, persetujuan yang memakai talangan gagal tersimpan karena kolomnya belum ada.

### Revisi 2 Des 2026 (sebelum SQL 15 dijalankan)
- **Talangan penuh saat kas SP 0 atau minus.** Server sekarang menghitung kas SP minimal 0, sama seperti aplikasi. Sebelumnya, kalau buku SP lebih kecil dari piutangnya (data lama), aplikasi menyetujui talangan penuh tetapi server menolak saat dicairkan. Saldo SP tetap tidak berubah karena talangan masuk lalu langsung keluar sebagai penarikan. Tes SQL ditambah untuk kas SP 0 dan kas SP minus (124 cek).
- **Panel talangan admin** menampilkan "Tersedia" untuk setiap dompet yang boleh menalangi, termasuk yang tersedianya 0, dengan rincian saldo, dipinjam warga, cadangan, dan talangan penarikan lain.
