# Plan Pemisahan Deploy Danawarga dan Sinoman

## Tujuan

Memisahkan deployment Danawarga dan Sinoman supaya update salah satu aplikasi tidak otomatis ikut membawa aplikasi lainnya, tetapi tetap memakai satu repo dan satu database Supabase.

Target akhir:

- Danawarga tetap berjalan di domain utama, misalnya `danawarga.id`.
- Sinoman berjalan sebagai subdomain sendiri, misalnya `sinoman.danawarga.id`.
- Database Supabase tetap satu.
- Repo tetap satu.
- Netlify site menjadi dua:
  - site Danawarga
  - site Sinoman

## Kondisi Saat Ini

Saat ini Sinoman masih menjadi halaman di dalam aplikasi Danawarga.

Contoh route:

- `/sinoman`
- `/sinoman/login`
- `/sinoman/anggota`
- `/sinoman/detail-anggota/:memberNumber`

Semua route tersebut masih masuk lewat aplikasi utama `App.jsx`.

Build saat ini juga masih satu:

```txt
npm run build
```

Hasil build:

```txt
dist
```

Artinya, ketika Sinoman diubah, hasil deploy tetap membawa satu aplikasi penuh Danawarga. Begitu juga sebaliknya.

## Rencana Utama

Pemisahan dilakukan di level deployment dan build frontend, bukan di level database.

Skemanya:

```txt
Satu repo
  |
  |-- Build Danawarga  -> dist           -> Netlify Danawarga -> danawarga.id
  |
  |-- Build Sinoman    -> dist-sinoman   -> Netlify Sinoman   -> sinoman.danawarga.id

Satu Supabase
  |
  |-- tabel Danawarga
  |-- tabel Sinoman
```

## Kenapa Tidak Langsung Pisah Repo?

Untuk tahap ini, lebih aman tetap satu repo karena:

- kode masih banyak saling terkait,
- Supabase client masih dipakai bersama,
- aset publik masih berada dalam satu folder `public`,
- proses refactor jadi lebih ringan,
- perubahan bisa dilakukan bertahap,
- risiko kehilangan file atau konfigurasi lebih kecil.

Pisah repo bisa dipertimbangkan nanti kalau Sinoman sudah benar-benar mandiri dan jarang berbagi kode dengan Danawarga.

## Kenapa Database Tetap Satu?

Database Supabase tetap satu karena:

- data Danawarga dan Sinoman masih bisa saling terkait,
- pengelolaan akun/admin lebih mudah,
- tidak perlu migrasi database besar,
- tidak perlu sinkronisasi antar database,
- biaya dan maintenance lebih sederhana.

Yang penting adalah keamanan database tetap dijaga lewat:

- RLS Supabase,
- policy per tabel,
- anon key saja di frontend,
- service role key tidak boleh masuk ke frontend,
- tabel Sinoman tetap jelas, misalnya memakai prefix `sinoman_*`.

## Perubahan yang Perlu Dibuat di Repo

### 1. Tambah Entry Point Khusus Sinoman

Saat ini entry utama aplikasi ada di:

```txt
src/main.jsx
```

Perlu dibuat entry baru untuk Sinoman, misalnya:

```txt
src/main-sinoman.jsx
```

Entry ini hanya merender aplikasi Sinoman, bukan seluruh aplikasi Danawarga.

Contoh konsep:

```jsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import SinomanRoot from './SinomanRoot.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <SinomanRoot />
  </StrictMode>
);
```

### 2. Tambah Root Component Khusus Sinoman

Buat file baru, misalnya:

```txt
src/SinomanRoot.jsx
```

Tugasnya:

- mengatur router khusus Sinoman,
- memuat halaman publik Sinoman,
- memuat halaman login Sinoman,
- memuat halaman anggota Sinoman,
- memuat detail anggota Sinoman.

Route di subdomain tidak perlu lagi memakai prefix `/sinoman`.

Nanti di subdomain:

