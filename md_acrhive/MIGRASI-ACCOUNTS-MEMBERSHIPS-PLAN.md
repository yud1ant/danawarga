# Rencana Migrasi Accounts dan Memberships DanaWarga

Dokumen ini adalah rencana eksekusi migrasi DanaWarga dari model lama, yaitu akun login melekat di data `warga`, menuju model baru:

- `accounts` sebagai identitas login global
- `memberships` sebagai hubungan akun dengan komunitas
- `warga` tetap sebagai profil anggota per komunitas

Tujuan utama migrasi ini adalah menjaga flow aplikasi tetap terasa sama bagi user, tetapi membuat dapur identitas dan multi-komunitas lebih rapi sejak awal.

## Status Migrasi Saat Ini

- Schema `accounts` dan `memberships` sudah disiapkan lewat SQL migrasi.
- Backfill data lama sudah dijalankan.
- Login sudah `account-first`: validasi utama memakai `accounts.username` dan `accounts.password`.
- Jalur `warga` lama masih ada sebagai fallback darurat selama masa uji, bukan sumber login utama.
- Hub, register komunitas, join via undangan, approval member, ganti password, dan edit username sudah diarahkan ke model account/membership.
- Join pakai kode tenant dari Hub sudah dihilangkan.

## Prinsip Migrasi

1. Flow user sebisa mungkin tetap sama:
   - login dengan username dan password
   - masuk Hub
   - pilih komunitas
   - masuk ke `/home`
   - memakai menu komunitas seperti biasa
2. Modul bisnis tidak dibongkar besar:
   - transaksi
   - iuran
   - simpan pinjam
   - arisan
   - kas
   - inventaris
   - galeri
   - laporan
3. `warga` tidak dihapus.
4. `warga` tetap menjadi profil anggota komunitas dan tetap dipakai oleh modul bisnis.
5. Login dan password pindah ke `accounts` sebagai sumber utama.
6. Role aktif dan status keanggotaan pindah ke `memberships`, dengan kompatibilitas ke `warga.roles`, `warga.status`, dan `warga.aktif` selama transisi.
7. `tenant_id` tetap menjadi pembatas data komunitas.
8. Perubahan dilakukan bertahap dan bisa diuji per langkah.

## Model Data Target

### accounts

```sql
accounts
- id
- username
- password
- nama
- no_hp
- created_at
- updated_at
```

Catatan:

- `username` unik global.
- `password` bersifat global.
- Untuk tahap awal, password masih mengikuti pola existing aplikasi.
- Setelah stabil, password sebaiknya di-hash.

### memberships

```sql
memberships
- id
- account_id
- tenant_id
- warga_id
- roles
- status
- aktif
- invited_by_account_id
- invited_by_warga_id
- joined_at
- created_at
- updated_at
```

Catatan:

- Satu `account_id` bisa memiliki banyak membership.
- Satu membership mewakili satu akun di satu komunitas.
- `warga_id` menghubungkan membership ke profil komunitas existing.
- `roles`, `status`, dan `aktif` adalah scope komunitas, bukan scope akun global.

### warga

`warga` tetap dipakai, tetapi ditambah kolom:

```sql
warga
- account_id
```

Catatan:

- Kolom `password` di `warga` dipertahankan sementara untuk kompatibilitas.
- Setelah migrasi stabil, kode login tidak lagi membaca password dari `warga`.
- Modul bisnis tetap memakai `warga.id`.

### komunitas

`komunitas` ditambah kolom:

```sql
komunitas
- created_by_account_id
```

## Dampak Area Kode

Area yang wajib disentuh:

1. Supabase schema dan migration SQL
2. localStorage helper untuk `accounts` dan `memberships`
3. `authStore.js`
4. `appStore.js`
5. `LoginPage.jsx`
6. `HubPage.jsx`
7. `RegisterPage.jsx`
8. `JoinPage.jsx`
9. approval pending member di `WargaPage.jsx`
10. ganti password di `Modal.jsx` / `GantiPasswordForm`
11. profil di `ProfilPage.jsx`
12. sync layer Supabase

