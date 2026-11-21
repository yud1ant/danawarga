# PRD Danawarga Simple SaaS

Tanggal: 15 Juli 2026

## 1. Ringkasan Produk

Danawarga Simple SaaS adalah versi baru dari Danawarga yang dibuat lebih ringan, lebih mudah dipakai, dan lebih fokus untuk komunitas kecil.

Produk ini bukan sekadar clone teknis dari aplikasi Danawarga lama. Produk ini mengambil logic inti yang sudah terbukti jalan, lalu menyederhanakan pengalaman pengguna agar cocok untuk komunitas kecil seperti RT, RW, paguyuban, kelompok warga, kas lingkungan, komunitas sosial, arisan, dan kelompok simpan pinjam sederhana.

Fokus utama produk:

- Iuran.
- Simpanan.
- Pinjaman.
- Arisan.
- Laporan sederhana.

Produk lama Danawarga dipakai sebagai referensi logic, bukan sebagai template penuh. Fitur yang terlalu besar, terlalu administratif, atau terlalu spesifik akan ditunda atau tidak dibawa ke versi awal.

## 2. Masalah Yang Ingin Diselesaikan

Banyak komunitas kecil masih mencatat iuran, simpanan, pinjaman, dan arisan secara manual memakai buku, Excel, chat WhatsApp, atau catatan pribadi bendahara. Cara ini bisa berjalan, tetapi sering menimbulkan masalah:

- Warga tidak tahu status tagihan atau pembayaran mereka.
- Admin sulit mengecek siapa yang sudah bayar dan belum bayar.
- Bukti transfer tersebar di chat.
- Koordinator lapangan mencatat pembayaran cash, tetapi rekap ke bendahara lambat.
- Simpan pinjam sulit dipantau karena bercampur dengan kas lain.
- Arisan sulit direkap jika peserta punya slot lebih dari satu.
- Laporan bulanan harus dibuat manual dan rawan salah.
- Aplikasi keuangan yang terlalu lengkap terasa rumit untuk komunitas kecil.

Danawarga Simple SaaS harus menyelesaikan masalah ini tanpa membuat admin dan warga merasa sedang memakai sistem akuntansi besar.

## 3. Tujuan Produk

Tujuan utama:

- Membuat aplikasi komunitas kecil yang mudah dipakai warga dan admin.
- Menyediakan pencatatan iuran, simpanan, pinjaman, dan arisan dalam satu sistem.
- Menjaga logic keuangan penting dari Danawarga lama, terutama iuran, pembayaran transfer, koordinator, simpan pinjam, dan arisan.
- Mengurangi menu, istilah, langkah, dan konfigurasi yang tidak perlu.
- Menjadikan ledger transaksi sebagai sumber kebenaran utama untuk saldo dan laporan.

Tujuan non-teknis:

- Warga bisa paham status kewajibannya tanpa perlu bertanya ke admin.
- Admin bisa mencatat pembayaran harian dengan cepat.
- Bendahara bisa melihat posisi kas dan piutang secara ringkas.
- Komunitas bisa mulai memakai aplikasi tanpa onboarding panjang.

## 4. Bukan Tujuan Produk

Versi awal tidak bertujuan menjadi aplikasi administrasi warga lengkap.

Yang tidak masuk scope awal:

- Konsep keluarga atau kepala keluarga.
- Manajemen KK dan anggota keluarga.
- Modul inventaris.
- Modul polling.
- Modul galeri.
- Modul broadcast kompleks.
- Modul nomor penting.
- Modul donasi terpisah.
- Modul kearsipan.
- Modul kata warga atau aspirasi.
- Modul SINOMAN.
- Struktur role organisasi yang terlalu banyak.
- Multi-cabang organisasi yang kompleks.
- Approval workflow yang terlalu panjang.
- Accounting formal penuh seperti jurnal umum, COA lengkap, atau tutup buku kompleks.

Jika fitur tersebut dibutuhkan nanti, harus masuk fase lanjutan setelah MVP stabil.

## 5. Target Pengguna

### 5.1 Warga

Warga adalah pengguna yang membayar iuran, menabung, mengajukan pinjaman, membayar angsuran, atau mengikuti arisan.

Kebutuhan warga:

- Melihat tagihan iuran.
- Melihat status pembayaran.
- Mengirim bukti transfer.
- Melihat saldo simpanan jika fitur simpanan aktif.
- Melihat status pinjaman dan angsuran jika fitur pinjaman aktif.
- Melihat status arisan jika fitur arisan aktif.
- Menggunakan aplikasi dari HP dengan tampilan sederhana.

### 5.2 Admin atau Bendahara

Admin mengatur data anggota, mencatat pembayaran, memverifikasi transfer, mengelola simpan pinjam, mengelola arisan, dan melihat laporan.

