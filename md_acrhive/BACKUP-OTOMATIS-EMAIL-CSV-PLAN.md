# Plan Backup Otomatis CSV Transaksi Harian

Dokumen ini menjelaskan rencana fitur backup otomatis transaksi harian DANAWARGA ke email menggunakan Supabase Edge Function, Supabase cron, dan Resend.

## Tujuan

- Mengirim CSV transaksi harian otomatis ke email admin/bendahara.
- Backup berjalan walaupun aplikasi tidak sedang dibuka.
- File CSV bisa dibuka di Excel/Google Sheets.
- Fitur tidak mengubah data transaksi, hanya membaca dan mengirim arsip.

## Rekomendasi Pengirim Email

Gunakan Resend dengan subdomain khusus:

```text
Domain Resend: mail.danawarga.id
Email pengirim: backup@mail.danawarga.id
```

Alasan memakai subdomain:

- Tidak bentrok jika nanti email utama domain dipakai layanan lain.
- DNS email sistem backup terpisah dari email utama.
- Lebih rapi untuk kebutuhan otomatis seperti backup, notifikasi, dan laporan.

## Alur Sistem

```text
Supabase Cron
  -> Supabase Edge Function daily-transaction-backup
    -> Ambil daftar komunitas yang mengaktifkan backup email
    -> Ambil transaksi harian per tenant
    -> Generate CSV
    -> Kirim email via Resend
```

## Data Setting Yang Dibutuhkan

Tambahkan setting per komunitas:

```text
backup_email_aktif: boolean
backup_email_to: string
backup_email_jam: string
backup_email_timezone: string
```

Contoh:

```json
{
  "backup_email_aktif": true,
  "backup_email_to": "bendahara@gmail.com,admin@gmail.com",
  "backup_email_jam": "23:55",
  "backup_email_timezone": "Asia/Jakarta"
}
```

Catatan:

- `backup_email_to` bisa berisi beberapa email dipisah koma.
- Untuk tahap awal, cron bisa dibuat 1 waktu global dulu, misalnya jam 23:55 WIB.
- Kalau nanti perlu jam berbeda per komunitas, Edge Function bisa memfilter berdasarkan jam lokal tenant.

## Setup Resend

1. Buat akun Resend.
2. Tambahkan domain:

```text
mail.danawarga.id
```

3. Resend akan memberikan DNS records.
4. Masuk ke Rumahweb untuk domain `danawarga.id`.
5. Buka DNS Zone Editor.
6. Tambahkan record yang diminta Resend, biasanya:

```text
TXT / SPF
TXT / DKIM
MX
```

7. Tunggu status domain di Resend menjadi verified.
8. Buat API key Resend.

## Secret Supabase

Simpan secret di Supabase:

```text
RESEND_API_KEY=...
BACKUP_FROM_EMAIL=backup@mail.danawarga.id
```

Opsional:

```text
BACKUP_REPLY_TO=admin@danawarga.id
BACKUP_FALLBACK_TO=...
```

## Edge Function

Nama function:

```text
daily-transaction-backup
```

Tugas function:

1. Validasi request dari cron.
2. Ambil semua tenant/komunitas yang backup email aktif.
3. Untuk setiap tenant:
   - ambil transaksi tanggal target
   - ambil nama dana/fund
   - ambil nama warga terkait
   - generate CSV
   - kirim email ke penerima
4. Simpan log sukses/gagal.

Tanggal target:

- Jika cron jalan malam: backup transaksi hari itu.
- Jika cron jalan dini hari: backup transaksi kemarin.

Rekomendasi:

```text
Cron jalan 23:55 WIB -> backup tanggal hari ini
```

## Format CSV

Kolom minimal:

```text
tanggal
jenis_transaksi
arah
dana
nama_dana
warga_id
nama_warga
bulan
jenis_simpanan
jumlah
keterangan
metode
bukti
id_transaksi
tenant_id
created_at
created_by_name
```

Contoh nama file:

```text
transaksi-rt-08-rw-04-2026-06-08.csv
```

## Email

Subject:

```text
Backup Transaksi Harian DANAWARGA - RT 08 RW 04 - 8 Jun 2026
```

Body:

```text
Berikut backup transaksi harian komunitas RT 08 RW 04.

Tanggal: 8 Jun 2026
Jumlah transaksi: 128
Total masuk: Rp ...
Total keluar: Rp ...

File CSV terlampir.
```

Attachment:

```text
transaksi-2026-06-08.csv
```

## Cron Supabase

Supabase cron memanggil Edge Function setiap hari.

Contoh jadwal:

```text
55 16 * * *
```

Keterangan:

- Supabase cron biasanya memakai UTC.
- `16:55 UTC` = `23:55 WIB`.

## Log Backup

Disarankan buat tabel log:

```sql
create table if not exists public.backup_email_logs (
  id text primary key,
  tenant_id text not null,
  target_date date not null,
  recipients text not null,
  status text not null,
  transaction_count integer default 0,
  message text,
  resend_email_id text,
  created_at timestamptz default now()
);
```

Fungsi log:

- tahu backup terkirim atau gagal
- mencegah kirim dobel untuk tenant + tanggal yang sama
- memudahkan debugging

## Keamanan

- Edge Function harus pakai service role key dari environment Supabase, bukan dari frontend.
- Jangan expose `RESEND_API_KEY` ke frontend.
- Cron request sebaiknya diberi secret header.
- Function harus hanya membaca data tenant yang memang backup aktif.
- Email penerima harus dari setting tenant, bukan input request bebas.

## UI Aplikasi

Tambahkan di menu Backup Data:

```text
Backup Email Otomatis

[ ] Aktifkan backup transaksi harian
Email penerima:
[bendahara@gmail.com, admin@gmail.com]
Jam kirim:
[23:55]

Info:
Backup otomatis dikirim dari backup@mail.danawarga.id.
```

Tombol:

```text
Simpan Pengaturan
Kirim Test Email
Kirim Backup Hari Ini
```

## Tahapan Implementasi

1. Setup Resend dan verifikasi DNS Rumahweb.
2. Tambah setting backup email di aplikasi.
3. Tambah tabel `backup_email_logs`.
4. Buat Edge Function `daily-transaction-backup`.
5. Buat cron Supabase.
6. Tambah tombol test email.
7. Uji satu tenant dulu.
8. Uji multi-tenant.
9. Aktifkan produksi.

## Catatan Risiko

- Email bisa masuk spam jika DNS belum benar.
- Attachment besar bisa gagal jika transaksi harian sangat banyak.
- Perlu guard agar backup tanggal yang sama tidak terkirim dobel.
- Jika Resend error, log harus menyimpan pesan error.

## Keputusan Saat Ini

- Provider email: Resend.
- Domain pengirim rekomendasi: `mail.danawarga.id`.
- Email pengirim rekomendasi: `backup@mail.danawarga.id`.
- Scheduler: Supabase cron.
- Backend: Supabase Edge Function.
