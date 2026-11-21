# Analisis Flow Kas Dawis Danawarga

Tanggal analisis: 2026-05-19

## Ringkasan

Saat ini koordinator/Dawis di Danawarga sudah bisa mencatat iuran warga sesuai wilayah Dawis-nya. Filter wilayahnya sudah berjalan: koordinator hanya melihat warga pada `user.dawis`, dan warga memakai field `dawis` atau Dawis efektif dari kepala keluarga.

Masalahnya ada di titik pencatatan iuran. Ketika koordinator menyimpan iuran, sistem langsung membuat transaksi resmi di kas utama/RT melalui `store.addTxn(...)`. Akibatnya uang yang secara lapangan masih dipegang koordinator sudah langsung masuk dashboard dan saldo dana resmi, padahal belum disetor ke bendahara.

## Struktur Saat Ini

File penting:

- `src/components/IuranForm.jsx`
- `src/components/Modal.jsx`
- `src/store/appStore.js`
- `src/utils.js`
- `src/pages/Dashboard.jsx`

Struktur role dan wilayah:

- Koordinator memakai role `koordinator`.
- Akun koordinator punya field `dawis`.
- Data warga punya field `dawis`.
- Fungsi `getEffectiveDawis(warga, familyGroups, wargaList)` dipakai untuk menentukan Dawis efektif, terutama jika warga adalah anggota keluarga dan mengikuti kepala keluarga.

## Flow Sekarang

1. Koordinator membuka menu transaksi lalu input iuran.
2. `Modal.jsx` mendeteksi role koordinator:
   - `isKolektor = user?.roles?.includes('koordinator')`
3. Daftar warga difilter:
   - admin/bendahara: semua warga
   - koordinator: warga dengan Dawis sesuai `user.dawis`
4. `IuranForm.jsx` menampilkan warga, bulan iuran, jenis iuran, nominal, dan total.
5. Saat klik Simpan, `IuranForm` memanggil `onSubmit(...)` untuk tiap item iuran.
6. Di `Modal.jsx`, `onSubmit` langsung menjalankan:
   - `store.addTxn('IURAN', d.dana, d.jumlah, d.ket, d.tgl, d.warga_id, 'reguler', d.bulan)`
7. `addTxn(...)` di `appStore.js` langsung:
   - membuat transaksi resmi di `txns`
   - menyimpan ke local state
   - sync ke Supabase tabel `transaksi`
   - update saldo `funds`
8. Dashboard membaca `funds` dan `txns`, sehingga uang langsung muncul sebagai kas resmi.

## Masalah

Flow sekarang tidak cocok dengan kondisi lapangan.

Di lapangan:

- Koordinator/Dawis mengumpulkan uang dulu dari warga.
- Uang masih berada di koordinator/Dawis.
- Setelah terkumpul atau saat jatuh tempo, uang baru disetor ke bendahara.
- Bendahara perlu review nominal dan rincian sebelum uang dianggap masuk kas resmi.

Di aplikasi saat ini:

- Begitu koordinator input iuran, uang langsung dianggap masuk kas RT/resmi.
- Dashboard langsung naik.
- Saldo dana langsung berubah.
- Histori iuran warga langsung dianggap lunas resmi.
- Belum ada tahap “belum disetor ke bendahara”.

Risiko:

- Dashboard menunjukkan saldo yang belum benar-benar diterima bendahara.
- Bendahara sulit membedakan uang fisik yang sudah diterima dan yang masih di Dawis.
- Jika ada salah setor/salah catat, koreksinya lebih rawan.
- Rekonsiliasi uang lapangan menjadi lebih sulit.

## Flow Target: Kas Dawis

Konsep baru yang disarankan: **Kas Dawis**.

Kas Dawis adalah penampung sementara untuk uang iuran yang sudah dikolek koordinator, tetapi belum diterima bendahara.

Flow target:

1. Koordinator membuka menu iuran.
2. Koordinator memilih warga, bulan, jenis iuran, dan nominal seperti sekarang.
3. Saat klik Simpan, jika role adalah `koordinator`, data tidak langsung masuk `txns`.
4. Data masuk ke koleksi sementara Kas Dawis, misalnya `dawisCollections`.
5. Status awal item: `draft` atau `collected`.
6. Koordinator bisa melihat halaman Kas Dawis:
   - total kas terkumpul belum disetor
   - daftar item iuran yang sudah dikolek
   - histori setoran ke bendahara
   - histori harus tetap tersedia di sisi koordinator, seperti pola Koordinator Sinoman
   - histori menampilkan setoran `submitted`, `accepted`, dan `rejected`
