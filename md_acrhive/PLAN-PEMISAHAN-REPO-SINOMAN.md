# Plan: Pemisahan Repo Sinoman dari Danawarga

> Satu database Supabase, dua repo terpisah, Sinoman pakai subdomain sendiri.
>
> **Update analisis terakhir:** plan ini valid sebagai roadmap, tetapi perlu beberapa
> koreksi eksekusi. Aset publik SINOMAN, PWA mandiri, router tanpa prefix, dan
> batas cleanup Danawarga harus dipertegas agar tidak ada fitur/asset yang ikut
> hilang.

## Hasil Audit Terbaru dan Koreksi Penting

Audit terakhir terhadap repo saat ini menghasilkan koreksi berikut:

- File utama SINOMAN non-backup di `src/pages/sinoman/` saat ini **13 file**,
  total sekitar **1.10 MB**. Angka lama "21 file, ~1.7 MB" kemungkinan menghitung
  file backup `-NB110097PW411`.
- Kode SINOMAN memang relatif mandiri, tetapi repo Danawarga masih punya
  **integrasi iuran SINOMAN** di luar folder aplikasi SINOMAN, terutama:
  - `src/utils.js` (`findSinomanCustomField`, `getSinomanFamilyAllocations`)
  - `src/components/IuranForm.jsx`
  - `src/pages/SettingsPage.jsx`
  Integrasi ini **jangan ikut dihapus** saat cleanup Danawarga kecuali memang
  diputus dengan sengaja.
- Router contoh lama perlu dikoreksi. Kode sekarang tidak memakai
  `SinomanApp portalMode="public"`. Entry publik adalah `SinomanPublicPortal`,
  sedangkan login/app pengurus adalah `SinomanApp`.
- Aset publik SINOMAN bukan hanya logo dan `sinoman_images/`. File
  `public/peta-makam-page-1.png` juga wajib dicopy karena dipakai oleh peta makam
  di `StandaloneSinoman.jsx`.
- PWA SINOMAN di repo baru harus berdiri sendiri. Jangan memakai `sw.js`
  Danawarga apa adanya tanpa rename/scope/cache baru.
- Setelah SINOMAN dipindah, cleanup Danawarga perlu menyentuh route, dynamic
  manifest di `index.html`, cache aset SINOMAN di `public/sw.js`, dan asset
  SINOMAN di `public/`.
- **Jangan hapus logo Danawarga utama** dari repo Danawarga. File seperti
  `public/logo-danawarga-192.png` dan `public/logo-danawarga-512.png` masih
  dipakai PWA Danawarga (`manifest.json`, `sw.js`, `offline.html`, dan SEO meta).
- Hardcoded URL/title bukan hanya di `SinomanApp.jsx`; cek juga
  `StandaloneSinoman.jsx` dan `SinomanPublicPortal.jsx`.
- Folder Cloudinary masih banyak memakai prefix `danawarga/sinoman/...`.
  Putuskan tetap dipakai demi kompatibilitas, atau ganti menjadi `sinoman/...`
  saat pemisahan.

## Tujuan

Memisahkan **repo** Sinoman dan Danawarga sehingga:

- Kedua aplikasi benar-benar mandiri (bundle bersih, history git bersih).
- Update satu tidak menyentuh repo yang lain.
- Sinoman berjalan di subdomain sendiri: `sinoman.danawarga.id`.
- **Database Supabase tetap satu** (tidak dipindah, tidak di-sync).
- Danawarga tetap di domain utama: `danawarga.id`.

## Skema Akhir

```text
repo danawarga  ──build──▶  dist          ──▶  danawarga.id        (Netlify site A)
repo sinoman    ──build──▶  dist          ──▶  sinoman.danawarga.id (Netlify site B)
                        │
                        └──▶  koneksi ke Supabase yang sama ──┐
                                                               ├──▶ satu database
repo danawarga ──▶ koneksi ke Supabase yang sama ─────────────┘
```

## Kenapa Pisah Repo

Setelah audit dependency, Sinoman ternyata **sangat mandiri**:

- Folder `src/pages/sinoman/` = 13 file utama non-backup, sekitar 1.10 MB.
  Jika file backup `-NB110097PW411` ikut dihitung, jumlah dan ukuran terlihat
  lebih besar, tetapi file backup tidak disarankan ikut dipindahkan.
- Ketergantungan ke luar folder **hanya 3 file shared helper**:
  - `src/lib/supabase.js` (Supabase client, self-contained)
  - `src/lib/mediaUpload.js` (upload Cloudinary)
  - `src/utils.js` → hanya fungsi `compressImage` (standalone, no import lain)
- Aplikasi SINOMAN inti tidak bergantung pada `authStore`, `appStore`, layout,
  atau route utama Danawarga. Namun Danawarga masih punya fitur integrasi iuran
  SINOMAN yang terpisah dari aplikasi SINOMAN, dan fitur ini perlu dipertahankan
  jika masih dipakai.
- Auth Sinoman pakai PIN-based session sendiri (`sinoman_session_v1`), tidak bergantung auth Danawarga.

Karena itu pemisahan repo layak dan relatif bersih.

## Dependency npm yang Dipakai Sinoman

Berdasarkan import di seluruh file `src/pages/sinoman/**`:

| Package | Pemakaian |
|---|---|
| `react` | core |
| `react-dom` | `createPortal` di StandaloneSinoman |
| `react-router-dom` | `Link`, `useNavigate`, `useParams`, `useSearchParams` |
| `qrcode` | `QRCodeLib` untuk kartu anggota |
| `@supabase/supabase-js` | via shared `lib/supabase.js` |

**Tidak memakai:** zustand, date-fns, chart.js, dayjs, swiper, jspdf, axios, dll. Bundle Sinoman akan jauh lebih ringan dari Danawarga.

## Dev Dependency yang Diperlukan

| Package | Alasan |
|---|---|
| `vite` | build tool |
| `@vitejs/plugin-react` | plugin React Vite |
| `react` & `react-dom` | runtime (taruh dependencies, bukan devDep) |

Cek apakah Sinoman pakai Tailwind. Jika ya, tambah `tailwindcss`, `postcss`, `autoprefixer` dan copy config. Jika tidak, skip.

---

## Tahap 1 — Setup Repo Sinoman Baru

### 1.1 Buat repo & scaffold

```bash
mkdir sinoman && cd sinoman
git init
npm create vite@latest . -- --template react
```

Pilih React + JavaScript (bukan TypeScript, karena Sinoman pakai .jsx/.js).

### 1.2 Install dependency

```bash
npm install react react-dom react-router-dom qrcode @supabase/supabase-js
npm install -D vite @vitejs/plugin-react
```

Jika pakai Tailwind:
```bash
npm install -D tailwindcss postcss autoprefixer
npx tailwindcss init -p
```

### 1.3 Struktur folder target repo Sinoman

