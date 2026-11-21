# Analisis selisih saldo dompet

## Bukti kasus

Hasil audit pengguna untuk tenant `mp5qe6rt1c1k`, dompet `FUND-AR-mp6jcxku`:

- 174 transaksi, masuk Rp8.870.000, keluar Rp7.220.000, netto Rp1.650.000.
- Saldo tersimpan Rp1.750.000: selisih Rp100.000.
- Rp50.000 akhir September adalah setoran Oktober lebih awal, bukan selisih.
- Pengguna sudah menjalankan koreksi saldo. Tidak ada log historis yang membuktikan waktu atau event penyebab awal.

## Temuan yang dapat direproduksi

Saat analisis awal, `scripts/diagnose-realtime-fund-balance.mjs` mengeksekusi callback realtime dan fungsi setFunds dari kode sebelum perbaikan, memakai state dan penulis database tiruan. Tidak ada koneksi Supabase. Setelah perbaikan, skrip tersebut menjadi pintasan tes regresi perilaku yang benar; hasil reproduksi lama dicatat di bawah.

Urutan pertama: saldo Rp1.550.000, transaksi masuk Rp100.000, lalu event saldo Rp1.650.000. Hasil Rp1.650.000.

Urutan kedua: saldo Rp1.550.000, event saldo Rp1.650.000 lebih dulu, lalu transaksi Rp100.000. Hasil Rp1.750.000. Penambahan manual berikutnya Rp50.000 mengirim saldo Rp1.800.000, padahal total transaksi Rp1.700.000. Selisih Rp100.000 bisa menjadi persisten melalui penulisan berikutnya.

Hasil reproduksi: arisan, RT, DONASI, LL terkena. SP tidak terkena skenario ini karena `deriveSpFundSaldo` menghitung ulang dari transaksi. Ini bukan bukti seluruh jalur SP aman.

Lokasi kode sebelum perbaikan:

- `src/lib/supabaseSync.js`: langganan funds dan transaksi memakai channel terpisah; saldo dikirim sebagai nilai absolut melalui upsert.
- `src/store/appStore.js`: callback UPDATE funds mengganti saldo; callback INSERT transaksi juga menambahkan efek transaksi ke saldo. UPDATE dan DELETE transaksi memakai pola delta serupa.
- `src/utils.js`: deriveFundsWithLedgerSaldo hanya menghitung ulang SP.
- `src/pages/LaporanPage.jsx`: saldo awal dihitung mundur dari saldo terkini. Selisih terkini ikut muncul sebagai saldo awal historis.

Ini membuktikan celah kode dengan gejala yang sesuai kasus, bukan membuktikan bahwa event historis Rp100.000 pasti terjadi melalui urutan tersebut.

## Risiko tambahan

1. Input lama memanggil sync.txn dan sync.funds secara terpisah; kegagalan salah satunya tidak menggagalkan penyimpanan lainnya. Error ditulis ke console.
2. Antrean createOrderedWriter hanya mengurutkan tulisan dalam satu instance browser. Browser/perangkat lain masih bisa menimpa saldo dengan nilai lama.
3. funds dan transaksi dimuat melalui request terpisah. Selama ada transaksi bersamaan, kedua respons tidak dijamin satu snapshot.
4. Refresh menggabungkan transaksi cloud dengan cache lokal. Transaksi yang sudah dihapus di cloud bisa tetap ada di cache yang tidak menerima event DELETE. Kegagalan fetch transaksi diperlakukan sebagai array kosong; tidak boleh langsung dijadikan dasar menghitung seluruh saldo.
5. Perpindahan transaksi antar-dompet pada event UPDATE tidak membalik efek dari dompet lama. Selisih nominal nol juga membuat perubahan dompet terlewat.

## Urutan pencegahan

