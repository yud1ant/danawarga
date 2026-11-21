# Rencana Migrasi Keamanan Auth dan RLS DanaWarga

Dokumen ini menjadi rencana kerja untuk mengubah DanaWarga dari mode MVP yang
terbuka melalui key publik menjadi aplikasi multi-komunitas yang benar-benar
memisahkan data tiap komunitas, tanpa mengubah pengalaman utama pengguna.

Fokus utama:

- Aplikasi tetap mudah dipakai oleh warga biasa.
- Tampilan login tetap `Username` dan `Password`.
- Warga tidak diwajibkan membuka email konfirmasi.
- Sinkronisasi, realtime, push notification, arsip, dan Cloudinary tetap dapat
  berjalan.
- Data Komunitas A tidak dapat dibaca anggota Komunitas B.
- Migrasi tidak dilakukan dengan menutup semua policy sekaligus.

## Status Temuan Audit

Audit dilakukan pada 23 Mei 2026 menggunakan pembacaan read-only.

### Kondisi kode saat ini

1. Frontend memakai `VITE_SUPABASE_ANON_KEY` melalui `createClient`.
2. Login utama mengambil row `accounts` dari Supabase lalu membandingkan
   `account.password` di browser.
3. Fallback login lama masih membaca row `warga` termasuk password.
4. Data komunitas dimuat langsung dari browser berdasarkan `tenant_id`.
5. Sinkronisasi menulis langsung ke tabel bisnis dari browser.

Referensi kode utama:

- `src/lib/supabase.js`
- `src/store/authStore.js`
- `src/lib/supabaseSync.js`
- `src/lib/accountMembership.js`

### Kondisi database saat ini

SQL proyek menggunakan policy MVP berbentuk:

```sql
CREATE POLICY "Allow all for anon"
ON <table>
FOR ALL
USING (true)
WITH CHECK (true);
```

Policy seperti ini ditemukan pada tabel inti dan tabel fitur tambahan, antara
lain:

- `komunitas`
- `accounts`
- `memberships`
- `warga`
- `settings`
- `funds`
- `transaksi`
- `loans`
- `payments`
- `withdrawals`
- `broadcasts`
- `community_archives`
- `push_subscriptions`
- `notification_broadcasts`
- tabel Sinoman

Uji live dengan key publik, tanpa login aplikasi, membuktikan bahwa tabel inti
berikut dapat dibaca:

- `komunitas`
- `accounts`
- `memberships`
- `warga`
- `settings`
- `funds`
- `transaksi`
- `loans`
- `payments`
- `withdrawals`
- `community_archives`
- `push_subscriptions`
- `notification_broadcasts`

### Risiko tertinggi

1. Login superadmin masih membaca `password_hash` di browser dan session
   superadmin hanya berupa data `localStorage` yang dapat dibuat manual.
2. Password user masih menjadi data tabel yang dapat dibaca frontend.
3. Pengguna yang mengubah `tenant_id` manual berpotensi membaca komunitas lain.
4. Policy `FOR ALL` juga berarti risiko tulis/update/delete tanpa pemeriksaan
   role yang dapat dipercaya.
5. Tampilan tombol admin bukan pengaman database.

## Keputusan Arsitektur Target

### Pengalaman pengguna tetap sederhana

Pengguna tetap melihat:

```text
Username
Password
```

Tidak perlu mengubah UI menjadi email login.

### Auth yang digunakan

Supabase Auth menjadi sumber identitas login dan password. Password tidak lagi
disimpan di tabel `accounts` maupun `warga`.

Untuk menjaga UX username, aplikasi dapat memetakan username ke identitas Auth
internal, misalnya:

```text
<username-terstandar>@akun.danawarga.local
```

Alamat internal ini hanya implementasi backend. Pengguna tetap login memakai
username.

### Tidak ada konfirmasi email warga

Akun warga dibuat melalui Edge Function/admin flow menggunakan Admin Auth API,
dengan status email internal sudah dikonfirmasi oleh sistem. `service_role`
hanya berada di Edge Function, tidak pernah di frontend.