7. Ketika uang akan diserahkan, koordinator menekan tombol “Setor ke Bendahara”.
8. Sistem membuat batch setoran:
   - status `submitted`
   - berisi item iuran yang belum disetor
   - tidak terikat satu bulan, karena satu batch bisa berisi banyak bulan dan banyak warga
   - koordinator memilih metode setoran: `cash`, `qris`, atau `transfer`
   - jika metode `qris` atau `transfer`, koordinator wajib/opsional sesuai kebijakan mengunggah bukti pembayaran
9. Bendahara mendapat notifikasi bahwa ada setoran Dawis baru yang perlu direview.
   - Mekanisme notifikasi harus mengikuti pola yang sudah ada untuk laporan bayar via transfer/QRIS warga.
   - Badge merah pada menu Transaksi harus ikut menghitung batch Kas Dawis berstatus `submitted`.
   - Jika push notification/suara sudah aktif pada perangkat bendahara, event setoran Dawis harus masuk jalur notifikasi yang sama.
   - Tujuannya bendahara tidak perlu membuka menu tertentu secara manual untuk tahu ada setoran Dawis baru.
10. Bendahara memeriksa:
   - Dawis/koordinator
   - nama penyetor
   - metode setoran
   - bukti QRIS/transfer jika ada
   - jumlah item
   - jumlah warga
   - total nominal
   - rincian item iuran
11. Bendahara bisa:
   - Terima setoran
   - Tolak setoran
12. Jika diterima:
   - sistem baru membuat transaksi resmi `txns`
   - saldo `funds` baru bertambah
   - dashboard baru ikut naik
   - histori iuran warga baru resmi tercatat lunas
13. Jika ditolak:
   - batch diberi status `rejected`
   - item bisa dikembalikan ke Kas Dawis untuk diperbaiki atau dikirim ulang

## Status Data Yang Disarankan

Minimal status batch:

- `draft`: item masih di Kas Dawis, belum dikirim ke bendahara
- `submitted`: sudah diajukan/disetor ke bendahara, menunggu review
- `accepted`: sudah diterima bendahara dan masuk kas resmi
- `rejected`: ditolak bendahara

Minimal status item:

- `collected`: iuran sudah dikolek koordinator, belum disetor
- `submitted`: ikut batch yang sedang direview bendahara
- `accepted`: sudah diterima bendahara
- `rejected`: ditolak dan perlu diperbaiki/dikirim ulang

## Bentuk Data Awal

Contoh struktur batch:

```js
{
  id: 'dawis_batch_xxx',
  dawis: '1',
  coordinatorId: '...',
  coordinatorName: '...',
  depositorName: '',
  paymentMethod: 'cash', // cash | qris | transfer
  paymentProof: '',
  status: 'draft', // draft | submitted | accepted | rejected
  items: [
    {
      id: 'dawis_item_xxx',
      wargaId: '...',
      dana: '...',
      jenisIuranId: '...',
      bulan: '2026-05',
      jumlah: 3000,
      ket: 'Iuran ... Mei 2026',
      tgl: '2026-05-19'
    }
  ],
  submittedAt: '',
  acceptedAt: '',
  acceptedBy: '',
  rejectedAt: '',
  rejectedBy: '',
  transactionIds: [],
  createdAt: '...',
  updatedAt: '...'
}
```

## Perubahan Implementasi Yang Dibutuhkan

1. Tambah state/data baru untuk Kas Dawis.
   - Nama sementara: `dawisCollections`
   - Jika pakai Supabase, perlu tabel baru.

2. Ubah submit iuran di `Modal.jsx`.
   - Jika admin/bendahara: tetap `store.addTxn(...)`.
   - Jika koordinator: simpan ke `dawisCollections`, bukan `txns`.

3. Tambah action di store.
   - `addDawisCollectionItem(...)`
   - `submitDawisCollectionBatch(...)`
   - `acceptDawisCollectionBatch(...)`
   - `rejectDawisCollectionBatch(...)`

4. Tambah halaman/menu Kas Dawis untuk koordinator.
   - Tab “Collect Iuran”
   - Tab “Kas Dawis”
   - Menampilkan saldo belum disetor dan histori setoran.
   - Histori setoran koordinator wajib ada, seperti di Sinoman.
   - Histori minimal menampilkan:
     - tanggal setor
     - status setoran
     - metode setor
     - jumlah item
     - jumlah warga
     - total nominal
     - nama penyetor
     - bukti QRIS/transfer jika ada
     - catatan penolakan jika ditolak
     - tanda terima jika sudah diterima bendahara
   - Tombol “Setor ke Bendahara” menampilkan pilihan metode setor:
     - Cash/tunai
     - QRIS
     - Transfer
   - Untuk QRIS/transfer, form perlu menyediakan upload bukti atau catatan referensi pembayaran.

