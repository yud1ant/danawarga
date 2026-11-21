# Rencana Darurat Keamanan Password DANAWARGA

Tanggal: 7 November 2026
Status: **Fase A SUDAH DIKERJAKAN di branch `fase-a-keamanan-password` (22 Nov 2026). Belum dijalankan di Supabase, belum di-deploy.** Lihat bagian 7.
Terkait: `SECURITY-AUTH-RLS-MIGRATION-PLAN.md` (rencana lengkap, Mei 2026), `ANALISIS-PERFORMA-SINKRON-2026-11-07.md` bagian 6b.

---

## 1. Kondisi saat ini (fakta, dicek 7 Nov 2026)

### Database (hasil query di SQL Editor)
- **Semua tabel public** memakai policy terbuka (`USING (true)`) untuk `anon`/`public`, termasuk `accounts`, `warga`, `memberships`, `super_admin_auth`, keuangan, dan `personal_finance_*`.
- RLS **aktif** di semua tabel, tapi isinya "izinkan semua".
- **Password disimpan sebagai teks biasa:** `accounts.password`, `warga.password`. Default kolomnya `'123456'`.
- `super_admin_auth.password_hash`: bcrypt, tapi tabelnya **bisa dibaca publik**, dan login masih menerima teks biasa.
- **Supabase Auth: 0 user.** Login sepenuhnya buatan sendiri.
- Paket **FREE**: **tidak ada backup otomatis**.

### Kode (hasil pemetaan menyeluruh)
1. **Password dicocokkan di browser.** Aplikasi mengunduh baris akun/warga lengkap dengan password, lalu membandingkannya di HP (`authStore.js:43-44, 273, 332-333`, `RegisterPage.jsx:65`).
2. **Status login hanya `dw_session` di localStorage**: tanpa validasi server dan tanpa kedaluwarsa. Isinya **memuat password teks biasa** (`session.account.password` dan `session.user.password`).
3. **Setiap HP menyimpan password SEMUA warga komunitasnya** di `dw_<tenant>_warga`, termasuk HP warga biasa. `dw_accounts` juga menyimpan password. Logout tidak menghapusnya.
4. **Ganti password dan reset oleh admin tidak memeriksa password lama** (`GantiPasswordForm`, `ProfilPage`, `WargaForm`/`Modal`). Lewat REST, siapa pun bisa `update accounts set password=...` milik orang lain.
5. **`sync.warga` meng-upload ulang `warga.password` seluruh komunitas** setiap kali daftar warga berubah (`supabaseSync.js:264`, `appStore.js:366-371`). HP dengan cache lama akan menulis ulang password lama. Ini harus dihentikan di database, bukan hanya di kode.
6. **`WargaForm` menampilkan password warga dalam input teks biasa** (`WargaForm.jsx:360`), jadi admin bisa melihat password anggotanya.
7. **Backup JSON** (`exportFullData`) berisi password semua warga. File `BACKUP_CLOUD_RT_08_RW_04_BANGKINGAN_*.json` di root project masing-masing berisi 297 password.
8. **Superadmin:** `sa_session` di localStorage bisa dipalsukan, dan hash superadmin diunduh ke browser.
9. Lain-lain:
   - Reset keuangan dijaga password tetap di kode (`SettingsPage.jsx:327`), yang terlihat di file JS publik.
   - Edge function `send-push` mempercayai `tenant_id`/`sender_role` dari request, sehingga siapa pun bisa mengirim push ke komunitas mana pun.
   - Preset upload Cloudinary terbuka (unsigned).

### Dampak
Siapa pun yang membuka website DANAWARGA bisa mengambil anon key dari file JS, lalu **membaca password semua warga di semua komunitas**. Banyak orang memakai password yang sama untuk WhatsApp, email, atau m-banking, jadi kebocorannya bisa berdampak **di luar aplikasi**.

---

## 2. Prioritas

| | Masalah | Ditangani di |
|---|---|---|
| 🔴 1 | Password semua warga terbaca publik (DB, localStorage, backup JSON) | **Fase A** |
| 🔴 2 | Hash superadmin terbaca publik dan fallback teks biasa | **Fase A** |
| 🟠 3 | Ganti/reset password tanpa verifikasi | **Fase A** |
| 🟠 4 | Data semua komunitas bisa dibaca/diubah anon; sesi bisa dipalsukan; peran (memberships) bisa diubah | **Fase B** (Supabase Auth + RLS) |
| 🟡 5 | send-push, Cloudinary, password reset keuangan di kode | Fase B / terpisah |