```txt
https://sinoman.danawarga.id/
```

bisa langsung menampilkan portal Sinoman.

Contoh mapping route baru:

```txt
Domain lama Danawarga:
/sinoman                      -> redirect ke https://sinoman.danawarga.id/
/sinoman/login                -> redirect ke https://sinoman.danawarga.id/login
/sinoman/anggota              -> redirect ke https://sinoman.danawarga.id/anggota
/sinoman/detail-anggota/123   -> redirect ke https://sinoman.danawarga.id/detail-anggota/123

Domain baru Sinoman:
/                             -> portal publik Sinoman
/login                        -> login/admin Sinoman
/anggota                      -> portal anggota
/detail-anggota/123           -> detail anggota publik
```

### 3. Tambah HTML Entry Khusus Sinoman

Vite bisa memakai HTML entry berbeda untuk build Sinoman.

Buat file:

```txt
index-sinoman.html
```

Isinya mirip `index.html`, tetapi script-nya mengarah ke:

```txt
/src/main-sinoman.jsx
```

Contoh:

```html
<script type="module" src="/src/main-sinoman.jsx"></script>
```

### 4. Tambah Config Vite Khusus Sinoman

Buat file:

```txt
vite.sinoman.config.js
```

Config ini akan:

- memakai `index-sinoman.html` sebagai input,
- mengeluarkan build ke `dist-sinoman`,
- tetap memakai plugin React dan Tailwind,
- tetap memakai alias React yang sama.

Konsep:

```js
export default defineConfig({
  build: {
    outDir: 'dist-sinoman',
    rollupOptions: {
      input: path.resolve(__dirname, 'index-sinoman.html'),
    },
  },
});
```

### 5. Tambah Script Build Sinoman

Update `package.json`.

Saat ini:

```json
"build": "vite build"
```

Nanti ditambah:

```json
"build:sinoman": "vite build --config vite.sinoman.config.js"
```

Jadi script menjadi:

```json
"scripts": {
  "dev": "vite",
  "build": "vite build",
  "build:sinoman": "vite build --config vite.sinoman.config.js",
  "build:portable": "node scripts/build-portable.mjs",
  "lint": "eslint .",
  "preview": "vite preview"
}
```

### 6. Pastikan Asset Sinoman Ikut Tersedia

Asset Sinoman sekarang ada di `public`, misalnya:

```txt
public/logo-sinoman.png
public/logo-sinoman-192.png
public/logo-sinoman-512.png
public/manifest-sinoman.json
public/sinoman_images/*
```

Karena Vite akan menyalin isi `public` ke output build, asset ini tetap akan masuk ke `dist-sinoman`.

Yang perlu dicek:

- logo muncul di subdomain,
- gambar hero Sinoman muncul,
- gambar makam muncul,
- manifest PWA Sinoman benar,
- service worker tidak bentrok dengan Danawarga.

### 7. Pisahkan PWA dan Service Worker Jika Perlu

Saat ini aplikasi punya service worker di:

```txt
public/sw.js
```

Karena nanti domain berbeda, service worker Danawarga dan Sinoman tidak akan saling mengontrol jika benar-benar beda host:

```txt
danawarga.id
sinoman.danawarga.id
```

Namun tetap perlu dicek:

- nama cache tidak terlalu umum,
- manifest Sinoman dipakai oleh build Sinoman,
- banner install PWA menampilkan brand Sinoman,
- offline page tidak membingungkan pengguna Sinoman.

Kalau perlu, tahap lanjut bisa dibuat:

```txt
public/sw-sinoman.js
public/manifest-sinoman.json
```

Tetapi ini tidak wajib untuk tahap pertama kalau build sudah berjalan aman.

## Perubahan yang Perlu Dibuat di Netlify

### Site Danawarga

Site lama tetap dipakai untuk Danawarga.

Build settings:

```txt
Build command:
npm run build

Publish directory:
dist
```

Domain:

```txt
danawarga.id
```

