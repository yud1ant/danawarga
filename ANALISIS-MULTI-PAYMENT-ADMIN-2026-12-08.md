# Analisa Dampak — Form Gabungan "Multi Payment" untuk Admin & Bendahara

Tanggal: 8 Des 2026 · Status: **ANALISA SAJA, belum ada kode/SQL yang diubah**

## 1. Pertanyaan

Bisakah menu "Pilih Jenis Transaksi Masuk" (Admin/Bendahara) ditambah **satu form gabungan**
seperti menu pembayaran warga, sehingga iuran + tabungan + angsuran (+ lain-lain) **satu warga**
dicatat sekaligus? Ketua Dawis/Koordinator tetap alur sekarang.

**Jawaban singkat: BISA, dan aman untuk saldo kalau disimpan lewat satu RPC server-side
(satu transaksi database: semua item masuk atau semua batal).** Disarankan **menambah** tombol
baru, bukan mengganti tombol lama.

## 2. Kondisi sekarang (hasil cek kode)

### 2a. Menu & form admin
- Menu: `MasukPilihForm` di `src/components/Modal.jsx:503` (modal `masuk_pilih`, dibuka dari
  tombol "+ Dana Masuk" di `src/pages/TransaksiPage.jsx:1252` & `:1473`).
- Tiap tombol membuka form sendiri, dan **cara simpannya berbeda-beda**:

| Tombol | Form | Cara simpan sekarang |
|---|---|---|
| Catat Iuran Warga | `IuranForm.jsx` (modal `iuran`) | `store.addTxn('IURAN', …)` per bulan — **tulis langsung dari HP** (client), bukan RPC. Cek dobel bulan hanya di HP (`paidMonthsByFund`). |
| Simpanan Warga (SP) | `SimpananForm.jsx` | `store.addTxn('SIMPANAN','SP',…)` — client. |
| Pembayaran Angsuran | `AngsuranPilihForm` → `PinjamanDetail.jsx` | `store.addPayment()` (`appStore.js:1029`) — client: tulis transaksi ANGSURAN per proporsi dana + JASA_ADMIN, insert `payments`, update `loans.sisa`. **Tidak atomik** (beberapa tulis terpisah). |
| Lain-Lain | `LainLainForm` | Sudah lewat RPC `post_financial_transaction` (flag `FINANCIAL_TRANSACTION_RPC_ENABLED`) ke dompet `LL`. |
| Saldo Awal / Penyesuaian | `BalanceTransactionForm` | RPC `post_balance_transaction` — bukan per warga. |

- Ketua Dawis (`isKolektor` tanpa admin/bendahara): iuran & lain-lain masuk ke Kas Dawis
  (`addDawisCollectionItem`), tombol SP/angsuran disembunyikan. Final lewat `finalize_dawis_collection`.

### 2b. Multi payment warga
- Warga (`TransferPaymentPage.jsx`, `buildItems()` baris ~375) membuat **laporan transfer**
  (`transfer_reports`, status `MENUNGGU_KONFIRMASI`) berisi `items[]` jenis:
  `iuran, arisan, simpanan, tabungan_keluarga, simpanan_goal, angsuran, biaya_admin, donasi`.
- Admin approve di `TransaksiPage.jsx:909` → RPC **`finalize_multi_payment_report`**
  (SQL 09, sudah live, flag `VITE_MULTI_PAYMENT_RPC_ENABLED=true`).
- Kelebihan RPC 09 (yang mau kita pakai ulang logikanya):
  - Satu panggilan = satu transaksi DB; gagal satu item → semua batal.
  - Kunci semua `funds` tenant + `loans` terkait (`for update`) → anti balapan.
  - Iuran: advisory lock per warga/dompet/bulan + tolak kalau bulan itu sudah tercatat (anti dobel
    di server, bukan cuma di HP).
  - Angsuran: cek status AKTIF/TERLAMBAT & nominal ≤ sisa, bagi per proporsi dana pinjaman,
    insert `payments`, update `loans.sisa/status/admin_fee_lunas`.
  - Biaya admin wajib berpasangan dengan angsuran pinjaman yang sama; tolak kalau sudah lunas.
  - Idempotency: `idempotency_key = MULTI:<report>:<item>:<sub>` + cek `source_report_id`.