Area yang tidak perlu dibongkar besar:

1. transaksi
2. iuran
3. simpan pinjam
4. arisan
5. kas
6. laporan
7. inventaris
8. galeri
9. kearsipan

## Tahap 0 - Audit dan Backup

Tujuan:

Memastikan kondisi awal jelas sebelum migrasi.

Langkah:

1. Catat file utama yang akan terdampak.
2. Catat tabel Supabase existing.
3. Catat key localStorage existing:
   - `dw_session`
   - `dw_communities`
   - `dw_active_comm_id`
   - `dw_<tenant_id>_warga`
   - `dw_<tenant_id>_settings`
4. Backup database Supabase jika sudah ada data penting.
5. Backup localStorage sample untuk testing.

Kriteria selesai:

- Ada daftar file terdampak.
- Ada SQL migration draft.
- Ada skenario testing manual.

## Tahap 1 - Tambah Schema Baru

Tujuan:

Menambahkan struktur baru tanpa mematikan struktur lama.

Langkah SQL:

1. Buat tabel `accounts`.
2. Buat tabel `memberships`.
3. Tambah kolom `account_id` ke `warga`.
4. Tambah kolom `created_by_account_id` ke `komunitas`.
5. Tambah index:
   - `accounts.username`
   - `memberships.account_id`
   - `memberships.tenant_id`
   - `memberships.warga_id`
   - unique `(account_id, tenant_id)`
6. Jangan drop kolom `password` dari `warga`.
7. Jangan ubah FK bisnis yang masih mengarah ke `warga.id`.

Kriteria selesai:

- Aplikasi lama masih jalan.
- Register lama masih bisa membuat komunitas.
- Login lama belum wajib berubah di tahap ini.

## Tahap 2 - Backfill Data Lama

Tujuan:

Mengubah data existing menjadi punya account dan membership.

Langkah:

1. Scan semua row `warga`.
2. Normalisasi username dari `warga.hp`.
3. Untuk setiap username unik:
   - buat satu row `accounts`
   - isi `username` dari `warga.hp`
   - isi `password` dari password row pertama
   - isi `nama` dari nama row pertama
   - isi `no_hp` dari `warga.hp2` jika ada
4. Untuk setiap row `warga`:
   - isi `warga.account_id`
   - buat row `memberships`
   - isi `tenant_id` dari `warga.tenant_id`
   - isi `warga_id` dari `warga.id`
   - isi `roles` dari `warga.roles`
   - isi `status` dari `warga.status`
   - isi `aktif` dari `warga.aktif`
5. Jika ada username sama dengan password berbeda:
   - tandai sebagai konflik
   - jangan otomatis merge tanpa keputusan admin

Kriteria selesai:

- Semua `warga` yang punya username memiliki `account_id`.
- Semua `warga` utama punya `membership`.
- Tidak ada duplikasi membership `(account_id, tenant_id)`.

## Tahap 3 - LocalStorage Compatibility Layer

Tujuan:

Menyiapkan dapur local-first agar bisa membaca `accounts` dan `memberships`.

Key baru:

```text
dw_accounts
dw_memberships
dw_session
```

Langkah:

1. Tambahkan helper untuk membaca/menulis `dw_accounts`.
2. Tambahkan helper untuk membaca/menulis `dw_memberships`.
3. Buat fungsi pencarian account by username.
4. Buat fungsi pencarian memberships by account id.
5. Buat fungsi resolve active profile:
   - input: `account_id`, `tenant_id`
   - output: `account`, `membership`, `warga`
6. Jangan hapus key lama.
7. Saat data baru belum ada, fallback boleh membaca `warga` untuk migrasi lokal.

Kriteria selesai:

- Data local lama masih bisa dibaca.
- Data baru bisa disimpan tanpa mengganggu tenant isolation.

## Tahap 4 - Ubah Login

Tujuan:

Login membaca `accounts`, lalu mengambil semua membership user.

Flow baru:

1. User isi username dan password.
2. Sistem cari `accounts.username`.
3. Sistem cocokkan password.
4. Sistem ambil semua `memberships` milik account tersebut.
5. Sistem filter membership:
   - `aktif !== false`
   - `status === 'approved'`
6. Sistem load info komunitas untuk setiap membership.
7. Sistem cache daftar komunitas ke `dw_communities`.
8. Sistem simpan session global:

```js
{
  account,
  user,
  tenant_id,
  membership_id,
  roles,
  isLoggedIn: true
}
```

Catatan:

- `user` tetap disediakan untuk kompatibilitas UI lama.
- `user` saat aktif komunitas berisi gabungan account, membership, dan warga aktif.
- Jika user punya lebih dari satu komunitas, masuk Hub.
- Jika user hanya punya satu komunitas, tetap boleh masuk Hub agar pola konsisten.

Kriteria selesai:

- Login user existing tetap berhasil.
- Username global bisa punya banyak komunitas.
- Password tidak lagi dibaca dari `warga` sebagai sumber utama.
- `.maybeSingle()` pada query `warga.hp` tidak lagi dipakai untuk login utama.

## Tahap 5 - Ubah Hub

Tujuan:

Hub menampilkan komunitas berdasarkan `memberships`, bukan scan `dw_<tenant_id>_warga`.

Flow baru:

1. Ambil `account_id` dari session.
2. Ambil memberships milik account.
3. Filter membership approved dan aktif.
4. Ambil data komunitas dari `komunitas` / `dw_communities`.
5. Tampilkan role dari membership.
6. Saat user memilih komunitas, panggil switch context.

Kriteria selesai:

- Hub menampilkan semua komunitas milik account.
- Role per komunitas tampil benar.
- Pending membership tidak tampil sebagai komunitas aktif.

## Tahap 6 - Ubah Switch Komunitas

Tujuan:

Saat memilih komunitas, session harus memakai membership dan profil warga di tenant tersebut.

Flow baru:

1. Set `activeCommunityId`.
2. Cari membership berdasarkan `account_id` dan `tenant_id`.
3. Cari row `warga` dari `membership.warga_id`.
4. Update `dw_session`:

```js
{
  account,
  user: {
    ...account,
    ...warga,
    account_id,
    membership_id,
    tenant_id,
    roles
  },
  tenant_id,
  membership_id,
  roles,
  isLoggedIn: true
}
```

5. Load data tenant seperti sekarang.
6. Masuk ke `/home`.

Kriteria selesai:

- User yang sama bisa admin di komunitas A dan warga di komunitas B.
- Menu yang tampil mengikuti role komunitas aktif.
- Modul lama tetap membaca `user.id` sebagai `warga.id` bila diperlukan.

## Tahap 7 - Ubah Register Komunitas

Tujuan:

Register komunitas membuat data baru sesuai model `account + membership + warga`.

Flow user belum login:

1. Isi data komunitas.
2. Isi akun admin.
3. Buat `account`.
4. Buat `komunitas`.
5. Buat `warga` admin di tenant baru.
6. Buat `membership` admin.
7. Login otomatis.
8. Masuk Hub atau `/home`.

Flow user sudah login:

1. Klik `Buat Komunitas Baru` dari Hub.
2. Isi data komunitas.
3. Tidak perlu input username/password.
4. Pakai `account_id` dari session.
5. Buat `komunitas`.
6. Buat `warga` admin di tenant baru.
7. Buat `membership` admin.
8. Komunitas muncul di Hub.

Kriteria selesai:

- User logout tetap bisa daftar komunitas baru.
- User login bisa membuat komunitas baru dengan akun yang sama.
- Username tidak divalidasi sebagai duplikat saat user login membuat komunitas baru.

## Tahap 8 - Ubah Undangan dan Join

Tujuan:

Undangan menambah membership pending, bukan membuat akun duplikat sembarangan.

Flow user belum login:

1. Buka link undangan.
2. Isi nama, username, no HP, password.
3. Jika username belum ada:
   - buat `account`
