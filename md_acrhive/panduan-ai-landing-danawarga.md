# Panduan Untuk AI: Membuat Landing Page DanaWarga Dengan Animasi

Dokumen ini menjelaskan cara membuat landing page seperti `danawarga-landing.html`: single-file HTML yang terasa premium, gelap, transparan, dan hidup lewat animasi halus.

## Tujuan Desain

Buat landing page untuk aplikasi pengelolaan dana komunitas/RT/RW bernama **DanaWarga**. Nuansanya harus:

- Modern, premium, dan terpercaya.
- Cocok untuk produk keuangan komunitas.
- Menggunakan tema gelap navy dengan aksen emerald.
- Punya animasi lembut, bukan terlalu ramai.
- Bisa dibuka langsung sebagai file HTML tanpa build tools.

## Struktur File

Gunakan satu file HTML lengkap:

```html
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>DanaWarga - Kelola Dana Komunitas dengan Transparan</title>
  <style>
    /* CSS lengkap */
  </style>
</head>
<body>
  <!-- HTML sections -->
  <script>
    /* JavaScript animasi */
  </script>
</body>
</html>
```

## Palet Dan Font

Gunakan CSS variables supaya konsisten:

```css
:root {
  --emerald: #00C48C;
  --emerald-dark: #009E71;
  --emerald-glow: rgba(0,196,140,0.18);
  --navy: #0B1F3A;
  --navy-mid: #112845;
  --navy-light: #1A3A5C;
  --gold: #F5C842;
  --white: #F8FDFB;
  --muted: rgba(248,253,251,0.55);
}
```

Rekomendasi font:

- Body: `Plus Jakarta Sans`
- Headline besar: `Playfair Display`

Gunakan headline serif agar landing page terasa elegan, lalu pakai sans-serif untuk UI dan paragraf.

## Bagian Halaman

Buat urutan section seperti ini:

1. Fixed navigation bar
2. Hero section
3. Stats strip
4. Features
5. Cara kerja
6. Modul tersedia
7. CTA section
8. Footer

## Navigation

Navigation harus fixed di atas, semi-transparan, blur, dan punya animasi turun saat page load.

Elemen:

- Logo icon kotak emerald.
- Teks `DanaWarga`, dengan `Warga` berwarna emerald.
- Link: `Fitur`, `Cara Kerja`, `Modul`.
- CTA kecil: `Mulai Gratis`.

CSS penting:

```css
nav {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 100;
  backdrop-filter: blur(12px);
  background: rgba(11,31,58,0.7);
  border-bottom: 1px solid rgba(0,196,140,0.08);
  animation: slideDown 0.7s ease both;
}

@keyframes slideDown {
  from { transform: translateY(-100%); opacity: 0; }
  to { transform: translateY(0); opacity: 1; }
}
```

## Hero Section

Hero harus memenuhi viewport pertama, center aligned, dan punya visual background animatif.

Konten hero:

- Badge kecil: `Platform Dana Komunitas #1 di Indonesia`
- H1:
  `Kelola Dana RT/RW dengan Transparan & Mudah`
- Kata `Transparan` dibuat emerald dan italic.
- Subcopy singkat.
- Dua tombol: primary dan secondary.
- Stats strip di bawah.

Gunakan `clamp()` untuk headline:

```css
h1 {
  font-family: 'Playfair Display', serif;
  font-size: clamp(2.8rem, 6vw, 5rem);
  line-height: 1.1;
}
```

## Background Visual

Tambahkan tiga lapisan visual:

1. Noise texture tipis pada `body::before`.
2. Grid pattern tipis pada `.hero::after`.
3. Floating orbs emerald/gold dengan blur besar.

Contoh orb:

```css
.orb {
  position: absolute;
  border-radius: 50%;
  filter: blur(80px);
  animation: float 8s ease-in-out infinite;
  pointer-events: none;
}

@keyframes float {
  0%, 100% { transform: translateY(0) scale(1); }
  50% { transform: translateY(-30px) scale(1.05); }
}
```

