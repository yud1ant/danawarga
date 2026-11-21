# Analisis Performa & Sinkron Data DANAWARGA

Tanggal analisa: 7 November 2026
Status: **analisa saja** (perbaikan performa belum dikerjakan). Lihat bagian 7 untuk perbaikan biaya admin yang sudah dikerjakan di sesi yang sama.

Keluhan awal: di HP aplikasi kadang lambat sekali, dan dashboard kadang kosong lalu baru muncul setelah beberapa detik.

---

## 1. Ringkasan

Penyebab terbesarnya **bukan ukuran file aplikasi (JS)**, tapi **cara data dimuat dan disinkronkan**:

1. Setiap ada transaksi baru (dari HP mana pun), **semua HP yang membuka aplikasi download ulang seluruh transaksi dan dana**.
2. Saat aplikasi dibuka, **21 tabel dimuat penuh** (±2,3 MB per Agustus 2026, dan terus bertambah).
3. Data disimpan ke **localStorage** yang batasnya ±5 MB dan prosesnya sinkron. Kalau penyimpanan gagal, gagalnya diam-diam, sehingga cache kosong dan dashboard tampil kosong.
4. **Service worker (PWA) selalu menunggu jaringan**, termasuk untuk file yang tidak pernah berubah. Akibatnya PWA hampir tidak mempercepat apa pun.
5. Banyak komponen membaca seluruh store tanpa selector, sehingga **setiap perubahan data membuat seluruh layar render ulang**.

Masalah ini **akan makin berat seiring bertambahnya data**.

---

## 2. Fakta (dari kode & data)

### 2.1 Ukuran aplikasi (JS), sudah cukup baik
- Semua halaman sudah di-*lazy load* (`src/App.jsx`).
- Chunk terbesar di `dist/assets`: SinomanPage ±415 KB, index ±264 KB, supabase ±205 KB, AppLayout ±193 KB, TransaksiPage ±118 KB (ukuran mentah, sebelum gzip).
- **Bukan penyebab utama.**

### 2.2 Data yang dimuat saat aplikasi dibuka
- `loadFromSupabase` (`src/lib/supabaseSync.js:139`) memuat 21 tabel sekaligus dengan `select('*')`, ditambah snapshot keuangan (`loadFinancialRows`).
- Ukuran per tabel (backup 11 Agustus 2026):

| Tabel | Baris | Ukuran JSON |
|---|---|---|
| transaksi | 1.401 | ±1,3 MB |
| transfer_reports | 224 | ±440 KB |
| dawis_collections | 80 | ±240 KB |
| warga | 297 | ±215 KB |
| family_groups | 92 | ±40 KB |
| lainnya | — | < 25 KB per tabel |

- Rata-rata ±1 KB per transaksi (kolom `metadata` cukup besar).

### 2.2a Pengukuran nyata (DevTools → Network, satu kali refresh, build 7 Nov 2026)
- **80 request, 2,3 MB transferred** (setelah gzip), **14,1 MB resources** (setelah dibuka/diproses di HP).
- Semua tabel dimuat dengan `select=*`, ditambah RPC `get_financial_snapshot` (audit pembanding saldo, flag `VITE_FINANCIAL_SNAPSHOT_COMPARE_ENABLED`).
- Ada request ganda: `warga` diminta dua kali, `settings?select=nama_komunitas` diminta terpisah.
- Angka 14,1 MB itulah yang harus di-parse dan disimpan oleh HP setiap kali aplikasi dibuka. Ini penyebab utama berat di HP lama.

**Setelah perbaikan Putaran 2** (`npm run preview`, satu kali refresh):

| | Sebelum | Sesudah | Perubahan |
|---|---|---|---|
| Request | 80 | 49 | −39% |
| Transferred (gzip) | 2,3 MB | 1,7 MB | −26% |
| Resources (diproses HP) | 14,1 MB | 6,6 MB | **−53%** |
| Finish | — | 1,38 s | |

Realtime memakai **satu** koneksi websocket untuk semua channel. Menggabungkan 22 channel hanya mengurangi pesan "join" saat aplikasi dibuka, bukan jumlah koneksi, jadi prioritasnya rendah.

