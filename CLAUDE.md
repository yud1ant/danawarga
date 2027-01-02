# Panduan tampilan DANAWARGA

Berlaku untuk siapa pun yang mengubah tampilan, termasuk semua agen AI. Tujuannya satu: semua halaman terasa seperti satu aplikasi.

**Patokan jadi:** halaman login (`src/pages/LoginPage.jsx`, `LoginPage.css`) dan halaman pilih komunitas (`src/components/DaftarHub.jsx`, `DaftarHub.css`). Kalau ragu, tiru keduanya. Untuk halaman berisi daftar, pakai bagian bersama di `src/components/HalamanDaftar.jsx` seperti halaman Surat.

## Prinsip

1. Pemakainya warga umum, banyak yang sudah sepuh, memakai HP kecil (lebar 375). Besar, jelas, dan sedikit lebih baik daripada lengkap.
2. Satu layar punya satu tombol merah penuh, yaitu tindakan utamanya. Tindakan lain bergaris atau berupa teks.
3. Yang paling sering dicari ada di atas. Penjelasan cukup satu baris, bukan kartu besar.
4. Jangan membungkus kartu di dalam kartu, dan jangan memberi judul bagian bila kartunya sudah menjelaskan dirinya.

## Nilai baku

Nilainya ada di `:root` dalam `src/index.css`. Pakai variabelnya, jangan menulis warna atau sudut baru.

| Kegunaan | Variabel |
|---|---|
| Merah utama: tombol utama, kepala halaman | `--dw-merah` |
| Merah tua: saat ditekan, teks merah di latar putih | `--dw-merah-tua` |
| Garis tombol kedua | `--dw-merah-garis` |
| Latar merah muda untuk ikon | `--dw-merah-muda` |
| Teks utama, teks kedua, teks redup | `--dw-teks`, `--dw-teks-2`, `--dw-teks-3` |
| Latar halaman, kartu | `--dw-latar`, `--dw-kartu` |
| Garis kartu, garis kolom isian | `--dw-garis`, `--dw-garis-kolom` |
| Uang masuk atau berhasil | `--dw-hijau` |
| Uang keluar, gagal, atau menghapus | `--dw-bahaya` |
| Perlu perhatian atau menunggu | `--dw-kuning` |
| Tautan dan garis fokus | `--dw-biru` |
| Sudut ikon dan tombol, daftar, kartu, bulat penuh | `--dw-sudut-s` (14), `--dw-sudut-m` (18), `--dw-sudut-l` (22), `--dw-sudut-penuh` |

Hijau, merah bahaya, dan kuning hanya untuk arti di atas, bukan hiasan.

## Huruf

Inter. Cukup enam ukuran: **22** judul halaman, **20** nama atau angka penting, **16** isian dan tombol utama, **15** judul baris dan tombol kedua, **14** label dan isi, **13** keterangan.

- Angka saldo utama boleh lebih besar.
- Jangan di bawah 13. Pengecualian: label menu bawah dan label peran, paling kecil 12.
- Kolom isian harus 16, karena iPhone memperbesar layar bila lebih kecil.
- Label memakai huruf biasa, bukan KAPITAL SEMUA.

## Ukuran

- Area tekan minimal 44 x 44. Tombol utama tinggi 52, tombol kedua 48, kolom isian 50.
- Jarak tepi halaman 14 sampai 20, antarkartu 14 sampai 18. Lebar isi halaman di luar menu maksimal 420, di tengah.
- Bagian atas dan bawah memakai `env(safe-area-inset-top)` dan `env(safe-area-inset-bottom)`, supaya tidak tertutup jam atau garis bawah iPhone.

## Kata

- Bahasa Indonesia sederhana, kalimat pendek, sebut orang dengan "Anda".
- Pakai kata "kas", bukan "dompet". Jangan pakai kata "amanah".
- Jangan menulis "100% aman" atau "dijamin".
- Tulisan tombol menyebut tindakannya: "Buka RT 34", "Daftarkan komunitas baru", bukan "OK" atau "Submit".
- Tombol yang mati berwarna abu-abu, bukan merah pudar.

## Cara menulis kode

- Halaman baru atau yang dirapikan memakai berkas CSS sendiri dengan awalan kelas sendiri (`hub-`, `masuk-`), bukan `style={{ }}`.
- Yang bisa ditekan harus `<button>` atau `<Link>`, bukan `<div onClick>`. Tombol yang hanya berisi ikon perlu `aria-label`.
- Halaman lama dirapikan satu per satu, hanya saat diminta, dengan mockup lebih dulu. Jangan merombak banyak halaman sekaligus.
- Merapikan tampilan tidak boleh mengubah hitungan, saldo, atau penyimpanan data.
- Tunai atau Transfer selalu dipilih pengurus, tidak pernah terisi sendiri.

## Sebelum selesai

Jalankan semua `scripts/test-*.mjs`, `npm run build`, dan eslint untuk berkas yang diubah.