> **Fase A tidak menutup semua lubang.** Selama Fase B belum selesai, orang yang paham teknis masih bisa membaca dan mengubah data komunitas, serta memalsukan sesi. Fase A fokus pada hal yang **paling merugikan warga secara pribadi**: password mereka.

---

## 3. Fase A: Darurat password (tanpa mengubah cara login warga)

**Tujuan:** password tidak pernah lagi tersimpan sebagai teks biasa dan tidak pernah lagi sampai ke browser.
**Untuk warga:** tetap login dengan username + password yang sama. Tidak perlu email, tidak ada verifikasi, dan tidak perlu ganti password saat migrasi.
**Tanpa Edge Function:** cukup SQL (dijalankan di SQL Editor) + perubahan kode frontend.

### A0. Persiapan (wajib sebelum apa pun)
> ✅ **Backup penuh sudah dibuat 7 Nov 2026 23:36** dengan `pg_dump` 18.6 (Session pooler): `Documents\backup-danawarga-2026-11-07.sql`, 8,0 MB, 53 tabel public berisi data (termasuk `accounts`, `warga`, `memberships`, `transaksi`, `funds`, `loans`, `payments`, `settings`). File berisi password teks biasa, jadi simpan aman. Untuk restore, pakai `psql` versi 18 (file memakai perintah `\restrict` khas pg_dump 18).

1. **Backup** (karena paket FREE tidak punya backup otomatis):
   - Export CSV dari Table Editor: `accounts`, `warga`, `memberships`, `super_admin_auth`. Simpan di tempat aman; **file ini berisi password teks biasa**.
   - Kalau bisa, juga `pg_dump` penuh.
   - SQL A1 juga menyalin tabel akun ke schema privat `danawarga_private` (tidak bisa diakses lewat API).
2. Tentukan **akun uji**, misalnya akun demo atau komunitas uji, untuk dites lebih dulu.

### A1. SQL: penyimpanan hash & fungsi login di server
Semua objek baru ditaruh di schema `danawarga_private`, yang sudah ada dan sudah di-`REVOKE` dari `anon`/`authenticated`, sehingga tidak bisa diakses lewat REST.

1. `create extension if not exists pgcrypto;`
2. Salinan backup: `danawarga_private.backup_accounts_20261107`, `backup_warga_password_20261107` (hanya `id`, `tenant_id`, `hp`, `password`).
3. Tabel kredensial privat: `danawarga_private.credentials`:
   - `account_id` (PK, ke `accounts.id`), `username` (unik, sudah dinormalisasi), `password_hash` (bcrypt via `crypt(..., gen_salt('bf', 10))`), `updated_at`,
   - `failed_attempts`, `locked_until` untuk **batas percobaan login** (mis. 5 kali salah → kunci 10 menit).
4. **Migrasi:** isi `credentials` dari `accounts.password`. Warga yang punya password tapi belum punya baris `accounts` dibuatkan akun lebih dulu (seperti backfill `03a` yang pernah ada). Hash dihitung **di server**, sehingga password tidak pernah keluar dari database.
5. Fungsi `SECURITY DEFINER` (bisa dipanggil `anon`, tapi isinya tertutup):
   - `dw_login(p_username, p_password)`: cek hash dan batas percobaan. Mengembalikan akun, memberships, dan baris warga **tanpa kolom password**. Pesan gagal dibuat sama untuk "username tidak ada" dan "password salah".
   - `dw_change_password(p_username, p_old_password, p_new_password)`: **wajib password lama**.
   - `dw_register_account(p_username, p_password, ...)`: membuat akun dan kredensial **hanya jika username belum dipakai**. Ini menggantikan `accountsDb.upsert` yang bisa menimpa akun orang lain.
   - `dw_admin_set_member_password(p_admin_username, p_admin_password, p_tenant_id, p_target_account_id, p_new_password)`: admin **memasukkan password-nya sendiri** sebagai konfirmasi, lalu server memeriksa bahwa dia memang admin di komunitas itu. (Belum ada sesi server di Fase A; ini cara paling sederhana yang aman.)
   - `dw_superadmin_login(p_username, p_password)`: verifikasi bcrypt di server, **tanpa fallback teks biasa**.