### 2.2b Data dimuat DUA KALI saat aplikasi dibuka, dan cache lokal dihapus setiap kali buka (temuan 7 Nov 2026)
Bukti: di Network, satu kali refresh memunculkan **3× `get_financial_sync_snapshot`** (masing-masing ±212 kB setelah gzip).

Alur saat aplikasi dibuka (`src/App.jsx:147-153`), keduanya berjalan bersamaan:
1. `checkSession()` → `setActiveCommunityId()` (`appStore.js:2313`):
   - membaca cache localStorage untuk tampilan awal,
   - `loadFromSupabase()`: 21 tabel + snapshot keuangan **#1**,
   - pasang realtime, lalu `scheduleRefresh()` awal: snapshot keuangan **#2** (tetap jalan walaupun #1 sudah berhasil).
2. `initSupabase()` (`src/lib/supabaseInit.js:28`):
   - `upsert` ke tabel `komunitas` dengan `nama = tenantId` (**menulis** ke database setiap kali aplikasi dibuka),
   - `loadFromSupabase()` **lagi**: 21 tabel + snapshot keuangan **#3**,
   - `cleanupLargeLocalCaches(tenantId)` (`src/lib/localStorageCleanup.js`): **menghapus cache lokal komunitas** (`warga`, `settings`, `funds`, `txns`, `loans`, `payments`, `arisans`, `familyGroups`, `transferReports`, dll.),
   - menimpa store, termasuk `settings` **tanpa digabung dengan nilai default** (beda dengan `setActiveCommunityId` yang menggabungkan `INIT_SETTINGS`).

Akibatnya:
- **Download saat buka ±2× lipat** dari yang diperlukan (21 tabel ×2 dan snapshot ×3).
- **Penyebab kuat "dashboard kadang kosong":** cache dihapus setiap kali buka. Sebagian ditulis lagi selama sesi (`txns`/`funds` saat refresh), tapi `warga`, `settings`, `loans`, `payments`, dll. tidak. Pembukaan berikutnya mulai dari cache kosong dan baru terisi setelah download selesai. Hasilnya tergantung urutan selesainya jalur 1 dan 2, makanya **"kadang-kadang"**.
- Ada dua jalur yang menimpa store dengan data yang sama tapi cara gabung yang berbeda (terutama `settings`). Hasil akhirnya tergantung jalur mana yang selesai terakhir.

### 2.3 Pertumbuhan data

| Backup | Transaksi | Ukuran transaksi | Laporan transfer |
|---|---|---|---|
| 22 Juli 2026 | 993 | 0,83 MB | 159 (0,30 MB) |
| 11 Agustus 2026 | 1.401 | 1,30 MB | 224 (0,43 MB) |

- Bertambah ±408 transaksi dalam 20 hari, atau **±20 transaksi per hari (±0,7 MB per bulan)**.
- Perkiraan (perlu dicek di database): November 2026 ±3.000+ transaksi (±3 MB); akhir 2027 ±10.000+ transaksi (±10 MB).

### 2.4 Realtime: alur saat ada transaksi baru
Lokasi: `src/store/appStore.js:2425-2455`.
1. Event realtime masuk, lalu `applyFinancialRealtimeEvent` (`src/lib/financialRealtime.js:7`) langsung menyisipkan baris baru ke layar. **Ini yang membuat aplikasi real time, dan biayanya ringan.**
2. **200 ms kemudian** `refreshFinancialFromCloud` dijalankan, yang **download ulang seluruh transaksi dan dana** lewat RPC `get_financial_sync_snapshot`.
3. Setiap event juga menaikkan `revision` (`src/lib/financialSyncState.js:13`). Snapshot yang sedang didownload jadi tidak valid, sehingga dibuang lalu diulang.
4. Setiap event juga menyimpan **seluruh** `txns` ke localStorage (`ls.s('txns', ...)`).

Akibatnya, setiap kali admin/bendahara input, **semua HP yang membuka aplikasi** download ulang data beberapa MB.

