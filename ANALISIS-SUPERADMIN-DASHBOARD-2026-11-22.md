# Analisis: Dashboard Superadmin Kosong

Tanggal: 22 November 2026
Status: **Pilihan 2 SUDAH DIKERJAKAN di branch `superadmin-dashboard` (22 Nov 2026). SQL 13 belum dijalankan di Supabase, belum di-deploy.** Lihat bagian 6.
Terkait: `RENCANA-DARURAT-KEAMANAN-PASSWORD-2026-11-07.md` (Fase A selesai, Fase B belum).

---

## 1. Kenapa kosong

Semua halaman superadmin **tidak pernah mengambil data dari database**. Datanya dibaca dari `localStorage` browser yang sedang dipakai, peninggalan zaman aplikasi "simpan di HP dulu".

| Halaman | Sumber data sekarang | Akibat |
|---|---|---|
| Dashboard | `useAppStore().communities` + `localStorage dw_<id>_warga/settings` | Hanya komunitas yang pernah dibuka **di browser itu**. Browser baru = 0 semua. |
| Tenant | Sama | Sama. |
| Pendapatan SaaS | `platformDonations` dari `localStorage` | Selalu 0 di browser baru. Tabel `platform_donations` di database juga kosong (0 baris). |

Data asli di database (dicek read-only 22 Nov):

| Data | Jumlah |
|---|---|
| Komunitas (`komunitas`) | **52** (46 punya warga, 6 kosong) |
| Komunitas dengan transaksi 30 hari terakhir | 3 |
| Akun / warga | 514 / 531 |
| Status komunitas | semua `active` |
| Komunitas pertama / terbaru | 29 Apr 2026 / 25 Okt 2026 |

## 2. Tombol aksi di halaman Tenant ternyata palsu

| Tombol | Yang sebenarnya terjadi | Risiko |
|---|---|---|
| 🔑 Reset Pass | Mengubah password admin jadi `admin123` **di localStorage browser superadmin saja**. Database tidak berubah. Setelah Fase A, tidak berpengaruh sama sekali. | Menyesatkan: superadmin mengira sudah mereset. |
| 🚫 Suspend | Mengubah `status` **di localStorage browser superadmin saja**. Komunitas tetap aktif untuk semua orang. | Menyesatkan. |
| 🗑️ Hapus | Menghapus cache komunitas **dari browser superadmin saja**. Data di database tetap ada. | Menyesatkan. Kalau suatu saat dibuat "beneran", menghapus komunitas = menghapus data keuangan warga. |

## 3. Temuan keamanan terkait

1. **Sesi superadmin bisa dipalsukan.** Halaman superadmin hanya mengecek `localStorage sa_session` (tanpa verifikasi server). Siapa pun bisa membuka `/superadmin` dengan mengisi `sa_session` sendiri. Selama datanya cuma dari browser sendiri, tidak ada yang bocor. **Tapi kalau dashboard diperbaiki dengan cara membaca database langsung, siapa pun bisa melihat data semua komunitas lewat halaman itu.** Jadi perbaikan harus disertai verifikasi di server.
2. Tabel `komunitas` punya kolom **`admin_pass`** dan **`bendahara_pass`**. Isinya terisi di 52 komunitas, tapi **nilainya sama semua** (nilai default), **tidak sama** dengan password admin asli, dan **tidak dipakai** kode mana pun. Kolom sisa lama; aman dikosongkan/dihapus nanti (Fase B).
3. `SettingsPage` masih punya "Ganti Password Admin" yang hanya disimpan di `localStorage` (`dw_admin_pass`, default `admin123`). Sisa lama, sudah dicatat sebagai kode mati di rencana Fase A.

## 4. Pilihan perbaikan

### Pilihan 1: baca tabel langsung dari browser (cepat, TIDAK disarankan)
- Dashboard memanggil `supabase.from('komunitas')`, `warga`, dll. langsung.
- ✅ Cepat, tanpa SQL baru.
- ❌ Karena sesi superadmin bisa dipalsukan, ini sama saja membuka halaman "semua data semua komunitas" untuk siapa pun.
- ❌ Akan rusak saat Fase B (RLS per komunitas) dipasang.

### Pilihan 2: sesi superadmin di server + fungsi ringkasan (DISARANKAN)
1. **SQL baru (file 13):**
   - `dw_superadmin_login` mengembalikan **token sesi acak** (disimpan sebagai hash di `danawarga_private.superadmin_sessions`, berlaku 24 jam).
   - `dw_superadmin_overview(p_token)` (SECURITY DEFINER): jika token sah, mengembalikan **ringkasan** saja:
     - total komunitas, aktif 30 hari, total akun/warga, total donasi platform;
     - daftar komunitas: id, nama, nama admin, jumlah warga, jumlah transaksi, transaksi terakhir, tanggal daftar, status.
   - Tidak mengembalikan password, saldo per warga, atau isi transaksi.
   - `dw_superadmin_logout(p_token)`.