6. **Superadmin:** hapus policy `"Allow read for login"` di `super_admin_auth`, sehingga hash tidak bisa dibaca lagi.

### A2. Kode frontend
| Area | Perubahan |
|---|---|
| Login (`authStore.js`) | Pakai `dw_login`. Hapus pencocokan password di browser, termasuk jalur "legacy" dari cache localStorage. Session **tidak** berisi password. |
| Logout | Hapus juga `dw_accounts` dan cache warga yang berisi data akun. |
| Pembersihan sekali jalan | Saat aplikasi dibuka: hapus field `password`/`pin` dari `dw_session`, `dw_accounts`, `dw_<tenant>_warga` di HP yang sudah terlanjur menyimpannya. |
| Daftar komunitas (`RegisterPage`) | Pakai `dw_register_account`. Tidak lagi membaca password dari session/cache. |
| Gabung undangan (`JoinPage`) | Pakai `dw_register_account`. Tidak lagi memuat seluruh `warga select('*')` untuk tamu yang belum login. |
| Ganti password (`GantiPasswordForm`, `ProfilPage`) | Pakai `dw_change_password` (tambah kolom "password lama"). |
| Admin tambah/edit warga (`WargaForm`, `Modal`) | Password **tidak lagi ditampilkan**. Ada tombol "Atur ulang password" → `dw_admin_set_member_password`. Warga baru dibuat dengan password yang diisi admin (tanpa default `'123456'` diam-diam). |
| `registerFamilyMember`, import CSV warga | Akun dibuat lewat RPC. Kolom `password_default` di template CSV di-hash di server. |
| `sync.warga` (`supabaseSync.js`) | Hapus `password` dari `WARGA_COLS`. Log error tidak lagi mencetak isi baris. |
| Backup (`exportFullData`/`importFullData`) | Tanpa password. |
| Superadmin (`SuperAdminLogin`) | Pakai `dw_superadmin_login`. Hapus `bcryptjs` dari browser. |
| Kode mati | Hapus `appStore.joinCommunity`, `registerAndJoin`, `supabase.js` `auth.*`/`migrate.*`, dan `SettingsPage` `dw_admin_pass`. |

### A3. SQL penutup (setelah kode baru ter-deploy dan login terbukti jalan)
1. `update accounts set password = null; update warga set password = null;`
2. Hapus default `'123456'` di kedua kolom.
3. **Trigger penjaga:** `BEFORE INSERT OR UPDATE` di `accounts` dan `warga` yang selalu mengosongkan `password`. Ini mencegah HP dengan cache lama (versi aplikasi lama) menulis ulang password teks biasa lewat `sync.warga`.
4. Kolom **tidak di-drop dulu**, supaya kode lama tidak error karena `select('*')`. Kolom di-drop nanti di Fase B, sesuai catatan di rencana keamanan Mei.

### A4. Setelah Fase A
- Minta **admin, bendahara, dan superadmin ganti password**, karena password lama sudah sempat terbuka. Warga biasa dianjurkan ikut.
- **Hapus file backup JSON lama** yang berisi password (`BACKUP_CLOUD_*.json` di root project), dan salinan CSV dari A0 setelah semuanya terbukti aman.
- Hapus tabel backup di `danawarga_private` setelah 1–2 minggu aman.

### Dampak ke pengguna
- **Warga:** login sama seperti biasa. Pengguna yang masih membuka versi lama perlu **muat ulang** aplikasi sekali setelah A3 (versi lama mencocokkan password di HP, sedangkan password di tabel sudah kosong).
- **Admin:** tidak bisa lagi *melihat* password anggota, hanya bisa **mengatur ulang**. Perlu dijelaskan ke admin.
- **Ganti password:** sekarang wajib mengisi password lama.

### Risiko & mitigasi
| Risiko | Mitigasi |
|---|---|
| Migrasi hash salah, warga tidak bisa login | Backup A0, uji di akun uji dulu, A3 (pengosongan) baru dijalankan setelah login via RPC terbukti jalan |
| Username ganda/beda format (`hp` vs `username`) | Normalisasi sama dengan `normalizeUsername` yang sudah ada; laporan duplikat sebelum migrasi |
| Versi lama di HP menulis ulang password | Trigger penjaga A3.3 |
| Brute force lewat `dw_login` | `failed_attempts` + `locked_until` |
| Kode lain ternyata masih butuh password | Pemetaan lengkap sudah dilakukan (lihat bagian 1); tes alur: login, daftar, gabung, ganti password, admin tambah/edit warga, keluarga, import CSV, backup |

