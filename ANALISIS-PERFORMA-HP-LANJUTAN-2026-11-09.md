# Analisis Lanjutan: Mempercepat DANAWARGA di HP

Tanggal: 9 November 2026
Status: **ANALISA. Belum ada kode yang diubah.**
Lanjutan dari: `ANALISIS-PERFORMA-SINKRON-2026-11-07.md` (Putaran 1–2 sudah di-deploy; di HP terasa lebih ringan).

---

## 1. Ringkasan

Setelah perbaikan 7 Nov, sisa beban di HP berasal dari empat hal:

1. **JavaScript yang harus diproses saat aplikasi dibuka masih ±750 KB.** Sekitar **±100 KB** di antaranya adalah form modal (iuran, pinjaman, warga, dll.) yang ikut dimuat walaupun belum ada modal yang dibuka.
2. **Layar digambar ulang ±22 kali saat data cloud masuk.** Data dipasang dengan 22 `set()` terpisah, dan layout serta halaman berlangganan seluruh store.
3. **Halaman Pinjaman memuat ulang 21 tabel setiap kali dibuka** (±1,7 MB lewat jaringan).
4. **Cache localStorage** masih di-parse/stringify secara sinkron (makin berat seiring data bertambah).

Temuan penting: **muat-sesuai-halaman (lazy loading) untuk tabel kecil hasilnya kecil tapi risikonya besar.** Tabel besar (transaksi, laporan transfer, dawis) justru dibutuhkan untuk badge menu dan untuk pengaman (cegah bayar dobel, pinjaman dobel), jadi tidak bisa ditunda tanpa perubahan server (Tahap 4).

---

## 2. Fakta & pengukuran

### 2.1 Biaya proses data (diukur dengan data backup asli, 1.401 transaksi)
| Pekerjaan | Laptop | Perkiraan HP kelas bawah (±10–20× lebih lambat) |
|---|---|---|
| `JSON.parse` transaksi (1,36 MB) | 4,7 ms | 50–100 ms |
| `JSON.stringify` transaksi (simpan cache) | 4,9 ms | 50–100 ms |
| `JSON.parse` semua cache | 9,8 ms | 100–200 ms |
| `computeFin` (ringkasan dashboard) | 0,24 ms | ±3–5 ms |
| Badge menu AppLayout (data nyata) | ±0,1 ms | ±1–2 ms |

**Kesimpulan:** perhitungan saldo dan badge **murah**. Yang mahal adalah memproses **teks JSON besar**, **render ulang berkali-kali**, dan **memproses JavaScript**. Data saat ini sudah sekitar 2× data Agustus, jadi angka di atas juga sudah sekitar 2× lipat.

### 2.2 JavaScript saat aplikasi dibuka (hasil build 7 Nov)
| Chunk | Ukuran | Keterangan |
|---|---|---|
| `index` | 255 KB | React, router, App |
| `supabase` | 201 KB | library Supabase |
| `AppLayout` | 188 KB | **termasuk `Modal.jsx` (83 KB sumber) + 14 form** yang di-import statis |
| `appStore` | 77 KB | store |
| halaman awal (`HomePage`) | ±30–40 KB | |

`Modal.jsx` hanya ditampilkan saat `modal` tidak kosong (`AppLayout.jsx:958`), tapi kodenya tetap ikut diproses setiap kali aplikasi dibuka.

### 2.3 Render ulang
- 38 komponen memakai `useAppStore()` **tanpa selector**, termasuk `AppLayout` (selalu tampil) dan `HomePage` (halaman awal setelah login). Hanya 1 komponen yang memakai selector.
- Saat data cloud masuk, `setActiveCommunityId` memanggil **22 `set()` terpisah** (`appStore.js` ±2385–2423). Setiap `set()` membuat AppLayout dan halaman aktif digambar ulang.
- Perubahan kecil seperti `toast` atau `modal` juga membuat seluruh layout dan halaman digambar ulang.