### 2.5 Kenapa download ulang penuh itu (saat ini) masih diperlukan
Download ulang penuh ternyata **menutupi tiga celah**, jadi tidak bisa dihapus begitu saja:

1. **Tabel `funds` tidak ada di publikasi realtime.** ✅ **Sudah dicek di database asli (Supabase → Database → Publications → `supabase_realtime`, 7 Nov 2026): `funds` = OFF.** Saldo di HP lain baru berubah berkat download ulang penuh. Kode penerima event `funds` di `appStore.js:2449` tidak pernah jalan.
2. **Event DELETE tidak terkirim.** Supabase realtime tidak bisa memfilter event DELETE, sedangkan langganan di sini memakai filter `tenant_id`. Transaksi yang dihapus (`appStore.js:513`, hapus massal di `TransaksiPage.jsx:655`) hilang dari HP lain hanya karena download ulang penuh.
3. **Belum ada sinkron ulang saat HP bangun atau koneksi tersambung lagi.** Tidak ada handler `visibilitychange`/`online` dan tidak ada pengecekan status channel realtime untuk data keuangan. Event yang terlewat selama HP tidur selama ini ditambal oleh download penuh berikutnya.

### 2.5a Status publikasi realtime di database asli (dicek 7 Nov 2026)
Aplikasi berlangganan 22 tabel (`src/lib/supabaseSync.js:971-975`). Status di Supabase:

| Status | Tabel |
|---|---|
| **ON** (event datang) | `transaksi`, `loans`, `payments`, `withdrawals`, `transfer_reports`, `warga`, `dawis_collections`, `broadcasts`, `polling`, `kata_warga`, `gallery_albums`, `community_archives`, `barang_warga` |
| **OFF** (aplikasi berlangganan, tapi event tidak pernah datang) | **`funds`**, `settings`, `admin_notifs`, `broadcast_dismissals`, `family_groups`, `inventaris`, `kata_saya`, `nomor_penting` |
| Belum terlihat di screenshot | `arisan` (yang terlihat hanya `arisan_participants` = ON) |

Akibat tabel yang OFF: perubahan **saldo dana, pengaturan komunitas, notifikasi admin, data keluarga, dll.** tidak langsung muncul di HP lain. Saldo selama ini tertolong download ulang penuh; tabel lain baru terlihat setelah aplikasi dibuka ulang atau di-refresh manual.

### 2.5b Infrastruktur Supabase
- Project memakai **paket FREE**. Paket gratis punya batas **egress** (kuota data keluar) per bulan. Download ulang penuh beberapa MB di setiap input, dikali jumlah HP yang sedang membuka aplikasi, bisa menghabiskan kuota ini. Pemakaian bisa dicek di **Settings → Usage → Egress**.
- Setiap HP membuka **22 channel realtime** (satu per tabel). Ini memperlambat saat aplikasi dibuka dan menambah beban koneksi. Bisa digabung jadi satu channel dengan beberapa `.on(...)`.

### 2.6 Cache localStorage
- Helper `ls` (`src/utils.js:328`): `JSON.parse`/`JSON.stringify` sinkron di main thread.
- Kalau melewati kuota, error **ditelan diam-diam** (`catch {}`).
- Total data yang disimpan sudah mendekati batas ±5 MB. Kalau `txns` gagal tersimpan, saat aplikasi dibuka berikutnya cache transaksi kosong, sehingga **dashboard kosong sampai download cloud selesai**.

### 2.7 Snapshot awal bisa terbuang
- Saat aplikasi dibuka, kalau ada event transaksi masuk selama data awal didownload, `revision` naik dan snapshot keuangan awal **dibuang** (`appStore.js:2385`). Layar tetap memakai cache lokal (bisa kosong) sampai refresh berikutnya.
- Kemungkinan besar ini ikut menyebabkan **"dashboard kosong lalu baru muncul"**, terutama saat ramai input.