2. **Kode:** Login menyimpan token (bukan cuma `loginAt`). Dashboard & Tenant memanggil `dw_superadmin_overview`. Kalau token ditolak → kembali ke halaman login. Pengecekan `sa_session` di browser tetap ada hanya untuk tampilan.
3. **Tombol aksi palsu:** sementara **disembunyikan** (diganti keterangan "segera"), supaya tidak menyesatkan.
- ✅ Data asli, aman walau `sa_session` dipalsukan (tanpa token sah, server menolak).
- ✅ Tetap jalan setelah Fase B (fungsi berjalan dengan hak server).
- ✅ Tidak menyentuh tabel keuangan / saldo; hanya membaca dan menghitung.

### Tahap berikutnya (terpisah, setelah Pilihan 2)
- **Reset password admin komunitas oleh superadmin** yang benar: lewat fungsi server (pakai hash Fase A), menghasilkan password sementara yang ditampilkan sekali.
- **Suspend komunitas** yang benar: ubah `komunitas.status` lewat fungsi server, dan aplikasi warga membaca status itu dari server (sekarang hanya dari cache).
- **Hapus komunitas:** disarankan **tidak** disediakan di UI. Kalau perlu, lewat prosedur manual dengan backup dulu, karena menyangkut data keuangan.
- Pendapatan SaaS: tabel `platform_donations` kosong; tentukan dulu apakah fitur ini memang dipakai.

## 5. Keputusan yang dibutuhkan
1. Setuju **Pilihan 2** (sesi server + ringkasan)?
2. Tombol Reset Pass / Suspend / Hapus **disembunyikan dulu** sampai versi benarnya dibuat?
3. Data apa lagi yang ingin dilihat di dashboard? (Usulan: komunitas aktif 30 hari, transaksi terakhir per komunitas, pendaftar terbaru.)

---

## 6. Status pengerjaan (22 Nov 2026)

Keputusan: Pilihan 2 ✅, tombol palsu disembunyikan ✅.

### File
| File | Isi |
|---|---|
| `supabase-superadmin-dashboard-13-install.sql` | Tabel privat `superadmin_sessions` (hanya hash token), `dw_superadmin_login` kini juga memberi token 24 jam, `dw_superadmin_overview(token)`, `dw_superadmin_logout(token)`. Tidak mengubah data. |
| `scripts/test-superadmin-dashboard-sql.mjs` | 36 pemeriksaan di PGlite (`npm run test:superadmin-dashboard`). |
| `src/lib/passwordAuth.js` | `readSuperadminSession`, `superadminOverview`, `superadminLogout`. |
| `src/pages/superadmin/useSuperadminOverview.js` | Ambil ringkasan dari server; token ditolak → kembali ke login. |
| `SuperAdminLogin.jsx` | Menyimpan token dari server. |
| `SuperAdminLayout.jsx` | Cek sesi berbasis token; tombol Keluar mengakhiri sesi di server. |
| `SuperAdminDashboard.jsx` | Kartu: komunitas (aktif 30 hari, tanpa warga), pengguna, transaksi, pendapatan SaaS; daftar pendaftar terbaru & aktivitas terakhir. |
| `SuperAdminTenants.jsx` | Daftar semua komunitas dari server, cari (nama/admin/username/no HP/kode), urutkan; tombol Reset/Suspend/Hapus dihapus, diganti keterangan. |

### Verifikasi
- Tes SQL: login memberi token (hanya hash yang disimpan), ringkasan benar (nama dari settings, warga aktif, transaksi 30 hari, donasi), tanpa password di hasil, token palsu/kosong/kedaluwarsa/setelah logout/superadmin nonaktif ditolak, tabel sesi tidak bisa dibaca anon, transaksi tidak berubah, install ulang aman.
- Semua tes lama tetap lulus, lint file baru bersih, build sukses.
- Di `vite preview`: tanpa sesi → dilempar ke login; dengan sesi tapi SQL belum dipasang → pesan jelas; tampilan Dashboard & Tenant dicek dengan data contoh (bukan data asli).
- **Belum dites dengan data asli** (perlu SQL 13 di Supabase + deploy).

### Urutan menjalankan
1. Jalankan `supabase-superadmin-dashboard-13-install.sql` di SQL Editor ("Run without RLS" jika ditanya). Aplikasi yang live tetap jalan.
2. Deploy aplikasi dari branch ini.
3. Login ulang superadmin (sesi lama tanpa token otomatis diminta login lagi). Dashboard & Tenant harus menampilkan 52 komunitas.