Kebutuhan admin:

- Setup komunitas dengan cepat.
- Menambahkan anggota tanpa struktur keluarga.
- Membuat iuran rutin.
- Mencatat pembayaran cash.
- Memverifikasi pembayaran transfer.
- Mengelola pembayaran via koordinator.
- Mengaktifkan simpanan, pinjaman, atau keduanya.
- Mengelola arisan.
- Melihat laporan kas, tagihan, piutang, dan arisan.

### 5.3 Koordinator

Koordinator adalah pengguna opsional yang membantu mengumpulkan pembayaran cash dari beberapa anggota.

Kebutuhan koordinator:

- Melihat daftar anggota yang menjadi tanggung jawabnya.
- Mencatat pembayaran cash.
- Melihat total kas yang belum disetor ke bendahara.
- Membuat setoran ke admin atau bendahara.

## 6. Prinsip Produk

1. Mobile-first.
2. Sedikit menu, tetapi jelas.
3. Warga hanya melihat yang relevan untuk dirinya.
4. Admin hanya diberi konfigurasi yang benar-benar dibutuhkan.
5. Semua uang masuk dan keluar harus tercatat sebagai transaksi.
6. Saldo dihitung dari ledger transaksi, bukan dari angka manual tersembunyi.
7. Logic Danawarga lama boleh dipakai jika sudah terbukti, tetapi UI dan alurnya harus disederhanakan.
8. Setiap fitur utama bisa aktif atau nonaktif per komunitas.
9. Bahasa aplikasi harus sederhana, tidak terlalu akuntansi.
10. Aplikasi harus nyaman untuk komunitas kecil yang tidak punya staf administrasi khusus.

## 7. Modul Utama

### 7.1 Modul Anggota Sederhana

Modul anggota hanya menyimpan data individu.

Data minimal anggota:

- Nama.
- Nomor HP.
- Alamat atau keterangan opsional.
- Status aktif atau nonaktif.
- Koordinator opsional.
- Tanggal bergabung opsional.

Tidak ada konsep keluarga, kepala keluarga, atau anggota keluarga.

Fungsi utama:

- Tambah anggota.
- Edit anggota.
- Nonaktifkan anggota.
- Cari anggota.
- Filter berdasarkan status atau koordinator.
- Import sederhana dari CSV jika dibutuhkan.

### 7.2 Modul Iuran

Modul iuran mengikuti logic Danawarga sekarang, tetapi dibuat lebih mudah digunakan.

Kemampuan utama:

- Membuat jenis iuran.
- Menentukan nominal iuran.
- Menentukan periode iuran, misalnya bulanan, mingguan, atau sekali bayar.
- Menentukan apakah iuran wajib untuk semua anggota atau hanya anggota tertentu.
- Mencatat pembayaran langsung oleh admin.
- Menerima pembayaran transfer dari warga.
- Mendukung approval pembayaran transfer.
- Mendukung pembayaran melalui koordinator.
- Menampilkan status lunas, sebagian, belum bayar, atau menunggu verifikasi.
- Menghindari pembayaran dobel untuk periode dan jenis iuran yang sama.

Alur pembayaran iuran:

1. Admin membuat jenis iuran.
2. Sistem menghasilkan tagihan untuk anggota sesuai aturan.
3. Warga dapat membayar langsung ke admin, melalui transfer, atau melalui koordinator.
4. Jika transfer, warga upload bukti atau mengisi referensi pembayaran.
5. Admin memverifikasi pembayaran.
6. Setelah diverifikasi, transaksi masuk ke ledger.
7. Status tagihan berubah menjadi lunas atau sebagian.

Alur koordinator:

1. Admin menetapkan koordinator untuk anggota tertentu.
2. Koordinator melihat daftar tagihan anggota di bawahnya.
3. Koordinator mencatat pembayaran cash dari anggota.
4. Pembayaran masuk ke kas koordinator sementara.
5. Koordinator menyetor ke bendahara.
6. Admin atau bendahara menyetujui setoran.
7. Setelah disetujui, transaksi masuk ke kas komunitas.

Catatan penting:

- Logic iuran lama Danawarga menjadi referensi utama.
- Pending transfer harus mengunci tagihan agar tidak dibayar dobel.
- Pembayaran koordinator harus jelas membedakan cash di koordinator dan kas yang sudah diterima bendahara.

### 7.3 Modul Simpanan

Modul simpanan bisa aktif sendiri tanpa pinjaman.

Kemampuan utama:

- Mencatat setoran simpanan anggota.
- Mencatat penarikan simpanan anggota.
- Menampilkan saldo simpanan per anggota.
- Menampilkan total simpanan seluruh anggota.
- Mendukung pembayaran cash atau transfer.
- Mendukung approval untuk transaksi transfer.