### 2.8 Service worker (PWA)
- `public/sw.js:64-91`: strategi **network-first untuk semua request**, termasuk `/assets/*` yang namanya sudah ber-hash dan tidak pernah berubah.
- Cache hanya dipakai kalau jaringan benar-benar gagal. Saat sinyal "ada tapi lemot", HP tetap menunggu jaringan sampai selesai atau timeout.

### 2.9 Render ulang
- 34 tempat memanggil `useAppStore()` tanpa selector, termasuk `Dashboard.jsx:56` dan `AppLayout`.
- Setelah data cloud masuk ada belasan `set()` berturut-turut (`appStore.js:2373-2420`), dan setiap `set()` membuat layout dan halaman render ulang.

### 2.10 Temuan lain
- `PinjamanPage.jsx:32` memanggil `refreshCommunityFromCloud` setiap kali halaman Pinjaman dibuka, sehingga **21 tabel dimuat ulang penuh**.
- `db.select` (tanpa paginasi) dipakai untuk `transfer_reports`, `payments`, dan lain-lain. Supabase membatasi **1.000 baris per query**, jadi tabel yang lewat 1.000 baris akan **terpotong diam-diam**. Transaksi sudah aman karena memakai `selectAll`/RPC.
- RPC `get_financial_sync_snapshot` (`supabase-financial-balance-guard-10-install.sql:184`) memakai `jsonb_agg` untuk **semua** transaksi dalam satu respons. Lama-lama ini membebani server dan bisa kena batas waktu query.
- **Keamanan:** di `supabase-schema.sql:403-404`, `funds` dan `transaksi` memakai policy `"Allow all for anon" ... USING (true)`. Kalau di database asli belum diganti (lihat `SECURITY-AUTH-RLS-MIGRATION-PLAN.md`), siapa pun yang memegang anon key bisa membaca dan mengubah data keuangan semua komunitas. **Perlu dicek.**

---

## 3. Dampak kalau tidak diperbaiki
1. Download ulang di setiap input makin besar, sehingga HP makin lambat dan kuota data warga ikut tersedot.
2. Kegagalan simpan localStorage makin sering, sehingga dashboard makin sering kosong saat dibuka.
3. Parse JSON besar membuat aplikasi macet beberapa detik di HP kelas bawah.
4. Snapshot `jsonb_agg` membebani server Supabase.
5. Tabel non-paginasi mulai terpotong begitu lewat 1.000 baris.

---

## 4. Saran perbaikan & analisa dampaknya

### Tahap 1: Realtime lebih ringan (tetap real time)

| Perubahan | Pengaruh ke bagian lain | Risiko |
|---|---|---|
| Langkah "terapkan event langsung" **tetap** | Transaksi baru tetap langsung muncul di semua HP | Tidak ada |
| Jeda refresh 200 ms → 2–3 detik, **hanya untuk event dari HP lain** | Saldo di HP lain berubah 2–3 detik lebih lambat. Download yang terbuang berkurang. | Rendah |
| Refresh setelah input sendiri (listener tulis, pencairan pinjaman `appStore.js:958`) **tetap seperti sekarang** | Admin/bendahara tetap melihat hasil akurat setelah menyimpan | Tidak ada |
| ~~Setelah event, cukup muat ulang **`funds`** (±15 baris), bukan semua transaksi~~ **DIBATALKAN**: saldo SP dihitung dari daftar transaksi (lihat 6a) | Saldo tetap benar. Harus memakai mekanisme token/revision yang sama. Transaksi yang dihapus masih tertinggal di riwayat HP lain sampai sinkron penuh. | Sedang, aman kalau dipasangkan dengan poin berikut |
| Tambah **sinkron penuh saat aplikasi kembali dibuka, saat koneksi tersambung lagi, dan berkala** (mis. tiap 5 menit selama layar aktif) | Menutup celah DELETE dan event yang terlewat. Fitur baru, tidak mengubah alur lama. | Rendah |
| (Opsional) Daftarkan `funds` ke publikasi realtime | Saldo real time tanpa refresh. Perubahan database; kode event `funds` yang selama ini tidak jalan akan mulai aktif. | Sedang, tes terpisah |

