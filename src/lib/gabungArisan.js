// Panggilan server SQL 69: link undangan arisan, permintaan ikut, dan penyambung nama lama.
// Tidak pernah melempar: hasilnya { ok, alasan, pesan }. Tidak ada yang menyentuh saldo.
import { panggil } from './linkBukti';

const PESAN = {
  hilang: 'Data ini sudah tidak ada. Muat ulang halamannya.',
  dikocok: 'Arisannya sudah dikocok, jadi belum masuk peserta.',
  ditolak: 'Akun ini tidak boleh melakukan itu. Jika Anda pengurus, keluar lalu login lagi.',
  belum_anggota: 'Pendaftarannya belum disetujui admin.',
  bukan_pendaftar: 'Permintaan ini sudah diputuskan. Muat ulang halamannya.',
  bukan_nama_lama: 'Nama itu sudah punya akun sendiri, jadi tidak bisa disamakan.',
  ada_catatan: 'Orang ini sudah punya catatan sendiri, jadi tidak bisa disamakan. Pilih "Bukan, orang baru".',
  pengurus: 'Nama itu tercatat sebagai admin atau bendahara, jadi tidak bisa disamakan.',
  belum_siap: 'Belum aktif di server.',
  gagal: 'Belum terhubung ke server. Periksa sinyal lalu coba lagi.',
};

const jalankan = async (fungsi, isi) => {
  try {
    const data = await panggil(fungsi, isi);
    if (data?.ok) return data;
    const alasan = data?.alasan || 'gagal';
    return { ok: false, alasan, pesan: data?.pesan || PESAN[alasan] || PESAN.gagal };
  } catch (error) {
    console.warn('[Arisan]', fungsi, error?.message || error);
    if (error?.hint === 'kunci_uang') return { ok: false, alasan: 'ditolak', pesan: error.message };
    const alasan = error?.code === 'PGRST202' ? 'belum_siap' : 'gagal';
    return { ok: false, alasan, pesan: PESAN[alasan] };
  }
};

export const infoUndangan = ({ tenantId, refId, arisanId }) => jalankan('dw_arisan_undangan', { p_tenant: tenantId, p_ref: refId, p_arisan: arisanId });
export const mintaIkut = ({ tenantId, refId, arisanId, username = null, password = null }) =>
  jalankan('dw_arisan_ikut', { p_tenant: tenantId, p_ref: refId, p_arisan: arisanId, p_username: username, p_password: password });
export const daftarMinat = tenantId => jalankan('dw_arisan_minat', { p_tenant: tenantId });
export const putusMinat = (tenantId, arisanId, akun, setuju) => jalankan('dw_arisan_putus', { p_tenant: tenantId, p_arisan: arisanId, p_akun: akun, p_setuju: setuju });
export const sambungWarga = (tenantId, baru, lama) => jalankan('dw_warga_sambung', { p_tenant: tenantId, p_baru: baru, p_lama: lama });