4. Jika username sudah ada:
   - validasi password account existing
5. Buat `warga` pending di tenant tujuan.
6. Buat `membership` pending.
7. Admin menyetujui atau menolak.

Flow user sudah login:

1. Buka link undangan.
2. Jangan minta username/password lagi.
3. Tampilkan konfirmasi bergabung dengan akun ini.
4. Buat `warga` pending di tenant tujuan.
5. Buat `membership` pending.
6. Admin menyetujui atau menolak.

Catatan keamanan:

- Hindari gabung bebas hanya memakai kode tenant.
- Kode tenant boleh ditampilkan sebagai identitas komunitas, bukan akses masuk.
- Idealnya undangan memakai token khusus dengan referrer.

Kriteria selesai:

- User belum login bisa ajukan gabung.
- User sudah login bisa ajukan gabung dengan akun yang sama.
- Pending member tidak bisa masuk sebelum approve.

## Tahap 9 - Ubah Approval Member

Tujuan:

Approval menyentuh `warga` dan `memberships`.

Saat approve:

1. Set `warga.status = 'approved'`.
2. Set `warga.aktif = true`.
3. Set `membership.status = 'approved'`.
4. Set `membership.aktif = true`.

Saat reject:

1. Set `warga.status = 'ditolak'`.
2. Set `warga.aktif = false`.
3. Set `membership.status = 'rejected'`.
4. Set `membership.aktif = false`.

Kriteria selesai:

- Approved member muncul di Hub setelah login ulang atau refresh membership.
- Rejected member tidak muncul di Hub.

## Tahap 10 - Ubah Profil dan Password

Tujuan:

Memisahkan data akun global dan profil komunitas tanpa mengubah pengalaman user secara besar.

Password:

1. Ganti password update ke `accounts`.
2. Session ikut diperbarui.
3. Untuk kompatibilitas sementara, boleh mirror password ke row `warga` milik account tersebut.
4. Setelah stabil, mirror ke `warga.password` bisa dihentikan.

Username:

1. Username adalah data global di `accounts`.
2. Jika username bisa diedit, validasinya unik global.
3. Untuk kompatibilitas, perubahan username sementara boleh di-mirror ke `warga.hp` semua membership account tersebut.

Profil komunitas:

1. Nama tampilan, alamat, foto komunitas, dawis, custom fields tetap di `warga`.
2. Perubahan profil hanya berlaku untuk komunitas aktif, kecuali field yang disepakati global.

Kriteria selesai:

- Password baru berlaku di semua komunitas.
- Role dan alamat tetap berbeda per komunitas.
- UI profil masih sederhana.

## Tahap 11 - Supabase Sync Layer

Tujuan:

Sync cloud mendukung tabel baru.

Langkah:

1. Tambahkan fungsi sync `accounts`.
2. Tambahkan fungsi sync `memberships`.
3. Tambahkan load membership by account.
4. Tambahkan load account by username.
5. Update register, join, approval, profile, password agar sync ke tabel baru.
6. Pastikan `loadFromSupabase(tenant_id)` tetap memuat data bisnis tenant seperti sekarang.

Kriteria selesai:

- Cross-device login membaca `accounts`.
- Hub cross-device membaca `memberships`.
- Data bisnis tenant tetap load seperti sebelumnya.

## Tahap 12 - Cleanup Setelah Stabil

Tujuan:

Membersihkan kompatibilitas lama setelah model baru terbukti aman.

Yang boleh dilakukan setelah stabil:

1. Stop membaca password dari `warga`.
2. Stop validasi username global dengan scan semua `warga`.
3. Gunakan `accounts.username` sebagai sumber utama.
4. Gunakan `memberships.roles` sebagai sumber role utama.
5. Pertimbangkan hapus atau abaikan `warga.password`.
6. Hash password di `accounts`.
7. Buat RLS yang lebih benar berdasarkan account-membership.

Kriteria selesai:

- Tidak ada login path lama yang bergantung ke `warga.password`.
- Role aktif konsisten dari membership.
- Data tenant tetap terisolasi.