Bagian yang **tidak terpengaruh**:
- `refreshCommunityFromCloud` (Modal, TransaksiPage, PinjamanPage).
- `scheduleFinancialSnapshotComparison`.
- Pembayaran lewat RPC.
- Halaman yang menghitung dari `txns` (Dashboard, Laporan, Tunggakan, Iuran, SHU) tetap menerima insert dan update lewat event.

> Catatan: ide memakai `balance_revision` untuk mendeteksi event yang terlewat **tidak bisa dipakai** selama `funds` tidak ada di realtime (terkonfirmasi OFF).

Tambahan untuk Tahap 1:
- **Gabungkan 22 channel realtime menjadi satu channel** per komunitas. Risiko rendah, karena perilaku event tetap sama.
- **Putuskan nasib tabel yang OFF:** nyalakan realtime-nya (perubahan database, mis. `settings` dan `admin_notifs`), atau hapus dari daftar langganan supaya tidak membuka channel yang tidak pernah menerima event.

### Tahap 2: Service worker
- `/assets/*` (ber-hash): **cache-first**.
- Navigasi (`/`): cache dulu lalu update di belakang, atau network dengan **timeout ±3 detik** lalu jatuh ke cache.

### Tahap 3: Pemuatan & cache
- Jangan menyimpan seluruh `txns` ke localStorage di setiap event (cukup di-debounce), dan tampilkan peringatan kalau penyimpanan gagal.
- Pindahkan cache data besar ke **IndexedDB**.
- Tabel besar yang tidak dibutuhkan dashboard (transfer_reports, dawis_collections, galeri, arsip) dimuat belakangan atau saat halamannya dibuka.
- Ganti `refreshCommunityFromCloud` di `PinjamanPage.jsx:32` dengan refresh khusus pinjaman.
- Pakai paginasi (`selectAll`) untuk tabel yang bisa lewat 1.000 baris.
- Pakai **selector Zustand** di Dashboard dan AppLayout, dan gabungkan belasan `set()` saat load menjadi satu.

### Tahap 4: Jangka panjang (perubahan besar, dianalisa terpisah)
- **Sinkron bertahap (incremental):** ambil hanya transaksi yang berubah sejak sinkron terakhir (`updated_at`/`created_at`).
- **Ringkasan dashboard dihitung di server** (RPC), jadi dashboard tidak butuh ribuan transaksi.
- **Riwayat transaksi dimuat per halaman atau per bulan.**

---

## 5. Yang harus dicek dulu sebelum mengerjakan
Status pengecekan:
- [x] Publikasi realtime: sudah dicek lewat Database → Publications (lihat 2.5a). `funds` = OFF.
- [ ] Policy RLS `funds`/`transaksi` (query 2).
- [ ] Jumlah data terkini (query 3).
- [ ] Pemakaian egress di Settings → Usage.

Jalankan di **Supabase → SQL Editor** (hanya membaca, tidak mengubah apa pun):

```sql
-- 1. Tabel keuangan mana yang ikut realtime?
select tablename
from pg_publication_tables
where pubname = 'supabase_realtime'
  and tablename in ('funds', 'transaksi');

-- 2. Policy keamanan (RLS) di tabel keuangan
select tablename, policyname, roles, cmd, qual
from pg_policies
where tablename in ('funds', 'transaksi')
order by tablename, policyname;

-- 3. Jumlah data saat ini (untuk memperbarui perkiraan pertumbuhan)
select 'transaksi' as tabel, count(*) from transaksi
union all select 'transfer_reports', count(*) from transfer_reports
union all select 'payments', count(*) from payments
union all select 'warga', count(*) from warga;
```

Cara membaca hasilnya:
- **Query 1:** kalau hanya `transaksi` yang keluar, berarti sesuai dugaan, dan refresh `funds` setelah event tetap perlu. Kalau `funds` juga keluar, desain Tahap 1 bisa lebih ringan.
- **Query 2:** kalau masih ada policy `Allow all for anon` dengan `qual = true`, berarti celah keamanan masih terbuka.

---

