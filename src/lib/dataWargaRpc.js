// Panggilan server Data Warga (SQL 58). Tidak pernah melempar: hasilnya { ok, alasan, pesan }.
// Isinya tidak pernah disimpan di HP: hanya ada di memori selama halamannya terbuka.
import { panggil } from './linkBukti';

const PESAN = {
  ditolak: 'Akun ini tidak boleh membuka data itu. Jika Anda admin, keluar lalu login lagi.',
  mati: 'Data Warga sedang tidak diaktifkan admin.',
  belum_setuju: 'Centang dulu pernyataan menjaga kerahasiaan data.',
  tidak_sah: 'Daftar kolomnya belum benar. Periksa nama dan pilihannya.',
  berubah: 'Data keluarga ini baru saja diubah dari HP lain. Buka lagi supaya isian terbaru tidak tertimpa.',
  hilang: 'Data keluarga ini sudah dihapus. Muat ulang halamannya.',
  pemilik: 'Warga pemilik data ini tidak boleh dikeluarkan dari keluarganya sendiri.',
  warga_hilang: 'Salah satu warga yang dipilih sudah tidak ada di daftar warga.',
  penuh: 'Jumlah keluarga sudah mencapai batas.',
  belum_siap: 'Data Warga belum aktif di server.',
  gagal: 'Belum terhubung ke server. Periksa sinyal lalu coba lagi.',
};

const jalankan = async (fungsi, isi) => {
  try {
    const data = await panggil(fungsi, isi);
    if (data?.ok) return data;
    const alasan = data?.alasan || 'gagal';
    const pesan = alasan === 'sudah_ada' ? `${data.nama} sudah tercatat di keluarga lain. Lepaskan dulu dari sana.` : PESAN[alasan] || data?.pesan || PESAN.gagal;
    return { ...data, ok: false, alasan, pesan };
  } catch (error) {
    console.warn('[Data Warga]', fungsi, error?.code || 'gagal');
    const alasan = error?.code === 'PGRST202' ? 'belum_siap' : 'gagal';
    return { ok: false, alasan, pesan: PESAN[alasan] };
  }
};

export const semuaDataWarga = tenant => jalankan('dw_data_warga_semua', { p_tenant: tenant });
export const aturDataWarga = (tenant, data) => jalankan('dw_data_warga_atur', { p_tenant: tenant, p_data: data });
export const dataKeluargaSaya = tenant => jalankan('dw_data_warga_saya', { p_tenant: tenant });
export const simpanKeluarga = (tenant, { id, versi = null, warga = null, isi }) => jalankan('dw_data_warga_simpan', { p_tenant: tenant, p_id: id, p_versi: versi, p_warga: warga, p_isi: isi });
export const hapusKeluarga = (tenant, id) => jalankan('dw_data_warga_hapus', { p_tenant: tenant, p_id: id });