### Rencana tes Fase A
1. Akun uji: login benar, password salah, 5× salah (terkunci), username tidak ada.
2. Daftar komunitas baru, gabung lewat undangan, tambah anggota keluarga.
3. Ganti password (dengan password lama benar dan salah).
4. Admin: tambah warga, edit warga, atur ulang password warga.
5. Superadmin login.
6. Cek **Network** dan **localStorage**: tidak ada lagi field `password` di response maupun di localStorage.
7. Cek tabel: `accounts.password` dan `warga.password` kosong; menulis password lewat REST tidak tersimpan (trigger).
8. Tes keuangan yang ada (`test:financial-*`) tetap lulus. Fase A tidak menyentuh keuangan.

### Perkiraan cakupan
- SQL: 1 file install (A1) + 1 file penutup (A3) + 1 file verifikasi (read-only).
- Kode: ±15 file (`authStore`, `accountMembership`, `supabase.js`, `supabaseSync.js`, `RegisterPage`, `JoinPage`, `LoginPage`, `GantiPasswordForm`, `ProfilPage`, `WargaForm`, `Modal`, `appStore` (keluarga, import CSV, backup, kode mati), `SuperAdminLogin`, `HubPage`, `SettingsPage`).

---

## 4. Fase B: Supabase Auth + RLS (setelah Fase A stabil)
Mengikuti `SECURITY-AUTH-RLS-MIGRATION-PLAN.md`, digabung dengan Tahap 4 performa:
- Login lewat Supabase Auth dengan email internal (`<username>@akun.danawarga.local`). Warga tetap melihat username + password, tanpa konfirmasi email.
- Hash bcrypt dari Fase A **kemungkinan** bisa dipindah ke Supabase Auth tanpa warga ganti password (Admin API mendukung impor hash bcrypt; dipastikan saat Fase B).
- Database tahu siapa yang login, sehingga RLS per komunitas dan peran bisa diterapkan dan sesi tidak bisa dipalsukan lagi.
- Server menghitung ringkasan, warga hanya menerima data miliknya (performa + privasi).
- Perbaiki `send-push`, preset Cloudinary, dan password reset keuangan di kode.
- Drop kolom `password` lama.

---

## 5. Keputusan yang dibutuhkan
1. Setuju pendekatan **Fase A dulu (RPC + hash), lalu Fase B (Supabase Auth + RLS)**?
2. Admin mengatur ulang password anggota dengan **memasukkan password admin sendiri** sebagai konfirmasi: oke?
3. Akun/komunitas mana yang dipakai untuk **uji coba**?
4. Kapan waktu yang aman untuk menjalankan A3 (pengosongan password)? Sebaiknya saat sepi, dengan pemberitahuan ke admin.

---

## 7. Status pengerjaan Fase A (22 Nov 2026)

Keputusan: Fase A dulu (no. 1 ✅). Admin mengatur ulang password anggota dengan memasukkan password admin sendiri (no. 2 ✅). Akun uji (no. 3) dan waktu finalize (no. 4) ditentukan saat uji coba.

### Perbedaan dari rencana awal (lebih sedikit perubahan kode, lebih aman)
- **Trigger penangkap password** di `accounts` dan `warga`: setiap password teks biasa yang masuk (daftar, tambah warga, import CSV, keluarga) otomatis dibuatkan hash **hanya jika username itu belum punya hash**. Hash yang sudah ada tidak pernah ditimpa, jadi HP dengan cache lama tidak bisa mengembalikan password lama, dan `upsert` tidak bisa mengambil alih akun. Karena itu `dw_register_account` tidak diperlukan; alur daftar/gabung/import tetap seperti sekarang.
- Kredensial disimpan per **username** (`danawarga_private.credentials`), termasuk 4 warga lama yang belum punya baris `accounts`. Tidak ada baris `accounts` baru yang dibuat.
- Batas percobaan di tabel terpisah `danawarga_private.login_attempts` (warga & superadmin).
- Hash migrasi memakai cost 8 (cepat untuk ±520 akun), naik otomatis ke cost 10 saat pemiliknya login.
- Masa transisi (sebelum finalize): kalau HP versi lama mengganti password lewat kolom `accounts.password`, hash ikut diperbarui. Setelah finalize, kolom itu diabaikan dan selalu dikosongkan.
- Kalau aplikasi baru ter-deploy **sebelum** SQL dipasang, login warga otomatis memakai cara lama (tidak putus). Login superadmin, ganti password, dan reset admin butuh SQL sudah terpasang.