### Model identitas dan membership

- `auth.users.id` adalah identitas login yang dipercaya.
- `accounts.auth_user_id` menghubungkan data akun lama ke Auth.
- `memberships.account_id` tetap menghubungkan akun dengan komunitas.
- `memberships` menentukan `tenant_id`, role, status, dan keaktifan.
- `warga` tetap menjadi profil operasional anggota pada satu komunitas.
- Semua data bisnis tetap memakai `tenant_id`.

## Prinsip Migrasi

1. Jangan menjalankan SQL penutupan policy sebelum frontend tahap terkait siap.
2. Jangan menghapus data lama sebelum backup dan validasi selesai.
3. Jangan memindahkan seluruh modul sekaligus.
4. Setiap tahap harus dapat diuji pada satu akun admin dan satu akun warga.
5. Prioritas ditentukan oleh sensitivitas data, bukan kemudahan tampilan.
6. Selama policy lama masih terbuka, aplikasi dianggap masa transisi.

## Urutan Prioritas

| Prioritas | Area | Alasan |
| --- | --- | --- |
| P0 | Superadmin auth dan session | Panel tingkat tertinggi saat ini dapat bergantung pada data/hash yang dibaca browser dan session localStorage |
| P0 | `accounts`, `warga.password`, login | Password plaintext/readable adalah risiko terbesar |
| P0 | `memberships` dan isolasi tenant | Menentukan siapa boleh membaca komunitas |
| P1 | `transaksi`, `funds`, `loans`, `payments`, `withdrawals` | Data keuangan utama |
| P1 | `settings`, `warga` profil | Berisi konfigurasi dan data pribadi |
| P2 | `community_archives`, galeri, inventaris | File/dokumen komunitas |
| P2 | broadcast, admin notifications, push subscriptions | Data notifikasi dan endpoint perangkat |
| P3 | polling, kata warga, fitur tambahan | Tetap perlu dikunci, tetapi dampaknya lebih rendah |
| P3 | Sinoman | Dibuat sebagai jalur migrasi terpisah karena tabel dan role berbeda |

## Tahap 0 - Tahan Risiko dan Siapkan Backup

Tujuan: menyiapkan migrasi tanpa merusak aplikasi yang sedang berjalan.

Langkah:

1. Jangan menambah komunitas publik baru dulu.
2. Hindari memasukkan NIK, dokumen pribadi penting, atau data keuangan sensitif
   selama masa transisi.
3. Backup database Supabase sebelum migrasi SQL.
4. Catat tabel, jumlah row, policy live, dan fungsi Edge yang aktif.
5. Buat dua akun pengujian:
   - satu admin pada komunitas uji;
   - satu warga pada komunitas uji.
6. Simpan skenario tes manual untuk login, pindah komunitas, transaksi, arsip,
   push, dan realtime.

Kriteria selesai:

- Backup tersedia.
- Komunitas uji siap.
- Tidak ada SQL penguncian yang dijalankan ke produksi.

## Tahap 0A - Amankan Superadmin Terlebih Dahulu

Tujuan: menutup akses administratif tertinggi sebelum migrasi user komunitas
dilanjutkan.

### Temuan saat ini

Implementasi sekarang:

- `src/pages/superadmin/SuperAdminLogin.jsx` membaca kolom
  `super_admin_auth.password_hash` dari frontend lalu membandingkan password di
  browser.
- `supabase-superadmin-auth.sql` membuat policy SELECT publik:

```sql
CREATE POLICY "Allow read for login" ON super_admin_auth
FOR SELECT USING (true);
```

- SQL awal menyediakan kredensial default plaintext `danawarga/superadmin`
  sebelum diganti secara manual.
- `src/pages/superadmin/SuperAdminLayout.jsx` hanya mengecek adanya
  `sa_session` di `localStorage` dan waktu login. Nilai ini dapat dibuat
  langsung dari browser.

### Risiko

1. Bila credential default masih aktif, akun superadmin dapat diketahui
   langsung.
2. Bila password sudah berupa bcrypt hash, hash tetap dapat diambil publik dan
   diserang offline.