Ratakan struktur (hilangkan folder `pages/sinoman` karena sudah berdiri sendiri):

```text
sinoman/
├── public/
│   ├── logo-sinoman.png
│   ├── logo-sinoman-192.png
│   ├── logo-sinoman-512.png
│   ├── manifest-sinoman.json
│   ├── sw-sinoman.js
│   ├── offline.html
│   └── sinoman_images/
├── src/
│   ├── lib/
│   │   ├── supabase.js              ← copy dari Danawarga
│   │   ├── mediaUpload.js           ← copy dari Danawarga
│   │   └── compressImage.js         ← extract fungsi dari utils.js
│   ├── sinoman/                     ← isi dari src/pages/sinoman/
│   │   ├── SinomanApp.jsx
│   │   ├── StandaloneSinoman.jsx
│   │   ├── SinomanPublicPortal.jsx
│   │   ├── SinomanMemberDetailPage.jsx
│   │   ├── SinomanDanawargaImport.jsx
│   │   ├── sinomanData.js
│   │   ├── sinoman.css
│   │   ├── styles.css
│   │   └── lib/
│   │       ├── sinomanDb.js
│   │       ├── sinomanStorage.js
│   │       ├── sinomanAdapters.js
│   │       ├── sinomanSerializers.js
│   │       └── sinomanMedia.js
│   ├── index.css
│   ├── main.jsx                     ← render SinomanRoot
│   └── SinomanRoot.jsx              ← router Sinoman tanpa prefix /sinoman
├── index.html                       ← link manifest-sinoman.json
├── vite.config.js
├── tailwind.config.js               ← jika dipakai
├── postcss.config.js                ← jika pakai tailwind
├── package.json
├── .env.example
└── README.md
```

Catatan aset publik yang wajib masuk repo SINOMAN:

- `public/logo-sinoman.png`
- `public/logo-sinoman-192.png`
- `public/logo-sinoman-512.png`
- `public/manifest-sinoman.json`
- `public/sinoman_images/` seluruh folder
- `public/peta-makam-page-1.png`
- `public/logo-danawarga-d.png` (dipakai footer powered-by di `SinomanApp.jsx` line 867 & 3953)
- `public/logo-danawarga-192.png` (dipakai branding di `SinomanDanawargaImport.jsx` line 39, 98, 257)
- `public/offline.html` atau versi khusus SINOMAN
- `public/_redirects` untuk SPA fallback

File backup seperti `public/manifest-sinoman-NB110097PW411.json` jangan dicopy.

### 1.4 Copy file kode Sinoman

Dari repo Danawarga, copy ke repo Sinoman:

- File utama non-backup di `src/pages/sinoman/**` → `src/sinoman/`
  (exclude semua file `*-NB110097PW411.*`)
- `src/pages/SinomanPage.jsx` → `src/SinomanPage.jsx` (wrapper, sesuaikan import path; **tidak dipakai** oleh `SinomanRoot.jsx` — hanya sebagai referensi/kode warisan)
- `src/pages/sinoman/SinomanMemberDetailPage.jsx` → `src/sinoman/SinomanMemberDetailPage.jsx` (sudah termasuk di atas)

### 1.5 Copy 3 shared helper

| Dari (Danawarga) | Ke (Sinoman) | Catatan |
|---|---|---|
| `src/lib/supabase.js` | `src/lib/supabase.js` | Langsung copy, self-contained |
| `src/lib/mediaUpload.js` | `src/lib/mediaUpload.js` | Copy lengkap, termasuk `uploadImage` dan `uploadArchiveFile`; ubah import `compressImage` ke `./compressImage` |
| `src/utils.js` (fungsi `compressImage` di line 432) | `src/lib/compressImage.js` | Extract hanya fungsi ini, jangan bawa seluruh utils.js (isinya finance/arisan Danawarga) |

Catatan: SINOMAN memakai upload foto anggota/inventaris lewat `uploadImage` dan
arsip lewat `uploadArchiveFile`. Jika `uploadArchiveFile` tertinggal, fitur arsip
SINOMAN akan error saat build atau saat upload.

### 1.6 Sesuaikan import path

Setelah struktur diratakan, perbarui path import di file Sinoman:

**Sebelum (di Danawarga):**
```js
import { isSupabaseConfigured, supabase } from '../../../lib/supabase';
import { uploadImage } from '../../../lib/mediaUpload';
```

**Sesudah (di repo Sinoman):**
```js
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { uploadImage } from '../lib/mediaUpload';
```

File yang perlu disesuaikan path-nya:
- `src/sinoman/lib/sinomanDb.js`
- `src/sinoman/lib/sinomanMedia.js`
- `src/sinoman/SinomanApp.jsx`
- `src/sinoman/SinomanDanawargaImport.jsx`
- `src/sinoman/StandaloneSinoman.jsx`
- `src/sinoman/lib/sinomanAdapters.js` (import `normalizeAddress` dari `../sinomanData`)
- `src/sinoman/lib/sinomanStorage.js` (import dari `../sinomanData`)
- `src/sinoman/lib/sinomanDb.js` (import dari `../sinomanData` dan `./sinomanStorage`)

### 1.7 Buat `src/SinomanRoot.jsx` (router tanpa prefix)

```jsx
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import SinomanPublicPortal from './sinoman/SinomanPublicPortal';
import SinomanApp from './sinoman/SinomanApp';
import SinomanMemberDetailPage from './sinoman/SinomanMemberDetailPage';

export default function SinomanRoot() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<SinomanPublicPortal />} />
        <Route path="/login" element={<SinomanApp />} />
        <Route path="/anggota" element={<Navigate to="/" replace />} />
        <Route path="/detail-anggota/:memberNumber" element={<SinomanMemberDetailPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
```

> Catatan: kode saat ini **tidak** memakai `portalMode`. Di Danawarga, route
> `/sinoman` menampilkan `SinomanPublicPortal`, route `/sinoman/login`
> menampilkan `SinomanApp`, dan mode anggota memakai `SinomanApp` dengan
> `initialSession` + `persistSession={false}` setelah ada `citizenSession`.
> Untuk repo mandiri, flow `/anggota` perlu diputuskan ulang: redirect ke portal
> publik, atau buat flow session anggota tanpa `location.state` dari route lama.

### 1.8 Buat `src/main.jsx`

```jsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import SinomanRoot from './SinomanRoot';

if ('serviceWorker' in navigator) {
  const host = window.location.hostname;
  if (host !== 'localhost' && host !== '127.0.0.1' && host !== '::1') {
    navigator.serviceWorker.register('/sw-sinoman.js').catch((err) => {
      console.warn('[Sinoman PWA] SW registration failed:', err);
    });
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <SinomanRoot />
  </StrictMode>
);
```

### 1.9 Buat `index.html`