Pakai opacity rendah. Efeknya harus terasa seperti cahaya ambient, bukan dekorasi yang terlalu mencolok.

## Animasi Masuk

Gunakan keyframe `fadeUp` untuk elemen hero:

```css
@keyframes fadeUp {
  from { opacity: 0; transform: translateY(28px); }
  to { opacity: 1; transform: translateY(0); }
}
```

Berikan delay bertahap:

- Badge: `0.3s`
- H1: `0.5s`
- Subcopy: `0.7s`
- Buttons: `0.9s`
- Stats: `1.1s`

Ini membuat page terasa sinematik saat pertama dibuka.

## Custom Cursor

Tambahkan dua elemen di awal body:

```html
<div class="cursor" id="cursor"></div>
<div class="cursor-ring" id="cursorRing"></div>
```

Cursor kecil mengikuti mouse langsung. Ring mengikuti dengan easing memakai `requestAnimationFrame`.

Logika JS:

```js
const cursor = document.getElementById('cursor');
const ring = document.getElementById('cursorRing');
let mx = 0, my = 0, rx = 0, ry = 0;

document.addEventListener('mousemove', e => {
  mx = e.clientX;
  my = e.clientY;
  cursor.style.left = mx + 'px';
  cursor.style.top = my + 'px';
});

function animateRing() {
  rx += (mx - rx) * 0.12;
  ry += (my - ry) * 0.12;
  ring.style.left = rx + 'px';
  ring.style.top = ry + 'px';
  requestAnimationFrame(animateRing);
}
animateRing();
```

Saat hover link/button, cursor membesar dan ring melebar.

Catatan: di mobile, sebaiknya sembunyikan custom cursor dengan media query pointer.

```css
@media (pointer: coarse) {
  body { cursor: auto; }
  .cursor,
  .cursor-ring { display: none; }
}
```

## Scroll Reveal

Gunakan `IntersectionObserver` agar card/section muncul saat masuk viewport.

CSS:

```css
[data-reveal],
.feature-card,
.step,
.module-item {
  opacity: 0;
  transform: translateY(30px);
  transition: opacity 0.7s ease, transform 0.7s ease;
}

[data-reveal].visible,
.feature-card.visible,
.step.visible,
.module-item.visible {
  opacity: 1;
  transform: translateY(0);
}
```

JS:

```js
const observer = new IntersectionObserver(entries => {
  entries.forEach((entry, i) => {
    if (entry.isIntersecting) {
      setTimeout(() => entry.target.classList.add('visible'), i * 80);
    }
  });
}, { threshold: 0.12 });

document.querySelectorAll('[data-reveal], .feature-card, .step, .module-item').forEach(el => {
  observer.observe(el);
});
```

Tambahkan delay berbeda untuk card:

```js
document.querySelectorAll('.feature-card').forEach((el, i) => {
  el.style.transitionDelay = (i * 0.1) + 's';
});
```

## Count-Up Stats

Stats strip berisi angka besar:

- `1200+` RT/RW terdaftar
- `48.000+` warga aktif
- `Rp 4,2M` dana terkelola
- `100%` transparan

Untuk angka yang dianimasikan, pakai atribut `data-target`:

```html
<span class="stat-num count-up" data-target="1200">0</span>
```

JS:

```js
function countUp(el) {
  const target = parseInt(el.dataset.target);
  const duration = 1800;
  const start = performance.now();

  function update(now) {
    const t = Math.min((now - start) / duration, 1);
    const ease = 1 - Math.pow(1 - t, 3);
    const val = Math.floor(ease * target);
    el.textContent = val >= 1000 ? val.toLocaleString('id') + '+' : val + '+';
    if (t < 1) requestAnimationFrame(update);
    else el.textContent = target.toLocaleString('id') + '+';
  }

  requestAnimationFrame(update);
}
```