atau domain utama yang sedang dipakai sekarang.

### Site Sinoman

Buat site baru di Netlify dari repo yang sama.

Build settings:

```txt
Build command:
npm run build:sinoman

Publish directory:
dist-sinoman
```

Domain:

```txt
sinoman.danawarga.id
```

Environment variables harus sama dengan Danawarga jika memakai Supabase yang sama:

```txt
VITE_SUPABASE_URL
VITE_SUPABASE_ANON_KEY
```

Kalau ada env lain yang dibutuhkan fitur upload, push notification, atau media, perlu disalin juga.

## Perubahan DNS

Di DNS domain `danawarga.id`, buat subdomain:

```txt
sinoman
```

Arahkan ke Netlify site Sinoman.

Biasanya Netlify akan memberi instruksi record, misalnya:

```txt
Type: CNAME
Name: sinoman
Value: nama-site-netlify.netlify.app
```

Nilai pastinya mengikuti instruksi dari Netlify.

## Redirect dari Route Lama

Setelah subdomain aktif, route lama di Danawarga sebaiknya diarahkan ke subdomain baru.

Contoh:

```txt
https://danawarga.id/sinoman
```

redirect ke:

```txt
https://sinoman.danawarga.id/
```

Route lain:

```txt
/sinoman/login                -> https://sinoman.danawarga.id/login
/sinoman/anggota              -> https://sinoman.danawarga.id/anggota
/sinoman/detail-anggota/123   -> https://sinoman.danawarga.id/detail-anggota/123
```

Redirect bisa dilakukan di Netlify `_redirects` atau dari React route.

Rekomendasi:

- tahap awal: redirect dari React supaya mudah dikontrol,
- tahap final: redirect dari Netlify supaya lebih cepat dan tidak perlu load app Danawarga.

## Checklist Implementasi Repo

- [ ] Buat `src/main-sinoman.jsx`.
- [ ] Buat `src/SinomanRoot.jsx`.
- [ ] Buat `index-sinoman.html`.
- [ ] Buat `vite.sinoman.config.js`.
- [ ] Tambahkan script `build:sinoman` di `package.json`.
- [ ] Pastikan route Sinoman berjalan tanpa prefix `/sinoman` di subdomain.
- [ ] Pastikan route lama `/sinoman/*` masih aman.
- [ ] Jalankan `npm run build`.
- [ ] Jalankan `npm run build:sinoman`.
- [ ] Cek output `dist`.
- [ ] Cek output `dist-sinoman`.
- [ ] Cek halaman utama Danawarga.
- [ ] Cek halaman utama Sinoman.
- [ ] Cek login Sinoman.
- [ ] Cek portal anggota Sinoman.
- [ ] Cek detail anggota Sinoman.
- [ ] Cek asset gambar dan logo.
- [ ] Cek Supabase tetap terbaca.
- [ ] Cek PWA/manifest.

## Checklist Netlify

- [ ] Pastikan site Danawarga tetap memakai `npm run build`.
- [ ] Pastikan publish directory Danawarga adalah `dist`.
- [ ] Buat site baru untuk Sinoman.
- [ ] Hubungkan site Sinoman ke repo yang sama.
- [ ] Set build command Sinoman ke `npm run build:sinoman`.
- [ ] Set publish directory Sinoman ke `dist-sinoman`.
- [ ] Copy environment variables Supabase ke site Sinoman.
- [ ] Deploy site Sinoman.
- [ ] Tes URL default Netlify Sinoman.
- [ ] Tambah custom domain `sinoman.danawarga.id`.
- [ ] Ikuti instruksi DNS dari Netlify.
- [ ] Tunggu DNS aktif.
- [ ] Tes HTTPS subdomain.

## Checklist Setelah Live

