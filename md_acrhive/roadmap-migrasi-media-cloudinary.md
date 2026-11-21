# Roadmap Migrasi Semua Foto ke Cloudinary

Dokumen ini menjadi panduan migrasi penyimpanan semua foto/gambar aplikasi `DanaWarga` dari pola data inline/base64 ke layanan media eksternal, dengan target awal menggunakan Cloudinary.

Scope dokumen ini mencakup:

- foto profil warga
- foto galeri komunitas
- banner slideshow / banner komunitas
- foto inventaris
- bukti transfer / bukti transaksi
- bukti pencairan pinjaman / penarikan
- gambar QRIS / gambar admin lain yang diupload

Asumsi saat ini:

- foto lama belum banyak
- foto lama boleh dibiarkan apa adanya karena mayoritas hanya data uji coba
- migrasi yang dikejar adalah `semua upload baru` mulai memakai Cloudinary
- metadata tetap disimpan di database/app state yang sekarang

## 1. Tujuan

Tujuan migrasi:

1. mengurangi beban storage Supabase Free
2. mengurangi ukuran data yang disimpan di local storage / Supabase
3. mempercepat loading gambar lewat CDN
4. menyiapkan transform image yang konsisten untuk thumbnail, medium, dan full
5. menyatukan semua alur upload foto ke satu pipeline yang rapi

## 2. Prinsip Arsitektur

Arsitektur target:

- **Cloudinary** menyimpan file gambar
- **Supabase / app state** menyimpan metadata gambar
- frontend menampilkan gambar dari URL Cloudinary

Artinya, ke depan aplikasi tidak lagi menyimpan base64 panjang di field seperti:

- `foto`
- `bukti`
- `bukti_admin`
- `bukti_pencairan`
- `qris_image`
- `slideshow_images[].url`
- `galleryAlbums[].photos[].url`

Minimal metadata yang disimpan per foto:

```js
{
  public_id: "danawarga/gallery/album-a/foto-1",
  url: "https://res.cloudinary.com/.../image/upload/...",
  thumb_url: "https://res.cloudinary.com/.../image/upload/w_400/...jpg",
  width: 1200,
  height: 900,
  bytes: 248000,
  format: "jpg",
  uploaded_at: "2026-05-04T10:00:00.000Z"
}
```

## 3. Strategi Migrasi

Strategi yang dipakai adalah **forward migration**:

- foto lama dibiarkan
- semua upload baru pindah ke Cloudinary
- reader UI dibuat kompatibel dengan data lama dan data baru

Keuntungan strategi ini:

- tidak perlu script migrasi base64 lama
- risiko kecil
- rollout bisa bertahap
- bisa diuji per fitur

## 4. Fase Implementasi

### Fase 0 - Setup layanan

Target:

- akun Cloudinary siap
- upload preset siap
- environment variable siap

Yang dilakukan:

1. buat product environment Cloudinary
2. catat:
   - `cloud_name`
   - `api_key`
   - `api_secret`
3. buat **unsigned upload preset** untuk tahap awal
4. atur folder default per jenis file

Env yang dibutuhkan untuk frontend:

```env
VITE_CLOUDINARY_CLOUD_NAME=...
VITE_CLOUDINARY_UPLOAD_PRESET=...
```

Catatan:

- untuk MVP, pakai unsigned upload dulu
- kalau nanti masuk produksi serius, bisa naik ke signed upload

### Fase 1 - Utility media upload bersama

Target:

- ada satu helper upload media yang dipakai ulang di seluruh aplikasi

Yang dilakukan:

1. buat helper misalnya:
   - `src/lib/mediaUpload.js`
2. helper menangani:
   - kompres gambar
   - upload ke Cloudinary
   - hasil metadata yang konsisten

Contoh API target:

```js
await uploadImage(file, {
  folder: 'danawarga/gallery',
  maxW: 1400,
  maxH: 1400,
  quality: 0.76
});
```

Output target:

```js
{
  public_id,
  url,
  thumb_url,
  width,
  height,
  bytes,
  format
}
```

