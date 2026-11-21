# Plan Cleanup Dist SINOMAN di DANAWARGA

Tanggal review: 2026-07-05

Status: draft rencana, belum eksekusi.

## Tujuan

Membersihkan file/kode SINOMAN lama yang masih ikut masuk ke hasil build `dist` DANAWARGA, supaya paket deploy utama DANAWARGA lebih kecil dan tidak membawa aplikasi SINOMAN lama.

Fokus plan ini hanya **build output / dist**. File arsip, SQL, spreadsheet, dokumen, dan source SINOMAN lama boleh tetap berada di repo selama tidak ikut terbawa ke `dist`.

## Batas Aman

Yang tidak boleh disentuh dalam cleanup ini:

- Tidak menghapus tabel/database Supabase.
- Tidak menjalankan SQL migration/delete apa pun.
- Tidak mengubah schema tabel `sinoman_*`.
- Tidak mengubah koneksi Supabase bersama DANAWARGA dan SINOMAN.
- Tidak menghapus helper umum Supabase DANAWARGA.
- Tidak mencabut fitur integrasi iuran SINOMAN di DANAWARGA kecuali diputuskan terpisah.

Yang boleh disentuh nanti:

- Import/route frontend yang membuat bundle SINOMAN lama ikut terbentuk.
- Redirect route SINOMAN lama ke `https://sinoman.danawarga.id`.
- Referensi PWA/manifest/icon SINOMAN lama di DANAWARGA.
- Asset SINOMAN di folder `public` yang otomatis ikut dicopy ke `dist`.

## Kondisi Build Saat Review

File bertema SINOMAN yang masih masuk `dist`:

| File dist | Ukuran | Catatan |
|---|---:|---|
| `dist/assets/SinomanPage-Uz1ZQ8yr.js` | 415 KB | Legacy app SINOMAN lama, tidak perlu jika route sudah pindah |
| `dist/assets/sinomanDb-CDOCU1_G.css` | 179 KB | CSS legacy SINOMAN/detail anggota |
| `dist/assets/sinomanDb-BfPzljD4.js` | 37 KB | Helper/load legacy SINOMAN/detail anggota |
| `dist/assets/SinomanPage-Bmf5w7MW.css` | 20 KB | CSS legacy halaman SINOMAN lama |
| `dist/assets/SinomanMemberDetailPage-CZDjCHjA.js` | 2.4 KB | Masih ikut karena route detail anggota lama |
| `dist/assets/SinomanMovedPage-*.js/css` | 12 KB | Masih perlu untuk halaman info pindah |
| `dist/logo-sinoman.png` | 85 KB | Masih dipakai halaman info pindah |
| `dist/logo-sinoman-192.png` + `dist/logo-sinoman-512.png` | 118 KB | PWA SINOMAN lama |
| `dist/manifest-sinoman*.json` | kecil | PWA SINOMAN lama |
| `dist/sinoman_images/*` | 339 KB | Asset portal SINOMAN lama |
| `dist/peta-makam-page-1.png` | 112 KB | Asset peta makam SINOMAN lama |

Total temuan saat review: sekitar **1.26 MB**.

## Penyebab Utama

### 1. Lazy import legacy `SinomanPage`

`src/App.jsx` masih punya:

```js
const SinomanPage = lazy(() => import('./pages/SinomanPage'));
```

Walaupun route aktif `/sinoman` sudah memakai `SinomanMovedPage`, deklarasi lazy import ini tetap dapat membuat chunk legacy SINOMAN terbentuk di build.

### 2. Route detail anggota lama masih aktif

`src/App.jsx` masih punya route:

```jsx
<Route path="/sinoman/detail-anggota/:memberNumber" element={<SinomanMemberDetailPage />} />
```

Route ini menarik:

- `src/pages/sinoman/SinomanMemberDetailPage.jsx`
- `src/pages/sinoman/lib/sinomanDb.js`
- `src/pages/sinoman/styles.css`
- helper SINOMAN terkait

### 3. Public assets otomatis dicopy Vite

Semua file di `public` otomatis dicopy ke `dist`, walaupun tidak dipakai.