- Saldo: sejak guard SQL 10, saldo dompet dihitung **trigger buku besar** dari baris `transaksi`
  (`transaction_balance_effect`: ANGSURAN = 0 efek, MASUK = +jumlah). Trigger talangan SP (SQL 15)
  otomatis jalan untuk ANGSURAN ke dana SP. Artinya: **selama baris transaksi benar, saldo benar.**

## 3. Kenapa RPC 09 tidak bisa langsung dipakai admin

RPC 09 membaca item dari **baris `transfer_reports`** yang statusnya harus `MENUNGGU_KONFIRMASI`.
Admin yang menerima uang tunai tidak punya laporan. Ada dua jalan:

**Opsi A — tanpa SQL baru (akal-akalan):** form admin membuat laporan transfer atas nama warga,
lalu langsung memanggil `finalize_multi_payment_report`.
- (+) Tidak perlu SQL.
- (−) Metode angsuran di RPC 09 di-hardcode `'transfer'` → setoran tunai tercatat "transfer"
  (salah di Kartu Pinjaman/laporan).
- (−) Dua langkah terpisah (insert laporan dari HP, lalu RPC). Kalau langkah 2 gagal, tersisa
  laporan "menunggu" palsu di daftar approval & riwayat warga → membingungkan, bisa di-approve
  orang lain (datanya tetap benar, tapi alurnya aneh).
- (−) Riwayat "laporan transfer" warga tercampur dengan setoran tunai.

**Opsi B — RPC baru (DISARANKAN):** `post_admin_multi_payment` (SQL 17), salinan logika RPC 09
tapi item datang dari parameter, bukan dari laporan.

## 4. Rancangan Opsi B

### 4a. SQL baru: `supabase-admin-multi-payment-17-install.sql` (dijalankan bos sendiri)
```
post_admin_multi_payment(
  p_tenant_id text, p_idempotency_key text, p_warga_id text,
  p_transaction_date date, p_method text,      -- 'cash' | 'transfer'
  p_items jsonb, p_proof text, p_actor jsonb)
```
- Isi = logika RPC 09 (validasi item, kunci funds/loans, iuran per bulan + advisory lock + tolak
  dobel, simpanan/keluarga/goal → SP, angsuran per proporsi + `payments` + update `loans`,
  biaya_admin → JASA_ADMIN, donasi → DONASI) dengan perubahan:
  - Idempotency: kalau sudah ada `transaksi.metadata->>'source_admin_batch' = key` → kembalikan
    `duplicate:true` tanpa insert (aman kalau tombol simpan ketekan dua kali / sinyal putus lalu ulang).
    `idempotency_key` tiap baris `ADMINMP:<key>:<item>:<sub>` (unik di DB).
  - `metode` dari `p_method` (bukan hardcode transfer); `payments` diisi `jumlah` **dan**
    `jumlah_bayar`, `admin_fee_bayar`, `total_bayar` supaya konsisten dengan `addPayment` lama.
  - Tambah jenis `lain_lain` → dompet `LL` (`jenis_txn LAIN_LAIN`), karena tombol Lain-Lain admin
    memakai `LL`, sedangkan `donasi` warga memakai `DONASI`.
  - Opsional tambahan keamanan: cek `p_warga_id` ada di tenant; cek warga angsuran = warga loan.
  - `security invoker`, grant ke anon/authenticated (sama seperti RPC 04/09).
- **Tidak** membuat tabel, **tidak** mengubah data/saldo lama, tidak menyentuh RPC 09.
- File verify terpisah (cek fungsi ada + uji `rollback` dengan data dummy di transaksi yang di-rollback).

