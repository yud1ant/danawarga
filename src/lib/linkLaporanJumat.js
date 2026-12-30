// Link publik Laporan Jumat (SQL 53): danawarga.id/laporan-jumat/<kode>, dibuka tanpa login.
// Semua di sini hanya membaca; angkanya dihitung ulang oleh server setiap kali link dibuka.
import { panggil } from './linkBukti';

// Fungsi server (SQL 53) masih memakai nama lama "Transfer Dompet"; di aplikasi namanya "Transfer Antar Kas".
const samakan = daftar => (daftar || []).map(k => (k.nama === 'Transfer Dompet' ? { ...k, nama: 'Transfer Antar Kas' } : k));
export const samakanKategori = data => (data?.ada ? { ...data, masukPer: samakan(data.masukPer), keluarPer: samakan(data.keluarPer) } : data);

export const urlLaporanJumat = kode => (kode ? `https://danawarga.id/laporan-jumat/${kode}` : '');

// Tidak pernah melempar: tanpa link pun laporan tetap bisa dikirim sebagai teks dan PDF.
export const ambilLinkLaporanJumat = async ({ tenantId, jumat }) => {
  if (!tenantId || !jumat) return { url: '', alasan: 'tidak_sah' };
  try {
    const data = await panggil('dw_laporan_jumat_link', { p_tenant_id: tenantId, p_jumat: jumat });
    return data?.ok && data.kode ? { url: urlLaporanJumat(data.kode) } : { url: '', alasan: data?.alasan || 'gagal' };
  } catch (error) {
    console.warn('[Laporan Jumat] Link belum bisa dibuat:', error?.message || error);
    // Fungsi belum ada di server (SQL 53 belum dijalankan): diam saja, bukan gangguan sinyal.
    return { url: '', alasan: error?.code === 'PGRST202' ? 'belum_siap' : 'gagal' };
  }
};

// Melempar bila server tidak terjangkau, supaya halaman tidak menyebut laporan "tidak ditemukan".
export const lihatLaporanJumat = async kode => {
  if (!/^[0-9a-f]{20}$/.test(String(kode || ''))) return { ada: false };
  return samakanKategori(await panggil('dw_laporan_jumat_lihat', { p_kode: kode })) || { ada: false };
};