Karena itu file berikut tetap ikut `dist` selama masih berada di `public`:

- `public/manifest-sinoman.json`
- `public/manifest-sinoman-NB110097PW411.json`
- `public/logo-sinoman-192.png`
- `public/logo-sinoman-512.png`
- `public/sinoman_images/*`
- `public/peta-makam-page-1.png`

## Rencana Eksekusi Bertahap

### Phase 0 - Baseline sebelum cleanup

Belum mengubah file.

Checklist:

- Jalankan build baseline jika perlu.
- Catat daftar file `dist` bertema SINOMAN.
- Pastikan halaman `/sinoman` saat ini hanya halaman info pindah.
- Pastikan `sinoman.danawarga.id` sudah live.

Command cek:

```powershell
npm.cmd run build
Get-ChildItem -Path dist -Recurse -File | Where-Object { $_.Name -match 'sinoman|Sinoman|manifest-sinoman|logo-sinoman|peta-makam' -or $_.FullName -match '\\sinoman_images\\' } | Sort-Object Length -Descending
```

### Phase 1 - Cabut bundle legacy `SinomanPage`

Target:

- Hilangkan chunk besar `SinomanPage-*.js`.
- Tidak menyentuh database.
- Tidak menghapus folder `src/pages/sinoman` dulu.

Perubahan:

- Hapus deklarasi lazy import `SinomanPage` dari `src/App.jsx`.
- Pastikan tidak ada route yang memakai `SinomanPage`.
- `src/pages/SinomanPage.jsx` boleh dibiarkan dulu di repo, karena target kita hanya dist.

Ekspektasi setelah build:

- `dist/assets/SinomanPage-*.js` hilang.
- `dist/assets/SinomanPage-*.css` hilang.
- Halaman `/sinoman` tetap memakai `SinomanMovedPage`.

Risiko:

- Rendah, karena `SinomanPage` sudah tidak diroute aktif.

### Phase 2 - Redirect route detail anggota lama

Target:

- Hilangkan bundle `SinomanMemberDetailPage`.
- Hilangkan dependency `sinomanDb` dan CSS legacy dari build.
- Tetap menjaga link lama agar tidak mati total.

Perubahan:

- Ganti route:

```jsx
<Route path="/sinoman/detail-anggota/:memberNumber" element={<SinomanMemberDetailPage />} />
```

menjadi halaman redirect ringan ke domain baru.

Contoh target redirect:

```text
https://sinoman.danawarga.id/detail-anggota/:memberNumber
```

Jika ada query token:

```text
?t=...
```

token harus ikut diteruskan.

Catatan penting:

- Ini hanya redirect frontend.
- Tidak baca database.
- Tidak menghapus tabel `sinoman_*`.
- Tidak mengubah data member SINOMAN.

Ekspektasi setelah build:

- `dist/assets/SinomanMemberDetailPage-*.js` hilang.
- `dist/assets/sinomanDb-*.js` hilang.
- `dist/assets/sinomanDb-*.css` hilang.

Risiko:

- Sedang-kecil. Link QR lama `/sinoman/detail-anggota/...` akan pindah ke domain baru. Ini aman kalau route detail di `sinoman.danawarga.id` sudah tersedia dan kompatibel.

### Phase 3 - Bersihkan public assets SINOMAN lama dari dist

Target:

- Hapus asset portal/PWA SINOMAN lama dari build DANAWARGA.
- File boleh tetap di repo, tapi tidak boleh berada di `public` kalau tidak ingin ikut `dist`.

Perubahan:

- Update `index.html` agar tidak switch ke `manifest-sinoman.json` untuk path `/sinoman`.
- Update `public/sw.js` agar tidak precache:
  - `/manifest-sinoman.json`
  - `/logo-sinoman-192.png`
  - `/logo-sinoman-512.png`
- Pindahkan asset berikut keluar dari folder `public`, misalnya ke `archive/sinoman-public-assets/`:
  - `public/manifest-sinoman.json`
  - `public/manifest-sinoman-NB110097PW411.json`
  - `public/logo-sinoman-192.png`
  - `public/logo-sinoman-512.png`
  - `public/sinoman_images/`
  - `public/peta-makam-page-1.png`