### 4b. Kode aplikasi (perkiraan file berubah)
| File | Perubahan |
|---|---|
| `src/components/AdminMultiPaymentForm.jsx` (baru) | Pilih warga (CustomSelect) → seksi: Iuran (pakai logika `IuranForm`: matriks bulan belum lunas, `IuranMonthPicker`), Tabungan (pribadi/keluarga/kantong), Angsuran (daftar pinjaman aktif warga + biaya admin bila pelunasan), Lain-lain/Donasi. Tanggal, metode cash/transfer, bukti (`TransactionProofUpload`). Ringkasan total + konfirmasi. |
| `src/lib/adminMultiPayment.js` (baru) | `buildAdminMultiItems()`, validasi (pakai ulang `validateMultiPaymentReport` + jenis `lain_lain`), hitung biaya admin (pindahkan `calcAdminFee` dari `TransferPaymentPage.jsx:136` ke lib agar dipakai bersama). |
| `src/lib/adminMultiPaymentRpc.js` (baru) | Panggil RPC 17 dengan `requestId` stabil per form (dibuat sekali saat form dibuka). |
| `src/components/Modal.jsx` | Tambah tombol "🧾 Setoran Gabungan Warga" di `MasukPilihForm` **hanya** untuk `isAdmin || isBendahara` dan flag aktif; tambah `modal.type === 'multi_admin'`. Setelah sukses: `store.refreshCommunityFromCloud()` (pola sama dengan approval transfer). |
| `src/config/featureFlags.js` + `.env.local` | Flag baru `VITE_ADMIN_MULTI_PAYMENT_ENABLED` (default mati → aman deploy duluan sebelum SQL 17 dijalankan). |
| `scripts/test-admin-multi-payment.mjs` (baru) | Tes builder/validasi item (total = jumlah item, biaya admin berpasangan, iuran bulan dobel ditolak, dll). |

**Tidak perlu menyentuh** `appStore.js`, `supabaseSync.js`, `ArisanPage.jsx` (sedang ada perubahan
arisan yang belum di-commit — form baru sengaja tidak menyentuhnya). Tombol-tombol lama tetap ada.

### 4c. Yang sengaja di luar cakupan (fase 1)
- **Arisan**: RPC sudah mendukung, tapi alur arisan sedang diubah di sesi lain → masuk fase 2.
- **Saldo Awal & Penyesuaian Saldo**: bukan transaksi warga → tetap tombol sendiri.
- **Lain-lain dari luar warga** (hibah instansi): tetap lewat form Lain-Lain lama.
- **Ketua Dawis/Koordinator**: tombol baru tidak muncul; alur Kas Dawis tidak berubah.

## 5. Risiko ke saldo & mitigasi

| Risiko | Mitigasi |
|---|---|
| Sebagian item tersimpan, sebagian gagal | Satu RPC = satu transaksi DB; error apa pun → rollback total. |
| Tombol ketekan dua kali / sinyal putus lalu kirim ulang | Idempotency key per form; RPC kembalikan `duplicate` tanpa insert. |
| Iuran bulan yang sama dobel (admin + transfer warga barengan) | Advisory lock + cek `transaksi` di server (sama dengan RPC 09 & alur transfer). |
| Angsuran melebihi sisa / pinjaman sudah lunas | `for update` pada loan + cek status & sisa di server. |
| Biaya admin ditagih dua kali | Cek `admin_fee_lunas` + wajib berpasangan dengan angsuran. |
| Saldo dompet salah hitung | Saldo dihitung trigger buku besar (guard SQL 10) dari baris transaksi; RPC hanya menulis baris yang sama persis bentuknya dengan RPC 09 yang sudah live. ANGSURAN efek 0 (piutang → kas), konsisten. |
| Talangan SP | Trigger `zz_talangan_sp_after_angsuran` otomatis jalan untuk ANGSURAN dana SP — perilaku sama dengan alur sekarang. |
| Dompet `DONASI`/`JASA_ADMIN`/`LL` belum ada di suatu komunitas | RPC menolak dengan pesan jelas, tidak ada yang tersimpan. |
| SQL 17 belum dijalankan tapi app sudah deploy | Flag default mati; tombol tidak muncul. |

Tidak ada perubahan pada data lama, saldo lama, maupun RPC/approval yang sudah berjalan.

## 6. Temuan sampingan (bukan untuk dikerjakan sekarang)
1. RPC 09 (approval transfer warga) mengisi `payments.jumlah` saja; `jumlah_bayar/admin_fee_bayar/total_bayar`
   kosong. Aplikasi masih aman karena pembaca memakai fallback (`kartuPinjaman.js:12`,
   `supabaseSync.js:727`), tapi tidak seragam dengan `addPayment` lama.