### Temuan saat mengerjakan
- **478 dari 514 akun masih memakai password `123456`** (dari backup 22 Nov). Hash tidak melindungi password yang mudah ditebak; siapa pun yang tahu username warga bisa login. Perlu langkah terpisah (mis. ajakan/kewajiban ganti password, atau larangan `123456`).
- Password superadmin ternyata **teks biasa** di kolom `password_hash` (bukan bcrypt). Sekarang di-hash oleh SQL install; passwordnya tetap sama.

### File
| File | Isi |
|---|---|
| `supabase-password-security-12-install.sql` | A1: backup privat, tabel hash, migrasi, trigger, fungsi `dw_login`, `dw_change_password`, `dw_admin_set_password`, `dw_superadmin_login`, tutup akses baca `super_admin_auth`. Idempoten, dibatalkan otomatis jika ada akun tanpa hash. |
| `supabase-password-security-12-finalize.sql` | A3: kosongkan `accounts.password` & `warga.password`, nyalakan saklar pengosongan, hapus default `123456`. `updated_at` tidak berubah. |
| `supabase-password-security-12-rollback.sql` | Darurat: kembalikan password teks biasa dari backup A1. |
| `supabase-password-security-12-check.sql` | Cek status (read-only, tanpa menampilkan password/hash). |
| `src/lib/passwordAuth.js` | Pemanggil fungsi server + pembersih password di HP. |
| `scripts/test-password-security-sql.mjs`, `scripts/test-password-scrub.mjs` | Tes (`npm run test:password-security`). |

Kode yang diubah: `authStore` (login lewat server, sesi tanpa password), `accountMembership` (cache tanpa password), `main.jsx` (bersihkan password lama di HP setiap aplikasi dibuka), `GantiPasswordForm` + `Modal` + `ProfilPage` (wajib password lama), `WargaForm` + `Modal` (password warga tidak ditampilkan; atur ulang dengan konfirmasi password admin), `SuperAdminLogin` (lewat server, tanpa `bcryptjs` di browser), `RegisterPage` (cek password lewat server), `appStore.exportFullData` (backup tanpa password).

### Verifikasi
- Tes SQL di PostgreSQL lokal (PGlite): 55 pemeriksaan lulus, termasuk login, kunci 5x salah, ganti/reset password, trigger transisi & finalize, akses publik ditolak, install ulang tidak mengubah hash, rollback.
- 11 tes keuangan lama tetap lulus. Lint file yang diubah bersih. Build sukses.
- Di `vite preview`: pembersihan password di HP berjalan; login dengan SQL belum terpasang kembali ke cara lama tanpa error; halaman login superadmin tampil normal.
- **Belum dites:** login sungguhan dengan akun asli (perlu SQL dipasang di Supabase).

### Urutan menjalankan
1. Backup (`pg_dump`) — sudah ada `backup-danawarga-2026-11-22.sql`.
2. Jalankan `supabase-password-security-12-install.sql` di SQL Editor, lalu `...-12-check.sql` (harus `akun_tanpa_hash = 0`, `superadmin_belum_hash = 0`).
3. Deploy aplikasi dari branch ini (setelah Gelombang 1 terbukti aman).
4. Uji: login warga/admin/superadmin, ganti password, admin atur ulang password, 5x salah → terkunci.
5. Beri tahu admin: password warga tidak bisa dilihat lagi, hanya diatur ulang.
6. Saat sepi: jalankan `...-12-finalize.sql`, lalu `...-12-check.sql` (`akun_masih_teks_biasa = 0`). Warga yang masih memakai versi lama perlu memperbarui aplikasi sekali.
7. A4: minta admin/bendahara/superadmin ganti password; hapus file `BACKUP_CLOUD_*.json` lama; hapus tabel backup `*_a1` di `danawarga_private` setelah 1–2 minggu aman.