```html
<!doctype html>
<html lang="id">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" href="/logo-sinoman.png" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <meta name="theme-color" content="#047857" />
    <link rel="manifest" href="/manifest-sinoman.json" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800;900&display=swap" rel="stylesheet" />
    <title>Sinoman Rajawali</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.jsx"></script>
  </body>
</html>
```

> Font Outfit dipakai oleh `styles.css` (via `@import`). Preconnect dan link
> Google Fonts mempercepat load. `theme-color` disamakan dengan
> `manifest-sinoman.json`: `#047857`. SEO meta (description, OG, Twitter card,
> schema) bisa ditambahkan di tahap lanjut.

### 1.10 Buat `vite.config.js`

```js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: {
      'react': path.resolve('./node_modules/react'),
      'react-dom': path.resolve('./node_modules/react-dom'),
    },
  },
  build: {
    outDir: 'dist',
  },
});
```

> `resolve.alias` diperlukan agar Vite memakai instance React yang sama, mencegah
> error "Invalid hook call" yang kadang muncul di setup Vite tanpa alias.

### 1.11 Buat `src/index.css` (tanpa Tailwind)

`sinoman.css` dan `styles.css` **tidak memakai Tailwind** (tidak ada directive
`@tailwind`). Maka `index.css` untuk repo Sinoman cukup berisi base style
minimal, jangan copy `@import "tailwindcss"` dari Danawarga:

```css
* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  background: #f4f7f8;
  -webkit-font-smoothing: antialiased;
  color: #0f172a;
  line-height: 1.5;
}
```

> Jika ternyata Sinoman butuh Tailwind di masa depan, tinggal tambah
> `@import "tailwindcss"` + setup `tailwind.config.js` dan `postcss.config.js`.

### 1.12 Buat `package.json`, `.gitignore`, dan scripts

`package.json` repo Sinoman minimal berisi:

```json
{
  "name": "sinoman",
  "private": true,
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "react": "^19.2.5",
    "react-dom": "^19.2.5",
    "react-router-dom": "^7.15.0",
    "qrcode": "^1.5.4",
    "@supabase/supabase-js": "^2.105.4"
  },
  "devDependencies": {
    "vite": "^8.0.12",
    "@vitejs/plugin-react": "^6.0.1"
  }
}
```

> Versi pastinya mengikuti versi yang terinstall di repo Danawarga saat
> eksekusi. Cek dengan `npm list react react-router-dom qrcode vite`.

`.gitignore` repo Sinoman:

```
dist/
node_modules/
.env
```

### 1.13 Update referensi hardcode Danawarga

Setelah file dicopy ke repo Sinoman, ada referensi hardcode ke domain Danawarga
yang harus diubah karena Sinoman sekarang punya subdomain sendiri:

**a. URL share QR code / kartu anggota**

Lokasi yang perlu dicek:

- `SinomanApp.jsx` sekitar line 275
- `StandaloneSinoman.jsx` sekitar line 3990

> **Penting:** line number di atas adalah perkiraan dari file asli saat audit.
> `StandaloneSinoman.jsx` adalah file sangat besar (~5000+ line). Saat eksekusi,
> **jangan andalkan line number**. Grep seluruh file `src/sinoman/**`:
> ```bash
> rg "danawarga.id/sinoman" src/
> ```
> untuk menangkap semua kemunculan URL hardcode yang perlu diubah.

```js
// SEBELUM
return number
  ? `https://danawarga.id/sinoman/detail-anggota/${number}${token ? `?t=${token}` : ''}`
  : 'https://danawarga.id/sinoman';

// SESUDAH
return number
  ? `https://sinoman.danawarga.id/detail-anggota/${number}${token ? `?t=${token}` : ''}`
  : 'https://sinoman.danawarga.id';
```

**b. Document title fallback**

Lokasi yang perlu dicek:

- `SinomanApp.jsx` sekitar line 1391-1392
- `SinomanPublicPortal.jsx` sekitar line 229

```js
// SEBELUM
if (!isSinoman) document.title = 'DANAWARGA';

// SESUDAH
if (!isSinoman) document.title = 'Sinoman Rajawali';
```

Untuk `SinomanPublicPortal.jsx`, cleanup effect juga perlu diubah:

```js
// SEBELUM (SinomanPublicPortal.jsx line ~229)
useEffect(() => {
  document.title = 'Yayasan Sinoman Rajawali RW 4';
  return () => { document.title = 'DANAWARGA'; };
}, []);

