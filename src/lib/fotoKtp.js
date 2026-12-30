// Foto KTP tamu (SQL 51). Dikecilkan dan diberi tanda air di HP, lalu dikirim ke fungsi server tamu-ktp.
// Tidak pernah lewat penyimpanan foto umum, tidak disimpan di HP, dan tidak punya alamat yang bisa dibagikan.
import { supabase } from './supabase';

const SISI = 1400; // cukup untuk membaca tulisan di KTP
const TARGET = 300 * 1024;
const BATAS_MS = 60000;
const PESAN_KONEKSI = 'Foto KTP belum terkirim. Periksa sinyal, lalu coba lagi.';

export const teksTandaAir = (komunitas, tanggal) => `Hanya untuk lapor tamu ${komunitas || ''} ${tanggal || ''}`.replace(/\s+/g, ' ').trim();
export const ukuranFoto = (lebar, tinggi, sisi = SISI) => {
  const skala = Math.min(1, sisi / Math.max(lebar, tinggi));
  return [Math.round(lebar * skala), Math.round(tinggi * skala)];
};

export const bukaGambar = (file) => new Promise((ok, gagal) => {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => { URL.revokeObjectURL(url); ok(img); };
  img.onerror = () => { URL.revokeObjectURL(url); gagal(new Error('Foto tidak terbaca')); };
  img.src = url;
});

const tandai = (ctx, lebar, tinggi, teks) => {
  const huruf = Math.max(14, Math.round(Math.max(lebar, tinggi) / 42));
  ctx.save();
  ctx.translate(lebar / 2, tinggi / 2);
  ctx.rotate(-Math.PI / 7);
  ctx.font = `700 ${huruf}px Arial, sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(190, 18, 60, .42)';
  ctx.strokeStyle = 'rgba(255, 255, 255, .35)';
  ctx.lineWidth = huruf / 9;
  const langkah = ctx.measureText(teks).width + huruf * 3;
  const jauh = Math.hypot(lebar, tinggi) / 2;
  for (let y = -jauh, b = 0; y <= jauh; y += huruf * 5, b += 1) {
    for (let x = -jauh - (b % 2) * (langkah / 2); x <= jauh; x += langkah) {
      ctx.strokeText(teks, x, y);
      ctx.fillText(teks, x, y);
    }
  }
  ctx.restore();
};

// Hasil: Blob JPEG sekitar 300 KB atau kurang. Data lokasi di foto asli ikut hilang karena digambar ulang.
export const siapkanFotoKtp = async (file, teks) => {
  const img = await bukaGambar(file);
  const [lebar, tinggi] = ukuranFoto(img.naturalWidth, img.naturalHeight);
  const kanvas = document.createElement('canvas');
  kanvas.width = lebar;
  kanvas.height = tinggi;
  const ctx = kanvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, lebar, tinggi);
  ctx.drawImage(img, 0, 0, lebar, tinggi);
  tandai(ctx, lebar, tinggi, teks);
  let hasil = null;
  for (const mutu of [0.75, 0.6, 0.45, 0.3]) {
    hasil = await new Promise(ok => kanvas.toBlob(ok, 'image/jpeg', mutu));
    if (!hasil) throw new Error('Foto tidak bisa diolah');
    if (hasil.size <= TARGET) break;
  }
  return hasil;
};

export const keBase64 = (blob) => new Promise((ok, gagal) => {
  const baca = new FileReader();
  baca.onload = () => ok(String(baca.result).split(',')[1]);
  baca.onerror = gagal;
  baca.readAsDataURL(blob);
});

const panggilServer = async (isi) => {
  let jam;
  try {
    const { data, error } = await Promise.race([
      supabase.functions.invoke('tamu-ktp', { body: isi }),
      new Promise((_, tolak) => { jam = setTimeout(() => tolak(new Error('Terlalu lama menunggu server')), BATAS_MS); }),
    ]);
    if (error) throw error;
    return data;
  } finally {
    clearTimeout(jam);
  }
};

// foto = { blob, tiket }. Tiket diingat supaya mencoba lagi tidak mengunggah dua kali.
// tujuan = { kode } untuk tamu lewat link, atau { tenant_id, warga_id }. Mengembalikan { tiket } atau { galat }.
export const unggahKtp = async (foto, tujuan) => {
  if (!foto) return {};
  if (foto.tiket) return { tiket: foto.tiket };
  try {
    const h = await panggilServer({ aksi: 'simpan', ...tujuan, foto: await keBase64(foto.blob) });
    if (!h?.ok) return { galat: h?.galat || PESAN_KONEKSI };
    foto.tiket = h.tiket;
    return { tiket: h.tiket };
  } catch (error) {
    console.warn('[KTP]', error?.message || error);
    return { galat: PESAN_KONEKSI };
  }
};

// Mengembalikan { url } sementara di memori HP; pemanggil wajib melepasnya dengan URL.revokeObjectURL.
export const bukaKtp = async (tenantId, id) => {
  try {
    const h = await panggilServer({ aksi: 'lihat', tenant_id: tenantId, id });
    if (!(h instanceof Blob)) return { galat: h?.galat || 'Foto tidak bisa dibuka.' };
    return { url: URL.createObjectURL(new Blob([h], { type: 'image/jpeg' })) };
  } catch (error) {
    console.warn('[KTP]', error?.message || error);
    return { galat: 'Foto belum bisa dibuka. Periksa sinyal, lalu coba lagi.' };
  }
};

// Dicek sebelum "Wajib foto KTP" dinyalakan, supaya tamu tidak tertahan di formulir.
export const serverKtpSiap = async () => {
  try {
    const { data, error } = await supabase.functions.invoke('tamu-ktp', { method: 'GET' });
    return !error && data?.siap === true;
  } catch {
    return false;
  }
};