## 6. Urutan kerja yang disarankan
1. Selesaikan sisa cek di bagian 5 (RLS, jumlah data, egress).
2. Tahap 1 (realtime + sinkron ulang saat aplikasi kembali dibuka).
3. Tahap 2 (service worker).
4. Tahap 3 (cache & pemuatan).
5. Tahap 4, setelah 1–3 stabil.

---

## 6a. Status pengerjaan (7 Nov 2026)

### Temuan tambahan saat mengerjakan, yang mengubah rencana
Saldo **Simpanan (SP)** dihitung dari daftar transaksi di sisi aplikasi (`deriveSpFundSaldo`, `src/utils.js:390`, dipakai `computeFin`). Akibatnya, ide "setelah event cukup refresh tabel `funds`" **dibatalkan**: kalau ada transaksi yang dihapus (event DELETE tidak terkirim), saldo SP di HP lain bisa meleset. **Sinkron penuh tetap dipakai**; yang diubah hanya *kapan* sinkron dijalankan.

### Sudah dikerjakan (Tahap 1 versi aman + Tahap 2)
Tidak ada perubahan pada data yang dimuat, cara menghitung saldo, maupun cara menyimpan transaksi.

- `src/store/appStore.js` (blok realtime):
  - Setelah HP ini sendiri menyimpan: refresh tetap **200 ms**, dan jadwal ini tidak bisa mundur karena event yang datang sesudahnya.
  - Event dari HP lain: baris baru tetap langsung tampil. Sinkron penuh ditunda **1,5 detik** supaya event beruntun digabung, dengan batas maksimal **5 detik** (input terus-menerus tetap tersinkron).
  - Aplikasi sedang di background: tidak ikut download. Sinkron dilakukan saat aplikasi dibuka lagi.
  - **Baru:** sinkron ulang saat aplikasi dibuka lagi setelah >1 menit di background, saat koneksi internet pulih (`online`), dan saat channel realtime `transaksi` tersambung lagi setelah putus. Ini menutup celah event yang terlewat, yang sebelumnya tidak ditangani sama sekali.
  - Penyimpanan `txns` ke localStorage di setiap event digabung (debounce 1 detik).
- `src/lib/supabaseSync.js`: `subscribeToChanges` menerima `onReconnect` (memantau status channel).
- `public/sw.js`:
  - `/assets/*` (ber-hash) diambil **cache-first**.
  - Navigasi tetap network-first, tapi kalau jaringan lebih dari **4 detik** tampilkan halaman dari cache dulu.
- `src/main.jsx`: kalau file halaman versi lama hilang setelah deploy (`vite:preloadError`), aplikasi dimuat ulang sekali (dibatasi 1x per 30 detik).

### Verifikasi
- 8 skrip tes keuangan lulus: `financial-balance`, `financial-transaction`, `fund-transfer`, `iuran-transfer`, `multi-payment`, `financial-snapshot`, `tenant-finance-isolation`, `dawis-collection`.
- Simulasi penjadwalan: refresh setelah simpan tetap 200 ms; 5 event beruntun jadi 1 refresh; input terus-menerus 20 detik tetap refresh tiap ≤5 detik.
- Lint file yang diubah bersih.
- **Belum dites** di aplikasi asli: perlu login dan data produksi. Service worker hanya aktif di hasil build, bukan di dev server lokal. Build belum dijalankan.

### Putaran 2: timeout snapshot & muatan ganda (7 Nov 2026, setelah build pertama)
**Fakta (dari DevTools):** saat aplikasi dibuka, beberapa `get_financial_sync_snapshot` gagal **HTTP 500, `57014 canceling statement due to statement timeout`** sebelum akhirnya berhasil. Selama itu layar kosong.

**Penyebab yang ditemukan:**
- `loadFromSupabase` tidak menangkap error snapshot keuangan. Satu timeout membuat **seluruh** muatan (21 tabel) dibuang dan mengembalikan `null`.
- Muatan ganda saat aplikasi dibuka (lihat 2.2b) melipatgandakan beban ke server (3 snapshot per HP), sehingga timeout makin sering.
- Gagal refresh tidak dicoba ulang.

