// Panggilan server Surat Warga (SQL 65 dan 67). Tidak pernah melempar: hasilnya { ok, alasan, pesan }.
// Isi surat memuat NIK, jadi tidak pernah disimpan di HP: hanya ada di memori selama halamannya terbuka.
import { panggil } from '../linkBukti';

const PESAN = {
  ditolak: 'Akun ini tidak boleh membuka surat itu. Jika Anda admin, keluar lalu login lagi.',
  mati: 'Layanan surat sedang dimatikan admin.',
  tidak_sah: 'Kop atau template suratnya belum benar. Periksa lagi isiannya.',
  berubah: 'Baru saja ada perubahan dari HP lain. Buka lagi surat ini supaya terbaru.',
  hilang: 'Surat itu tidak ditemukan. Muat ulang halamannya.',
  jenis_hilang: 'Jenis surat itu sudah tidak tersedia. Pilih jenis lain.',
  warga_hilang: 'Warga itu sudah tidak ada di daftar warga.',
  terlalu_banyak: 'Masih ada 10 permohonan yang menunggu. Tunggu sampai diperiksa admin.',
  nomor_dipakai: 'Nomor itu sudah dipakai surat lain. Pakai nomor berikutnya.',
  belum_siap: 'Layanan surat belum lengkap di server. Jalankan SQL surat terbaru (65 lalu 67).',
  gagal: 'Belum terhubung ke server. Periksa sinyal lalu coba lagi.',
};
const jalankan = async (fungsi, isi) => {
  try {
    const data = await panggil(fungsi, isi);
    if (data?.ok) return data;
    const alasan = data?.alasan || 'gagal';
    return { ...data, ok: false, alasan, pesan: data?.pesan || PESAN[alasan] || PESAN.gagal };
  } catch (error) {
    console.warn('[Surat]', fungsi, error?.code || 'gagal');
    const alasan = error?.code === 'PGRST202' ? 'belum_siap' : 'gagal';
    return { ok: false, alasan, pesan: PESAN[alasan] };
  }
};
export const semuaSurat = tenant => jalankan('dw_surat_semua', { p_tenant: tenant });
export const aturSurat = (tenant, data, versi = null) => jalankan('dw_surat_atur', { p_tenant: tenant, p_data: data, p_versi: versi });
export const petugasSurat = (tenant, warga) => jalankan('dw_surat_petugas', { p_tenant: tenant, p_warga: warga });
export const bukuSurat = (tenant, tahun = null) => jalankan('dw_surat_buku', { p_tenant: tenant, p_tahun: tahun });
export const lencanaSurat = tenant => jalankan('dw_surat_lencana', { p_tenant: tenant });
export const suratSaya = tenant => jalankan('dw_surat_saya', { p_tenant: tenant });
export const ajukanSurat = (tenant, { id, jenis, warga = null, nilai }) => jalankan('dw_surat_ajukan', { p_tenant: tenant, p_id: id, p_jenis: jenis, p_warga: warga, p_nilai: nilai });
export const bukaSurat = (tenant, id) => jalankan('dw_surat_buka', { p_tenant: tenant, p_id: id });
export const ubahSurat = (tenant, surat, aksi, data = {}) => jalankan('dw_surat_ubah', { p_tenant: tenant, p_id: surat.id, p_versi: surat.versi, p_aksi: aksi, p_data: data });