// SESUDAH
useEffect(() => {
  document.title = 'Yayasan Sinoman Rajawali RW 4';
  return () => { document.title = 'Yayasan Sinoman Rajawali RW 4'; };
}, []);
```

**c. Footer/teks "Powered by danawarga.id"**

Teks/link powered-by boleh tetap dipertahankan sebagai branding produk, tetapi
harus menjadi keputusan sadar. Jika ingin SINOMAN sepenuhnya mandiri secara
brand, cek juga:

- `SinomanApp.jsx` footer powered-by
- `SinomanDanawargaImport.jsx` link/logo DANAWARGA
- `SinomanMemberDetailPage.jsx` teks powered-by
- `StandaloneSinoman.jsx` teks/PDF/footer powered-by

**d. Folder Cloudinary**

Beberapa upload masih memakai folder `danawarga/sinoman/...`, misalnya:

- `danawarga/sinoman/member-proofs`
- `danawarga/sinoman/settlement-proofs`
- `danawarga/sinoman/archives`
- `danawarga/sinoman/settlement-qris`
- `danawarga/sinoman/public-slides`
- `danawarga/sinoman/public-music`

Pilihan:

- Pertahankan folder lama agar URL/file lama tetap konsisten.
- Atau ubah ke prefix `sinoman/...` untuk pemisahan brand yang lebih bersih.

Jika diubah, lakukan seragam dan test upload foto/proof/arsip/slide/musik.

---

## Tahap 2 — Asset PWA Sinoman

### 2.1 Copy asset

Dari repo Danawarga, copy ke `public/` repo Sinoman:

- `public/logo-sinoman.png`
- `public/logo-sinoman-192.png`
- `public/logo-sinoman-512.png`
- `public/manifest-sinoman.json`
- `public/sinoman_images/` (seluruh folder)
- `public/peta-makam-page-1.png`
- `public/logo-danawarga-d.png` (footer powered-by di SinomanApp.jsx)
- `public/logo-danawarga-192.png` (branding di SinomanDanawargaImport.jsx)
- `public/offline.html` → sesuaikan teks jadi brand Sinoman

Jangan copy file backup seperti `public/manifest-sinoman-NB110097PW411.json`.
Untuk `public/_redirects`, buat versi repo SINOMAN sendiri dengan SPA fallback;
jangan copy mentah jika file Danawarga berisi redirect berbeda.

### 2.2 Periksa `manifest-sinoman.json`

Manifest di repo Danawarga saat ini masih memakai `id`, `start_url`, dan `scope`
`/sinoman/`. Setelah pindah ke subdomain, ubah semuanya menjadi `/`.
Pastikan field berikut benar untuk Sinoman:

```json
{
  "name": "Sinoman Rajawali",
  "short_name": "Sinoman",
  "start_url": "/",
  "scope": "/",
  "display": "standalone",
  "theme_color": "#047857",
  "background_color": "#ffffff",
  "icons": [
    { "src": "/logo-sinoman-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any maskable" },
    { "src": "/logo-sinoman-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable" }
  ]
}
```

### 2.3 Buat `public/sw-sinoman.js`

Salin isi `public/sw.js` dari Danawarga, lalu ubah:

```js
const CACHE_NAME = 'sinoman-pwa-v1';   // ← ganti dari danawarga-pwa-v5
const DEFAULT_URL = '/';
const OFFLINE_URL = '/offline.html';
const APP_SHELL = [
  '/',
  '/offline.html',
  '/manifest-sinoman.json',
  '/logo-sinoman-192.png',
  '/logo-sinoman-512.png',
];
```

Bagian `push` event dan `notificationclick` boleh disalin dari `sw.js`
Danawarga, tetapi jangan copy mentah tanpa mengganti branding. Jika event push
dipertahankan, ubah default icon/badge menjadi logo SINOMAN:

```js
icon: data.icon || '/logo-sinoman-192.png',
badge: data.badge || '/logo-sinoman-192.png',
```

Untuk tahap awal bisa juga hapus bagian push jika SINOMAN belum pakai push
notification.

PWA SINOMAN harus mandiri:

- Register `/sw-sinoman.js` dari `src/main.jsx`, bukan `/sw.js` Danawarga.
- `CACHE_NAME` harus berbeda dari Danawarga, misalnya `sinoman-pwa-v1`.
- Manifest harus memakai scope `/` karena aplikasi hidup di
  `sinoman.danawarga.id`, bukan di path `/sinoman`.
- Icon PWA wajib memakai `logo-sinoman-192.png` dan `logo-sinoman-512.png`.
- Default notification icon/badge di service worker juga harus memakai logo
  SINOMAN, bukan logo Danawarga.
- `offline.html` sebaiknya diganti teks/branding SINOMAN.
- Jika push belum dipakai, event `push` boleh disimpan untuk masa depan atau
  dihapus sementara agar service worker lebih sederhana.

---

## Tahap 3 — Environment Variables

### 3.1 `.env.example` repo Sinoman

```env
# Supabase (sama dengan Danawarga, satu database)
VITE_SUPABASE_URL=https://xxx.supabase.co
VITE_SUPABASE_ANON_KEY=xxx

# Cloudinary (untuk upload foto anggota & arsip)
VITE_CLOUDINARY_CLOUD_NAME=xxx
VITE_CLOUDINARY_UPLOAD_PRESET=xxx

# Push notification (jika Sinoman pakai push)
VITE_VAPID_PUBLIC_KEY=xxx
```

### 3.2 Catatan env

- `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` **harus identik** dengan Danawarga karena database sama.
- Cloudinary preset bisa sama atau beda folder (misal `sinoman/`).
- VAPID key untuk push, jika Sinoman memakai notifikasi push sendiri. Tabel `push_subscriptions` akan menyimpan subscription Sinoman dengan `tenant_id`/endpoint Sinoman.

---

## Tahap 4 — Database Supabase (Tetap Satu)

### 4.1 Prinsip

- **Tidak ada migrasi data.** Semua tabel `sinoman_*` tetap di database yang sama dengan Danawarga.
- Repo Sinoman hanya **membaca/menulis** ke tabel `sinoman_*` di Supabase yang sama.
- Edge function `send-push` tetap di project Supabase Danawarga (shared). Repo Sinoman tidak perlu punya edge function.

### 4.2 SQL sebagai dokumentasi (read-only reference)

Copy file SQL berikut ke repo Sinoman di folder `supabase/` sebagai dokumentasi schema (tidak perlu dijalankan ulang, tabel sudah ada):

```text
sinoman/supabase/
├── README.md                                  ← jelaskan bahwa tabel sudah live di Supabase Danawarga
├── sinoman-member-registration-fields.sql
├── sinoman-inventory-usage-logs.sql
├── sinoman-inventory-photo-fields.sql
├── sinoman-member-passive-fields.sql
├── sinoman-realtime.sql
├── sinoman-work-plans.sql
├── sinoman-operator-audit.sql
├── sinoman-member-public-token.sql
├── sinoman-member-change-requests.sql
├── sinoman-inventory.sql
├── sinoman-dues-collections-collector-tags.sql
└── sinoman-cemetery-map.sql
```

### 4.3 RLS & Policy

Karena database sama, policy yang sudah ada di tabel `sinoman_*` tetap berlaku. Yang perlu diperhatikan:

- Policy tidak boleh meng-asumsikan origin/host tertentu (misal hanya allow `danawarga.id`). Policy harus berbasis `tenant_id`, `auth.uid()`, atau anon policy MVP.
- `push_subscriptions` tabel akan menyimpan subscription dari kedua domain. Pastikan query di edge function `send-push` mem-filter dengan benar (berdasarkan `tenant_id` + `aktif`, bukan origin).

### 4.4 Keamanan

- Frontend Sinoman **hanya boleh menyimpan anon key**, tidak boleh service role key.
- Service role key tetap hanya di edge function / Supabase dashboard.
- Prefix tabel Sinoman (`sinoman_*`) sudah jelas membedakan domain data.

---

## Tahap 5 — Deploy Netlify Sinoman

> Rekomendasi operasional: deploy repo Sinoman ke **akun/team Netlify berbeda**
> dari Danawarga jika ingin limit Free Plan terpisah. Dengan begitu pemakaian
> trafik/build Sinoman tidak ikut menghabiskan kuota Danawarga, dan sebaliknya.

### 5.1 Buat site Netlify baru

1. Login ke akun/team Netlify khusus Sinoman.
2. Netlify → Add new site → Import existing project → pilih **repo Sinoman**.
3. Build settings:
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`
4. Environment variables (di Netlify dashboard → Site settings → Environment):
   - `VITE_SUPABASE_URL` (sama dengan Danawarga)
   - `VITE_SUPABASE_ANON_KEY` (sama)
   - `VITE_CLOUDINARY_CLOUD_NAME`
   - `VITE_CLOUDINARY_UPLOAD_PRESET`
   - `VITE_VAPID_PUBLIC_KEY` (jika pakai push)
5. Deploy.

### 5.2 Custom domain

1. Domain settings → Add custom domain → `sinoman.danawarga.id`.
2. Netlify akan beri instruksi DNS, biasanya:
   ```text
   Type:  CNAME
   Name:  sinoman
   Value: <site-sinoman>.netlify.app
   ```