### Fase 2 - Reader kompatibel data lama + data baru

Target:

- UI tetap bisa membaca foto lama
- UI juga bisa membaca foto baru dari Cloudinary

Yang dilakukan:

1. buat helper pembacaan image source, misalnya:
   - `resolveImageUrl(media)`
2. reader harus menerima:
   - string base64 lama
   - object media baru
   - data campuran selama masa transisi

Contoh:

```js
// lama
foto: "data:image/jpeg;base64,..."

// baru
foto: {
  public_id: "...",
  url: "...",
  thumb_url: "..."
}
```

### Fase 3 - Migrasi fitur visual prioritas tinggi

Target fase ini:

- semua upload baru yang paling sering terlihat user pindah ke Cloudinary

Urutan prioritas:

1. **Galeri komunitas**
2. **Banner slideshow**
3. **Foto profil**
4. **Foto inventaris**

#### 3A. Galeri komunitas

File terkait:

- `src/pages/GalleryPage.jsx`
- `src/store/appStore.js`
- `src/lib/supabaseSync.js`

Perubahan:

- upload foto album tidak lagi simpan base64
- setiap foto album simpan metadata Cloudinary
- `cover_photo_id` tetap dipakai seperti sekarang

Struktur target:

```js
photos: [
  {
    id: "photo_x",
    caption: "Kerja bakti minggu pagi",
    media: {
      public_id,
      url,
      thumb_url,
      width,
      height,
      bytes,
      format
    },
    uploaded_at
  }
]
```

#### 3B. Banner slideshow

File terkait:

- `src/pages/SettingsPage.jsx`
- `src/pages/HomePage.jsx`

Perubahan:

- upload banner ke Cloudinary
- `slideshow_images` simpan object media, bukan sekadar base64/url mentah

Struktur target:

```js
{
  media: { public_id, url, thumb_url },
  caption: "..."
}
```

#### 3C. Foto profil

File terkait:

- `src/pages/ProfilPage.jsx`
- `src/components/WargaForm.jsx`
- `src/pages/DirektoriPage.jsx`

Perubahan:

- foto profil baru disimpan sebagai object media
- semua tampilan avatar membaca `foto` lama atau media baru

#### 3D. Foto inventaris

File terkait:

- `src/pages/InventarisPage.jsx`
- `src/store/appStore.js`

Perubahan:

- `foto` inventaris pindah ke media object

### Fase 4 - Migrasi bukti transaksi dan bukti operasional

Target:

- upload bukti transaksi tidak lagi base64

Prioritas:

1. bukti transfer pembayaran
2. bukti pengeluaran
3. bukti pencairan pinjaman
4. bukti pencairan withdrawal
5. bukti donasi warga

File yang perlu disentuh:

- `src/components/BayarTransferForm.jsx`
- `src/pages/TransferPaymentPage.jsx`
- `src/components/PengeluaranForm.jsx`
- `src/components/Modal.jsx`
- `src/pages/TransaksiPage.jsx`
- `src/pages/DonasiWargaPage.jsx`
- `src/store/appStore.js`

Catatan penting:

- bukti transaksi lebih sensitif daripada galeri
- untuk tahap awal tetap bisa unsigned upload
- tapi ini kandidat paling kuat untuk pindah ke signed upload nanti

### Fase 5 - Hardening dan cleanup

Target:

- semua upload baru pakai jalur yang konsisten
- base64 baru tidak diproduksi lagi

Yang dilakukan:

1. review semua titik `compressImage(...)`
2. ganti yang relevan ke helper upload media
3. hapus penyimpanan base64 baru untuk fitur yang sudah selesai dimigrasikan
4. dokumentasikan format field media final

## 5. Mapping Fitur ke Risiko

### Risiko rendah

- galeri
- slideshow
- inventaris

Karena:

- sifatnya visual
- tidak terlalu sensitif
- gagal upload tidak mengganggu proses keuangan utama

### Risiko menengah

- foto profil

Karena:

- banyak dipakai di beberapa layar
- perlu kompatibilitas reader yang rapi

