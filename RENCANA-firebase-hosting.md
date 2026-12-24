# Rencana pindah hosting: Netlify → Firebase Hosting

**2026-12-25 00.50 WIB: `danawarga.id` dipindah pemilik ke Firebase (A → 199.36.158.100), diuji lancar, termasuk login dan saldo oleh pemilik.** `www` masih di Netlify (alih 301).
Pasang otomatis lewat branch `live` aktif dan teruji 2026-12-25 (1 menit, build `20261224180945015`).

Riwayat 2026-12-24: salinan uji terpasang di https://danawarga-id.web.app (proyek `danawarga-id`, build `20261224162810025`),
sudah dicoba pemilik: lancar. Paket Blaze tersambung ke akun penagihan yang sama dengan WebPajak. `danawarga.id` dan `www`
terdaftar di Firebase (belum dialihkan), 3 catatan TXT ditambahkan pemilik 2026-12-24.
Status dan catatan DNS yang diminta: `node scripts/domain-firebase.mjs`.
Supabase tidak diubah. Situs Netlify masih ada sebagai cadangan (build 22 Des).

## Keadaan

- Situs statis (Vite + 48 halaman prerender), tanpa function Netlify. Database, login, dan push di Supabase; foto di Cloudinary.
- Firebase Hosting saja cukup, tanpa Cloud Run. Proyek Google khusus Danawarga, terpisah dari WebPajak, akun penagihan sama.
- `firebase.json`: pengganti `netlify.toml`, `_headers`, dan `_redirects` (ketiganya tetap ada selama Netlify dipakai).
  `cleanUrls` dan `trailingSlash` sengaja tidak diisi: perilaku bawaan Firebase sama dengan Netlify
  (`/login` → 301 `/login/`, `/home` langsung ke aplikasi), jadi URL kanonik tidak berubah.
- `scripts/pasang-firebase.mjs`: memasang `dist` memakai login gcloud. Menolak bila build tidak memuat pengaturan Supabase/Cloudinary.

```
npm run build
node scripts/pasang-firebase.mjs danawarga-id
```

## Variabel build

13 nama. Nilainya di `.env.local` (tidak ikut git).

- `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`: sama dengan live.
- `VITE_CLOUDINARY_CLOUD_NAME`, `VITE_CLOUDINARY_UPLOAD_PRESET`: ada di lokal, **tidak ada di live**.
- 8 saklar dibaca kode: `VITE_FINANCIAL_BALANCE_ADMIN_ENABLED`, `VITE_FINANCIAL_TRANSACTION_RPC_ENABLED`, `VITE_FUND_TRANSFER_ENABLED`,
  `VITE_IURAN_TRANSFER_RPC_ENABLED`, `VITE_MULTI_PAYMENT_RPC_ENABLED`, `VITE_ADMIN_MULTI_PAYMENT_ENABLED`,
  `VITE_DAWIS_COLLECTION_RPC_ENABLED`, `VITE_FINANCIAL_SNAPSHOT_COMPARE_ENABLED`.
- `VITE_COMMUNITY_REGISTRATION_ENABLED`: tidak dipakai lagi (diganti saklar superadmin, SQL 47).

**Perbedaan dengan live.** Live memakai commit `74ec9fd` yang dibangun tanpa variabel Cloudinary dan saklar, sehingga semua saklar
mati dan unggah foto gagal. Salinan uji memakai commit terakhir (`4a34f4c`) dengan semua saklar menyala. Pemilik memilih ini
(2026-12-24): ambil versi terakhir dari lokal, tanpa deploy Netlify dulu. Jadi yang setara adalah perilaku hosting, bukan versi aplikasi.

## Hasil uji di danawarga-id.web.app (dibanding live)

- 36 alamat: 31 sama persis (status, alih, masa simpan, header keamanan). Lima yang beda tidak mengganggu:
  `/sw.js` (penulisan jenis berkas), `/_headers` dan `/_redirects` (404 → beranda; berkasnya tidak diunggah),
  `/offline` tanpa `.html` (→ beranda), `/LOGIN` huruf besar (tidak dialihkan ke `/login/`).
- 212/212 berkas isinya sama dengan hasil build; 49/49 alamat sitemap terbuka langsung dengan canonical danawarga.id.
- Chrome asli: service worker aktif, simpanan luring terisi, manifest terbaca, halaman dalam terbuka, konsol tanpa galat.
  Panel browser aplikasi Claude menolak service worker, juga untuk danawarga.id; bukan masalah hosting.