3. Pengguna dapat membuat `sa_session` palsu di browser untuk membuka UI
   superadmin.
4. Jika tabel tindakan superadmin juga terbuka, session palsu dapat berdampak
   pada perubahan data tenant/platform.

### Target arsitektur

Pilih salah satu jalur aman berikut, dengan preferensi jalur pertama:

1. **Supabase Auth khusus superadmin**
   - Buat Auth user khusus pemilik platform.
   - Simpan penanda superadmin pada tabel role yang hanya dapat dibaca melalui
     session Auth valid atau custom claim yang dikelola server.
   - Route superadmin memeriksa session Auth dan hak superadmin dari server.

2. **Edge Function login superadmin**
   - Function memverifikasi password di server.
   - Browser tidak pernah membaca `password_hash`.
   - Function mengeluarkan session/token yang dapat diverifikasi server untuk
     setiap aksi administratif.

### Langkah implementasi

1. Verifikasi segera apakah credential default SQL masih berlaku pada database
   live; jangan menampilkan hash/password ke log.
2. Buat akun superadmin aman pada Auth atau jalur server-side.
3. Ubah `SuperAdminLogin.jsx` agar tidak pernah melakukan
   `.select('password_hash')`.
4. Ubah proteksi `SuperAdminLayout` agar tidak percaya pada `sa_session`
   localStorage tanpa verifikasi Auth/server.
5. Pindahkan seluruh operasi superadmin sensitif ke policy role superadmin atau
   Edge Function terotorisasi.
6. Hapus policy public SELECT pada `super_admin_auth`.
7. Nonaktifkan/hapus credential default dan row/hash lama setelah jalur baru
   berhasil.

### Pengujian wajib superadmin

| Tes | Hasil yang diharapkan |
| --- | --- |
| Key publik membaca `super_admin_auth` | Ditolak atau tidak mengembalikan hash |
| Membuat `sa_session` manual di localStorage | Tidak membuka panel superadmin |
| Login superadmin valid | Berhasil masuk panel |
| Login password salah | Ditolak tanpa membocorkan detail |
| User komunitas biasa membuka route superadmin | Ditolak |
| User biasa memanggil operasi superadmin langsung | Ditolak server/RLS |

Kriteria selesai:

- Browser tidak dapat membaca hash/password superadmin.
- LocalStorage palsu tidak cukup untuk membuka akses administratif.
- Aksi superadmin hanya bekerja melalui identitas yang diverifikasi server.

## Tahap 1 - Tambahkan Pondasi Supabase Auth

Tujuan: menyediakan jalur login aman baru tanpa mematikan login lama.

Perubahan database:

1. Tambah kolom nullable:

```sql
ALTER TABLE accounts
ADD COLUMN IF NOT EXISTS auth_user_id UUID UNIQUE;
```

2. Tambah index bila diperlukan pada `auth_user_id`.
3. Jangan menghapus `accounts.password` atau `warga.password` pada tahap ini.

Perubahan server:

1. Buat Edge Function khusus provisioning/migrasi akun Auth.
2. Function menggunakan `SUPABASE_SERVICE_ROLE_KEY` hanya di server.
3. Function menerima username/password melalui jalur tervalidasi.
4. Function membuat user Auth internal dengan email yang tidak perlu
   dikonfirmasi oleh warga.
5. Function mengisi `accounts.auth_user_id`.

Perubahan frontend:

1. Tambah mode login Auth di belakang form login existing.
2. Bila akun sudah memiliki `auth_user_id`, login memakai Supabase Auth.
3. Bila belum, sementara tetap memakai jalur lama atau jalur migrasi terkontrol.
4. Simpan session Auth resmi Supabase setelah login aman berhasil.

Kriteria selesai:

- Admin akun uji dapat login melalui Supabase Auth dengan UI yang sama.
- Session Auth tersedia di browser.
- Login lama belum diputus untuk user yang belum dimigrasikan.

## Tahap 2 - Migrasi Akun Pilot dan Hentikan Password Frontend untuk Pilot