**Perubahan:**
- `src/lib/supabaseSync.js`: snapshot keuangan gagal **tidak lagi membuang tabel lain**. Data keuangan saat gagal = tidak dipakai sama sekali (token `null`, `financialSnapshot: false`, `financialFailed: true`). Tidak pernah dianggap "kosong".
- `src/store/appStore.js`:
  - Refresh awal tanpa syarat **dihapus**. Refresh hanya dijadwalkan kalau snapshot awal tidak terpakai (gagal atau dibuang karena ada perubahan saat memuat).
  - Refresh yang gagal dicoba ulang dengan jeda **2 → 5 → 10 → 20 → 30 detik**, dan tidak dicoba ulang saat aplikasi di background.
  - Audit `get_financial_snapshot` hanya dijalankan kalau data keuangan cloud sudah terpasang.
  - **Backup cloud** (`exportFullData`) wajib berisi `txns` dan `funds`. Kalau snapshot gagal, backup jatuh ke opsi konfirmasi "pakai data lokal", tidak pernah membuat backup cloud tanpa transaksi.
- `src/lib/supabaseInit.js`: **tidak lagi** memuat ulang data, menimpa store, atau menghapus cache lokal. Upsert `komunitas` diganti `ignoreDuplicates` (insert kalau belum ada), jadi tidak lagi menimpa `komunitas.nama` dengan ID setiap kali aplikasi dibuka.
- `src/utils.js` (`ls.s`): kalau simpan ke localStorage gagal, key lama **dihapus** (cache selalu terbaru atau kosong, tidak pernah basi) dan dicatat di console.

**Verifikasi:**
- 10 skrip tes lulus (8 tes keuangan + `local-date` + `iuran-periods`).
- Lint bersih.
- Tes cache: saat penyimpanan gagal karena penuh, versi lama terhapus.
- **Dites di `npm run preview` (build produksi, 7 Nov 2026):** saat aplikasi dibuka cukup **1× `get_financial_sync_snapshot` + 1× `get_financial_snapshot`**, semua 200 (sebelumnya 3 snapshot + 5 timeout 500). Di `npm run dev` masih terlihat 2× karena React StrictMode menjalankan effect dua kali (khusus dev).
- Service worker tidak aktif di localhost (sengaja di-unregister di `main.jsx`), jadi cache-first baru bisa dicek di versi deploy.
- `src/lib/localStorageCleanup.js` sekarang tidak dipanggil di mana pun (dibiarkan, bisa dihapus nanti).

**Yang diharapkan:** saat aplikasi dibuka cukup 1 snapshot + 21 tabel sekali; timeout jauh lebih jarang; kalau tetap timeout, warga/pinjaman/settings tetap tampil dan keuangan menyusul otomatis.

### Belum dikerjakan
- Tahap 3 dan 4. Pengurangan download yang paling besar ada di Tahap 4 (sinkron bertahap).
- Menggabungkan 22 channel realtime. Ditunda karena belum pasti apakah langganan ke tabel yang OFF bisa membuat satu channel gabungan error.

## 6b. Status keamanan database (dicek 7 Nov 2026, `pg_policies`)
**Kesimpulan: belum ada satu pun tahap `SECURITY-AUTH-RLS-MIGRATION-PLAN.md` yang diterapkan di database.** Semua tabel public memakai policy terbuka (`qual = true`) untuk role `public`/`anon`.

| Kelompok | Tabel | Policy |
|---|---|---|
| **Identitas & login** | `accounts`, `memberships`, `warga` | ALL, terbuka |
| **Superadmin** | `super_admin_auth` | SELECT terbuka (hash login superadmin bisa dibaca siapa saja) |
| | `super_settings` | ALL, terbuka |
| **Keuangan** | `funds`, `transaksi`, `loans`, `payments`, `withdrawals`, `transfer_reports`, `dawis_collections`, `arisan*` | ALL, terbuka |
| **Keuangan pribadi** | `personal_finance_setups`, `_transactions`, `_monthly_targets` | ALL, terbuka (data keuangan pribadi tiap user) |
| **Lainnya** | `settings`, `komunitas`, `admin_notifs`, `broadcasts`, `push_subscriptions`, `notification_*`, `family_groups`, `gallery_albums`, `community_archives`, `kata_warga`, `nomor_penting`, `polling`, `platform_donations`, `inventaris`, `barang_warga`, `broadcast_dismissals` | terbuka (ALL atau per perintah, semuanya `true`) |
| **SINOMAN** (database yang sama) | `sinoman_*` | ALL, terbuka |

