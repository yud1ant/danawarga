# Konteks Umum Repo DANAWARGA

File ini dibuat sebagai pegangan cepat untuk chat baru agar tidak perlu membaca seluruh repo dari awal.

## Gambaran Aplikasi

DANAWARGA adalah aplikasi web/PWA untuk pengelolaan komunitas RT/RW. Fokus utamanya adalah pengelolaan warga, iuran, kas, simpan pinjam, arisan, laporan, dan administrasi komunitas.

Aplikasi dipakai oleh beberapa peran:

- Warga
- Kepala keluarga
- Koordinator/Dawis
- Bendahara
- Admin
- Superadmin

## Stack Teknis

- React 19
- Vite 8
- React Router
- Zustand untuk state management
- Supabase untuk cloud sync/database
- LocalStorage masih dipakai sebagai cache/offline/local state
- PWA/mobile-first
- Build output ke `dist`

Perintah penting:

```bash
npm.cmd run dev
npm.cmd run build
npm.cmd run preview
```

Catatan penting: jangan build otomatis kecuali diminta. User sering minta "jangan build kalau tidak diminta".

## Struktur Penting

- `src/App.jsx`: route utama aplikasi.
- `src/components/layout/AppLayout.jsx`: layout aplikasi setelah login.
- `src/store/appStore.js`: state utama aplikasi, transaksi, funds, loans, arisan, sync, dan logic bisnis besar.
- `src/store/authStore.js`: login/session/role.
- `src/utils.js`: helper umum, format, perhitungan finance, arisan, dan utilitas lain.
- `src/lib/`: integrasi Supabase dan helper cloud.
- `src/pages/`: halaman utama aplikasi.
- `src/components/`: form, modal, dan komponen reusable.
- `supabase/`: edge functions atau konfigurasi Supabase jika ada.
- `dist/`: hasil build produksi.

Ada beberapa file backup/duplikat dengan suffix seperti `-NB110097PW411`. Biasanya jangan disentuh kecuali memang diminta.

## Halaman/Fitur Besar

- `Dashboard.jsx`: ringkasan keuangan, fund balances, statistik warga, pinjaman aktif.
- `LaporanRTPage.jsx`: laporan/ringkasan RT mirip dashboard untuk laporan.
- `TransaksiPage.jsx`: daftar transaksi, filter, approval, detail transaksi.
- `IuranWargaPage.jsx`: pembayaran iuran oleh warga.
- `WargaPage.jsx`: data warga.
- `FamilyPage.jsx`: keluarga/kepala keluarga/anggota.
- `SimpanPinjamPage.jsx`: container tab simpanan dan pinjaman.
- `SimpananPage.jsx`: simpanan/tabungan warga.
- `PinjamanPage.jsx`: pengajuan, approval, pencairan, pembayaran pinjaman.
- `ArisanPage.jsx`: manajemen arisan, peserta, slot, pembayaran, pemenang, pencairan dana arisan.
- `TunggakanPage.jsx`: tunggakan iuran.
- `LaporanPage.jsx`: laporan transaksi/kas.
- `BackupPage.jsx`: backup CSV.
- `SettingsPage.jsx`: pengaturan komunitas, dana/funds, iuran, cadangan, fitur.
- `TransferPaymentPage.jsx`: pembayaran transfer warga untuk iuran/simpanan/angsuran.
- `BroadcastPage.jsx`, `KataWargaPage.jsx`, `InventarisPage.jsx`, `KearsipanPage.jsx`, `PollingPage.jsx`, `NomorPentingPage.jsx`, `GalleryPage.jsx`, `DonasiPage.jsx`: fitur komunitas pendukung.
- `pages/sinoman/` dan `SinomanPage.jsx`: modul SINOMAN/kematian/pemakaman.
- `pages/superadmin/`: dashboard dan setting superadmin.

## Istilah Keuangan Yang Sedang Dipakai

Di Dashboard/Laporan RT:

- `FUNDS`: total seluruh dana tercatat.
- `AVAILABLE`: dana tersedia untuk dipinjamkan.
- `RECEIVABLE`: total piutang aktif.
- `RESERVED`: dana cadangan/ditahan.
- `Fund Balances`: daftar saldo per fund/dompet.
- `Book Balance`: saldo tercatat aplikasi.
- `Receivable`: porsi dana yang sedang menjadi piutang.
- `Reserved`: dana ditahan/cadangan.
- `Effective Cash`: kas setelah dikurangi piutang.
- `Loan Capacity`: dana yang masih bisa dipinjamkan.
- Subtitle fund detail: `CASH & CAPACITY`.

## Logic Finance Penting