1. Audit semua dompet memakai `audit-semua-dompet-saldo-readonly.sql`. Tinjau saldo awal lama sebelum koreksi; jangan menyapu saldo menjadi nol.
2. Tetapkan satu jalur otoritatif untuk saldo. Realtime menjadi pemberitahuan untuk mengambil snapshot finansial konsisten, bukan menambahkan delta di atas saldo yang mungkin sudah diperbarui. Snapshot perlu memuat seluruh saldo beserta versi yang jelas; RPC snapshot yang ada perlu ditinjau karena non-SP masih bisa bersumber dari cache funds.
3. Satukan input, koreksi, hapus, approval, pencairan, dan transfer dana melalui transaksi database atomik dengan idempotency key dan locking. Perubahan pengaturan dompet tidak boleh ikut menulis saldo.
4. Saat semua penulis sudah dimigrasikan, batasi perubahan langsung funds.saldo dari klien, termasuk PWA versi lama. Jangan menambahkan trigger penambah saldo tanpa memeriksa RPC yang sudah menambah saldo, karena akan menambah dua kali lagi.
5. Ambil histori saldo dari transaksi bertanggal dan SALDO_AWAL yang eksplisit. Tampilkan selisih rekonsiliasi sebagai selisih, bukan saldo awal diam-diam. Bedakan saldo buku, kas efektif, piutang, serta kapasitas pinjaman sesuai kebijakan aplikasi.
6. Refresh yang sukses mengganti data cloud otoritatif; transaksi lokal yang belum terkirim perlu antrean pending eksplisit, bukan digabung selamanya. Fetch gagal harus dibedakan dari ledger kosong.

## Verifikasi sebelum rilis

- Event dana/transaksi terbalik dan event yang terkirim ulang.
- Dua perangkat memasukkan transaksi bersamaan; jaringan putus dan retry.
- Koreksi nominal, hapus transaksi, dan pindah dompet.
- Multi-payment, setoran manual, pencairan arisan, angsuran, dan penarikan.
- Cache menyimpan transaksi yang sudah dihapus; pemuatan data gagal atau belum lengkap.
- Saldo awal eksplisit, laporan lintas periode, dan perhitungan khusus pinjaman.

## Implementasi lokal setelah persetujuan

- Realtime transaksi hanya memperbarui daftar transaksi, tidak lagi menambahkan/mengurangi saldo. Event saldo dengan revisi lebih lama diabaikan.
- Snapshot dana/transaksi diambil dalam satu snapshot database; respons yang mendahului perubahan lokal tidak diterapkan. Refresh otomatis hanya menyentuh dana/transaksi.
- Penulisan transaksi yang masih berjalan dilacak, diurutkan per ID, dan kegagalannya memicu pemberitahuan serta refresh. Ini bukan antrean offline persisten.
- Saldo arisan/custom dari server dipertahankan saat refresh, bukan disaring lalu diganti dompet bernilai nol.
- SQL `supabase-financial-balance-guard-10-install.sql` menyimpan saldo saat pemasangan sebagai baseline privat. Perubahan transaksi berikutnya memperbarui saldo secara atomik, termasuk koreksi, hapus, dan pindah dompet. Kiriman saldo absolut dari klien maupun penambahan kedua oleh RPC lama ditahan.
- Pengaman database diaktifkan hanya untuk semua dompet tenant `mp5qe6rt1c1k`. Saldo/riwayat tenant lain tidak dimigrasikan. Fungsi snapshot dan perbaikan sinkronisasi aplikasi dipakai bersama.
- Tidak ada rekalkulasi saldo lama, transaksi koreksi otomatis, atau perubahan rumus laporan historis. Baseline lama yang tidak berasal dari transaksi tetap dipertahankan.

Tes PostgreSQL lokal memakai PGlite lulus, termasuk pemasangan ulang, saldo/riwayat lama tetap persis sama, retry, koreksi, hapus, pindah dompet, pencairan arisan, aturan pokok pinjaman, serta pemanggilan RPC asli 01/04/08/09 (multi-payment: iuran, arisan, simpanan, donasi).

Status: perubahan tersedia di source lokal dan SQL siap ditinjau. SQL belum dijalankan ke Supabase produksi. Pengujian dua perangkat nyata, RLS produksi, dan trigger lain yang terpasang di produksi belum dilakukan. Lihat `PANDUAN-PERLINDUNGAN-SALDO.md` untuk pemasangan dan batas verifikasi.