### 2.4 Halaman yang memicu muat ulang penuh
- `PinjamanPage.jsx:30-35`: `refreshCommunityFromCloud` **setiap kali dibuka** (juga lewat tab Pinjaman di Simpan Pinjam), sehingga 21 tabel + snapshot dimuat ulang.
- `Modal.jsx:879, 927, 969` dan `TransaksiPage.jsx:843, 917, 965`: setelah aksi tertentu, juga memuat ulang 21 tabel.
- `HubPage.jsx:99`: memuat `warga` lagi (dobel) untuk cache identitas login.

### 2.5 Data mana yang dipakai di mana (hasil pemetaan)
- **Halaman awal setelah login:** `/home` (HomePage).
- **Badge menu (AppLayout)** butuh 15 dari 21 tabel: `settings`, `warga`, `family_groups`, transaksi + dana, `loans`, `withdrawals`, `transfer_reports`, `dawis_collections`, `arisan`, `kata_warga`, `kata_saya`, `broadcasts`, `broadcast_dismissals`.
- **Aman ditunda sampai halamannya dibuka** (tidak dipakai layout): `payments`, `nomor_penting`, `polling`, `admin_notifs`, `inventaris`, `barang_warga`, `gallery_albums`, `community_archives`. Semuanya kecil (±1–6 KB per tabel).
- **Tidak boleh kosong sementara** karena dipakai pengaman:
  - `loans`: cegah pinjaman dobel (`submitLoan`), ringkasan dana.
  - `withdrawals`: kunci penarikan aktif, reservasi dana.
  - `dawis_collections`: cegah iuran dobel, kunci ronde arisan baru.
  - `transfer_reports`: cegah bayar dobel di form iuran.
  - `warga`: cek username ganda.
  - transaksi + dana: saldo.

### 2.6 Risiko data yang ditemukan (bukan soal kecepatan, tapi penting)
Semua setter daftar (`setWargaList`, `setArisans`, `setBroadcasts`, dll.) **meng-upload ulang seluruh daftar** ke cloud. Kalau daftar di HP masih versi cache lama, data lama itu ikut tertulis ke cloud.

Beberapa penulisan berjalan **otomatis tanpa aksi pengguna**:
- `ArisanPage.jsx:354-356`: `checkArisanExpiries()` setiap kali halaman Arisan dibuka. Seluruh daftar arisan di-upload ulang walaupun tidak ada yang berubah, sehingga **bisa mengembalikan data arisan ke versi cache lama**.
- `AppLayout.jsx:362-400`: efek ulang tahun. Kalau `broadcasts` belum termuat, broadcast ulang tahun dibuat lagi dan seluruh daftar broadcast di-upload ulang.
- `WargaPage.jsx:131-135` (admin): menggabungkan warga cloud + cache lokal lalu meng-upload semuanya, sehingga **warga yang sudah dihapus bisa muncul lagi**.

Bug lain:
- Hapus nomor penting, polling, pinjaman, dll. hanya menghapus di HP, tidak di cloud, jadi datanya muncul lagi saat refresh.
- `inventaris` tidak di-reset saat ganti komunitas.

> Catatan jujur: sejak 7 Nov, cache tidak lagi dihapus saat aplikasi dibuka (supaya dashboard tidak kosong). Akibatnya "jendela" waktu HP memakai data cache sebelum data cloud datang jadi lebih sering terisi. Penulisan otomatis di atas sudah berisiko sebelumnya, tapi sekarang lebih penting diperbaiki.

---

## 3. Usulan, dalam gelombang