Jenis simpanan awal:

- Simpanan sukarela.
- Simpanan wajib opsional jika komunitas membutuhkan.

Alur setoran simpanan:

1. Anggota atau admin memilih anggota.
2. Nominal setoran dicatat.
3. Jika transfer, transaksi menunggu approval.
4. Setelah valid, saldo simpanan anggota bertambah.
5. Ledger kas bertambah.

Alur penarikan simpanan:

1. Admin mencatat pengajuan atau transaksi penarikan.
2. Sistem mengecek saldo simpanan anggota.
3. Jika cukup, penarikan dicatat.
4. Saldo simpanan anggota berkurang.
5. Ledger kas berkurang.

### 7.4 Modul Pinjaman

Modul pinjaman bisa aktif sendiri tanpa simpanan, tetapi secara default disarankan dipakai bersama simpanan.

Mode aktivasi:

- Simpanan saja.
- Pinjaman saja.
- Simpan pinjam.

Kemampuan utama:

- Mencatat pengajuan pinjaman.
- Menyetujui atau menolak pinjaman.
- Mencairkan pinjaman setelah disetujui.
- Mencatat angsuran.
- Menampilkan sisa pinjaman.
- Menampilkan riwayat pembayaran.
- Menampilkan total piutang aktif.
- Mengatur tenor, cicilan, atau skema pembayaran sederhana.

Alur pinjaman:

1. Admin atau anggota membuat pengajuan pinjaman.
2. Admin mengecek kapasitas dana.
3. Admin menyetujui atau menolak.
4. Jika disetujui, admin mencairkan pinjaman.
5. Saat pencairan, ledger kas berkurang dan piutang bertambah.
6. Saat angsuran dibayar, kas bertambah dan piutang berkurang.
7. Pinjaman selesai jika sisa pinjaman nol.

Prinsip logic:

- Pencairan pinjaman tidak dianggap biaya.
- Angsuran pinjaman tidak dianggap pendapatan murni.
- Sistem harus membedakan kas, piutang, dan kapasitas dana.
- Jika memakai sumber dana simpanan, logic Danawarga lama terkait kapasitas pinjaman dapat dijadikan referensi.

### 7.5 Modul Arisan

Modul arisan mengikuti logic Danawarga sekarang, terutama konsep peserta multi-slot.

Kemampuan utama:

- Membuat grup arisan.
- Menentukan nominal iuran arisan.
- Menambahkan peserta.
- Mendukung peserta dengan lebih dari satu slot.
- Membuat putaran arisan.
- Mencatat pembayaran iuran arisan.
- Mencatat pemenang per slot.
- Mencatat pencairan dana arisan.
- Menampilkan status peserta yang sudah menang dan belum menang.

Alur arisan:

1. Admin membuat grup arisan.
2. Admin menentukan nominal, peserta, dan jumlah slot.
3. Sistem menghitung total pot berdasarkan jumlah slot.
4. Pembayaran iuran arisan dicatat per periode atau putaran.
5. Admin mencatat pemenang.
6. Jika peserta punya lebih dari satu slot, hanya slot yang menang yang dianggap selesai.
7. Pencairan dana arisan dicatat sebagai transaksi keluar dari dana arisan.

Catatan penting:

- Dana arisan dipisahkan dari dana iuran dan simpan pinjam.
- Dana arisan tidak boleh otomatis dipakai untuk pinjaman umum.
- Status menang dihitung per slot, bukan per orang.

### 7.6 Modul Laporan

Laporan harus sederhana dan langsung menjawab kebutuhan admin.

Laporan MVP:

- Ringkasan kas.
- Laporan iuran.
- Daftar tunggakan iuran.
- Laporan simpanan.
- Laporan pinjaman dan piutang.
- Laporan arisan.
- Riwayat transaksi.
- Export CSV atau PDF sederhana.

Prinsip laporan:

- Tampilkan angka yang bisa dipahami pengguna non-akuntansi.
- Pisahkan kas tersedia, piutang, dan dana arisan.
- Jangan mencampur saldo cache dengan ledger.
- Tampilkan saldo awal, pemasukan, pengeluaran, dan saldo akhir ledger.
- Beri filter tanggal dan modul.

## 8. Role Dan Hak Akses

Role awal:

- Owner.
- Admin atau Bendahara.
- Koordinator.
- Anggota.

Owner:

- Mengatur komunitas.
- Mengatur fitur aktif.
- Mengatur admin.
- Melihat semua laporan.

Admin atau Bendahara:

- Mengelola anggota.
- Mengelola iuran.
- Mengelola simpanan dan pinjaman.
- Mengelola arisan.
- Approve transfer.
- Approve setoran koordinator.
- Melihat laporan.

Koordinator:

- Melihat anggota yang ditugaskan.
- Mencatat pembayaran cash.
- Membuat setoran ke bendahara.
- Melihat status setoran sendiri.

Anggota:

- Melihat tagihan dan status pembayaran sendiri.
- Mengirim bukti transfer.
- Melihat simpanan sendiri jika aktif.
- Melihat pinjaman sendiri jika aktif.
- Melihat status arisan sendiri jika aktif.

## 9. Onboarding Komunitas

Onboarding harus pendek.

Langkah awal:

1. Buat komunitas.
2. Pilih fitur aktif: iuran, simpanan, pinjaman, arisan.
3. Tambah anggota.
4. Buat iuran pertama.
5. Atur simpanan atau pinjaman jika aktif.
6. Buat grup arisan jika aktif.
7. Undang anggota.

Sistem harus bisa berjalan walaupun hanya modul iuran yang aktif.

## 10. Struktur Navigasi MVP

Navigasi admin:

- Dashboard.
- Anggota.
- Iuran.
- Simpan Pinjam.
- Arisan.
- Transaksi.
- Laporan.
- Pengaturan.

Jika fitur tidak aktif, menu disembunyikan.

Navigasi anggota:

- Beranda.
- Tagihan.
- Pembayaran.
- Simpanan.
- Pinjaman.
- Arisan.
- Profil.

Menu anggota juga mengikuti fitur yang aktif.

## 11. Dashboard

Dashboard admin harus menampilkan:

- Total kas tersedia.
- Tagihan iuran belum dibayar.
- Pembayaran menunggu verifikasi.
- Kas di koordinator yang belum disetor.
- Total simpanan anggota jika aktif.
- Total piutang pinjaman jika aktif.
- Ringkasan arisan aktif jika aktif.
- Aktivitas transaksi terbaru.

Dashboard anggota harus menampilkan:

- Tagihan yang perlu dibayar.
- Status transfer menunggu verifikasi.
- Saldo simpanan jika aktif.
- Sisa pinjaman jika aktif.
- Status arisan jika aktif.

## 12. Data Model Konseptual

Entitas utama:

- Tenant atau komunitas.
- User.
- Member atau anggota.
- Coordinator assignment.
- Contribution type atau jenis iuran.
- Contribution bill atau tagihan iuran.
- Payment.
- Transfer approval.
- Coordinator collection.
- Saving account.
- Saving transaction.
- Loan.
- Loan installment.
- Arisan group.
- Arisan participant.
- Arisan slot.
- Arisan round.
- Ledger transaction.
- Fund atau dompet dana.

Prinsip data:

- Semua transaksi uang masuk dan keluar masuk ke ledger.
- Saldo fund dihitung dari ledger.
- Saldo simpanan anggota dihitung dari transaksi simpanan.
- Sisa pinjaman dihitung dari pencairan dan angsuran.
- Status tagihan dihitung dari pembayaran yang valid.

## 13. Prinsip Ledger Dan Saldo

Ledger adalah sumber kebenaran utama.

Jenis transaksi minimal:

- Saldo awal.
- Iuran masuk.
- Simpanan masuk.
- Penarikan simpanan.
- Pencairan pinjaman.
- Angsuran pinjaman.
- Iuran arisan.
- Pencairan arisan.
- Pengeluaran umum.
- Koreksi saldo.

Aturan saldo:

- Kas bertambah saat ada transaksi masuk yang sudah valid.
- Kas berkurang saat ada transaksi keluar yang sudah valid.
- Pencairan pinjaman mengurangi kas dan menambah piutang.
- Angsuran pinjaman menambah kas dan mengurangi piutang.
- Dana arisan dipisah dari dana umum.
- Transaksi pending tidak mempengaruhi saldo final.
- Transaksi ditolak tidak mempengaruhi saldo.

## 14. Platform Teknis Dan Deployment

Produk baru disarankan tetap memakai stack yang sederhana dan cepat dikerjakan.

Stack utama:

- Frontend: React + Vite.
- Backend/database/auth/storage: Supabase.
- Hosting frontend: Netlify.
- Database: PostgreSQL via Supabase.
- File storage: Supabase Storage untuk bukti transfer dan bukti setoran.
- Realtime opsional: Supabase Realtime untuk notifikasi admin jika ada pembayaran masuk.
- PWA opsional sejak awal, tetapi jangan sampai service worker lama membuat data kacau.

Prinsip teknis:

- Frontend harus mobile-first.
- Business logic penting jangan hanya hidup di UI.
- Validasi transaksi penting harus ada di database atau service layer.
- Semua tabel wajib punya `tenant_id`.
- Semua query data tenant harus memakai filter `tenant_id`.
- Row Level Security harus aktif untuk data tenant.
- File bukti bayar harus tersimpan dengan path yang mengandung `tenant_id`.
- Netlify hanya untuk hosting frontend, bukan sumber logic bisnis.
- Supabase menjadi sumber data utama.
- LocalStorage boleh dipakai hanya sebagai cache ringan, bukan sumber kebenaran.

Environment variable minimal:

- `VITE_SUPABASE_URL`.
- `VITE_SUPABASE_ANON_KEY`.
- `VITE_APP_ENV`.
- `VITE_APP_VERSION`.

Rekomendasi Netlify:

- Build command: `npm run build`.
- Publish directory: `dist`.
- Redirect SPA: semua route diarahkan ke `index.html`.
- Environment variable diatur per site.
- Deploy preview boleh dipakai untuk uji sebelum production.

Rekomendasi Supabase:

- Gunakan Supabase Auth untuk login owner, admin, koordinator, dan anggota.
- Gunakan tabel `profiles` untuk menghubungkan user auth ke tenant dan role.
- Gunakan RLS agar anggota hanya melihat data dirinya.
- Gunakan Supabase Storage bucket khusus bukti pembayaran.
- Gunakan database function atau trigger untuk proteksi anti-duplikat transaksi penting.
- Gunakan migration SQL sejak awal, jangan membuat schema manual lewat dashboard saja.

Minimal tabel utama:

- `tenants`.
- `profiles`.
- `members`.
- `coordinator_assignments`.
- `funds`.
- `ledger_transactions`.
- `contribution_types`.
- `contribution_bills`.
- `payment_reports`.
- `coordinator_collections`.
- `savings_accounts`.
- `savings_transactions`.
- `loans`.
- `loan_payments`.
- `arisan_groups`.
- `arisan_participants`.
- `arisan_rounds`.
- `arisan_winners`.
- `app_settings`.

Catatan untuk AI builder:

- Jangan menyalin semua tabel Danawarga lama.
- Ambil konsep dan logic-nya, lalu buat schema baru yang lebih kecil.
- Jangan membawa modul keluarga, inventaris, polling, arsip, gallery, SINOMAN, dan fitur komunitas tambahan.
- Semua fitur harus bisa diaktifkan atau dimatikan per tenant lewat `app_settings`.

## 15. Detail Logic Bisnis Untuk Builder

Bagian ini adalah handoff logic agar developer atau AI lain tidak perlu memahami seluruh codebase Danawarga lama dari nol.

### 15.1 Konsep Tenant

Setiap komunitas adalah satu tenant.

Aturan:

- Semua data operasional wajib punya `tenant_id`.
- User bisa menjadi anggota atau admin pada satu atau lebih tenant, tetapi MVP boleh membatasi satu user satu tenant.
- Tenant punya pengaturan fitur aktif:
  - `iuran_enabled`.
  - `savings_enabled`.
  - `loans_enabled`.
  - `arisan_enabled`.
  - `coordinator_enabled`.
- Jika fitur nonaktif, menu, form, laporan, dan data terkait disembunyikan dari UI.

### 15.2 Konsep Anggota

Anggota adalah individu, bukan keluarga.

Aturan:

- Satu anggota punya satu identitas utama.
- Anggota boleh belum punya akun login.
- Anggota yang belum login tetap bisa dikelola admin.
- Jika anggota login, akun user dihubungkan ke `member_id`.
- Status anggota minimal: `ACTIVE`, `INACTIVE`.
- Anggota nonaktif tidak mendapat tagihan baru, tetapi riwayat lama tetap ada.

### 15.3 Konsep Fund atau Dompet

Fund adalah kantong dana internal.

Fund minimal:

- `GENERAL` untuk kas umum/iuran.
- `SAVINGS` untuk simpanan jika fitur simpanan aktif.
- `LOANS` opsional jika pinjaman ingin dipisahkan dari simpanan.
- `ARISAN-{group_id}` untuk tiap grup arisan.

Aturan:

- Saldo fund dihitung dari ledger.
- `funds.balance` jika ada hanya cache, bukan sumber kebenaran.
- Dana arisan tidak boleh dipakai untuk pinjaman.
- Fund yang ditandai `can_lend = false` tidak masuk kapasitas pinjaman.
- Jika MVP ingin sangat sederhana, pakai satu fund utama plus fund arisan terpisah.

### 15.4 Logic Iuran

Iuran adalah tagihan komunitas kepada anggota.

Jenis iuran:

- Iuran rutin bulanan.
- Iuran sekali bayar.
- Iuran opsional untuk anggota tertentu.