### Risiko lebih tinggi

- bukti transfer
- bukti pencairan
- bukti pengeluaran

Karena:

- berhubungan dengan data keuangan / audit
- perlu dipastikan URL tersimpan stabil
- jangan sampai bukti hilang di tengah transaksi

## 6. Struktur Folder Cloudinary yang Disarankan

Saran folder:

```text
danawarga/profiles/
danawarga/gallery/
danawarga/banners/
danawarga/inventaris/
danawarga/transactions/
danawarga/withdrawals/
danawarga/loans/
danawarga/donations/
danawarga/qris/
```

Dengan begitu:

- lebih mudah audit
- lebih mudah cleanup
- lebih mudah bikin kebijakan per jenis foto

## 7. Aturan Transform Image yang Disarankan

### Thumbnail

Untuk grid/list:

- width sekitar `300-400`
- crop `fill`

### Medium

Untuk halaman detail:

- width sekitar `900-1200`

### Full

Untuk lightbox / bukti:

- original atau large compressed

Catatan:

- URL transform sebaiknya dibangun dari Cloudinary
- jangan upload beberapa versi manual kalau belum perlu

## 8. Perubahan Data Model yang Disarankan

### Pola lama

```js
foto: "data:image/jpeg;base64,..."
```

### Pola target

```js
foto: {
  public_id,
  url,
  thumb_url,
  width,
  height,
  bytes,
  format,
  uploaded_at
}
```

### Strategi kompatibilitas

Selama transisi:

```js
const fotoSrc = typeof foto === 'string' ? foto : foto?.url || '';
```

## 9. Checklist Setup Cloudinary

Checklist awal:

- [ ] buat account / environment Cloudinary
- [ ] buat upload preset unsigned
- [ ] set folder default
- [ ] tambahkan `.env.local`
- [ ] buat helper upload media
- [ ] test upload satu file dummy

## 10. Checklist Implementasi Bertahap

### Batch 1

- [ ] helper `uploadImage`
- [ ] gallery upload baru
- [ ] slideshow upload baru
- [ ] reader kompatibel lama + baru

### Batch 2

- [ ] profil upload baru
- [ ] inventaris upload baru

### Batch 3

- [ ] bukti transfer
- [ ] bukti pengeluaran
- [ ] bukti pinjaman / withdrawal
- [ ] donasi warga

### Batch 4

- [ ] review semua titik upload gambar
- [ ] hapus pembuatan base64 baru yang sudah obsolete
- [ ] rapikan dokumentasi internal

## 11. Titik Code Saat Ini yang Relevan

Berikut titik-titik penting yang sudah memakai `compressImage(...)` dan menjadi kandidat migrasi:

- `src/pages/GalleryPage.jsx`
- `src/pages/SettingsPage.jsx`
- `src/pages/ProfilPage.jsx`
- `src/components/WargaForm.jsx`
- `src/pages/InventarisPage.jsx`
- `src/components/BayarTransferForm.jsx`
- `src/components/PengeluaranForm.jsx`
- `src/pages/TransferPaymentPage.jsx`
- `src/pages/DonasiWargaPage.jsx`
- `src/components/Modal.jsx`
- `src/pages/TransaksiPage.jsx`

## 12. Rekomendasi Eksekusi

Urutan eksekusi yang paling aman:

1. setup Cloudinary
2. buat helper upload media
3. migrasi **galeri**
4. migrasi **slideshow**
5. migrasi **foto profil**
6. migrasi **inventaris**
7. migrasi **bukti transaksi**
8. cleanup jalur base64 lama untuk upload baru

## 13. Keputusan yang Disarankan Sekarang

Keputusan yang paling disarankan untuk kondisi saat ini:

- **foto lama dibiarkan**
- **upload baru mulai pakai Cloudinary**
- **mulai dari galeri dulu**
- lalu meluas ke semua foto lain setelah pipeline stabil

Itu paling cepat, paling aman, dan paling cocok untuk fase aplikasi yang masih uji coba.