### Gelombang 1: cepat terasa, risiko rendah (tidak mengubah data atau cara hitung)
| # | Perubahan | Perkiraan hasil | Risiko |
|---|---|---|---|
| 1a | **Gabungkan 22 `set()` saat data cloud masuk jadi 1** | render ulang saat aplikasi dibuka: ±22 → 1 | Rendah. Data dan urutan sama, hanya dipasang sekaligus |
| 1b | **`Modal` dimuat saat dibutuhkan** (`React.lazy`) | JS saat aplikasi dibuka berkurang ±100 KB (±13%) | Rendah. Modal pertama kali dibuka ada jeda sangat singkat (file dari cache SW) |
| 1c | **Selector Zustand** (`useShallow`) di `AppLayout`, `HomePage`, `Dashboard` | toast/modal/perubahan lain tidak menggambar ulang seluruh layar | Rendah. Hanya cara membaca store |
| 1d | **Halaman Pinjaman**: ganti muat ulang 21 tabel dengan refresh pinjaman, pembayaran, penarikan, dan keuangan saja | buka Pinjaman tidak lagi menarik ±1,7 MB | Rendah–sedang. Data pinjaman tetap segar dari server |
| 1e | `useMemo` untuk badge menu | kecil (perhitungannya sudah murah) | Rendah |

### Gelombang 2: pengaman data + cache lebih ringan
| # | Perubahan | Hasil | Risiko |
|---|---|---|---|
| 2a | `checkArisanExpiries` hanya menyimpan **kalau ada yang berubah** | mencegah data arisan kembali ke versi lama | Rendah |
| 2b | Efek ulang tahun menunggu `broadcasts` termuat dari cloud | mencegah broadcast dobel dan upload ulang | Rendah |
| 2c | Penanda **"sudah dimuat dari cloud"** per tabel; penulisan otomatis ditahan sampai tabelnya termuat | dasar yang aman untuk lazy loading dan IndexedDB | Sedang |
| 2d | **IndexedDB** untuk cache besar (transaksi, transfer_reports, dawis, warga) | tidak ada lagi parse/stringify JSON raksasa yang membekukan layar | Sedang. Alur saat aplikasi dibuka jadi asinkron |
| 2e | Tunda 8 tabel kecil sampai halamannya dibuka (setelah 2c ada) | −8 request saat aplikasi dibuka (ukurannya kecil, ±20 KB) | Sedang |
| 2f | Perbaiki hapus yang tidak sampai ke cloud; reset `inventaris` saat ganti komunitas | data tidak "hidup lagi" | Rendah–sedang |

### Gelombang 3: perubahan server (digabung dengan Fase B keamanan / Tahap 4)
- Badge menu dihitung di server (jumlah saja), jadi layout tidak butuh daftar lengkap.
- Sinkron bertahap (hanya data yang berubah).
- Transaksi dan laporan transfer lama dimuat per halaman atau per bulan.
- Warga hanya menerima data miliknya plus ringkasan.

**Ini satu-satunya cara memangkas sisa ±6 MB secara besar.** Gelombang 1–2 membuat HP **lebih ringan memproses**, tapi ukuran data yang didownload hampir sama.

---

### Status Gelombang 1 (dikerjakan 9 Nov 2026, belum di-deploy)
| # | Status | Perubahan |
|---|---|---|
| 1a | ✅ | `setActiveCommunityId` (`appStore.js`): data cloud dikumpulkan lalu dipasang dengan **1 `set()`**. Isi dan syarat (termasuk token snapshot) sama persis. Cache disimpan setelah layar diperbarui. |
| 1b | ✅ | `AppLayout.jsx`: `Modal` dimuat dengan `React.lazy` + `Suspense`, dan **diunduh di latar belakang 4 detik setelah aplikasi tenang**, jadi modal pertama tetap cepat. **Hasil build: chunk `AppLayout` 192,6 KB → 38,6 KB**; `Modal` (156 KB) jadi file terpisah. |
| 1c | ✅ | Selector `useShallow` di `AppLayout`, `HomePage`, `Dashboard`. Selector Dashboard memuat semua data yang dipakai `getFin()` (funds, loans, settings, txns, withdrawals, arisans). |
| 1d | ✅ | `PinjamanPage`: `refreshCommunityFromCloud` (21 tabel) diganti `refreshLoanDataFromCloud` (pinjaman, pembayaran, penarikan, laporan transfer + `refreshFinancialFromCloud`). Fungsi baru `loadLoanDataFromSupabase` di `supabaseSync.js`. Aturan gabung sama (`keepWhenCloudEmpty`). |
| 1e | ⏭️ dilewati | Badge menu terukur ±0,1 ms; memoization tidak sebanding manfaatnya. |