2. Alur admin lama (iuran, simpanan, angsuran) masih tulis langsung dari HP dan tidak atomik.
   Form gabungan ini sekaligus jadi jalur server-side untuk ketiganya; tombol lama bisa dipensiunkan
   belakangan kalau form baru sudah terbukti.

## 6b. UX (mockup 8 Des, permintaan bos)
- **Halaman penuh, bukan modal kecil.** Dua layar: (1) pilih warga — kolom cari besar
  (nama/no. rumah/HP), chip *Kepala keluarga / Semua warga / Ada tunggakan*, filter Dawis, tiap baris
  menampilkan jumlah bulan belum bayar; (2) form setoran.
- **Pemilih bulan iuran disamakan dengan menu warga**: pakai ulang `src/components/IuranMonthPicker.jsx`
  (tab Jan-Mar/Apr-Jun/Jul-Sep/Okt-Des, bulan bisa dibuka-tutup, "N iuran belum dibayar", bulan lunas
  terkunci) + tombol "Pilih semua belum lunas" per triwulan. Menggantikan daftar checkbox Des→Jan
  di `IuranForm` (untuk form gabungan saja; IuranForm lama tidak diubah).
- Seksi lipat: Iuran · Tabungan (pribadi/keluarga/kantong) · Angsuran (tombol Cicilan/Lunasi, biaya
  admin pelunasan otomatis) · Lain-lain/donasi. Subtotal tiap seksi di judulnya.
- Seksi Angsuran **hanya muncul kalau warga terpilih punya pinjaman AKTIF/TERLAMBAT dengan sisa > 0**
  (satu kartu per pinjaman). Kalau tidak punya, seksi disembunyikan. Seksi Tabungan disembunyikan
  bila modul SP nonaktif.
- Tanggal + Tunai/Transfer di atas; bukti opsional; bar bawah tetap terlihat: jumlah item, total,
  tombol "Periksa & simpan" → layar ringkasan konfirmasi sebelum RPC.
- Tambahan file: halaman/komponen baru `AdminMultiPaymentPage.jsx` (+ css) dan pemilih warga
  layar penuh; dibuka dari tombol di `MasukPilihForm`.

## 6c. Status implementasi (8 Des, belum commit/build)
- SQL: `supabase-admin-multi-payment-17-install.sql` — fungsi `post_admin_multi_payment`. Jenis `donasi`
  (dompet DONASI) tidak dipakai; donasi admin = `lain_lain` ke LL bertanda kontribusi DONASI, sama
  dengan form Lain-Lain lama.
- Arisan (ditambah 8 Des): setoran arisan ikut di pemilih bulan untuk peserta ACCEPTED, nominal =
  nominal x slot, mulai bulan `round_started_at`. Server mengecek ulang ke tabel `arisan`: arisan ada &
  belum CLOSED, dompet cocok, warga peserta aktif, nominal per bulan tepat, bulan tidak sebelum putaran,
  dan satu bulan tidak boleh dobel. Dompet arisan tanpa `arisan_id` ditolak. Transaksi diberi
  `arisan_id`, `round_no` (dari server) dan `metadata.arisan`.
- Seksi Tabungan default tertutup.
- Kode: `src/lib/adminMultiPayment.js`, `src/lib/adminMultiPaymentRpc.js`,
  `src/components/AdminMultiPaymentPage.jsx` + `.css`, tombol di `MasukPilihForm` (Modal.jsx),
  flag `VITE_ADMIN_MULTI_PAYMENT_ENABLED` (di `.env.local` = false).
- Tes: `npm run test:admin-multi-payment` (34 cek lib + 102 cek SQL di PGlite, komunitas ber-guard & biasa).
- Urutan nyala: jalankan SQL 17 → build → deploy → ubah flag jadi true → build/deploy lagi.

## 6d. Input iuran koordinator pakai tampilan yang sama (8 Des)

Permintaan bos: form "Input Iuran" koordinator (pilih Koordinator → filter → dropdown warga → centang) disamakan dengan halaman Multi Payment admin.