Perhitungan finance utama ada di `src/utils.js`, terutama `computeFin`.

Konsep global:

```text
Effective Cash = Book Balance - Receivable
Loan Capacity = Book Balance - Receivable - Reserved - Reservasi JP khusus SP jika ada
```

Catatan:

- Dana arisan (`FUND-...`) tidak dipakai untuk pinjaman.
- Fund dengan `bisa_dipinjam = false` tidak dipakai untuk pinjaman.
- Cadangan dihitung dari `persen_cadangan` per fund.
- Untuk fund yang tidak boleh dipinjam, saldo dianggap dana ditahan dari pool pinjaman.
- Simpan Pinjam (`SP`) diprioritaskan untuk sumber pencairan pinjaman.
- Jika kapasitas SP kurang, sistem melengkapi dari fund lain yang boleh dipinjam.
- Komposisi sumber dana pinjaman dikunci saat approval pinjaman.
- Pencairan pinjaman mencatat transaksi per sumber dana.

## Pinjaman dan Talangan

Flow pinjaman umum:

1. Warga/admin mengajukan pinjaman.
2. Admin/bendahara approve.
3. Saat approve, sistem menghitung proporsi sumber dana berdasarkan `Loan Capacity`.
4. Saat dicairkan, sistem memakai proporsi yang sudah dikunci.
5. Pembayaran angsuran masuk kembali sesuai proporsi sumber dana pinjaman.

Catatan historis:

- Label `ditalangi` pernah membingungkan karena bisa muncul pada pencairan yang sebenarnya mengikuti proporsi sumber dana.
- Jika membahas masalah sumber dana pinjaman, cek `loan.proporsi`, `approveLoan`, `cairkanLoan`, `getLoanFundAllocations`, dan `addTxn`.

## Kas Dawis / Koordinator

Ada flow koordinator/dawis:

- Koordinator mencatat iuran cash warga.
- Masuk ke kas koordinator/dawis belum disetor.
- Koordinator setor ke bendahara.
- Bendahara/admin approve atau tolak setoran.

Pernah ada bug terkait item iuran yang tersimpan tidak lengkap. Kalau membahas dawis, cari logic di `appStore.js`, modal/form iuran, dan komponen terkait setoran kas dawis.

## Arisan

Arisan sudah punya logic multi-slot:

- Peserta bisa punya lebih dari satu slot.
- Total pot dihitung dari total slot x nominal arisan.
- Status menang dihitung per slot, bukan hanya per orang.
- Jika peserta punya 2 slot dan menang 1 kali, statusnya masih punya sisa slot.
- Group arisan otomatis terkait fund arisan dan iuran arisan.
- Dana arisan tidak dipakai untuk pinjaman umum.
- Pengeluaran/pencairan dana arisan dilakukan dari menu arisan terkait.

Helper arisan ada di `src/utils.js`:

- `getArisanParticipantSlots`
- `getArisanTotalSlots`
- `getArisanWinCount`
- `getArisanRemainingSlots`
- `getArisanParticipantDue`
- helper round/history lainnya.

## SINOMAN

SINOMAN adalah modul/aplikasi khusus untuk pengelolaan sinoman/kematian/pemakaman. Di repo ini SINOMAN hidup berdampingan dengan DANAWARGA, tetapi punya domain dan UI cukup besar sendiri.

File/folder penting:

- `src/pages/SinomanPage.jsx`: entry page SINOMAN dari aplikasi utama.
- `src/pages/sinoman/`: modul SINOMAN utama.
- `src/pages/sinoman/StandaloneSinoman.jsx`: aplikasi SINOMAN standalone yang besar.
- `src/pages/sinoman/SinomanApp.jsx`: aplikasi SINOMAN versi modular/app.
- `src/pages/sinoman/SinomanMemberDetailPage.jsx`: detail member publik/anggota.
- `src/pages/sinoman/styles.css`: style utama SINOMAN.
- `SINOMAN-CONTEXT.md`: konteks/ringkasan khusus SINOMAN.
- `SINOMAN-PROGRES.md`, `SINOMAN-REFACTOR-PLAN.md`, `SINOMAN-SUPABASE-MAP.md`: catatan progres/refactor/mapping Supabase.
- Banyak file `supabase-sinoman-*.sql` untuk schema/migrasi fitur SINOMAN.

Fitur/domain SINOMAN yang perlu diketahui:

- Data anggota sinoman.
- Status anggota aktif/pasif/meninggal.
- Iuran sinoman dan koleksi iuran.
- Review/setoran iuran oleh petugas/bendahara.
- Data makam/peta makam.
- Detail makam, blok, kapasitas, dan ketersediaan.
- Pengajuan/perubahan data anggota.
- Public token/public member detail.
- Inventaris sinoman.
- Work plan/rencana kerja.
- Audit operator.
- Laporan/rekap sinoman.
- Mode standalone dengan role/session sendiri.