Verifikasi: 10 skrip tes lulus. Lint file yang diubah tidak menambah error baru (error `rules-of-hooks` di AppLayout sudah ada sebelumnya, terbukti juga muncul di salinan lama). Build sukses. **Belum dites di `npm run preview`.**

**Temuan baru saat mengerjakan:** `AppLayout.jsx` memanggil `useState`/`useEffect` **setelah** `return` lebih awal (layar "Mempersiapkan Komunitas" dan "suspended", ±baris 307–330). Kalau layar itu sempat tampil lalu komunitas siap, React bisa error *"Rendered more hooks than during the previous render"*, sehingga aplikasi jatuh ke layar error. Usulan perbaikan: pindahkan semua hook ke atas sebelum `return`. Kecil, tidak menyentuh data.

### Tambahan 9 Nov: refresh selalu kembali ke Hub + snapshot dobel (✅ diperbaiki, belum di-deploy)
**Penyebab:**
1. `checkSession()` dipanggil di `useEffect` App, yaitu **setelah** render pertama. Saat refresh, `ProtectedRoute` sempat melihat `isLoggedIn: false` lalu melempar ke `/login`. Setelah sesi terbaca, `PublicRoute` di `/login` melempar ke `/hub`.
2. `checkSession` sudah memuat komunitas dari sesi. Begitu pengguna klik komunitas di Hub, `setActiveCommunityId` dipanggil **lagi** untuk komunitas yang sama, sehingga 21 tabel + snapshot dimuat dua kali (plus `warga` dari Hub).

**Perbaikan:**
- `src/main.jsx`: `useAuthStore.getState().checkSession()` dipanggil **sebelum** `createRoot().render()`. Panggilan di `App.jsx` dihapus. Refresh sekarang tetap di halaman yang sama, dan komunitas dimuat sekali.
- `src/components/layout/AppLayout.jsx`: layar "Mempersiapkan Komunitas" dan "Komunitas Dibekukan" dipindah ke **setelah semua hook**. Error lint `rules-of-hooks` hilang. Ini wajib sepaket: setelah perbaikan sesi, layout langsung tampil saat refresh, sehingga bug urutan hook yang lama akan terpicu.

Dicek di dev tanpa login: buka `/pinjaman` tetap diarahkan ke `/login`, dan console bersih. **Refresh dalam keadaan login belum dites** (perlu akun asli). Build sukses.

## 4. Yang TIDAK disarankan sekarang
- **Lazy loading tabel besar** (transaksi, transfer_reports, dawis, loans, withdrawals) tanpa perubahan server. Pengaman bayar dobel, pinjaman dobel, dan penarikan bisa lolos, dan saldo serta badge bisa salah sementara.
- **Mengurangi kolom transaksi** (`select` sebagian kolom). Banyak kode membaca `metadata`/`keterangan`; perlu pemetaan khusus.

---

## 5. Rencana tes (Gelombang 1)
1. 10 skrip tes yang ada (`test:financial-*`, `test:local-date`, `test:iuran-periods`) tetap lulus.
2. `npm run preview` + DevTools:
   - **Performance:** rekam saat aplikasi dibuka, bandingkan jumlah render/"long task" sebelum dan sesudah.
   - **Network:** ukuran JS saat aplikasi dibuka berkurang; buka halaman Pinjaman tidak lagi memuat 21 tabel.
3. Uji modal: buka setiap jenis modal utama (iuran, pengeluaran, pinjaman, detail pinjaman, warga, transfer, ganti password).
4. Uji badge: angka badge sama seperti sebelum perubahan (admin, bendahara, warga).
5. **Saldo** di Dashboard dan Laporan sama persis sebelum dan sesudah.

---

## 6. Keputusan yang dibutuhkan
1. Setuju kerjakan **Gelombang 1** (1a–1e) dulu?
2. Gelombang 2a–2b (pengaman arisan dan ulang tahun) kecil dan mencegah data lama tertulis ulang. Ikut dikerjakan sekalian?