Kondisi sekarang: koordinator **tidak** menulis ke saldo. Iuran yang dia catat masuk ke **Kas Dawis** (`store.addDawisCollectionItems`, status draft), lalu disetor ke bendahara dan baru jadi transaksi lewat RPC 06 (`finalize_dawis_collection`). Pengecekan dobel (bulan sudah lunas / sudah ada di Kas Dawis) ada di store.

Rancangan:
- Halaman Multi Payment dipakai ulang dengan mode `dawis`: daftar warga hanya warga dawis koordinator itu (pilihan Dawis disembunyikan), form hanya bagian **Iuran & arisan** (pemilih bulan per triwulan yang sama), metode Tunai/Transfer, bukti.
- Tombol simpan **tidak** memanggil SQL 17. Item iuran dipecah per bulan jadi baris yang bentuknya sama dengan form lama, lalu dikirim ke `addDawisCollectionItems` yang sudah ada. Iuran anggota keluarga dicatat atas nama anggotanya (`target_warga_id`), sama seperti SQL 17 dan laporan transfer.
- Halaman selesai: "Masuk Kas Dawis", dengan keterangan saldo kas baru berubah setelah disetor ke bendahara.
- Menu koordinator: tombol "Catat Iuran Warga" diganti kartu besar seperti admin.

Dampak saldo: **tidak ada**. Jalur simpan Kas Dawis, RPC 06, dan penguncian bulan tidak berubah. Form lama tetap ada di kode (dipakai bila flag Multi Payment mati).

## 6e. Satu pintu: sembunyikan "Input Simpanan Warga" dan form angsuran di detail pinjaman (8 Des, analisa)

Permintaan bos: admin/bendahara cukup lewat Multi Payment. Tombol "+ Input Simpanan Warga" (halaman Simpanan) dan "Input Pembayaran Angsuran" (detail pinjaman) disembunyikan.

Hasil cek (kode + hitungan data live, tanpa data pribadi):
- Pinjaman aktif/telat: 17, semua peminjamnya warga aktif dengan peran warga, jadi **semua bisa dibayar lewat Multi Payment**.
- **Celah:** daftar warga Multi Payment hanya memuat orang berperan `warga`. Ada 4 orang berperan **penabung saja** (penabung dari luar, belum punya transaksi) dan 51 akun **admin saja** (2 di antaranya punya transaksi simpanan). Kalau tombol lama disembunyikan sekarang, tabungan mereka tidak bisa diinput lagi.
- Iuran tidak membedakan peran, jadi kalau penabung dimasukkan apa adanya, iuran akan ikut muncul untuk mereka. Itu salah.
- Form angsuran lama menyimpan dari HP (`store.addPayment`). Multi Payment menyimpan di server dalam satu transaksi (SQL 17), jadi lebih aman untuk saldo. Biaya admin pelunasan sudah ikut otomatis.

Rancangan:
1. Daftar Multi Payment memuat juga penabung-saja dan akun admin-saja (di filter "Semua warga"). Untuk mereka **tidak ada bagian iuran**, hanya Tabungan/Angsuran.
2. Halaman Simpanan: tombol diganti "Setoran lewat Multi Payment" yang membuka halaman Multi Payment.
3. Detail pinjaman: form angsuran diganti tombol "Bayar angsuran (Multi Payment)" yang langsung membuka form warga peminjam itu. "Ubah Skema Pembayaran" tetap ada.
4. Hanya berlaku bila flag Multi Payment nyala. Kalau flag mati, form lama kembali. Kode form lama tidak dihapus.

Dampak saldo: tidak ada perubahan rumus. Hanya jalur input yang dipindah ke RPC yang sudah teruji.

## 7. Urutan kerja kalau disetujui
1. Tulis SQL 17 install + verify → bos jalankan di Supabase.
2. Kode form + lib + tes (`node scripts/test-admin-multi-payment.mjs`) dengan flag mati.
3. Uji di dev (flag nyala di `.env.local`) memakai komunitas uji.
4. Build hanya bila bos minta → deploy → nyalakan flag.

Perkiraan: 1 file SQL, 3 file baru, 2–3 file diubah. Tidak ada migrasi data.