Dampak: siapa pun yang memegang anon key (ada di file JS publik) bisa membaca, mengubah, dan menghapus data **semua komunitas**, termasuk akun, password (kalau masih tersimpan di tabel), dan keuangan.

**RLS aktif per tabel (query 2):** RLS **aktif di semua tabel public**. Pondasinya sudah ada; yang perlu diganti hanya isi policy-nya.

Tabel dengan RLS aktif tapi **tanpa policy sama sekali** (artinya tertutup total untuk anon):
- `kata_saya`: aplikasi DANAWARGA memuat dan berlangganan tabel ini. Kemungkinan fitur **Kata Saya tidak bisa membaca atau menyimpan data** (error-nya ditelan `.catch(() => [])`). Perlu dicek.
- `funds_balance_backup_before_recalc_20260522`: tabel backup, tertutup itu bagus.
- `sinoman_inventory_usage_logs`: milik SINOMAN.

**Kolom password (query 3):**

| Tabel | Kolom | Cara disimpan (dari kode) |
|---|---|---|
| `accounts` | `password` | **teks biasa (plain text)**. Login membandingkan langsung `storedPass === password` (`authStore.js:44, 333`). Komentar di `RegisterPage.jsx:106`: *"local: plain text. Nanti bcrypt saat online"*, yang tidak pernah dikerjakan. |
| `warga` | `password` | **teks biasa**. Fallback login lama: `row.password === password` (`authStore.js:273`). |
| `super_admin_auth` | `password_hash` | bcrypt, **dengan fallback teks biasa** (`SuperAdminLogin.jsx:50-57`). Tabelnya bisa dibaca publik. |
| `sinoman_settings` | `pin` | milik SINOMAN, terbuka |

(Kolom lain yang muncul, misalnya `pinjaman_*` dan `bisa_dipinjam`, hanya kebetulan mengandung kata "pin".)

> 🔴 **Risiko tertinggi:** password **semua warga di semua komunitas** tersimpan sebagai teks biasa di tabel yang bisa dibaca siapa saja yang memegang anon key publik. Banyak orang memakai password yang sama di WhatsApp, email, dll.

Masih perlu dicek: jumlah user Supabase Auth (query 4).

## 7. Catatan: perbaikan biaya admin pelunasan (sudah dikerjakan, 7 Nov 2026)
- **Masalah:** saat pelunasan dicatat lewat admin/bendahara, biaya admin jadi Rp 0 untuk peminjam yang **sudah pernah pinjam**.
- **Penyebab:** `getAdminFeeDue` di `PinjamanDetail.jsx` mengecek transaksi "Pendapatan Jasa Admin" **per warga**, bukan per pinjaman, dan pengecekan itu jalan sebelum membaca `loan.admin_fee`.
- **Perbaikan:**
  - Helper baru `isLoanAdminFeePaid` di `src/utils.js` (cek per `loan_id`), dipakai di `PinjamanDetail.jsx`, `PinjamanPage.jsx`, dan `TransferPaymentPage.jsx`.
  - Transaksi Jasa Admin dari pembayaran cash sekarang ikut menyimpan `loan_id` (`appStore.js:1066`).
- **Belum dikerjakan:** aturan untuk pinjaman biasa dengan `admin_fee = 0` masih berbeda. Menu admin menghitung ulang dari persen, sedangkan jalur transfer tidak menagih. Perlu diputuskan aturan mana yang dipakai.
- **Risiko data lama:** pinjaman yang biaya adminnya sudah dibayar tapi tidak tercatat di `admin_fee_bayar` dan `admin_fee_lunas` masih `false` bisa tertagih lagi.
