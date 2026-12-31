// ── Warga yang tidak memakai aplikasi ──────────────────────────────
// Tetap warga penuh (iuran, tunggakan, tabungan, pinjaman). Bedanya hanya akun loginnya:
// username dibuat otomatis dan password-nya acak, tidak pernah ditampilkan. Kalau nanti
// warganya mau memakai aplikasi, admin mengganti username dan mengisi password baru.
// Penandanya di custom_values, jadi tidak perlu kolom baru di database.
// ──────────────────────────────────────────────────────────────────

const HURUF = 'abcdefghjkmnpqrstuvwxyz23456789'; // tanpa i, l, o, 0, 1 supaya mudah dibaca

const acak = (panjang) => {
  // Buang nilai di luar kelipatan supaya tiap huruf sama peluangnya.
  const batas = 256 - (256 % HURUF.length);
  let hasil = '';
  while (hasil.length < panjang) {
    for (const n of globalThis.crypto.getRandomValues(new Uint8Array(panjang * 2))) {
      if (n < batas && hasil.length < panjang) hasil += HURUF[n % HURUF.length];
    }
  }
  return hasil;
};

export const tanpaAplikasi = (warga) => warga?.custom_values?.tanpa_aplikasi === true;

// Dicatat manual oleh pengurus dan belum punya akun sendiri, jadi masih bisa diundang.
export const bisaDiundang = (warga) => tanpaAplikasi(warga) && warga.aktif !== false && !warga.is_sub_account
  && !['pending_join', 'rejected', 'ditolak'].includes(warga.status);

export const usernameOtomatis = (nama) => {
  const kata = String(nama || '').toLowerCase().replace(/[^a-z\s]/g, '').trim().split(/\s+/)[0].slice(0, 12);
  return `${kata || 'warga'}-${acak(8)}`;
};

export const passwordAcak = () => acak(24);

// Kontak di daftar warga. Username otomatis bukan kontak, jadi tidak ditampilkan.
export const kontakWarga = (warga) => warga?.hp2 || (tanpaAplikasi(warga) ? '' : warga?.hp) || '';
