// AI Pembaca Surat (SQL 66, 68 + fungsi server surat-ai). Dipakai sekali saat membuat template dari foto surat kosong.
// Fotonya dikecilkan di HP, dikirim sekali, dan tidak disimpan di mana pun.
import { supabase } from '../supabase';
import { panggil } from '../linkBukti';
import { bukaGambar, keBase64, ukuranFoto } from '../fotoKtp';
import { dariBacaan } from './bacaFoto';

const SISI = 1600; // tulisan kecil di surat masih terbaca
const TARGET = 450 * 1024;
const BATAS_MS = 130000; // dua penyedia, masing-masing paling lama satu menit
const PESAN = {
  ditolak: 'Hanya admin yang bisa membaca foto surat. Jika Anda admin, keluar lalu login lagi.',
  ai_mati: 'Pembaca foto sedang tidak tersedia. Pakai template siap pakai atau ketik sendiri.',
  ai_jatah: 'Jatah membaca foto hari ini sudah habis. Coba lagi besok, atau ketik sendiri.',
  ai_habis: 'Jatah membaca foto untuk komunitas ini sudah habis. Pakai template siap pakai atau ketik sendiri.',
  ai_gagal: 'Surat belum berhasil dibaca. Coba lagi, atau foto ulang di tempat terang.',
  belum_siap: 'Pembaca foto belum terpasang di server.',
  gagal: 'Belum terhubung ke server. Periksa sinyal lalu coba lagi.',
};

export const kecilkanFoto = async file => {
  const img = await bukaGambar(file);
  const [l, t] = ukuranFoto(img.naturalWidth, img.naturalHeight, SISI), k = document.createElement('canvas');
  k.width = l; k.height = t;
  const c = k.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, l, t); c.drawImage(img, 0, 0, l, t);
  let hasil = null;
  for (const mutu of [0.8, 0.65, 0.5, 0.35]) {
    hasil = await new Promise(ok => k.toBlob(ok, 'image/jpeg', mutu));
    if (!hasil) throw new Error('Foto tidak bisa diolah');
    if (hasil.size <= TARGET) break;
  }
  return hasil;
};

const kirim = async isi => {
  let jam;
  try {
    const { data, error } = await Promise.race([
      supabase.functions.invoke('surat-ai', { body: isi }),
      new Promise((_, tolak) => { jam = setTimeout(() => tolak(new Error('Terlalu lama menunggu server')), BATAS_MS); }),
    ]);
    if (error) return { ok: false, alasan: { 404: 'belum_siap', 500: 'ai_gagal' }[error.context?.status] || 'gagal' };
    return data || { ok: false, alasan: 'gagal' };
  } catch (error) {
    console.warn('[Surat AI]', error?.message || error);
    return { ok: false, alasan: 'gagal' };
  } finally {
    clearTimeout(jam);
  }
};

// Dipakai untuk menampilkan pilihan "Kirim foto surat". Gagal bertanya = dianggap belum tersedia.
export const infoAi = async tenant => {
  try { const h = await panggil('dw_ai_surat_info', { p_tenant: tenant }); return h?.ok ? { siap: h.siap === true, sisa: h.sisa, jatah: h.jatah, awal: h.jatah_awal } : { siap: false }; } catch { return { siap: false }; }
};

// Mengembalikan { template, kop } atau { galat }.
export const bacaFotoSurat = async (tenant, foto) => {
  const h = await kirim({ aksi: 'baca', tenant_id: tenant, foto: await keBase64(foto) });
  if (!h.ok) return { galat: h.pesan || PESAN[h.alasan] || PESAN.gagal };
  return h.hasil?.bukan_surat ? { galat: 'Foto itu sepertinya bukan surat. Pilih foto format surat yang masih kosong.' } : dariBacaan(h.hasil) || { galat: PESAN.ai_gagal };
};

// Tes dari superadmin: pesan aslinya ditampilkan apa adanya supaya setelannya bisa diperbaiki.
export const tesPenyedia = async (token, urutan, foto) => {
  const h = await kirim({ aksi: 'tes', token, urutan, foto: await keBase64(foto) });
  if (!h.ok) return { ...h, pesan: h.pesan || PESAN[h.alasan] || PESAN.gagal };
  const jadi = h.hasil?.bukan_surat ? null : dariBacaan(h.hasil);
  return jadi ? { ...h, ...jadi } : { ...h, ok: false, pesan: h.hasil?.bukan_surat ? 'AI menjawab bahwa foto itu bukan surat.' : 'Jawaban AI tidak bisa dipakai.' };
};
