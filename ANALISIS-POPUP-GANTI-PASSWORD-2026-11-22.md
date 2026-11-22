# Analisis: Pop-up "Ganti Password" & Pengumuman Global Superadmin

Tanggal: 22 November 2026
Status: **A + B + saklar SUDAH DIKERJAKAN di branch `superadmin-dashboard` (22 Nov 2026). SQL 14 belum dijalankan, belum di-deploy.** Lihat bagian 7.
Terkait: Fase A keamanan password (selesai), `ANALISIS-SUPERADMIN-DASHBOARD-2026-11-22.md`.

---

## 1. Kondisi (dicek read-only 22 Nov, hanya hitungan)

| Data | Jumlah |
|---|---|
| Akun | 514 |
| Akun dengan password `123456` | **478** (93%) |
| Password hanya angka | 488 |
| Password < 6 karakter | 5 |
| **Pengurus (admin/bendahara) dengan password `123456`** | **27** |
| Akun yang sudah ganti password setelah Fase A | 4 |

**Risiko terbesar:** 27 pengurus dengan password `123456`. Siapa pun yang tahu username seorang admin bisa masuk sebagai admin dan mengubah data keuangan komunitasnya. Batas 5x salah tidak menolong, karena tebakan pertama (`123456`) sudah benar.

Tidak ada grup WA untuk semua admin, jadi pengingat harus muncul **di dalam aplikasi**.

## 2. Menu "Pengumuman" superadmin yang sekarang tidak bisa dipakai

- `SuperAdminNotifications` memanggil `addBroadcast` → disimpan ke komunitas yang **kebetulan aktif di browser superadmin** (atau tidak ke mana-mana). Bukan global. Pesan sukses tetap muncul.
- Target "Hanya Admin" sebenarnya didukung tampilan aplikasi (`target: 'admin_only'`), tapi pesannya memang tidak sampai ke komunitas lain.
- Tab "Notifikasi Masuk" hanya membaca `localStorage`.

Mekanisme tampilan pengumuman di aplikasi warga **sudah bagus dan bisa dipakai ulang**: tabel `broadcasts` per komunitas (ada realtime), pop-up di `AppLayout`, filter target (`all`, `admin_only`, `warga_only`, `bendahara_only`, …), dan catatan "sudah ditutup" per pengguna (`broadcast_dismissals`). Sinkron dari HP ke tabel ini hanya `upsert` (tidak pernah menghapus), jadi baris yang dibuat server aman dari HP dengan cache lama.

## 3. Masalah utama pop-up "belum ganti password"

Untuk tahu siapa yang **belum** ganti password, aplikasi harus bertanya ke server. Tapi warga yang **sudah dalam keadaan login** tidak membawa bukti identitas apa pun ke server (belum ada sesi server; itu bagian Fase B).

| Cara | Akurat? | Masalah |
|---|---|---|
| a. Aplikasi menanyakan status berdasarkan username | Ya | **Membocorkan** ke siapa pun akun mana yang masih `123456`. ❌ |
| b. Paksa semua orang login ulang, status dicek saat login | Ya | Banyak warga lupa password / tidak tahu username → banyak keluhan sekaligus. ❌ |
| c. **Status dicek saat login** + **pengingat per HP** untuk yang sudah login | Cukup | Warga yang sudah login dan sebenarnya sudah ganti password di HP lain bisa melihat pengingat sekali (bisa ditutup). ✅ |

## 4. Usulan

### A. Pop-up pengingat ganti password (yang diminta)
**SQL 14 (kecil, aman):**
- Kolom `password_changed_at` di `danawarga_private.credentials` (kosong = belum pernah ganti sejak pembaruan keamanan).
- `dw_change_password` mengisi `password_changed_at = now()`.
- `dw_admin_set_password` mengosongkannya lagi (password dari admin sebaiknya diganti sendiri oleh warga).
- `dw_login` (hanya saat password benar) menambah `perlu_ganti_password: true/false` dan alasannya: `default` (`123456`), `lemah` (pendek / hanya angka / sama dengan username), atau `belum_diganti`. Pemeriksaan dilakukan di server; password tidak pernah disimpan.

**Aplikasi:**
- Saat login, status disimpan di sesi HP (hanya true/false + alasan, tanpa password).
- Pop-up **"🔐 Amankan akun Anda"** di `AppLayout`:
  - Tombol **Ganti Password Sekarang** → membuka form ganti password yang sudah ada.
  - Tombol **Nanti** → muncul lagi setelah 3 hari (warga) / **1 hari (admin & bendahara)**.
  - Setelah berhasil ganti password → pop-up hilang permanen.
- Untuk yang **sudah login sebelum pembaruan** (status belum diketahui): pop-up sama, dengan kalimat "Jika password Anda masih 123456 atau sama dengan password lain…", plus tombol **Sudah aman** (tidak ditampilkan lagi di HP itu). Tanpa bertanya ke server, jadi tidak ada yang bocor.
- Admin & bendahara mendapat kalimat yang lebih tegas (akun mereka mengatur uang komunitas).