## Urutan Eksekusi yang Disarankan

1. Tulis SQL migration.
2. Tambah helper local `accounts` dan `memberships`.
3. Buat backfill localStorage untuk data browser existing.
4. Buat backfill Supabase untuk data cloud existing.
5. Ubah login ke account-first.
6. Ubah Hub ke membership-first.
7. Ubah switch komunitas agar update session aktif.
8. Ubah register komunitas.
9. Aktifkan tombol `Buat Komunitas Baru` dari Hub.
10. Ubah JoinPage untuk user belum login dan sudah login.
11. Ubah approval pending member.
12. Ubah ganti password dan profil.
13. Test manual semua flow utama.
14. Baru cleanup logic lama.

## Skenario Test Manual

### Test 1 - Login Satu Komunitas

1. Buat komunitas baru.
2. Login sebagai admin.
3. Pastikan masuk Hub.
4. Pilih komunitas.
5. Pastikan `/home` terbuka.
6. Pastikan role admin terbaca.

### Test 2 - Satu Akun Banyak Komunitas

1. Login sebagai user A.
2. Buat komunitas baru dari Hub.
3. Pastikan komunitas baru muncul di Hub.
4. Pastikan user A menjadi admin di komunitas baru.
5. Pastikan user A tetap memiliki role lama di komunitas sebelumnya.

### Test 3 - Role Berbeda Per Komunitas

1. User A menjadi warga di komunitas 1.
2. User A menjadi admin di komunitas 2.
3. Pilih komunitas 1.
4. Pastikan menu admin tidak muncul.
5. Pilih komunitas 2.
6. Pastikan menu admin muncul.

### Test 4 - Undangan User Belum Login

1. Admin buat link undangan.
2. User baru buka link.
3. User daftar.
4. Status masuk pending.
5. Admin approve.
6. User login.
7. Komunitas muncul di Hub.

### Test 5 - Undangan User Sudah Login

1. User login di komunitas A.
2. User buka link undangan komunitas B.
3. User klik ajukan bergabung dengan akun ini.
4. Status masuk pending.
5. Admin komunitas B approve.
6. Komunitas B muncul di Hub.

### Test 6 - Password Global

1. User punya dua komunitas.
2. Ganti password dari komunitas A.
3. Logout.
4. Login dengan password baru.
5. Pastikan komunitas A dan B tetap muncul.
6. Login dengan password lama harus gagal.

## Risiko dan Mitigasi

### Risiko 1 - Session lama bentrok dengan session baru

Mitigasi:

- Buat session tetap punya `user`, `tenant_id`, dan `roles`.
- Tambahkan `account` dan `membership_id` tanpa menghapus field lama dulu.

### Risiko 2 - Modul bisnis butuh `user.id` sebagai `warga.id`

Mitigasi:

- Saat switch komunitas, `session.user.id` tetap diisi dari `warga.id`.
- `account_id` disimpan sebagai field tambahan.

### Risiko 3 - Password berbeda untuk username sama di data lama

Mitigasi:

- Backfill mendeteksi konflik.
- Konflik ditandai untuk diperbaiki manual.

### Risiko 4 - Hub tidak muncul karena membership belum tersync

Mitigasi:

- Setelah login, load membership dari Supabase.
- Cache hasilnya ke localStorage.
- Sediakan fallback sementara dari `warga.account_id`.

### Risiko 5 - Join pakai kode tenant terlalu bebas

Mitigasi:

- Pindahkan flow gabung utama ke link invite.
- Kode tenant tidak otomatis approve.
- Semua join lintas komunitas masuk pending.

## Keputusan Penting

1. Migrasi dilakukan langsung ke `accounts + memberships`.
2. `warga` tetap dipertahankan sebagai profil komunitas.
3. Password global ada di `accounts`.
4. Role komunitas ada di `memberships`, dengan mirror sementara ke `warga.roles`.
5. Session aktif tetap menyediakan bentuk lama agar UI tidak pecah.
6. Cleanup dilakukan setelah semua flow utama stabil.
