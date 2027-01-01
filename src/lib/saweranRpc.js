// Panggilan server Saweran (SQL 72). Tidak pernah melempar: hasilnya { ok, alasan, pesan }.
import { panggil } from './linkBukti';
import { sendPushBroadcast } from './pushNotifications';
import { KABAR_SAWERAN } from './saweran';
import { fmt } from '../utils';

const PESAN = {
  ditolak: 'Akun ini tidak boleh melakukan itu. Jika seharusnya boleh, keluar lalu login lagi.',
  nonaktif: 'Komunitas ini sedang dinonaktifkan.',
  tidak_sah: 'Isiannya belum benar. Periksa lagi lalu coba simpan.',
  hilang: 'Saweran ini sudah tidak ada. Muat ulang halamannya.',
  tutup: 'Saweran ini sudah ditutup.',
  berubah: 'Saweran ini baru saja diubah pengurus lain. Periksa lagi.',
  penuh: 'Masih ada usulan Anda yang menunggu pengurus. Tunggu itu diperiksa dulu.',
  bukti: 'Foto bukti transfernya belum ada.',
  sudah_tercatat: 'Sumbangan ini sudah dicatat di kas.',
  masih_ada_uang: 'Uangnya belum habis. Serahkan atau pindahkan sisanya dulu.',
  masih_diperiksa: 'Masih ada bukti yang menunggu diperiksa.',
  ada_sumbangan: 'Saweran yang sudah ada sumbangannya tidak bisa dihapus.',
  kas: 'Kas tujuannya tidak bisa dipakai. Pilih kas lain.',
  belum_siap: 'Saweran belum aktif di server.',
  gagal: 'Belum terhubung ke server. Periksa sinyal lalu coba lagi.',
};

const jalankan = async (fungsi, isi) => {
  try {
    const data = await panggil(fungsi, isi);
    if (data?.ok) return data;
    const alasan = data?.alasan || 'gagal';
    return { ...data, ok: false, alasan, pesan: alasan === 'kurang' ? `Uang titipannya tinggal ${fmt(data.sisa)}.` : PESAN[alasan] || PESAN.gagal };
  } catch (error) {
    console.warn('[Saweran]', fungsi, error?.message || error);
    if (error?.hint === 'kunci_uang') return { ok: false, alasan: 'kunci', pesan: error.message };
    const alasan = error?.code === 'PGRST202' ? 'belum_siap' : error?.code === '42501' ? 'ditolak' : 'gagal';
    return { ok: false, alasan, pesan: PESAN[alasan] };
  }
};

// Home dan halaman saweran memakai hasil yang sama selama satu menit.
let simpanan = { tenant: '', jam: 0, janji: null };
export const lupakanSaweran = () => { simpanan = { tenant: '', jam: 0, janji: null }; };
export const daftarSaweran = (tenant, { segar = false } = {}) => {
  if (segar || simpanan.tenant !== tenant || Date.now() - simpanan.jam > 60000) {
    const janji = jalankan('dw_saweran_daftar', { p_tenant: tenant });
    simpanan = { tenant, jam: Date.now(), janji };
    janji.then(h => { if (!h.ok && simpanan.janji === janji) lupakanSaweran(); });
  }
  return simpanan.janji;
};

export const simpanSaweran = (tenant, id, data) => jalankan('dw_saweran_simpan', { p_tenant: tenant, p_id: id, p_data: data });
export const aturSaweran = (tenant, aksi, id, teks = '') => jalankan('dw_saweran_atur', { p_tenant: tenant, p_aksi: aksi, p_id: id, p_teks: teks });
export const ikutSaweran = (tenant, { id, saweran, nominal, metode, bukti = '', sembunyi = false, orangLain = false, nama = '', wargaId = null }) => jalankan('dw_saweran_ikut', {
  p_tenant: tenant, p_id: id, p_saweran: saweran, p_nominal: nominal, p_metode: metode, p_bukti: bukti, p_sembunyi: sembunyi, p_orang_lain: orangLain, p_nama: nama, p_warga: wargaId,
});
export const periksaSumbangan = (tenant, aksi, id, { nominal = null, teks = '' } = {}) => jalankan('dw_saweran_periksa', { p_tenant: tenant, p_aksi: aksi, p_id: id, p_nominal: nominal, p_teks: teks });
export const serahkanSaweran = (tenant, id, saweran, data) => jalankan('dw_saweran_serah', { p_tenant: tenant, p_id: id, p_saweran: saweran, p_data: data });

// wargaId kosong = ke admin dan bendahara. Gagal mengirim tidak membatalkan apa pun.
export const kabariSaweran = (jenis, tenant, saweran, wargaId) => sendPushBroadcast({
  tenant_id: tenant, type: `saweran_${jenis}`, url: `/saweran?buka=${saweran.id}`, ...KABAR_SAWERAN[jenis](saweran),
  ...(wargaId ? { target_mode: 'user_ids', user_ids: [wargaId] } : { target_mode: 'roles', roles: ['admin', 'bendahara'] }),
}).catch(error => console.warn('[Push] Kabar saweran tidak terkirim:', error?.message || error));