### B. Pengumuman global superadmin yang benar (sekalian, disarankan)
**SQL 14 (lanjutan):**
- `dw_superadmin_broadcast(token, judul, pesan, tipe, target)` → server memasukkan 1 baris pengumuman ke **setiap komunitas** di tabel `broadcasts` (id berawalan `global_`), target `all` atau `admin_only`. Ditolak tanpa token sah.
- `dw_superadmin_broadcast_list(token)` dan `dw_superadmin_broadcast_delete(token, global_id)` untuk melihat & menarik kembali.
- Hanya menulis ke tabel `broadcasts`. **Tidak menyentuh keuangan / saldo.**

**Aplikasi:** halaman Pengumuman superadmin memakai fungsi di atas, menampilkan riwayat pengumuman global + tombol tarik kembali. Tab "Notifikasi Masuk" disembunyikan dulu.

Pop-up di HP warga memakai mekanisme yang sudah ada, jadi bagian warga tidak perlu diubah.

### Tidak disarankan sekarang
- Memaksa ganti password (tidak bisa ditutup). Untuk 478 akun ini akan terasa seperti aplikasi "rusak". Pengingat yang berulang lebih aman. Bisa dipertimbangkan khusus pengurus setelah beberapa minggu.

## 5. Dampak & risiko

| Hal | Dampak |
|---|---|
| Keuangan / saldo | Tidak disentuh. |
| Login | Tetap sama; hanya ada data tambahan di jawaban `dw_login`. Versi lama aplikasi mengabaikannya. |
| Urutan deploy | SQL 14 dulu, baru aplikasi. Kalau terbalik: pop-up tetap muncul (mode "status belum diketahui"), pengumuman global menampilkan pesan "fungsi server belum dipasang". |
| Pengumuman global salah ketik | Bisa ditarik kembali lewat `dw_superadmin_broadcast_delete`. |

## 6. Keputusan yang dibutuhkan
1. Kerjakan **A (pop-up ganti password)** dan **B (pengumuman global)** sekaligus, atau A dulu?
2. Jeda "Nanti": **3 hari untuk warga, 1 hari untuk pengurus** — oke?
3. Password `123456` sekalian **dilarang** untuk password baru (ganti password / reset admin menolak `123456` dan password yang terlalu lemah)?

---

## 7. Status pengerjaan (22 Nov 2026)

Keputusan: A + B sekaligus, ditambah saklar di panel superadmin ✅. Jeda "Nanti" 3 hari (warga) / 1 hari (pengurus) ✅. Password lemah ditolak untuk password baru ✅.

### Perubahan rancangan B (lebih aman dari usulan awal)
Pengumuman global **tidak** disalin ke tabel `broadcasts` 52 komunitas. Alasannya: event hapus realtime tidak sampai ke HP, dan HP meng-upload ulang daftar pengumuman di cache-nya (`upsert`). Pengumuman yang sudah "ditarik" bisa hidup lagi. Pengumuman global sekarang disimpan di satu tabel privat (`danawarga_private.platform_announcements`) dan dibaca aplikasi lewat `dw_platform_info()` saat dibuka. Menarik kembali langsung berlaku. Status "sudah ditutup" untuk pengumuman global dicatat di HP saja.

### File
| File | Isi |
|---|---|
| `supabase-popup-pengumuman-14-install.sql` | `password_changed_at` (akun yang sudah ganti sebelum file ini otomatis ditandai), penilai password lemah, `dw_login` + status pengingat, `dw_change_password` & `dw_admin_set_password` menolak password lemah, saklar `reminder_enabled`, `dw_platform_info()`, `dw_superadmin_set_password_reminder`, `dw_superadmin_announce`, `dw_superadmin_announcements`, `dw_superadmin_withdraw_announcement`. |
| `src/components/PasswordReminderBanner.jsx` | Pop-up "🔐 Amankan akun Anda". |
| `src/components/layout/AppLayout.jsx` | Ambil `dw_platform_info`, tampilkan pengingat + pengumuman global (di atas pengumuman komunitas). |
| `src/store/authStore.js` | Simpan status keamanan dari login (true/false + alasan), `markPasswordChanged`. |
| `src/pages/superadmin/SuperAdminNotifications.jsx` | Saklar pengingat, kirim pengumuman global (semua / admin saja), riwayat + tarik kembali. Tab "Notifikasi Masuk" (palsu) dihapus. |
| `scripts/test-popup-pengumuman-sql.mjs`, `scripts/test-password-reminder-banner.mjs` | `npm run test:popup-pengumuman`. |

### Verifikasi
- Tes SQL (PGlite, setelah file 12 + 13 + finalize): 41 pemeriksaan lulus.
- Tes logika pop-up: 19 pemeriksaan lulus (saklar, demo, status dari server, status belum diketahui, pengurus, Sudah aman, tunda, setelah ganti password).
- Semua tes lama lulus, lint file baru bersih, build sukses.
- Panel superadmin dicek di `vite preview` dengan server tiruan: saklar, kirim, riwayat, tarik kembali.
- **Belum dites:** pop-up di aplikasi warga dengan akun asli (perlu SQL 14 + deploy).

### Urutan menjalankan
1. Jalankan `supabase-popup-pengumuman-14-install.sql` ("Run without RLS" jika ditanya). Aplikasi live tetap jalan; saklar awalnya **MATI**.
2. Deploy branch ini.
3. Login superadmin → Pengumuman → nyalakan saklar. Coba kirim pengumuman uji "Hanya Admin", lalu tarik kembali.
4. Login sebagai warga uji ber-password 123456 → pop-up harus muncul; ganti password → pop-up hilang.
