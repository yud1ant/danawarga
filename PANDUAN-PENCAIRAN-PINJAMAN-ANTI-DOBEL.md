# Koreksi Rahmadina dan pengaman pencairan

Status: file lokal disiapkan dan diuji. SQL belum dijalankan ke Supabase oleh agen.

## Urutan

1. Jalankan `supabase-repair-rahmadina-duplicate-disbursement.sql` di SQL Editor Supabase.
   Script menghapus hanya `mv0jinh8ccew`, mempertahankan `mv0gxysokk38`, dan menyimpan salinan utuh
   di `danawarga_private.loan_disbursement_corrections`. Hasil yang diharapkan: satu catatan,
   total Rp500.000, dan salinan audit tersedia. Nominal/sisa pinjaman dan seluruh baris dompet
   diverifikasi tidak berubah; bila berubah, koreksi rollback.
2. Jalankan `supabase-loan-disbursement-11-install.sql` sebelum deploy aplikasi baru.
   Bila ditemukan duplikat lain, instalasi berhenti tanpa mengoreksi transaksi lain otomatis.
3. Setelah kedua SQL berhasil, build lalu deploy aplikasi. Build belum dijalankan otomatis.
4. Refresh aplikasi pada perangkat pengurus. Jangan mencairkan lagi pinjaman Rahmadina untuk tes.

## Perubahan terbatas

- RPC mengunci pinjaman, mencatat seluruh sumber dana, dan mengaktifkan pinjaman dalam satu transaksi database.
- Permintaan ulang mengembalikan pencairan yang sudah ada; tidak mencatat uang keluar lagi.
- Indeks unik membatasi satu pencairan per pinjaman per dompet. Pinjaman dengan beberapa sumber dana tetap didukung.
- Total pencairan lintas dompet tidak boleh melampaui nominal pinjaman, termasuk saat klien lama mencoba mencatatnya langsung.
- Penulisan status lama tidak dapat mengembalikan pinjaman yang sudah dicairkan menjadi menunggu pencairan.
- Pencairan baru wajib memiliki hubungan ke pinjaman. Aplikasi sangat lama yang tidak mengirim loan_id harus diperbarui.
- Form menunggu respons server, tidak menutup saat gagal, dan menonaktifkan konfirmasi selama proses.
- Tidak ada fallback pencairan lokal bila RPC belum terpasang. Iuran, tabungan, dan angsuran tidak dialihkan.
- Tidak ada penambahan/pengurangan manual `funds.saldo`: pokok pinjaman mengikuti aturan kas/piutang yang sudah ada.
- Fungsi memakai `SECURITY INVOKER`, mengikuti izin/RLS tabel saat ini, bukan perubahan sistem autentikasi.

## Audit duplikat lain bila instalasi berhenti

```sql
SELECT tenant_id, loan_id, dana, count(*) AS jumlah_catatan,
       sum(jumlah) AS total, array_agg(id ORDER BY created_at, id) AS transaksi_ids
FROM public.transaksi
WHERE loan_id IS NOT NULL AND jenis_txn = 'PENGELUARAN'
  AND lower(coalesce(keterangan, '')) LIKE '%pencairan pinjaman%'
GROUP BY tenant_id, loan_id, dana
HAVING count(*) > 1;
```

Uji lokal: `node scripts/test-loan-disbursement-sql.mjs` menggunakan PostgreSQL in-memory,
termasuk SQL pengaman saldo 10 yang asli. Pengujian dua perangkat nyata dan produksi belum dilakukan.
Pemicu historis pencairan kedua (perangkat/aktor) belum terkonfirmasi; celah non-atomik dan status
lama ditemukan di kode, tetapi bukan bukti siapa yang menjalankan transaksi kedua.
