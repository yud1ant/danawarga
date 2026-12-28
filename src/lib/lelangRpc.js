// Panggilan server Lelang Amal (SQL 56). Tidak pernah melempar: hasilnya { ok, alasan, pesan }.
import { panggil } from './linkBukti';

const PESAN = {
  ditolak: 'Akun ini tidak boleh melakukan itu. Jika Anda pengurus, keluar lalu login lagi.',
  bukan_masjid: 'Lelang Amal hanya untuk komunitas jenis Masjid.',
  tidak_sah: 'Isiannya belum benar. Periksa lagi lalu coba simpan.',
  dana: 'Dana tujuannya tidak ditemukan. Pilih dana lain.',
  dana_terkunci: 'Dana tujuan tidak bisa diganti karena sudah ada yang menyanggupi.',
  barang_dipakai: 'Kebutuhan yang sudah disanggupi tidak bisa dihapus atau dikurangi di bawah jumlah kesanggupannya.',
  hilang: 'Data ini sudah tidak ada. Muat ulang halamannya.',
  tutup: 'Lelang ini sudah ditutup.',
  ada_peserta: 'Lelang yang sudah punya peserta tidak bisa dihapus. Tutup saja lelangnya.',
  sudah_bayar: 'Sudah ada pembayaran untuk kesanggupan ini, jadi tidak bisa diubah.',
  belum_siap: 'Lelang Amal belum aktif di server.',
  gagal: 'Belum terhubung ke server. Periksa sinyal lalu coba lagi.',
};

const jalankan = async (fungsi, isi) => {
  try {
    const data = await panggil(fungsi, isi);
    if (data?.ok) return data;
    const alasan = data?.alasan || 'gagal';
    return { ...data, ok: false, alasan, pesan: alasan === 'sisa' ? (Number(data.sisa) > 0 ? `Yang tersisa tinggal ${data.sisa}. Kurangi jumlahnya.` : 'Kebutuhan ini baru saja terpenuhi.') : PESAN[alasan] || PESAN.gagal };
  } catch (error) {
    console.warn('[Lelang]', fungsi, error?.message || error);
    const alasan = error?.code === 'PGRST202' ? 'belum_siap' : 'gagal';
    return { ok: false, alasan, pesan: PESAN[alasan] };
  }
};

// Home dan halaman lelang memakai hasil yang sama selama satu menit.
let simpanan = { tenant: '', jam: 0, janji: null };
export const lupakanLelang = () => { simpanan = { tenant: '', jam: 0, janji: null }; };
export const daftarLelang = (tenant, { segar = false } = {}) => {
  if (segar || simpanan.tenant !== tenant || Date.now() - simpanan.jam > 60000) {
    const janji = jalankan('dw_lelang_daftar', { p_tenant: tenant });
    simpanan = { tenant, jam: Date.now(), janji };
    janji.then(h => { if (!h.ok && simpanan.janji === janji) lupakanLelang(); });
  }
  return simpanan.janji;
};

export const simpanLelang = (tenant, id, data) => jalankan('dw_lelang_simpan', { p_tenant: tenant, p_id: id, p_data: data });
export const aturLelang = (tenant, aksi, id) => jalankan('dw_lelang_atur', { p_tenant: tenant, p_aksi: aksi, p_id: id });
export const ikutLelang = (tenant, { id, barang, jumlah, orangLain = false, nama = '', hp = '', wargaId = null }) => jalankan('dw_lelang_ikut', {
  p_tenant: tenant, p_id: id, p_barang: barang, p_jumlah: jumlah, p_orang_lain: orangLain, p_nama: nama, p_hp: hp, p_warga: wargaId,
});

// Pilihan orang yang baru mendaftar lewat link lelang. Gagal pun pendaftarannya tetap sah.
export const catatNiat = (kode, pilihan, username) => Promise.all(Object.entries(pilihan).map(([barang, jumlah]) => (
  jalankan('dw_lelang_niat', { p_kode: kode, p_barang: barang, p_jumlah: jumlah, p_username: username }))));

// Melempar bila server tidak terjangkau, supaya halaman tidak menyebut lelang "tidak ditemukan".
export const lihatLelang = async kode => {
  if (!/^[0-9a-f]{20}$/.test(String(kode || ''))) return { ada: false };
  return (await panggil('dw_lelang_lihat', { p_kode: kode })) || { ada: false };
};