Status tagihan:

- `UNPAID`.
- `PARTIAL`.
- `PAID`.
- `PENDING_VERIFICATION`.

Aturan tagihan:

- Tagihan dibuat per anggota, jenis iuran, dan periode.
- Periode bulanan disimpan dalam format stabil, misalnya `YYYY-MM`.
- Kombinasi `tenant_id + member_id + contribution_type_id + period` harus unik untuk tagihan rutin.
- Jika anggota punya transfer pending untuk tagihan tertentu, tagihan tidak boleh dibayar dobel.
- Pembayaran sebagian boleh jika fitur partial payment diaktifkan; jika tidak, nominal harus sama dengan tagihan.

Metode bayar:

- Cash langsung ke admin.
- Transfer oleh anggota.
- Cash lewat koordinator.

Cash langsung:

1. Admin memilih anggota dan tagihan.
2. Admin memasukkan nominal bayar.
3. Sistem membuat payment valid.
4. Sistem membuat ledger transaksi masuk.
5. Status tagihan diperbarui.

Transfer:

1. Anggota memilih tagihan.
2. Anggota upload bukti transfer.
3. Sistem membuat `payment_report` dengan status `PENDING`.
4. Tagihan terkait ditandai `PENDING_VERIFICATION`.
5. Admin melihat daftar bukti transfer.
6. Jika disetujui, sistem membuat payment valid dan ledger masuk.
7. Jika ditolak, tagihan kembali ke status sebelumnya.

Anti-duplikat transfer:

- Satu `payment_report` hanya boleh diproses satu kali.
- Saat admin klik approve, sistem harus re-check status terbaru.
- Jika status bukan `PENDING`, jangan membuat transaksi.
- Ledger harus menyimpan referensi `payment_report_id`.
- Database sebaiknya punya unique constraint untuk mencegah ledger dobel dari report yang sama.

### 15.5 Logic Koordinator

Koordinator adalah pengumpul pembayaran cash sebelum dana disetor ke bendahara.

Konsep:

- Koordinator punya daftar anggota tanggung jawab.
- Koordinator mencatat pembayaran dari anggota.
- Dana yang terkumpul belum dianggap masuk kas utama sampai disetor dan disetujui.

Status setoran koordinator:

- `DRAFT` atau belum dikirim.
- `PENDING`.
- `APPROVED`.
- `REJECTED`.

Alur:

1. Koordinator mencatat pembayaran anggota.
2. Sistem menyimpan item pembayaran dalam batch setoran.
3. Saldo tagihan anggota boleh tampil sebagai "dibayar ke koordinator" atau "menunggu setoran".
4. Koordinator mengirim batch setoran ke bendahara.
5. Bendahara memeriksa nominal dan bukti.
6. Jika approved, sistem membuat payment valid dan ledger masuk.
7. Jika rejected, item kembali bisa dikoreksi.

Aturan penting:

- Pembayaran koordinator pending belum boleh menambah kas utama.
- Setoran koordinator harus punya daftar item, bukan hanya nominal total.
- Setiap item harus jelas: anggota, jenis iuran/arisan, periode, nominal, fund tujuan.
- Approval batch harus idempotent, tidak boleh membuat ledger dobel.

### 15.6 Logic Simpanan

Simpanan adalah saldo milik anggota.

Jenis simpanan:

- Sukarela.
- Wajib opsional.

Aturan setoran:

- Setoran simpanan menambah saldo simpanan anggota.
- Setoran simpanan menambah kas/fund simpanan.
- Transfer simpanan harus lewat approval seperti transfer iuran.
- Ledger transaksi masuk harus terkait `member_id` dan jenis simpanan.

Aturan penarikan:

- Penarikan tidak boleh melebihi saldo simpanan tersedia.
- Penarikan dapat memakai status approval jika warga mengajukan sendiri.
- Jika admin mencatat langsung, penarikan boleh langsung final.
- Penarikan final mengurangi saldo simpanan anggota dan mengurangi kas/fund simpanan.

Rumus:

```text
saldo_simpanan_anggota =
  total_setoran_simpanan_valid
  - total_penarikan_simpanan_valid
```

### 15.7 Logic Pinjaman

Pinjaman adalah piutang komunitas kepada anggota.

Mode fitur:

- Simpanan saja: hanya simpanan dan penarikan.
- Pinjaman saja: hanya pinjaman dan angsuran.
- Simpan pinjam: simpanan dan pinjaman aktif bersama.

Status pinjaman:

- `DRAFT` atau pengajuan.
- `PENDING`.
- `APPROVED`.
- `DISBURSED` atau aktif.
- `LATE`.
- `PAID`.
- `REJECTED`.

Alur pinjaman:

1. Anggota atau admin membuat pengajuan.
2. Admin mengecek nominal, tujuan, tenor, dan kemampuan dana.
3. Admin approve atau reject.
4. Setelah approve, pinjaman belum mengurangi kas.
5. Kas baru berkurang saat pencairan.
6. Setelah pencairan, pinjaman menjadi aktif dan piutang bertambah.
7. Setiap angsuran mengurangi piutang dan menambah kas.
8. Jika sisa pokok nol, status menjadi lunas.

Aturan ledger:

- Pencairan pinjaman adalah kas keluar.
- Pencairan pinjaman bukan biaya operasional.
- Pencairan menambah piutang.
- Angsuran pokok adalah kas masuk dan mengurangi piutang.
- Jasa admin/bunga jika ada dicatat terpisah dari pokok.

Rumus:

```text
sisa_pinjaman =
  jumlah_pencairan
  - total_angsuran_pokok_valid
```

```text
kas_tersedia_untuk_pinjaman =
  saldo_fund_yang_boleh_dipinjam
  - piutang_aktif
  - dana_cadangan
```

Catatan:

- Untuk MVP, bunga/jasa boleh dibuat opsional.
- Jika jasa admin aktif, simpan sebagai komponen berbeda dari pokok.
- Jangan mencampur pembayaran pokok dengan pendapatan jasa.

### 15.8 Logic Arisan

Arisan adalah grup dana terpisah dengan peserta dan slot.

Konsep utama:

- Satu grup arisan punya satu fund sendiri.
- Peserta bisa punya lebih dari satu slot.
- Iuran arisan dihitung per slot.
- Pemenang dihitung per slot, bukan per orang.

Rumus:

```text
total_slot = jumlah seluruh slot peserta aktif
```

```text
iuran_peserta_per_periode =
  nominal_iuran_per_slot * jumlah_slot_peserta
```

```text
pot_arisan =
  nominal_iuran_per_slot * total_slot
```

```text
sisa_slot_belum_menang =
  jumlah_slot_peserta - jumlah_kemenangan_peserta
```

Aturan:

- Dana arisan tidak boleh masuk kapasitas pinjaman.
- Setoran arisan masuk ke fund arisan terkait.
- Pencairan pemenang keluar dari fund arisan terkait.
- Pemenang tidak boleh menang melebihi jumlah slotnya.
- Jika peserta punya 2 slot dan baru menang 1 kali, peserta masih punya 1 slot aktif.
- Putaran baru hanya boleh dimulai jika putaran sebelumnya sudah selesai atau saldo fund arisan sudah dibereskan sesuai aturan komunitas.

Alur:

1. Admin membuat grup arisan.
2. Admin menambahkan peserta dan jumlah slot.
3. Sistem membuat fund arisan.
4. Admin atau koordinator mencatat iuran arisan.
5. Admin mencatat pemenang.
6. Sistem mencatat history pemenang per slot/per draw.
7. Admin mencatat pencairan dana arisan.

### 15.9 Logic Laporan

Laporan harus diambil dari ledger dan data status, bukan dari angka manual.

Laporan kas:

```text
saldo_akhir =
  saldo_awal
  + total_kas_masuk_valid
  - total_kas_keluar_valid
```

Laporan iuran:

- Total tagihan.
- Total sudah dibayar.
- Total belum dibayar.
- Total menunggu verifikasi.
- Daftar anggota menunggak.

Laporan simpanan:

- Total saldo simpanan semua anggota.
- Saldo per anggota.
- Setoran periode.
- Penarikan periode.

Laporan pinjaman:

- Total pinjaman aktif.
- Total piutang.
- Angsuran diterima periode.
- Pinjaman lunas.
- Pinjaman terlambat jika fitur jatuh tempo aktif.

Laporan arisan:

- Saldo fund arisan.
- Total setoran arisan.
- Pemenang per putaran.
- Peserta belum menang.
- Peserta dengan sisa slot.

### 15.10 Status Pending Tidak Mengubah Saldo

Semua transaksi pending hanya mempengaruhi status tampilan, bukan saldo final.

Contoh pending:

- Bukti transfer menunggu approval.
- Setoran koordinator menunggu approval.
- Pengajuan penarikan menunggu approval.
- Pinjaman disetujui tetapi belum dicairkan.

Saldo final baru berubah setelah transaksi final/approved/cair.

### 15.11 Sumber Logic Dari Danawarga Lama

Jika builder perlu melihat logic lama, area referensi utama di repo Danawarga lama adalah:

- Iuran, transfer, approval, dan setoran koordinator: `src/pages/TransaksiPage.jsx` dan `src/store/appStore.js`.
- Ledger, fund, saldo, kapasitas pinjaman, dan arisan helper: `src/utils.js`.
- Pinjaman approval, pencairan, dan angsuran: `src/store/appStore.js`.
- Dashboard dan ringkasan fund: `src/pages/Dashboard.jsx`.
- Laporan RT dan saldo: `src/pages/LaporanRTPage.jsx`.
- Arisan: `src/pages/ArisanPage.jsx`, `src/store/appStore.js`, dan helper arisan di `src/utils.js`.

Builder tidak perlu menyalin UI lama. Yang perlu diambil adalah aturan bisnisnya.

## 16. MVP

MVP harus cukup untuk komunitas kecil memakai aplikasi secara nyata.

Scope MVP:

- Login dan tenant sederhana.
- Role owner, admin, koordinator, anggota.
- Data anggota tanpa keluarga.
- Modul iuran dengan cash, transfer, dan koordinator.
- Modul simpanan dasar.
- Modul pinjaman dasar.
- Mode aktivasi simpanan saja, pinjaman saja, atau simpan pinjam.
- Modul arisan multi-slot.
- Dashboard admin dan anggota.
- Approval transfer.
- Approval setoran koordinator.
- Riwayat transaksi.
- Laporan ringkas.
- Export CSV.

Yang boleh ditunda setelah MVP:

- Import CSV lanjutan.
- PDF laporan formal.
- Notifikasi WhatsApp.
- Notifikasi push.
- Multi-bahasa.
- Integrasi payment gateway.
- Rekonsiliasi bank otomatis.
- Template laporan resmi.
- Audit log detail.

## 17. Kriteria Keberhasilan

Produk dianggap berhasil jika:

- Admin bisa setup komunitas pertama dalam kurang dari 15 menit.
- Warga bisa melihat tagihan dan mengirim bukti bayar tanpa pelatihan khusus.
- Admin bisa mencatat pembayaran iuran cash dalam kurang dari 30 detik.
- Admin bisa memverifikasi transfer dengan jelas.
- Koordinator bisa mencatat pembayaran dan setor kas tanpa rekap manual.
- Laporan bulanan bisa dibuat tanpa hitung manual di Excel.
- Tidak ada menu besar yang tidak relevan untuk komunitas kecil.
- Saldo kas, piutang, dan dana arisan bisa dijelaskan dari ledger.

## 18. Risiko Produk

Risiko utama:

- Logic lama terlalu banyak ikut terbawa sehingga produk baru tetap terasa berat.
- Simpanan, pinjaman, dan arisan bercampur dalam UI sehingga pengguna bingung.
- Admin komunitas kecil tidak paham istilah keuangan.
- Ledger terlalu teknis jika ditampilkan mentah ke pengguna.
- Koordinator menambah kompleksitas jika tidak dibuat sederhana.
- Data lama dari Danawarga tidak bisa langsung dimigrasi tanpa audit.

Mitigasi:

- Mulai dari iuran sebagai flow paling penting.
- Buat fitur aktif/nonaktif sejak awal.
- Pisahkan mode admin dan warga secara jelas.
- Pakai istilah sederhana di UI.
- Simpan logic kompleks di belakang layar.
- Jangan memigrasikan semua fitur lama.

## 19. Pertanyaan Terbuka

Pertanyaan yang perlu diputuskan sebelum eksekusi teknis:

- Nama produk tetap Danawarga atau dibuat nama baru?
- Target awal hanya Indonesia atau disiapkan global sejak awal?
- Apakah tenant wajib punya satu rekening/kas utama atau bisa multi-dompet sejak MVP?
- Apakah anggota wajib login, atau bisa akses via link/token sederhana?
- Apakah pembayaran transfer cukup upload bukti manual, atau perlu nomor referensi unik?
- Apakah pinjaman perlu bunga/jasa sejak MVP, atau cukup pokok dan angsuran?
- Apakah simpanan wajib perlu ditagihkan otomatis seperti iuran?
- Apakah laporan PDF masuk MVP atau cukup CSV dulu?

## 20. Rekomendasi Eksekusi

Urutan eksekusi yang disarankan:

1. Desain data model baru yang lebih kecil.
2. Bangun tenant, user, role, dan anggota.
3. Bangun ledger dan fund sederhana.
4. Bangun modul iuran lengkap dengan cash, transfer, dan koordinator.
5. Bangun dashboard admin dan anggota.
6. Bangun simpanan.
7. Bangun pinjaman.
8. Bangun arisan.
9. Bangun laporan ringkas.
10. Baru pertimbangkan migrasi atau import dari Danawarga lama.

Prioritas pertama adalah membuat iuran terasa sangat mudah. Jika iuran sudah enak dipakai, modul simpan pinjam dan arisan bisa menyusul dengan pola yang sama.