Tujuan: membuktikan flow aman berjalan pada komunitas uji.

Langkah:

1. Migrasikan satu admin dan satu warga komunitas uji ke Auth.
2. Hubungkan `accounts.auth_user_id` dengan Auth user masing-masing.
3. Pastikan membership mereka benar.
4. Ubah login pilot agar tidak membaca `accounts.password`.
5. Uji:
   - login;
   - logout;
   - refresh PWA;
   - Hub;
   - pilih komunitas;
   - role admin dan warga;
   - install ulang PWA.

Catatan:

- Password lama belum dihapus untuk seluruh user sampai migrasi penuh siap.
- Jangan mengunci tabel bisnis produksi pada tahap pilot.

Kriteria selesai:

- Akun pilot berfungsi tanpa perbandingan password di browser.
- Tidak ada perubahan UX untuk warga.

## Tahap 3 - Buat Helper RLS Membership

Tujuan: database dapat menjawab apakah user Auth adalah anggota tenant dan apa
perannya.

Konsep SQL:

```sql
-- Konsep, final SQL harus diuji di proyek staging/uji terlebih dahulu.
CREATE OR REPLACE FUNCTION public.is_tenant_member(target_tenant TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM accounts a
    JOIN memberships m ON m.account_id = a.id
    WHERE a.auth_user_id = auth.uid()
      AND m.tenant_id = target_tenant
      AND m.aktif = true
      AND m.status = 'approved'
  );
$$;
```

Tambahkan helper role, misalnya `has_tenant_role(target_tenant, roles[])`, untuk
aksi admin/bendahara.

Aturan penting:

- Helper hanya bergantung pada `auth.uid()`, bukan data localStorage.
- Role tidak diambil dari metadata yang dapat diedit user.
- Function dan policy harus diuji agar tidak membuat rekursi RLS.

Kriteria selesai:

- User pilot dapat dibuktikan sebagai anggota tenant miliknya.
- User pilot tidak dianggap anggota tenant uji lain.

## Tahap 4 - Kunci Tabel Identitas

Tujuan: data akun dan membership tidak lagi bisa dibaca anonim.

Urutan:

1. Pastikan login Auth sudah tersedia bagi semua akun yang akan dipakai.
2. Buat policy `authenticated` untuk membaca data akun sendiri.
3. Buat policy membership:
   - user membaca membership miliknya;
   - admin membaca membership tenant yang ia kelola;
   - aksi approval dibatasi role admin.
4. Hapus policy `Allow all for anon` pada `accounts` dan `memberships`.
5. Cabut pembacaan password dari frontend.
6. Setelah semua akun aktif sudah bermigrasi, kosongkan/hapus kolom password
   lama melalui migrasi terpisah.

Kriteria selesai:

- Request anon ke `accounts` dan `memberships` menghasilkan data kosong/ditolak.
- User Auth hanya membaca membership yang diizinkan.
- Tidak ada password yang dikirim ke browser dari tabel.

## Tahap 5 - Kunci Profil Warga dan Data Keuangan Utama

Tujuan: anggota komunitas tidak dapat membaca transaksi komunitas lain.

Tabel prioritas:

1. `warga`
2. `settings`
3. `funds`
4. `transaksi`
5. `loans`
6. `payments`
7. `withdrawals`
8. `transfer_reports`
9. `dawis_collections`

Konsep akses:

| Operasi | Akses |
| --- | --- |
| Baca data umum tenant | Member aktif pada tenant yang sama |
| Baca data sensitif pribadi | User terkait atau pengurus berhak |
| Input transaksi administrasi | Admin/bendahara/role yang ditentukan |
| Pengajuan milik warga | Warga terkait |
| Persetujuan/pencairan | Admin/bendahara terkait |

Perubahan frontend:

- Query tetap dapat memakai `.eq('tenant_id', activeCommunityId)`.
- Yang berubah adalah server menambahkan pemeriksaan RLS berdasarkan session
  Auth.
- Error unauthorized harus ditangani dengan pesan yang jelas.

Kriteria selesai:

- Akun Komunitas A meminta `tenant_id` Komunitas B dan menerima hasil
  kosong/ditolak.
- Semua flow utama komunitas uji tetap berjalan.

## Tahap 6 - Sinkronisasi dan Realtime

Tujuan: menjaga perilaku aplikasi tetap sama setelah RLS aktif.

Sinkronisasi:

- `loadFromSupabase(tenant_id)` tetap dipakai.
- `sync.*` tetap menulis ke tabel bisnis.
- Session Auth otomatis dikirim Supabase client.
- RLS memutuskan akses berdasarkan tenant dan role.

Realtime:

1. Subscription hanya menerima perubahan row yang boleh dibaca user.
2. Uji perubahan data pada dua akun berbeda.
3. Pastikan komunitas A tidak menerima event komunitas B.

Kriteria selesai:

- Refresh dan sinkronisasi tetap normal.
- Realtime tidak bocor lintas komunitas.

## Tahap 7 - Arsip, Media, Inventaris, dan Galeri

Tujuan: mengamankan file dan metadata komunitas.

Tabel:

- `community_archives`
- `gallery_albums`
- `inventaris`
- `barang_warga`

Langkah:

1. Kunci metadata tabel berdasarkan membership tenant.
2. Bedakan dokumen `public` bagi anggota tenant dengan dokumen internal admin
   bila fitur tersebut diperlukan.
3. Evaluasi URL Cloudinary:
   - file publik berarti siapa yang memiliki URL mungkin dapat membukanya;
   - file sensitif membutuhkan signed/private delivery atau jalur server.
4. Pertahankan aturan laporan resmi tidak dapat diedit/hapus melalui UI, lalu
   tambahkan pembatasan database bila diperlukan.

Kriteria selesai:

- Arsip tenant lain tidak dapat dimuat melalui perubahan request.
- Keputusan publik/private file terdokumentasi.

## Tahap 8 - Broadcast dan Push Notification

Tujuan: push tetap berfungsi, tetapi subscription dan pengiriman tidak terbuka.

Perubahan frontend:

- Simpan `push_subscriptions.user_id` dengan identitas yang terhubung ke Auth.
- Insert/update subscription hanya untuk user login milik sendiri dan tenant
  yang diikuti.

Perubahan Edge Function `send-push`:

1. Pemanggil harus memiliki session Auth.
2. Function memverifikasi pemanggil punya role pengirim pada `tenant_id`.
3. Function tetap menggunakan service role di server untuk membaca target dan
   mengirim Web Push.
4. Log broadcast hanya dapat dilihat pengurus berhak.

Kriteria selesai:

- Warga biasa tidak dapat mengirim broadcast massal.
- Endpoint push tidak dapat dibaca anonim.
- Push dan badge PWA tetap bekerja.

## Tahap 8A - Pendaftaran Anggota Melalui Undangan

Tujuan: mempertahankan alur undangan yang mudah dipahami warga setelah Auth dan
RLS diberlakukan.

### Pengalaman pengguna yang dipertahankan

Alur umum tetap seperti sekarang:

```text
Admin membagikan link undangan
-> Calon anggota membuka link
-> Mengisi data pendaftaran
-> Permintaan menunggu persetujuan admin
-> Admin menyetujui
-> Anggota dapat login dan komunitas muncul di Hub
```

Pengguna tetap memakai form `Username` dan `Password`. Pengguna tidak perlu
menerima atau mengklik email konfirmasi Supabase.

### User baru yang belum punya akun DanaWarga

Alur target:

1. Calon anggota membuka link undangan tenant tujuan.
2. Calon anggota mengisi nama, username, nomor HP, dan password seperti flow
   yang familiar.
3. Aplikasi membuat permintaan join berstatus `pending`, tetapi tidak
   menyimpan password plaintext pada row `warga`.
4. Username dicadangkan/divalidasi agar tidak diambil pendaftar lain selama
   permintaan masih diproses.
5. Saat admin menyetujui, Edge Function membuat akun Supabase Auth dengan
   identitas internal berdasarkan username, tanpa mewajibkan konfirmasi email.
