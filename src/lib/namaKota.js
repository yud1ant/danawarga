// "Kota Surabaya" -> "Surabaya", "Kabupaten Sleman" -> "Sleman" (dipakai di tanda tangan laporan dan pencocokan).
export const tanpaJenis = nama => String(nama || '').trim().replace(/^(kabupaten|kab\.?|kota)\s+(?=\S)/i, '');
