# PWA DANAWARGA: Buka Langsung ke Login

Tujuan: saat DANAWARGA sudah di-install atau di-*Add to Home Screen*, aplikasi dibuka langsung ke halaman login. Kalau user masih punya sesi login aktif, arahkan ke Hub. Landing page tetap dipakai untuk pengunjung web biasa dan SEO.

Catatan: Sinoman tidak perlu diubah karena sudah punya `start_url` sendiri ke `/sinoman/` dan tidak memakai landing page utama.

## Perubahan yang Disarankan

### 1. Ubah manifest utama DANAWARGA

File:

```text
public/manifest.json
```

Ubah:

```json
"start_url": "/"
```

Menjadi:

```json
"start_url": "/login"
```

Biarkan manifest Sinoman tetap seperti sekarang:

```text
public/manifest-sinoman.json
```

```json
"start_url": "/sinoman/"
```

## 2. Tambahkan redirect khusus saat app dibuka sebagai PWA

File:

```text
src/App.jsx
```

Tambahkan komponen ini setelah `PublicRoute` atau sebelum `ScrollToTop`:

```jsx
function RootRoute() {
  const isLoggedIn = useAuthStore(s => s.isLoggedIn);
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;

  if (isStandalone) {
    return <Navigate to={isLoggedIn ? '/hub' : '/login'} replace />;
  }

  return <LandingPage />;
}
```

Lalu ubah route `/` dari:

```jsx
<Route path="/" element={<LandingPage />} />
```

Menjadi:

```jsx
<Route path="/" element={<RootRoute />} />
```

## Hasil Perilaku

Web biasa:

```text
/ -> Landing Page
```

PWA DANAWARGA dari home screen:

```text
Belum login -> /login
Sudah login -> /hub
```

PWA Sinoman:

```text
/sinoman/ -> tetap Sinoman
```

## Catatan Penting

- Android biasanya mengikuti `start_url` dari manifest.
- iOS kadang menyimpan URL saat user menekan *Add to Home Screen*, jadi guard `RootRoute` tetap penting.
- Untuk PWA yang sudah pernah di-install, perubahan manifest sering baru terasa setelah user hapus icon lama lalu *Add to Home Screen* ulang.
- Setelah deploy, test dengan mode browser biasa dan mode PWA/home screen.

## Checklist Eksekusi

- [ ] Ubah `public/manifest.json` start_url ke `/login`
- [ ] Tambahkan `RootRoute` di `src/App.jsx`
- [ ] Ganti route `/` agar memakai `<RootRoute />`
- [ ] Pastikan `public/manifest-sinoman.json` tidak berubah
- [ ] Build dan deploy
- [ ] Test browser biasa: `/` tetap landing page
- [ ] Test PWA DANAWARGA belum login: masuk `/login`
- [ ] Test PWA DANAWARGA sudah login: masuk `/hub`
- [ ] Test Sinoman: `/sinoman/` tetap normal