6. Sistem membuat atau menghubungkan row `accounts`, membuat `membership`
   berstatus `approved`, dan menghubungkan profil `warga`.
7. Anggota login memakai username/password yang sudah ia buat.

Catatan implementasi:

- Password hanya boleh dikirim ke fungsi server yang aman untuk membuat user
  Auth; password tidak boleh ditulis ke tabel publik atau localStorage.
- Bila approval tidak langsung dilakukan setelah pendaftaran, diperlukan
  desain aman untuk aktivasi/password awal. Pilihan implementasi harus diuji
  sebelum flow lama diputus.

### User yang sudah punya akun DanaWarga

Alur target:

1. User membuka link undangan komunitas baru.
2. Jika belum login, user login dengan akun existing.
3. Sistem membuat permintaan `membership` baru untuk tenant tujuan dengan
   status `pending`.
4. Admin tenant tujuan menyetujui permintaan.
5. Setelah disetujui, komunitas baru muncul pada Hub user.
6. User tetap memakai satu username/password untuk seluruh komunitas yang ia
   ikuti.

Tidak boleh membuat password baru atau duplikasi akun Auth hanya karena user
bergabung ke tenant baru.

### Perubahan komponen yang diperlukan

- `JoinPage.jsx`
  - membedakan pendaftar baru dengan user yang sudah login;
  - membuat permintaan join tanpa menulis password terbuka.
- `WargaPage.jsx` atau area approval admin
  - approval memanggil Edge Function provisioning/attach membership;
  - menampilkan error bila username sudah terpakai atau provisioning gagal.
- `accounts` / `memberships`
  - menyimpan relasi akun Auth dan tenant, bukan password aplikasi.
- Edge Function provisioning
  - membuat user Auth untuk pendaftar baru;
  - menautkan membership untuk akun existing;
  - menggunakan `service_role` hanya di sisi server.

### Pengujian wajib undangan

| Tes | Hasil yang diharapkan |
| --- | --- |
| User baru mendaftar dari link | Menjadi pending tanpa password terbuka di tabel |
| Admin menyetujui user baru | Akun Auth dan membership aktif berhasil dibuat |
| User baru login setelah approval | Berhasil masuk komunitas tujuan |
| User existing menerima undangan tenant lain | Membership baru dibuat tanpa akun duplikat |
| User existing disetujui | Tenant baru muncul di Hub |
| Warga A membuka link tenant B tetapi tidak disetujui | Tidak dapat membaca data tenant B |
| Username sudah digunakan | Ditolak dengan pesan yang jelas |
| Provisioning Edge Function gagal | Approval tidak menghasilkan status setengah jadi |

Kriteria selesai:

- Flow undangan tetap sederhana bagi warga.
- Tidak ada password pendaftar yang tersimpan plaintext pada tabel aplikasi.
- Satu akun dapat bergabung ke banyak komunitas tanpa login baru.
- Membership belum disetujui tidak memberi akses data tenant tujuan.

## Tahap 9 - Fitur Tambahan dan Sinoman

Tujuan: menutup sisa akses anonim setelah modul utama stabil.

DanaWarga:

- `broadcasts`
- `admin_notifs`
- `polling`
- `kata_warga`
- `kata_saya`
- tabel tambahan lain

Sinoman:

- Buat desain identitas/role Sinoman tersendiri.
- Migrasikan tabel Sinoman setelah akses pengguna dan koordinator jelas.
- Jangan sekadar menyalin policy DanaWarga tanpa memetakan role Sinoman.

Kriteria selesai:

- Tidak ada tabel bisnis sensitif yang masih memakai `USING (true)` untuk anon.

## Tahap 10 - Bersihkan Jalur Lama

Tujuan: menutup pintu MVP setelah seluruh jalur aman stabil.

Langkah:

1. Hapus fallback login dari `warga.password`.
2. Hapus pembacaan `accounts.password` di frontend.
3. Hapus/NULL-kan password plaintext di database setelah backup dan persetujuan.
4. Hapus policy `Allow all for anon` yang tidak dibutuhkan.
5. Review Edge Function agar tidak menerima panggilan tanpa otorisasi.
6. Review storage/media dan secrets.
7. Jalankan tes isolasi tenant final.