3. Tambah CNAME di DNS manager domain `danawarga.id`.
4. Tunggu DNS propagate (beberapa menit – jam).
5. Pastikan HTTPS aktif (Netlify auto-issue SSL via Let's Encrypt).

Catatan akun berbeda:

- Subdomain `sinoman.danawarga.id` tetap bisa diarahkan ke akun Netlify berbeda
  selama DNS CNAME mengarah ke site Netlify Sinoman yang benar.
- Domain utama `danawarga.id` tetap berada di akun Netlify Danawarga.
- Jangan pindahkan domain utama ke akun Sinoman. Cukup tambahkan subdomain
  `sinoman` sebagai custom domain di site Sinoman.
- Environment variables Sinoman diisi ulang di akun Netlify Sinoman karena env
  tidak otomatis ikut dari akun Danawarga.

### 5.3 `_redirects` untuk SPA

Buat `public/_redirects` di repo Sinoman:

```text
/*    /index.html   200
```

Ini agar React Router menangani semua route client-side di subdomain Sinoman.

---

## Tahap 6 — Nonaktifkan Route Sinoman Lama di Danawarga

Setelah Sinoman live di subdomain dan terverifikasi, jangan biarkan route
`/sinoman*` di Danawarga tetap menjalankan aplikasi SINOMAN lama. Jika tidak
ingin redirect otomatis, tampilkan halaman info/migrasi agar user tahu alamat
baru yang benar.

### 6.1 Pilihan penanganan route lama

**Opsi A — Halaman info/migrasi (rekomendasi untuk rencana sekarang):**

Di `App.jsx`, ganti route `/sinoman*` menjadi halaman info sederhana yang
menjelaskan bahwa SINOMAN sudah pindah ke subdomain baru.

```jsx
function SinomanMovedPage() {
  return (
    <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: '#f8fafc' }}>
      <section style={{ maxWidth: 520, border: '1px solid #e2e8f0', borderRadius: 16, padding: 24, background: '#fff' }}>
        <img src="/logo-sinoman.png" alt="Sinoman" style={{ width: 72, height: 72, objectFit: 'contain' }} />
        <h1 style={{ fontSize: 24, margin: '16px 0 8px' }}>SINOMAN sudah pindah</h1>
        <p style={{ color: '#475569', lineHeight: 1.6 }}>
          Aplikasi SINOMAN sekarang diakses melalui alamat baru:
        </p>
        <a href="https://sinoman.danawarga.id" style={{ color: '#047857', fontWeight: 800 }}>
          sinoman.danawarga.id
        </a>
      </section>
    </main>
  );
}
```

Lalu route lama:

```jsx
<Route path="/sinoman/*" element={<SinomanMovedPage />} />
```

Dengan cara ini, route lama tidak menjalankan aplikasi SINOMAN lama, tetapi juga
tidak memaksa redirect otomatis.

**Opsi B — Netlify `_redirects` (cepat, jika nanti berubah pikiran):**

Tambah di `public/_redirects` repo Danawarga:

```text
/sinoman/detail-anggota/*    https://sinoman.danawarga.id/detail-anggota/:splat     301
/sinoman/anggota/            https://sinoman.danawarga.id/anggota                   301
/sinoman/anggota             https://sinoman.danawarga.id/anggota                   301
/sinoman/login               https://sinoman.danawarga.id/login                     301
/sinoman                     https://sinoman.danawarga.id/                          301
```

> **Penting:** Netlify `_redirects` diproses **top-to-bottom, first-match**.
> Rule paling spesifik (`detail-anggota/*`, `login`) harus di ATAS, rule
> generik (`/sinoman`) di BAWAH. Jika `/sinoman` di atas, semua path akan
> ditangkap rule generik dan redirect ke root Sinoman, bukan ke path spesifik.
> SPA fallback `/* /index.html 200` tetap di paling bawah.
>
> Netlify `_redirects` tidak mengenal syntax `:n` seperti React Router.
> Gunakan `*` (splats) dan tangkap dengan `:splat` di URL tujuan.

**Opsi B — React redirect (tahap awal, mudah dikontrol):**

Di `App.jsx`, ganti route Sinoman dengan komponen redirect:

```jsx
function SinomanRedirect() {
  useEffect(() => {
    const path = window.location.pathname.replace(/^\/sinoman/, '') || '/';
    window.location.replace(`https://sinoman.danawarga.id${path}`);
  }, []);
  return null;
}
```

Opsi redirect ini tidak wajib untuk rencana sekarang. Pakai hanya jika ingin
link lama langsung dilempar otomatis ke subdomain baru.

### 6.2 Cleanup kode Sinoman dari repo Danawarga (opsional)

Setelah halaman info/migrasi aktif dan terverifikasi, cleanup kode SINOMAN dari
Danawarga boleh dilakukan untuk merampingkan repo/bundle. Cleanup ini **opsional**;
tidak harus langsung dilakukan pada fase awal.

- Hapus route `/sinoman*` dari `src/App.jsx`.
- Hapus `src/pages/sinoman/**`.
- Hapus `src/pages/SinomanPage.jsx`.
- Hapus `src/pages/sinoman/SinomanMemberDetailPage.jsx`.
- Bersihkan logic khusus `/sinoman` di `index.html` Danawarga:
  - Hapus blok script dynamic manifest (line 16-27): `var isSinoman = ...`,
    `document.write(...)`, `window.__danawargaInitialApp`.
  - Hapus blok script apple-title Sinoman (line 32-38).
  - Ganti `<link rel="canonical"` dari `danawarga.id` atau sesuaikan.
  - Ganti meta OG, Twitter card, dan schema LD+JSON dari brand DANAWARGA
    jika halaman hanya untuk Danawarga.
- Bersihkan cache asset SINOMAN dari `public/sw.js` Danawarga:
  - Hapus asset SINOMAN dari `APP_SHELL` array:
    ```js
    '/manifest-sinoman.json',
    ```
  - Jangan hapus `'/logo-danawarga-192.png'` dan
    `'/logo-danawarga-512.png'` karena itu masih dipakai PWA Danawarga utama.
- Asset `public/logo-sinoman*`, `public/manifest-sinoman.json`,
  `public/sinoman_images/`, `public/peta-makam-page-1.png`,
  boleh dihapus dari Danawarga setelah sudah ada di repo SINOMAN.
- Jangan hapus `public/logo-danawarga-192.png`,
  `public/logo-danawarga-512.png`, atau logo Danawarga utama lain dari repo
  Danawarga karena masih dipakai aplikasi Danawarga.
- File SQL `supabase-sinoman-*.sql` bisa tetap di Danawarga sebagai history, atau dipindah ke repo Sinoman.

Jangan hapus kecuali memang ingin memutus integrasi iuran SINOMAN di Danawarga:

- Helper integrasi di `src/utils.js` seperti `findSinomanCustomField` dan
  `getSinomanFamilyAllocations`.
- Pemakaian integrasi di `src/components/IuranForm.jsx`.
- Setting integrasi di `src/pages/SettingsPage.jsx`.

Bagian di atas adalah integrasi Danawarga dengan nomor anggota SINOMAN, bukan
aplikasi SINOMAN standalone.

### 6.3 Jangan sentuh file backup

File dengan suffix `-NB110097PW411` (misal `SinomanApp-NB110097PW411.jsx`) jangan dihapus/diedit kecuali diminta. Bisa dibiarkan atau dipindah ke folder `_archive/` agar tidak mengganggu.

---

## Tahap 7 — Validasi Cross-Domain

### 7.1 Auth/Session

- Sinoman pakai PIN-based session sendiri (`sinoman_session_v1` di localStorage). **Aman**, tidak share dengan Danawarga.
- localStorage bersifat per-origin. `danawarga.id` dan `sinoman.danawarga.id` punya localStorage terpisah → tidak ada kebocoran session.
- Jika nanti ingin SSO (login sekali untuk dua-duanya), perlu set Supabase cookie domain ke `.danawarga.id`. **Tidak perlu untuk tahap ini.**

### 7.2 Push notification

- `VAPID_PUBLIC_KEY` sama → secara teknis bisa.
- Tapi subscription endpoint berbeda per origin. Push dari `danawarga.id` tidak bisa menjangkau subscriber `sinoman.danawarga.id` dengan endpoint yang sama.
- Solusi: Sinoman menyimpan subscription-nya sendiri di `push_subscriptions` (table shared), dengan label `tenant_id`/role Sinoman. Edge function `send-push` harus bisa mengirim ke endpoint Sinoman.
- Untuk tahap awal, jika Sinoman belum pakai push, abaikan.

### 7.3 Service worker

- `sw-sinoman.js` dengan `CACHE_NAME = 'sinoman-pwa-v1'` → tidak bentrok dengan `sw.js` Danawarga.
- Install PWA di subdomain Sinoman akan muncul dengan brand/ikon Sinoman (karena `manifest-sinoman.json`).

### 7.4 Cloudinary

- Upload foto anggota Sinoman bisa pakai preset yang sama dengan Danawarga, atau preset terpisah.
- Saran: folder terpisah, misal `sinoman/anggota/` agar asset rapi.

### 7.5 Import DANAWARGA (`SinomanDanawargaImport.jsx`)

Fitur "Ambil Iuran dari DANAWARGA" di Sinoman membaca data warga dari tabel
Danawarga di Supabase yang sama. Yang perlu diverifikasi:

- RLS/policy tabel warga Danawarga tidak memblokir query dari
  `sinoman.danawarga.id` (saat ini policy MVP `Allow all for anon` tidak peduli
  origin → aman).
- Setting `danawarga_tenant_id` dan `danawarga_iuran_id` di Sinoman tetap valid.
- Tombol import member hasil yang benar (nama anggota, nominal per bulan).
- Cek edge case: field custom `no_anggota_sinoman` terbaca, duplikat terdeteksi,
  anggota tidak ditemukan teridentifikasi.
- Flow import → Kas Koordinator → Setor Bendahara tetap jalan.

---

## Checklist Implementasi Repo Sinoman

- [ ] Buat repo baru `sinoman`, `git init`.
- [ ] Scaffold Vite React (JS).
- [ ] Install dependency: `react react-dom react-router-dom qrcode @supabase/supabase-js`.
- [ ] Install dev dependency: `vite @vitejs/plugin-react` (+ tailwind jika dipakai).
- [ ] Copy file utama non-backup `src/pages/sinoman/**` → `src/sinoman/`
  (exclude `*-NB110097PW411.*`).
- [ ] Copy `src/pages/SinomanPage.jsx` → `src/SinomanPage.jsx` (sesuaikan import).
- [ ] Copy shared helper: `lib/supabase.js`, `lib/mediaUpload.js`.
- [ ] Extract `compressImage` dari `utils.js` → `lib/compressImage.js`.
- [ ] Sesuaikan semua import path (dari `../../../lib` → `../lib`).
- [ ] Buat `src/SinomanRoot.jsx` (router tanpa prefix).
- [ ] Buat `src/main.jsx` (render SinomanRoot + register SW).
- [ ] Buat `index.html` (link manifest-sinoman.json).
- [ ] Buat `vite.config.js`.
- [ ] Copy asset: `logo-sinoman*.png`, `manifest-sinoman.json`,
  `sinoman_images/`, `peta-makam-page-1.png`, `logo-danawarga-d.png`,
  dan `logo-danawarga-192.png`.
- [ ] Buat `sw-sinoman.js` (cache name `sinoman-pwa-v1`).
- [ ] Buat `offline.html` versi Sinoman.
- [ ] Buat `.env.example`.
- [ ] Buat `public/_redirects` (`/* /index.html 200`).
- [ ] Copy `supabase-sinoman-*.sql` ke `supabase/` sebagai dokumentasi.
- [ ] Cek `manifest-sinoman.json` (name, icon, start_url).
- [ ] `npm run dev` → test lokal jalan.

Checklist tambahan hasil audit terbaru:

- [ ] Root/router baru mengikuti pola aktual: `/` memakai `SinomanPublicPortal`,
  `/login` memakai `SinomanApp`, dan detail publik memakai
  `SinomanMemberDetailPage`.
- [ ] Jangan memakai contoh `SinomanApp portalMode="public"` karena prop itu
  tidak ada di kode saat ini.
- [ ] `mediaUpload.js` dicopy lengkap termasuk `uploadArchiveFile`.
- [ ] `public/peta-makam-page-1.png` ikut dicopy.
- [ ] `public/logo-danawarga-d.png` ikut dicopy (footer powered-by).
- [ ] `public/logo-danawarga-192.png` ikut dicopy (branding import).
- [ ] `manifest-sinoman.json` diubah untuk subdomain: `id`, `start_url`, dan
  `scope` semuanya `/`.
- [ ] Service worker SINOMAN mandiri: `/sw-sinoman.js`, `CACHE_NAME`
  `sinoman-pwa-v1`, dan tidak memakai cache Danawarga.
- [ ] Default notification `icon` dan `badge` di `sw-sinoman.js` memakai
  `/logo-sinoman-192.png`.
- [ ] `vite.config.js` memakai `resolve.alias` untuk react/react-dom.
- [ ] `src/index.css` dibuat ulang tanpa `@import "tailwindcss"` (Sinoman tidak
  pakai Tailwind).
- [ ] `package.json` punya scripts `dev`, `build`, `preview`.
- [ ] `.gitignore` berisi `dist/`, `node_modules/`, `.env`.
- [ ] URL hardcode `danawarga.id/sinoman/...` di `SinomanApp.jsx` line 275
  diubah ke `sinoman.danawarga.id/...`.
- [ ] URL hardcode `danawarga.id/sinoman/...` di `StandaloneSinoman.jsx`
  juga diubah ke `sinoman.danawarga.id/...`.
- [ ] Title fallback `'DANAWARGA'` di `SinomanApp.jsx` line 1391 diubah ke
  `'Sinoman Rajawali'`.
- [ ] Title cleanup/fallback `'DANAWARGA'` di `SinomanPublicPortal.jsx`
  juga diubah ke `'Yayasan Sinoman Rajawali RW 4'`.
- [ ] Putuskan folder Cloudinary: tetap `danawarga/sinoman/...` atau ubah
  seragam ke `sinoman/...`.
- [ ] `netlify.toml` atau konfigurasi deploy dipersiapkan jika perlu.

## Checklist Tes Lokal

- [ ] Build sukses: `npm run build`.
- [ ] Halaman portal publik Sinoman muncul di `/`.
- [ ] Login PIN Sinoman jalan.
- [ ] Dashboard Sinoman muncul.
- [ ] Tab Anggota, Buku Kas, e-Sinoman, Makam, Peta jalan.
- [ ] Supabase connect (cek console, tidak error tabel).
- [ ] Upload foto anggota (Cloudinary) jalan.
- [ ] Detail anggota publik jalan (`/detail-anggota/:n`).
- [ ] Fitur "Ambil Iuran dari DANAWARGA" jalan (import dari Supabase).
- [ ] PWA install muncul dengan brand Sinoman.

## Checklist Netlify Sinoman

- [ ] Buat site baru dari repo Sinoman.
- [ ] Build command `npm run build`, publish `dist`.
- [ ] Set env vars: Supabase + Cloudinary (+ VAPID jika pakai).
- [ ] Deploy preview sukses.
- [ ] Tambah custom domain `sinoman.danawarga.id`.
- [ ] Tambah CNAME sesuai instruksi Netlify.
- [ ] DNS propagate, HTTPS aktif.
- [ ] Test buka `https://sinoman.danawarga.id`.

## Checklist Cleanup Danawarga

- [ ] Ganti route `/sinoman*` di Danawarga menjadi halaman info/migrasi.
- [ ] Test link lama `/sinoman` tidak lagi membuka aplikasi SINOMAN lama.
- [ ] Hapus route `/sinoman*` dari `App.jsx` Danawarga.
- [ ] Hapus `src/pages/sinoman/**` dari Danawarga.
- [ ] Hapus `SinomanPage.jsx` dan `SinomanMemberDetailPage.jsx`.
- [ ] Pertimbangkan hapus asset `logo-sinoman*` dari Danawarga.
- [ ] Build Danawarga sukses tanpa Sinoman.
- [ ] Deploy Danawarga, verifikasi tidak rusak.

Checklist cleanup tambahan hasil audit terbaru:

- [ ] Hapus logic dynamic manifest/icon `/sinoman` dari `index.html` Danawarga
  (blok script line 16-27: `var isSinoman`, `document.write`, `window.__danawargaInitialApp`).
- [ ] Hapus blok script apple-title Sinoman dari `index.html` (line 32-38).
- [ ] Hapus asset SINOMAN dari `APP_SHELL` di `public/sw.js`, terutama
  `'/manifest-sinoman.json'`.
- [ ] Jangan hapus `'/logo-danawarga-192.png'` dan
  `'/logo-danawarga-512.png'` dari `public/sw.js` Danawarga.
- [ ] Pertimbangkan hapus `manifest-sinoman.json`, `sinoman_images/`,
  `peta-makam-page-1.png` dari Danawarga setelah sudah ada di repo SINOMAN.
- [ ] Jangan hapus logo Danawarga utama dari repo Danawarga, terutama
  `logo-danawarga-192.png` dan `logo-danawarga-512.png`.
- [ ] Jangan hapus integrasi iuran SINOMAN di `src/utils.js`,
  `src/components/IuranForm.jsx`, dan `src/pages/SettingsPage.jsx` jika masih
  dipakai.
- [ ] `_redirects` Danawarga memakai splats (`*`) untuk `detail-anggota/*`.
  Checklist ini hanya berlaku jika memilih opsi redirect otomatis.

## Checklist Setelah Live

- [ ] `https://danawarga.id` jalan normal.
- [ ] `https://sinoman.danawarga.id` jalan normal.
- [ ] Data Sinoman bisa baca/tulis dari subdomain (Supabase sama).
- [ ] Login PIN Sinoman jalan di subdomain.
- [ ] Link lama `/sinoman*` redirect benar ke subdomain.
- [ ] Install PWA Sinoman di Android → brand & ikon Sinoman.
- [ ] Cache browser update setelah deploy (SW cache name baru).

---

## Risiko & Antisipasi

### Risiko 0: Aset public SINOMAN tertinggal

**Masalah:** SINOMAN tidak hanya memakai logo dan `sinoman_images/`, tetapi juga
`peta-makam-page-1.png` untuk background peta makam. Jika aset ini tertinggal,
peta makam bisa tampil kosong/rusak.

**Antisipasi:** Copy aset wajib berikut: `logo-sinoman*.png`,
`manifest-sinoman.json`, `sinoman_images/`, `peta-makam-page-1.png`,
`offline.html`, dan `_redirects` versi repo SINOMAN.

### Risiko 0b: Router publik memakai pola lama yang salah

**Masalah:** Contoh `SinomanApp portalMode="public"` tidak cocok dengan kode
saat ini karena `SinomanApp` tidak punya prop `portalMode`.

**Antisipasi:** Router repo baru harus memakai `SinomanPublicPortal` untuk `/`,
`SinomanApp` untuk `/login`, dan `SinomanMemberDetailPage` untuk
`/detail-anggota/:memberNumber`. Flow `/anggota` perlu diputuskan ulang karena
di repo gabungan saat ini bergantung pada `location.state.citizenSession`.

### Risiko 0c: Cleanup Danawarga menghapus integrasi iuran SINOMAN

**Masalah:** Di luar aplikasi SINOMAN standalone, Danawarga punya fitur integrasi
iuran SINOMAN. Jika helper di `utils.js`, `IuranForm.jsx`, atau `SettingsPage.jsx`
ikut dihapus, fitur iuran per nomor anggota SINOMAN bisa rusak.

**Antisipasi:** Saat cleanup, bedakan antara "aplikasi SINOMAN" dan "integrasi
iuran SINOMAN di Danawarga". Hapus aplikasi/route/aset SINOMAN, tetapi
pertahankan integrasi iuran jika masih dipakai.

### Risiko 0d: URL hardcode `danawarga.id` dan title tertinggal

**Masalah:** Beberapa file punya referensi hardcode ke domain/title Danawarga:
- `SinomanApp.jsx`: URL share QR code dan title fallback.
- `StandaloneSinoman.jsx`: URL share QR code.
- `SinomanPublicPortal.jsx`: cleanup title fallback.
Jika tidak diubah, QR code dan title akan salah arah setelah subdomain aktif.

**Antisipasi:** Ubah URL ke `https://sinoman.danawarga.id/detail-anggota/...`
dan title fallback ke `'Sinoman Rajawali'` (lihat section 1.13). Untuk teks
powered-by, putuskan apakah tetap menjadi branding produk atau diganti.

### Risiko 0e: `logo-danawarga-d.png` dan `logo-danawarga-192.png` tertinggal

**Masalah:** Footer Sinoman dan halaman import DANAWARGA menampilkan 2 aset
branding Danawarga. Jika tidak dicopy, tampil broken image.

**Antisipasi:** Copy `public/logo-danawarga-d.png` dan
`public/logo-danawarga-192.png` ke repo Sinoman (lihat section 1.3 dan 2.1).

### Risiko 0f: Logo Danawarga utama ikut terhapus dari repo Danawarga

**Masalah:** `logo-danawarga-192.png` dan `logo-danawarga-512.png` masih dipakai
PWA Danawarga utama (`manifest.json`, `sw.js`, `offline.html`, dan meta image).
Jika ikut dihapus saat cleanup SINOMAN, PWA Danawarga bisa rusak.

**Antisipasi:** Saat cleanup Danawarga, hapus hanya asset SINOMAN. Jangan hapus
logo Danawarga utama dari `public/`.

### Risiko 0g: Service worker SINOMAN masih memakai icon Danawarga

**Masalah:** Jika `sw-sinoman.js` dicopy dari `public/sw.js` Danawarga tanpa
edit, default notification `icon` dan `badge` masih `/logo-danawarga-192.png`.

**Antisipasi:** Ubah default icon/badge push di `sw-sinoman.js` menjadi
`/logo-sinoman-192.png`, atau hapus blok push jika SINOMAN belum memakai push.

### Risiko 0h: Folder Cloudinary tidak diputuskan

**Masalah:** Upload SINOMAN masih memakai folder `danawarga/sinoman/...`.
Secara teknis aman, tetapi secara branding/struktur asset belum benar-benar
mandiri.

**Antisipasi:** Putuskan di awal: pertahankan folder lama untuk kompatibilitas
atau migrasi nama folder upload baru ke `sinoman/...`. Jangan campur setengah-setengah.

### Risiko 1: Import path rusak saat meratakan struktur

**Antisipasi:** Setelah copy, jalankan `npm run build`. Vite akan langsung error kalau ada import path salah. Perbaiki satu per satu. File yang paling rawan: `sinomanDb.js`, `sinomanMedia.js`, `sinomanAdapters.js`, `sinomanStorage.js` (semua import dari `../sinomanData`).

### Risiko 2: `compressImage` tertinggal import dari utils.js lama

**Antisipasi:** `mediaUpload.js` import `compressImage` dari `../utils`. Ubah ke `./compressImage` atau `../compressImage`. Jangan copy seluruh `utils.js` (berisi finance/arisan Danawarga, tidak relevan).

### Risiko 3: RLS policy Sinoman menolak akses dari origin subdomain

**Antisipasi:** Cek policy tabel `sinoman_*` di Supabase. Policy MVP saat ini (`Allow all for anon`) tidak peduli origin, jadi aman. Jika nanti policy diperketat, pastikan tidak hardcode origin.

### Risiko 4: Push notification lintas domain

**Antisipasi:** Untuk tahap awal, Sinoman bisa tanpa push. Jika nanti butuh, simpan subscription Sinoman di `push_subscriptions` dengan label jelas, dan pastikan edge function `send-push` mengirim ke endpoint Sinoman.

### Risiko 5: Cloudinary preset belum diset untuk Sinoman

**Antisipasi:** Bisa pakai preset yang sama dengan Danawarga. Cek `.env` Sinoman punya `VITE_CLOUDINARY_CLOUD_NAME` dan `VITE_CLOUDINARY_UPLOAD_PRESET`. Saran folder: `sinoman/anggota/`.

### Risiko 6: Service worker lama user masih cached

**Antisipasi:** Cache name berbeda (`sinoman-pwa-v1`). Saat deploy pertama, user akan ambil SW baru. Untuk transisi, bisa juga hapus cache lama di event `activate`.

### Risiko 7: File backup `-NB110097PW411` ikut terbawa

**Antisipasi:** Saat copy folder `src/pages/sinoman/`, **jangan** copy file dengan suffix `-NB110097PW411`. Hanya copy file utama (tanpa suffix).

### Risiko 8: Netlify akun berbeda lupa env atau DNS

**Masalah:** Jika Sinoman dideploy di akun/team Netlify berbeda, site tidak
mewarisi environment variables dari Danawarga. DNS juga harus menunjuk ke site
Sinoman yang baru, bukan site Danawarga lama.

**Antisipasi:** Set ulang env `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`,
`VITE_CLOUDINARY_CLOUD_NAME`, `VITE_CLOUDINARY_UPLOAD_PRESET`, dan
`VITE_VAPID_PUBLIC_KEY` jika dipakai. Di DNS, arahkan CNAME `sinoman` ke site
Netlify Sinoman.

---

## Urutan Kerja Disarankan (Ringkas)

```text
Tahap 1: Setup repo Sinoman (scaffold + install dep)
Tahap 2: Copy kode Sinoman + shared helper + sesuaikan import path
Tahap 3: Buat entry/root/main/index.html/vite.config
Tahap 4: Copy asset PWA + buat sw-sinoman.js + manifest
Tahap 5: npm run build → test lokal
Tahap 6: Deploy Netlify Sinoman + subdomain
Tahap 7: Redirect route lama di Danawarga
Tahap 8: Cleanup repo Danawarga (hapus kode Sinoman)
Tahap 9: Validasi cross-domain (auth, push, SW, Cloudinary)
```

## Keputusan Konfigurasi (perlu dipastikan saat eksekusi)

1. **Struktur folder:** ratakan (`src/sinoman/`) atau tetap (`src/pages/sinoman/`)? Saran: ratakan.
2. **Auth Sinoman:** tetap PIN-based? Saran: ya.
3. **Push notification Sinoman:** tahap awal tidak pakai, atau langsung pasang? Saran: tahap awal skip.
4. **Tailwind:** Sinoman **tidak memakai Tailwind** (`sinoman.css` dan `styles.css`
   tidak ada directive `@tailwind`). `index.css` repo Sinoman cukup base style
   tanpa `@import "tailwindcss"`. Jika nanti butuh, tinggal tambah.
5. **Cloudinary folder:** pakai preset Danawarga atau folder terpisah `sinoman/`? Saran: folder terpisah.
6. **File backup `-NB110097PW411`:** jangan copy ke repo Sinoman.
7. **Netlify:** pakai akun/team berbeda untuk memisahkan limit Free Plan. Saran:
   ya, jika targetnya kuota Danawarga dan Sinoman tidak saling mengganggu.
