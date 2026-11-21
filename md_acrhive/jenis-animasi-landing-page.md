# Jenis Animasi Landing Page Modern

Dokumen ini menjelaskan jenis-jenis animasi yang umum dipakai pada landing page modern seperti contoh DanaWarga. Fokusnya bukan pada brand atau isi halaman, tetapi pada pola animasi, fungsi visual, dan cara umum menerapkannya.

## 1. Page Load Entrance Animation

Animasi yang muncul saat halaman pertama kali dibuka.

Contoh:

- Navbar turun dari atas.
- Badge muncul duluan.
- Headline muncul setelah badge.
- Subcopy dan tombol muncul belakangan.

Nama pola:

- `fade-in`
- `fade-up`
- `slide-down`
- `staggered entrance`

Tujuan:

- Membuat halaman terasa hidup sejak awal.
- Mengarahkan perhatian user secara bertahap.
- Membuat hero section terasa lebih premium.

Contoh konsep CSS:

```css
@keyframes fadeUp {
  from {
    opacity: 0;
    transform: translateY(28px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
```

## 2. Staggered Animation

Animasi berurutan dengan jeda kecil antar elemen.

Contoh:

- Badge muncul di detik 0.3.
- Headline muncul di detik 0.5.
- Paragraf muncul di detik 0.7.
- Tombol muncul di detik 0.9.
- Statistik muncul di detik 1.1.

Nama pola:

- `staggered reveal`
- `sequential animation`
- `delayed entrance`

Tujuan:

- Menghindari semua elemen muncul bersamaan.
- Membuat flow visual lebih enak diikuti.
- Memberi kesan halaman dirancang dengan niat.

## 3. Floating Background Animation

Animasi elemen dekoratif di background yang bergerak pelan.

Contoh:

- Lingkaran blur besar bergerak naik-turun.
- Cahaya emerald/gold bergerak sangat halus.

Nama pola:

- `floating orb`
- `ambient motion`
- `background drift`
- `soft glow animation`

Tujuan:

- Memberi kedalaman visual.
- Membuat background tidak terasa statis.
- Menambah kesan modern tanpa mengganggu konten.

Contoh konsep CSS:

```css
@keyframes float {
  0%, 100% {
    transform: translateY(0) scale(1);
  }
  50% {
    transform: translateY(-30px) scale(1.05);
  }
}
```

## 4. Animated Grid Or Texture Background

Background visual tipis yang memberi tekstur pada halaman.

Contoh:

- Grid garis tipis.
- Noise texture transparan.
- Radial mask agar grid hanya terlihat di area tertentu.

Nama pola:

- `subtle noise overlay`
- `grid background`
- `masked background pattern`
- `texture overlay`

Tujuan:

- Membuat desain tidak terlalu flat.
- Memberi nuansa digital/teknologi.
- Menambah kedalaman tanpa perlu gambar besar.

Catatan:

- Opacity harus rendah.
- Jangan sampai background mengalahkan teks.

## 5. Custom Cursor Animation

Animasi cursor khusus di desktop.

Contoh:

- Titik kecil mengikuti posisi mouse.
- Ring besar mengikuti mouse dengan delay.
- Cursor membesar saat hover link atau tombol.

Nama pola:

- `custom cursor`
- `cursor follower`
- `trailing cursor`
- `magnetic cursor feel`

Tujuan:

- Membuat halaman terasa interaktif.
- Memberi kesan premium/editorial.
- Memperkuat feedback saat hover.

Catatan:

- Matikan di perangkat touch/mobile.
- Jangan gunakan jika halaman punya banyak input form kompleks.

## 6. Hover Microinteraction

Animasi kecil saat user mengarahkan mouse ke elemen.

Contoh:

- Tombol naik sedikit.
- Card naik beberapa pixel.
- Border berubah warna.
- Glow muncul.
- Garis aksen muncul di atas card.

Nama pola:

- `hover lift`
- `hover glow`
- `border highlight`
- `microinteraction`

Tujuan:

- Memberi feedback bahwa elemen bisa diklik.
- Membuat UI terasa responsif.
- Menambah polish tanpa animasi berat.

Contoh konsep CSS:

```css
.card {
  transition: transform 0.3s, border-color 0.3s, box-shadow 0.3s;
}

.card:hover {
  transform: translateY(-4px);
  border-color: rgba(0, 196, 140, 0.2);
  box-shadow: 0 8px 40px rgba(0, 196, 140, 0.08);
}
```

## 7. Scroll Reveal Animation

Animasi elemen saat masuk viewport ketika user scroll.

Contoh:

- Feature card muncul dari bawah.
- Step muncul satu per satu.
- Module item slide dari kiri.

Nama pola:

- `scroll reveal`
- `on-scroll animation`
- `intersection reveal`
- `viewport-triggered animation`

Teknik umum:

- CSS untuk state awal: opacity 0, transform turun/geser.
- JavaScript `IntersectionObserver` untuk menambahkan class `visible`.
- CSS untuk state visible: opacity 1, transform normal.

Tujuan:

- Membuat halaman panjang terasa dinamis.
- Menjaga perhatian user saat scroll.
- Mengurangi kesan section muncul mendadak.

## 8. Count-Up Number Animation

Animasi angka yang naik dari 0 ke nilai target.

Contoh:

- `0` menjadi `1.200+`
- `0` menjadi `48.000+`

Nama pola:

- `count-up animation`
- `animated counter`
- `number ticker`
- `stat counter`

Tujuan:

- Membuat statistik lebih menarik.
- Memberi penekanan pada angka penting.
- Menciptakan rasa momentum atau pertumbuhan.

Catatan:

- Jalankan hanya sekali.
- Trigger saat angka masuk viewport.
- Gunakan easing agar gerakan tidak terasa linear kaku.

## 9. Pulse Animation

Animasi kecil yang berulang untuk menarik perhatian.

Contoh:

- Titik kecil di badge membesar dan mengecil.
- Indikator status terlihat hidup.

Nama pola:

- `pulse`
- `breathing indicator`
- `status pulse`

Tujuan:

- Memberi sinyal bahwa sesuatu aktif/live.
- Menarik perhatian tanpa tombol besar.

Contoh konsep CSS:

```css
@keyframes pulse {
  0%, 100% {
    opacity: 1;
    transform: scale(1);
  }
  50% {
    opacity: 0.5;
    transform: scale(1.4);
  }
}
```

## 10. Smooth Scroll

Perpindahan scroll halus saat user klik anchor link.

Contoh:

- Klik `Fitur`, halaman scroll halus ke section fitur.
- Klik `Cara Kerja`, halaman turun ke section tersebut.

Nama pola:

- `smooth scroll`
- `anchor scroll`

Tujuan:

- Membuat navigasi terasa natural.
- Menghindari perpindahan section yang terlalu tiba-tiba.

Contoh CSS:

```css
html {
  scroll-behavior: smooth;
}
```

## 11. Glassmorphism Navigation

Efek navbar transparan dengan blur background.

Contoh:

- Navbar fixed.
- Background navy transparan.
- `backdrop-filter: blur(...)`.
- Border bawah tipis.

Nama pola:

- `glassmorphism`
- `frosted glass navbar`
- `blurred sticky nav`

Tujuan:

- Navbar tetap terbaca saat scroll.
- Memberi kesan modern dan ringan.
- Membuat header menyatu dengan background.

Catatan:

- Pastikan kontras teks tetap cukup.
- Tambahkan fallback background solid jika perlu.

## 12. Transition-Based State Animation

Animasi bukan dari `@keyframes`, tetapi dari perubahan state CSS.

Contoh:

- `opacity: 0` menjadi `opacity: 1`.
- `transform: translateY(30px)` menjadi `translateY(0)`.
- Border dan shadow berubah saat hover.

Nama pola:

- `CSS transition`
- `state transition`
- `class-based animation`

Tujuan:

- Lebih ringan dan mudah dikontrol.
- Cocok untuk hover, reveal, active state, dan visible state.

## Ringkasan Jenis Animasi

| Jenis | Nama Umum | Biasanya Dipakai Untuk |
|---|---|---|
| Elemen masuk saat load | `fade-up`, `slide-down` | Hero, navbar, CTA |
| Muncul berurutan | `staggered reveal` | Hero, cards, list |
| Background bergerak | `floating orb`, `ambient motion` | Hero background |
| Tekstur visual | `noise overlay`, `grid pattern` | Background premium |
| Cursor khusus | `custom cursor`, `cursor follower` | Desktop interaction |
| Hover halus | `hover lift`, `hover glow` | Button, card |
| Muncul saat scroll | `scroll reveal` | Section, cards, steps |
| Angka berjalan | `count-up`, `stat counter` | Statistik |
| Titik berdenyut | `pulse` | Badge, status indicator |
| Scroll halus | `smooth scroll` | Anchor navigation |
| Navbar blur | `glassmorphism` | Fixed navigation |
| Perubahan state | `CSS transition` | Hover/reveal/active state |

## Prompt Untuk AI Lain

```text
Buat landing page modern dengan animasi halus. Gunakan beberapa pola animasi berikut: page load entrance animation, staggered reveal, floating background orbs, subtle noise/grid background, custom cursor dengan trailing ring, hover microinteraction, scroll reveal berbasis IntersectionObserver, count-up number animation, pulse indicator, smooth scroll, dan glassmorphism navbar. Animasi harus terasa premium, lembut, dan tidak mengganggu keterbacaan. Jelaskan atau implementasikan tiap animasi dengan CSS transition/keyframes dan JavaScript ringan jika diperlukan.
```