Kriteria selesai:

- Password tidak berada di tabel aplikasi.
- Key publik saja tidak dapat membaca data komunitas.
- Semua fitur produksi memakai session Auth dan RLS.

## Matriks Pengujian Wajib

Setiap tahap penguncian tabel harus diuji dengan akun:

- Admin Komunitas A
- Warga Komunitas A
- Admin Komunitas B
- Pengguna belum login

Tes minimum:

| Tes | Hasil yang diharapkan |
| --- | --- |
| Anon membaca tabel bisnis | Ditolak atau kosong |
| Warga A membaca data A yang diizinkan | Berhasil |
| Warga A membaca data B dengan mengganti `tenant_id` | Ditolak atau kosong |
| Admin A mengelola data A | Berhasil sesuai role |
| Admin A mengubah data B | Ditolak |
| Warga mengakses aksi admin | Ditolak |
| Login username/password | Tetap mudah dan berhasil |
| Pindah komunitas yang diikuti | Berhasil |
| Realtime lintas tenant | Tidak bocor |
| Push broadcast admin | Berhasil |
| Arsip laporan | Berhasil sesuai visibility |

## Strategi Deployment Hemat Kredit

Karena deploy Netlify berbiaya kredit, kelompokkan pengerjaan seperti ini:

### Batch A - Persiapan tidak mengubah user produksi

- Dokumen dan audit.
- SQL draft Auth/RLS.
- Edge Function draft provisioning.
- Unit/manual test lokal.

### Batch B - Pilot Auth

- Deploy frontend dengan jalur Auth tambahan tetapi fallback lama masih ada.
- Deploy Edge Function provisioning.
- Uji akun admin/warga komunitas uji.

### Batch C - Penguncian tabel prioritas

- Jalankan SQL RLS identitas dan keuangan setelah frontend siap.
- Deploy bila frontend membutuhkan penanganan error/perubahan query.

### Batch D - Penutupan akhir

- Tutup policy anon tersisa.
- Hapus jalur password lama.
- Audit ulang live.

## Hal yang Tidak Boleh Dilakukan

1. Jangan langsung mengganti semua policy menjadi tertutup pada database live.
2. Jangan menyimpan `SUPABASE_SERVICE_ROLE_KEY` di frontend atau `.env` yang
   ikut dibundle.
3. Jangan menaruh role otorisasi hanya di localStorage.
4. Jangan menganggap filter `tenant_id` frontend sebagai pengaman.
5. Jangan menghapus password lama sebelum akun Auth baru terbukti dapat login.
6. Jangan melakukan uji update/delete ke produksi hanya untuk membuktikan celah.

## Langkah Pertama Saat Siap Mengerjakan Migrasi

Urutan paling aman:

1. Backup database.
2. Amankan login dan session superadmin.
3. Siapkan komunitas uji dan dua akun uji.
4. Tambahkan `accounts.auth_user_id`.
5. Buat Edge Function provisioning akun Auth.
6. Ubah login untuk mendukung session Auth pada akun pilot.
7. Uji pilot tanpa mengunci tabel produksi.
8. Buat SQL helper membership dan policy draft.
9. Kunci `accounts`/`memberships` setelah semua login terkait siap.
10. Kunci data keuangan per modul.
11. Audit ulang dengan key publik dan akun lintas tenant.

## Ringkasan Keputusan

- Kondisi sekarang boleh dipertahankan sementara untuk pengembangan atau
  penggunaan sangat terbatas dengan user tepercaya.
- Target produksi publik membutuhkan Supabase Auth dan RLS tenant-aware.
- Pengguna tetap dapat memakai username/password tanpa konfirmasi email.
- Migrasi dilakukan bertahap agar sinkronisasi, realtime, push, dan fitur
  existing tetap berjalan.
- Prioritas pertama adalah superadmin, lalu password user, identitas,
  membership, dan isolasi data keuangan antar komunitas.