Asset yang tetap di `public`:

- `public/logo-sinoman.png`, selama `SinomanMovedPage` masih menampilkan logo SINOMAN.

Ekspektasi setelah build:

- `dist/manifest-sinoman*.json` hilang.
- `dist/logo-sinoman-192.png` hilang.
- `dist/logo-sinoman-512.png` hilang.
- `dist/sinoman_images/*` hilang.
- `dist/peta-makam-page-1.png` hilang.
- `dist/logo-sinoman.png` tetap ada.

Risiko:

- Rendah untuk DANAWARGA.
- Untuk PWA SINOMAN lama yang pernah terinstall dari `danawarga.id/sinoman`, manifest lama tidak lagi dilayani dari domain DANAWARGA. Karena SINOMAN sekarang sudah punya domain sendiri, ini sesuai arah pemisahan.

### Phase 4 - Verifikasi

Verifikasi minimal:

```powershell
npm.cmd run build
```

Cek file SINOMAN yang masih masuk dist:

```powershell
Get-ChildItem -Path dist -Recurse -File | Where-Object {
  $_.Name -match 'sinoman|Sinoman|manifest-sinoman|logo-sinoman|peta-makam' -or
  $_.FullName -match '\\sinoman_images\\'
} | Sort-Object Length -Descending | ForEach-Object {
  $rel=$_.FullName.Substring((Get-Location).Path.Length+1)
  '{0,9}  {1}' -f $_.Length, $rel
}
```

Hasil ideal setelah cleanup:

- Hanya tersisa:
  - `dist/assets/SinomanMovedPage-*.js`
  - `dist/assets/SinomanMovedPage-*.css`
  - `dist/logo-sinoman.png`
- Tidak ada:
  - `SinomanPage-*.js`
  - `SinomanPage-*.css`
  - `SinomanMemberDetailPage-*.js`
  - `sinomanDb-*.js`
  - `sinomanDb-*.css`
  - `manifest-sinoman*.json`
  - `logo-sinoman-192.png`
  - `logo-sinoman-512.png`
  - `sinoman_images/*`
  - `peta-makam-page-1.png`

## Hal Yang Sengaja Tidak Dibersihkan

File berikut boleh tetap di repo karena tidak otomatis masuk `dist` selama tidak ada import dari app dan tidak berada di `public`:

- `SINOMAN-*.md`
- `PLAN-*-SINOMAN*.md`
- `supabase-sinoman-*.sql`
- `cleanup-sinoman-*.sql`
- `anggota-sinoman/`
- `scratch/`
- `outputs/`
- file backup `*-NB...`

## Catatan Integrasi Iuran SINOMAN

DANAWARGA masih punya fitur integrasi iuran berbasis nomor SINOMAN:

- `settings.sinoman_integration`
- helper `getSinomanFamilyAllocations`
- metadata transaksi `no_anggota_sinoman` / `nomor_anggota_sinoman`

Fitur ini tidak terkait langsung dengan bundle aplikasi SINOMAN lama.

Untuk cleanup dist, fitur ini sebaiknya tidak dicabut dulu supaya tidak mengubah logic pembayaran/iuran.

Jika suatu hari ingin DANAWARGA benar-benar lepas total dari SINOMAN, pencabutan integrasi iuran harus dibuat sebagai plan terpisah.

## Rollback

Jika ada masalah setelah cleanup:

- Kembalikan import/route yang dicabut di `src/App.jsx`.
- Kembalikan asset public dari folder arsip ke `public`.
- Build ulang.

Tidak ada rollback database karena plan ini tidak menyentuh database.

## Keputusan yang Perlu Dikonfirmasi Sebelum Eksekusi

1. Apakah route lama `/sinoman/detail-anggota/:memberNumber` boleh selalu redirect ke `sinoman.danawarga.id`?
2. Apakah PWA SINOMAN lama dari domain `danawarga.id/sinoman` sudah boleh dimatikan total?
3. Apakah `public/logo-sinoman.png` tetap dipakai di halaman pindah, atau halaman pindah dibuat tanpa logo SINOMAN agar dist lebih kecil lagi?