Trigger animasi hanya saat stats terlihat:

```js
const countObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      countUp(entry.target);
      countObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.5 });
```

## Cards Dan Hover

Feature card harus punya:

- Background putih transparan rendah.
- Border tipis.
- Rounded 16-20px.
- Icon block emerald.
- Hover naik sedikit.
- Glow tipis emerald.
- Garis emerald di atas saat hover.

Contoh:

```css
.feature-card {
  background: rgba(255,255,255,0.03);
  border: 1px solid rgba(255,255,255,0.07);
  border-radius: 20px;
  padding: 32px;
  position: relative;
  overflow: hidden;
  transition: opacity 0.6s ease, transform 0.6s ease, border-color 0.3s, box-shadow 0.3s;
}

.feature-card:hover {
  border-color: rgba(0,196,140,0.2);
  box-shadow: 0 8px 40px rgba(0,196,140,0.08);
  transform: translateY(-4px);
}
```

## Copywriting

Gunakan bahasa Indonesia yang jelas dan familiar untuk pengurus RT/RW.

Contoh fitur:

- Kas Bulanan Otomatis
- Arisan Digital
- Simpan Pinjam
- Iuran Sosial
- Laporan Real-Time
- Aman & Terpercaya

Contoh CTA:

- `Coba Gratis Sekarang`
- `Lihat Demo`
- `Daftar Gratis`
- `Hubungi Kami`

Jangan terlalu SaaS generik. Tetap dekat dengan konteks warga, bendahara, laporan bulanan, rapat RT, WhatsApp, kas, dan iuran.

## Responsiveness

Pastikan:

- Hero tetap terbaca di mobile.
- Navigation tidak penuh sesak.
- Stats strip berubah menjadi grid/stack di layar kecil.
- Modules grid menjadi satu kolom di mobile.
- Custom cursor mati di touch device.

Contoh tambahan:

```css
@media (max-width: 720px) {
  nav {
    padding: 14px 20px;
  }

  nav ul {
    gap: 14px;
    font-size: 0.8rem;
  }

  .stats-strip {
    flex-direction: column;
    width: min(100%, 360px);
  }

  .stat-item {
    border-right: none;
    border-bottom: 1px solid rgba(0,196,140,0.1);
  }
}
```

## Checklist Kualitas

Sebelum selesai, pastikan:

- File bisa dibuka langsung di browser.
- Tidak ada dependency JavaScript eksternal.
- Animasi tidak membuat layout bergeser aneh.
- Hover terasa halus.
- Scroll reveal berjalan saat user scroll.
- Angka statistik tidak terus mengulang.
- Mobile viewport tetap rapi.
- Warna tidak terlalu ramai.
- CTA terlihat jelas.
- Teks Indonesia tidak mojibake atau rusak encoding.

## Prompt Singkat Untuk AI Lain

Gunakan prompt ini jika ingin AI lain membuat ulang landing page sejenis:

```text
Buat satu file HTML landing page untuk aplikasi DanaWarga, platform pengelolaan dana RT/RW. Gunakan bahasa Indonesia. Desain harus premium, gelap navy, aksen emerald, dengan font Plus Jakarta Sans dan Playfair Display. Struktur halaman: fixed glass navbar, hero full viewport, badge, headline besar, dua CTA, stats strip, fitur unggulan, cara kerja 3 langkah, modul tersedia, CTA akhir, footer.

Tambahkan animasi halus: nav slide-down, hero fade-up staggered, floating blurred orbs, grid background tipis, custom cursor dengan trailing ring, scroll reveal dengan IntersectionObserver untuk cards/steps/modules, count-up animation untuk statistik. Buat CSS dan JS langsung di file HTML. Pastikan responsive untuk mobile, custom cursor mati di touch device, dan semua warna/spacing terasa rapi.
```