5. Tambah halaman review setoran untuk bendahara.
   - Daftar batch submitted.
   - Notifikasi/shortcut jika ada batch `submitted`.
   - Integrasi badge menu Transaksi mengikuti pola `transferReports` dengan status `MENUNGGU_KONFIRMASI`.
   - Rincian item dan nominal.
   - Metode setor dan bukti pembayaran jika ada.
   - Input nama penyetor.
   - Tombol Terima/Tolak.

6. Saat bendahara menerima batch:
   - panggil `addTxn(...)` untuk transaksi resmi
   - update item/batch jadi `accepted`
   - simpan `transactionIds`

7. Dashboard dan saldo utama tidak perlu banyak diubah.
   - Karena dashboard tetap membaca `txns` dan `funds`.
   - Selama item Kas Dawis belum diterima, dashboard tidak naik.

## Catatan Penting

- Batch tidak boleh terikat bulan.
- Satu batch bisa berisi beberapa warga, beberapa jenis iuran, dan beberapa bulan.
- Item yang sudah diterima bendahara tidak boleh dikirim ulang.
- Item yang masih `draft` boleh dikoreksi/dibatalkan oleh koordinator.
- Item `submitted` sebaiknya dikunci sampai bendahara menerima atau menolak.
- Histori warga sebaiknya dianggap lunas resmi setelah batch diterima bendahara, bukan saat koordinator mencatat.
- Koordinator harus tetap punya histori setoran di menu Kas Dawis agar bisa mengecek uang mana yang masih menunggu, sudah diterima, atau ditolak bendahara.
- Saat koordinator menekan “Setor ke Bendahara”, bendahara harus mendapat notifikasi atau shortcut yang mudah terlihat dari dashboard/menu transaksi.
- Notifikasi setoran Dawis harus disamakan dengan notifikasi warga setor iuran via transfer/QRIS:
  - muncul badge merah di menu Transaksi
  - masuk daftar review di halaman Transaksi
  - jika perangkat bendahara mengaktifkan push notification, kirim push seperti notifikasi pembayaran transfer/QRIS
  - jika nanti ada suara/notifikasi lokal yang dipakai oleh sistem transfer, gunakan jalur yang sama
- Danawarga sudah punya konteks QRIS/transfer, jadi setoran Dawis tidak boleh diasumsikan selalu cash. Koordinator bisa collect manual/cash dari warga, tetapi menyetor ke bendahara lewat cash, QRIS, atau transfer.
- Untuk QRIS/transfer, batch perlu menyimpan metode setoran dan bukti agar bendahara bisa verifikasi sebelum menerima.

## Pola Notifikasi Yang Harus Diikuti

Danawarga saat ini sudah punya pola notifikasi untuk warga yang melapor bayar via transfer/QRIS.

Referensi perilaku saat ini:

- `src/components/layout/AppLayout.jsx`
  - menghitung badge menu Transaksi dari `transferReports` berstatus `MENUNGGU_KONFIRMASI`
  - badge muncul untuk mode `admin`, `bendahara`, dan `koordinator`
- `src/pages/TransaksiPage.jsx`
  - menampilkan panel “Bukti Transfer Menunggu Konfirmasi”
  - bendahara/admin bisa membuka detail bukti lalu approve/reject
- `src/pages/TransferPaymentPage.jsx`
  - warga membuat laporan pembayaran via QRIS/transfer ke `transferReports`
- `src/lib/pushNotifications.js` dan Supabase function `send-push`
  - jalur push notification yang sudah tersedia

Untuk Kas Dawis, desain notifikasi sebaiknya mengikuti pola ini:

1. Ketika koordinator menekan “Setor ke Bendahara”, batch berubah menjadi `submitted`.
2. Jumlah batch `submitted` dihitung sebagai pending review, sama seperti `transferReports.status === 'MENUNGGU_KONFIRMASI'`.
3. Badge merah menu Transaksi untuk bendahara/admin ikut naik.
4. Halaman Transaksi menampilkan panel review “Setoran Kas Dawis Menunggu Konfirmasi”.
5. Jika metode setoran `qris` atau `transfer`, panel detail menampilkan bukti pembayaran.
6. Jika push notification aktif, kirim notifikasi ke bendahara/admin dengan target halaman `/transaksi`.
7. Setelah bendahara menerima atau menolak, badge berkurang.

## Kesimpulan

Flow Danawarga sekarang sudah benar dari sisi pembatasan wilayah Dawis, tetapi belum benar dari sisi arus uang.

Perbaikan yang disarankan adalah memisahkan:

- **Kas Dawis**: uang sudah dikolek koordinator, belum diterima bendahara.
- **Kas Utama/RT**: uang sudah diterima bendahara dan tercatat resmi.

Dengan begitu dashboard, saldo dana, dan histori iuran akan mencerminkan uang yang benar-benar sudah masuk ke bendahara.
