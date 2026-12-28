// Panggilan server Patungan Kurban (SQL 57). Tidak pernah melempar: hasilnya { ok, alasan, pesan }.
import { panggil } from './linkBukti';

const PESAN = {
  ditolak: 'Akun ini tidak boleh melakukan itu. Jika Anda pengurus, keluar lalu login lagi.',
  bukan_masjid: 'Patungan Kurban hanya untuk komunitas jenis Masjid.',
  tidak_sah: 'Isiannya belum benar. Periksa lagi lalu coba simpan.',
  dana: 'Dana tujuannya tidak ditemukan. Pilih dana lain.',
  dana_terkunci: 'Dana tujuan tidak bisa diganti karena sudah ada peserta.',
  hewan_dipakai: 'Hewan yang sudah ada pesertanya tidak bisa dihapus, dan slotnya tidak bisa kurang dari yang sudah terisi. Pindahkan pesertanya dulu.',
  hilang: 'Data ini sudah tidak ada. Muat ulang halamannya.',
  tutup: 'Pendaftaran kurban ini sudah ditutup.',
  penuh: 'Slot hewan ini baru saja penuh. Pilih hewan lain.',
  terlalu_banyak: 'Terlalu banyak slot untuk satu orang. Hubungi panitia.',
  ada_peserta: 'Kurban yang sudah punya peserta tidak bisa dihapus. Tutup saja pendaftarannya.',
  sudah_bayar: 'Sudah ada uang yang dibayar untuk slot ini. Kembalikan uangnya dulu lewat pengurus, baru dibatalkan.',
  belum_anggota: 'Orang ini belum disetujui bergabung. Setujui dulu pendaftarannya.',
  belum_siap: 'Patungan Kurban belum aktif di server.',
  gagal: 'Belum terhubung ke server. Periksa sinyal lalu coba lagi.',
};

const jalankan = async (fungsi, isi) => {
  try {
    const data = await panggil(fungsi, isi);
    if (data?.ok) return data;
    const alasan = data?.alasan || 'gagal';
    return { ...data, ok: false, alasan, pesan: PESAN[alasan] || PESAN.gagal };
  } catch (error) {
    console.warn('[Kurban]', fungsi, error?.message || error);
    const alasan = error?.code === 'PGRST202' ? 'belum_siap' : 'gagal';
    return { ok: false, alasan, pesan: PESAN[alasan] };
  }
};

// Home dan halaman kurban memakai hasil yang sama selama satu menit.
let simpanan = { tenant: '', jam: 0, janji: null };
export const lupakanKurban = () => { simpanan = { tenant: '', jam: 0, janji: null }; };
export const daftarKurban = (tenant, { segar = false } = {}) => {
  if (segar || simpanan.tenant !== tenant || Date.now() - simpanan.jam > 60000) {
    const janji = jalankan('dw_kurban_daftar', { p_tenant: tenant });
    simpanan = { tenant, jam: Date.now(), janji };
    janji.then(h => { if (!h.ok && simpanan.janji === janji) lupakanKurban(); });
  }
  return simpanan.janji;
};

export const simpanKurban = (tenant, id, data) => jalankan('dw_kurban_simpan', { p_tenant: tenant, p_id: id, p_data: data });
export const aturKurban = (tenant, aksi, id, { hewan = null, teks = null } = {}) => jalankan('dw_kurban_atur', { p_tenant: tenant, p_aksi: aksi, p_id: id, p_hewan: hewan, p_teks: teks });
export const ikutKurban = (tenant, { id, hewan, atasNama, orangLain = false, pemesan = '', hp = '', wargaId = null }) => jalankan('dw_kurban_ikut', {
  p_tenant: tenant, p_id: id, p_hewan: hewan, p_atas_nama: atasNama, p_orang_lain: orangLain, p_pemesan: pemesan, p_hp: hp, p_warga: wargaId,
});

// Pilihan orang yang baru mendaftar lewat link kurban. Gagal pun pendaftarannya tetap sah.
export const catatNiatKurban = (kode, pilihan, username) => Promise.all(Object.entries(pilihan).map(([hewan, jumlah]) => (
  jalankan('dw_kurban_niat', { p_kode: kode, p_hewan: hewan, p_jumlah: jumlah, p_username: username }))));

// Melempar bila server tidak terjangkau, supaya halaman tidak menyebut kurban "tidak ditemukan".
export const lihatKurban = async kode => {
  if (!/^[0-9a-f]{20}$/.test(String(kode || ''))) return { ada: false };
  return (await panggil('dw_kurban_lihat', { p_kode: kode })) || { ada: false };
};