Catatan penting:

- Jangan menganggap SINOMAN sama dengan modul kas RT biasa. Banyak logic-nya spesifik kematian/pemakaman.
- Kalau user membahas SINOMAN, cek dulu `SINOMAN-CONTEXT.md` dan file di `src/pages/sinoman/`.
- File `StandaloneSinoman.jsx` sangat besar; gunakan `rg` untuk mencari fungsi/label spesifik, jangan baca semua dari awal.
- Ada file backup suffix `-NB110097PW411`; jangan diedit kecuali diminta.
- Banyak perubahan SINOMAN menyentuh CSS besar di `src/pages/sinoman/styles.css`.
- Untuk data cloud/Supabase SINOMAN, cek file `supabase-sinoman-*.sql` sesuai fitur.

## Transfer dan Approval

Warga bisa membayar transfer untuk:

- Iuran
- Simpanan
- Angsuran pinjaman

Admin/bendahara melakukan approval. Saat approval, rincian item perlu terlihat jelas termasuk bulan iuran, simpanan, dan angsuran.

Pembayaran yang sedang menunggu approval harus mengunci pilihan bulan/iuran agar tidak bisa diinput dobel.

## Penarikan Simpanan

Penarikan simpanan bisa dilakukan warga/kepala keluarga.

Jika anggota keluarga sedang punya penarikan yang masih proses approval, tabungannya harus disable dari pilihan penarikan kepala keluarga agar tidak dobel tarik.

## UI/UX Preferensi User

Gaya user:

- Suka diskusi dulu dengan kata "analisa dulu".
- Kalau bilang "gas", implementasikan.
- Kalau bilang "jangan build", jangan build.
- Kalau minta deploy/build, biasanya cukup `npm.cmd run build` untuk update `dist`.
- Bahasa santai Indonesia, sering pakai "bos".

Preferensi UI:

- Mobile-first.
- Modal jangan terlalu ke atas, harus nyaman di tengah layar.
- Modal panjang harus scrollable dan tombol jangan hilang/ketutup bottom nav.
- Form penting jangan close saat klik luar; close lewat tombol batal/tutup.
- Jangan bikin UI terlalu panjang atau terlalu "manual book".
- Label harus ringkas agar tidak turun dua baris di mobile.
- Untuk istilah finance, pakai campuran Inggris singkat dan subtext Indonesia.
- Jangan ubah terlalu banyak area sekaligus, "gas tipis-tipis".

## Kebiasaan Kerja di Repo

- Gunakan `rg` untuk cari kode.
- Gunakan `apply_patch` untuk edit manual.
- Jangan edit file backup `*-NB...` kecuali diminta.
- Jangan build kecuali user minta.
- Setelah build, sebutkan `dist` sudah update.
- Jangan revert perubahan user.
- Kalau ada data SQL yang diminta, berikan SQL jelas dengan `tenant_id`.

## File Dokumentasi Yang Ada

Beberapa file MD/SQL penting di root:

- `BACKUP-OTOMATIS-EMAIL-CSV-PLAN.md`
- `ANALISIS-KAS-DAWIS-DANAWARGA.md`
- `FITUR-ARISAN-GRUP-DAN-PUTARAN.md`
- `MIGRASI-ACCOUNTS-MEMBERSHIPS-PLAN.md`
- `MULTI-TENANT-AKUN-GLOBAL-ROADMAP.md`
- `SECURITY-AUTH-RLS-MIGRATION-PLAN.md`
- `SINOMAN-CONTEXT.md`
- banyak file `supabase-*.sql` untuk migrasi/schema/fix.

## Catatan Terbaru Sebelum File Ini Dibuat

Perubahan terbaru yang belum tentu sudah dibuild:

- Dashboard dan Laporan RT memakai label `FUNDS`, `AVAILABLE`, `RECEIVABLE`, `RESERVED`.
- Heading menjadi `Financial Summary` dan `Fund Balances`.
- Detail fund memakai `Book Balance`, `Receivable`, `Reserved`, `Effective Cash`, `Loan Capacity`.
- Subtitle detail fund menjadi `CASH & CAPACITY`.
- Heading `Fund Balances` punya icon `?`.
- Popup `Fund Balances` berisi penjelasan istilah dan ringkasan sumber dana pinjaman.
- Popup dibuat lebih ringkas dan scrollable.

Jika chat baru melanjutkan dari sini dan user minta build/deploy, jalankan:

```bash
npm.cmd run build
```