- [ ] Buka `https://danawarga.id`.
- [ ] Buka `https://sinoman.danawarga.id`.
- [ ] Login Danawarga.
- [ ] Login Sinoman.
- [ ] Cek data Sinoman dari Supabase.
- [ ] Cek tambah/edit data Sinoman.
- [ ] Cek halaman publik anggota.
- [ ] Cek link lama `/sinoman`.
- [ ] Cek di HP Android.
- [ ] Cek install PWA jika dipakai.
- [ ] Cek cache browser setelah update.

## Risiko dan Antisipasi

### Risiko 1: Import Sinoman Masih Bergantung pada Danawarga

Beberapa file Sinoman masih memakai helper dari folder global, misalnya Supabase client atau upload media.

Ini tidak masalah selama file tersebut memang shared helper.

Yang perlu dihindari:

- Sinoman bergantung pada layout Danawarga,
- Sinoman bergantung pada auth store Danawarga jika tidak diperlukan,
- Sinoman membawa semua route Danawarga ke bundle Sinoman.

### Risiko 2: Service Worker Cache Membingungkan

Karena domain berbeda, risikonya kecil.

Tetapi tetap perlu tes:

- update Sinoman muncul setelah deploy,
- update Danawarga tidak mengganggu Sinoman,
- install PWA menampilkan nama dan ikon yang benar.

### Risiko 3: Redirect Lama Membuat User Bingung

Jika user sudah biasa membuka:

```txt
danawarga.id/sinoman
```

mereka harus diarahkan otomatis ke:

```txt
sinoman.danawarga.id
```

Jadi redirect perlu dibuat sebelum link lama dilepas.

### Risiko 4: Environment Variables Kurang

Site Netlify Sinoman adalah site baru, jadi env var tidak otomatis ikut.

Minimal perlu:

```txt
VITE_SUPABASE_URL
VITE_SUPABASE_ANON_KEY
```

Jika ada fitur lain, cek juga env yang dipakai.

## Urutan Kerja yang Disarankan

### Tahap 1: Persiapan Build Lokal

Kerjakan di repo:

1. buat entry Sinoman,
2. buat root Sinoman,
3. buat config Vite Sinoman,
4. tambah script build,
5. test build lokal.

Output tahap ini:

```txt
dist
dist-sinoman
```

### Tahap 2: Tes Lokal

Tes hasil build:

```txt
npm run build
npm run build:sinoman
```

Pastikan dua build sama-sama sukses.

### Tahap 3: Buat Site Netlify Sinoman

Di Netlify:

1. buat site baru,
2. pilih repo yang sama,
3. set build command `npm run build:sinoman`,
4. set publish directory `dist-sinoman`,
5. salin env Supabase,
6. deploy.

### Tahap 4: Pasang Subdomain

Di Netlify dan DNS:

1. tambah custom domain `sinoman.danawarga.id`,
2. buat CNAME sesuai instruksi Netlify,
3. tunggu DNS aktif,
4. pastikan HTTPS aktif.

### Tahap 5: Redirect Route Lama

Setelah subdomain aman:

1. redirect `/sinoman` ke `https://sinoman.danawarga.id`,
2. redirect `/sinoman/login` ke `https://sinoman.danawarga.id/login`,
3. redirect `/sinoman/anggota` ke `https://sinoman.danawarga.id/anggota`,
4. redirect `/sinoman/detail-anggota/*` ke `https://sinoman.danawarga.id/detail-anggota/*`.

### Tahap 6: Bersih-Bersih Bertahap

Setelah semua stabil:

1. kurangi route Sinoman dari app Danawarga,
2. rapikan asset yang hanya dipakai Sinoman,
3. pisahkan manifest PWA jika perlu,
4. dokumentasikan cara deploy kedua site.

## Rekomendasi Keputusan

Rekomendasi terbaik untuk kondisi sekarang:

```txt
Repo tetap satu.
Supabase tetap satu.
Deployment Netlify dipisah dua.
Sinoman dibuat build target sendiri.
Subdomain Sinoman dipasang setelah build khusus Sinoman siap.
```

Ini memberi manfaat paling besar dengan risiko paling kecil.