- Lebar HP: beranda rapi. Artikel dan login dicek di lebar sedang, tidak bergeser ke samping.
- Pemilik melaporkan percobaannya (login, transaksi demo, unggah foto, notifikasi, pasang di HP) lancar.

Perilaku lama yang dipertahankan: `/assets/<berkas yang tidak ada>` menjawab 200 berisi beranda dengan masa simpan setahun.
Lebih aman 404; usul diperbaiki terpisah setelah pindah.

## Pemeriksaan layanan lain (hanya dibaca)

- `sinoman.danawarga.id` **masih hidup**: situs Netlify terpisah ("Sinoman Rajawali"), dan halaman `/sinoman` di Danawarga mengarah
  ke sana. Catatan DNS-nya tidak boleh dihapus.
- `dw-auth-login`, `send-push`, dan API database Supabase menerima semua asal domain. `pengingat-tagihan` hanya dipanggil jadwal server.
- Aplikasi tidak memakai alih/redirect Supabase Auth, jadi daftar URL Auth tidak perlu diubah.
- Cloudinary menjawab izin asal untuk alamat `web.app`; unggah sungguhan belum dicoba.
- Tautan bukti setoran dan canonical selalu menunjuk danawarga.id, juga dari alamat uji.
- Di alamat uji, login dan izin notifikasi terpisah dari danawarga.id. Setelah domain pindah, login, aplikasi terpasang, dan
  notifikasi di danawarga.id seharusnya tetap karena alamatnya sama.

## Pindah domain (setelah pemilik setuju)

DNS danawarga.id dikelola Netlify DNS; nameserver tidak dipindah dulu.

1. Pasang build terbaru; uji login, unggah bukti, dan notifikasi di alamat uji.
2. Sambungkan tagihan (paket Blaze) dengan akun penagihan yang sama, supaya situs tidak berhenti bila jatah gratis harian habis.
   Pasang peringatan anggaran.
3. Firebase → Hosting → Add custom domain: `danawarga.id`, lalu `www.danawarga.id` sebagai alih ke `danawarga.id`.
   Pilih penyiapan lanjutan agar sertifikat HTTPS terbit sebelum domain dialihkan.
4. Tambahkan catatan TXT dari Firebase di Netlify DNS. Catat atau foto semua catatan DNS yang ada.
5. Setelah sertifikat siap, ganti catatan `danawarga.id` jenis NETLIFY dengan catatan A dari Firebase, lalu `www`.
   **Jangan sentuh** MX `mx1.titan.email` dan catatan Titan lain, TXT SPF `v=spf1 include:spf.titan.email ~all`, dan `sinoman`.
6. Uji: beranda, artikel, login, `sw.js`, `version.json`, email masuk dan keluar.

## Kembali ke Netlify

Catatan asli sebelum pindah, keduanya jenis NETLIFY: `danawarga.id` dan `www.danawarga.id` → `dynamic-naiad-14b20e.netlify.app`.

Selama situs Netlify belum dihapus: hapus catatan A Firebase, pasang lagi catatan NETLIFY untuk `danawarga.id` dan `www`.
Situs Netlify perlu tetap berisi build yang sama barunya sebelum pindah; kalau tidak, kembali berarti kembali ke versi 22 Des.
Untuk salah rilis saja, cukup Firebase → Hosting → riwayat rilis → Rollback.
Setelah stabil 1–2 minggu baru putuskan nasib situs Netlify. Zona DNS dan situs sinoman masih di sana.

## Pasang otomatis

Push ke branch `live` → Cloud Build menjalankan `cloudbuild.yaml`: `npm ci`, build, tolak bila kunci Supabase/Cloudinary tidak ada atau
ditolak, pasang ke Firebase, lalu pastikan `version.json` sudah versi baru. Gagal sebelum rilis = versi lama tetap tampil.
Push ke `main` tidak memasang apa pun. Jangan pakai `production`: Netlify masih memantaunya (15 kredit per deploy).

Penyiapan sekali oleh pemilik (selesai 2026-12-25; ulangi langkah 2 bila nilai kunci berubah):
1. Hubungkan repo `yud1ant/danawarga` di Cloud Build proyek `danawarga-id`.
2. `node scripts/siapkan-pasang-otomatis.mjs` di folder yang punya `.env.local` (nilai dibaca dari sana, tidak ditampilkan).

Akun layanan `danawarga-pasang` hanya boleh merilis Firebase Hosting dan menulis log.
