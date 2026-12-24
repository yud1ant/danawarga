# DANAWARGA

Aplikasi keuangan komunitas untuk RT/RW: iuran warga, simpan pinjam, arisan, donasi, dan laporan kas. Bisa dipasang di HP sebagai aplikasi (PWA).

**Coba langsung di [danawarga.id](https://danawarga.id)**: aplikasi iuran RT online gratis, tanpa biaya langganan.

> **Hosting: Google (Firebase Hosting), bukan Netlify lagi.** danawarga.id pindah pada 25 Desember 2026.
> Memasang versi baru = push ke branch `live`. Push ke `main` hanya menyimpan kode. Branch `production` milik Netlify lama, jangan dipakai.

## Fitur utama

- **Iuran warga**: bayar iuran per bulan, daftar tunggakan, dan pengingat iuran. Bulan mulai ditagih bisa diatur per warga.
- **Multi Payment**: satu kali bayar untuk beberapa iuran, angsuran, dan simpanan. Bisa lewat transfer/QRIS dengan bukti foto, atau dicatat admin/bendahara.
- **Simpan pinjam**: simpanan, penarikan, pinjaman dengan jadwal cicilan, kartu pinjaman, buku tabungan, serta penanda cicilan telat.
- **Dana masuk & keluar**: beberapa dompet dana, pindah dana, dan pengeluaran dengan bukti.
- **Arisan**, **donasi**, **inventaris**, dan **kearsipan laporan** (PDF dengan tanda tangan QR).
- **Peran pengguna**: warga, koordinator wilayah (Dawis), bendahara, dan admin. Satu akun bisa ikut beberapa komunitas.
- **Notifikasi push** dan pengumuman.

## Teknologi

- [React](https://react.dev) + [Vite](https://vite.dev), state memakai [Zustand](https://zustand.docs.pmnd.rs)
- [Supabase](https://supabase.com) untuk database Postgres, RPC transaksi, dan Edge Function `send-push`
- [Cloudinary](https://cloudinary.com) untuk unggah foto dan bukti bayar

## Menjalankan di komputer

Butuh Node.js 20.19+ atau 22.12+ (syarat Vite 8).

```bash
npm install
cp .env.example .env.local   # lalu isi nilainya
npm run dev
```

Isi `.env.local`:

| Variabel | Keterangan |
|---|---|
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Dari Supabase → Project Settings → API |
| `VITE_CLOUDINARY_CLOUD_NAME`, `VITE_CLOUDINARY_UPLOAD_PRESET` | Untuk unggah foto (unsigned preset) |
| `VITE_*_ENABLED` | Saklar fitur. Lihat `.env.example` |

> Semua variabel `VITE_` ikut terbawa ke aplikasi web, jadi isinya bukan rahasia. **Jangan pernah** taruh `service_role` key di sini.

Kalau `.env.local` tidak terbaca, saklar fitur jadi mati. Akibatnya, misalnya, menu Multi Payment kembali ke tampilan lama.

## Build & deploy

```bash
npm run build
```

Hasilnya ada di folder `dist/`. danawarga.id dilayani Firebase Hosting; aturan rute dan header ada di `firebase.json`.

- Push ke `main` hanya menyimpan kode.
- Push ke `live` memasang versi baru lewat Cloud Build (`cloudbuild.yaml`), sekitar 1 menit: `git push origin main:live`.
- Pasang dari komputer: `node scripts/pasang-firebase.mjs danawarga-id`.

Yang masih di Netlify: pengelolaan DNS danawarga.id, pengalihan `www`, situs `sinoman.danawarga.id`, dan situs lama sebagai cadangan. Jangan dihapus.

Rincian dan cara kembali ke Netlify: `RENCANA-firebase-hosting.md`.

## Database

Struktur database dan fungsi server dipasang lewat file `supabase-*-install.sql` di folder `supabase/sql/`. Jalankan di Supabase SQL Editor sesuai urutan nomornya (01, 04, 08, … 19). Beberapa fitur punya file `-check`, `-verify`, atau `-rollback` sebagai pendamping.

Edge Function notifikasi push ada di `supabase/functions/send-push`. Kunci VAPID-nya diatur sebagai secret di Supabase, bukan di repo.

## Tes

Tes berjalan tanpa jaringan:

```bash
npm run lint
node scripts/test-tunggakan-pinjaman.mjs
```

Semua tes ada di `scripts/test-*.mjs`. Tes yang berakhiran `-sql` menjalankan file di `supabase/sql/` pada Postgres lokal (PGlite).
