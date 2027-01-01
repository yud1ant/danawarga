// Link bukti setoran publik (SQL 49). Bukti hanya bisa dibuat untuk setoran yang sudah tercatat,
// dan isinya selalu dibaca ulang dari server. Semua di sini hanya membaca; saldo tidak disentuh.
import { supabase } from './supabase';
import { nomorWa } from './daftarWarga';
import { fmt, fmtDate, fmtMonth } from '../utils';

const ALAMAT = 'https://danawarga.id';
const BATAS_MS = 10000;

export const urlBukti = (kode) => (kode ? `${ALAMAT}/bukti/${kode}` : '');

// Setoran gabungan admin (AMP), transfer warga yang disetujui (TR), atau pencairan arisan (ARISAN, SQL 70). null = tidak punya bukti publik.
export const sumberBukti = (txn) => {
  if (!txn) return null;
  const meta = txn.metadata && typeof txn.metadata === 'object' ? txn.metadata : {};
  if (txn.jenis === 'KELUAR' && txn.jenis_txn === 'PENGELUARAN' && txn.warga_id && meta.arisan?.payout_to === txn.warga_id) return { sumber: 'ARISAN', ref: txn.id };
  if (txn.jenis !== 'MASUK') return null;
  if (meta.source_admin_batch) return { sumber: 'AMP', ref: meta.source_admin_batch };
  const tr = txn.source_report_id || meta.source_report_id || String(txn.keterangan || '').match(/\[TR:([^\]]+)\]/i)?.[1];
  return tr ? { sumber: 'TR', ref: tr } : null;
};

export const panggil = async (fungsi, isi) => {
  let jam;
  try {
    const { data, error } = await Promise.race([
      supabase.rpc(fungsi, isi),
      new Promise((_, tolak) => { jam = setTimeout(() => tolak(new Error('Terlalu lama menunggu server')), BATAS_MS); }),
    ]);
    if (error) throw error;
    return data;
  } finally {
    clearTimeout(jam);
  }
};

// Mengembalikan { url } atau { url: '', alasan }. Tidak pernah melempar: tanpa link pun setoran tetap sah.
export const buatLinkBukti = async ({ tenantId, sumber, ref, wargaId = null, coba = 1, jeda = 1500 }) => {
  if (!tenantId || !sumber || !ref) return { url: '', alasan: 'tidak_sah' };
  for (let i = 1; ; i += 1) {
    let alasan = 'gagal';
    try {
      const data = await panggil('dw_bukti_buat', { p_tenant_id: tenantId, p_sumber: sumber, p_ref: ref, p_warga_id: wargaId });
      if (data?.ok && data.kode) return { url: urlBukti(data.kode), kode: data.kode, wargaId: data.warga_id || null };
      alasan = data?.alasan || 'gagal';
    } catch (error) {
      console.warn('[Bukti] Link belum bisa dibuat:', error?.message || error);
    }
    if (i >= coba || !['belum_tercatat', 'gagal'].includes(alasan)) return { url: '', alasan };
    await new Promise(r => setTimeout(r, jeda));
  }
};

// Melempar bila server tidak terjangkau, supaya halaman tidak menyebut bukti asli sebagai "tidak ditemukan".
export const lihatBukti = async (kode) => {
  if (!/^[0-9a-f]{20}$/.test(String(kode || ''))) return { ada: false };
  return (await panggil('dw_bukti_lihat', { p_kode: kode })) || { ada: false };
};

export const labelItemBukti = (item = {}) => {
  const bulan = (item.bulan || []).map(fmtMonth).join(', ');
  return `${item.jenis}${item.nama ? `: ${item.nama}` : ''}${bulan ? ` (${bulan})` : ''}`;
};

export const teksBukti = ({ nama, tanggal, metode, baris = [], total, kode, url, arah }) => [
  `Bukti ${arah === 'keluar' ? 'pencairan arisan' : 'setoran'} - ${nama || ''}`,
  `${fmtDate(tanggal)} · ${metode === 'transfer' ? 'Transfer' : 'Tunai'}`,
  '',
  ...baris.map(b => `- ${b.label}: ${fmt(b.jumlah)}`),
  '',
  `Total: ${fmt(total)}`,
  ...(kode ? [`Kode: ${kode}`] : []),
  ...(url ? ['', 'Cek keaslian bukti:', url] : []),
].join('\n');

// Tepat setelah pencairan arisan. Tanpa url (SQL 70 belum ada, link dimatikan, atau tidak ada sinyal) tetap berupa teks.
export const teksCair = ({ nama, arisan, jumlah, tanggal, metode, sisa, komunitas, url }) => [
  `Bukti pencairan arisan - ${nama}`,
  `${fmtDate(tanggal)} · ${metode === 'transfer' ? 'Transfer' : 'Tunai'}`,
  '',
  `Arisan: ${arisan}`,
  `Diterima: ${fmt(jumlah)}`,
  ...(sisa > 0 ? [`Sisa jatah: ${fmt(sisa)}`] : []),
  ...(komunitas ? ['', komunitas] : []),
  ...(url ? ['', 'Cek keaslian bukti:', url] : []),
].join('\n');

// Tanpa nomor: WhatsApp membuka daftar kontak, pengirim memilih sendiri.
export const linkKirimWa = (nomor, teks) => `https://wa.me/${nomor || ''}?text=${encodeURIComponent(teks)}`;

const PESAN = {
  mati: 'Link bukti sedang dimatikan di Setting.',
  belum_tercatat: 'Setoran ini belum tercatat di server. Coba lagi sebentar lagi.',
  ditolak: 'Link hanya bisa dibuat oleh admin, bendahara, atau pemilik setoran.',
};

// Teks bukti lengkap dari data server. { teks, nomor } atau { pesan }.
export const siapkanBukti = async ({ sumber, ref, tenantId, wargaId, wargaList, coba = 1 }) => {
  const link = await buatLinkBukti({ tenantId, sumber, ref, coba });
  if (!link.url && sumber === 'ARISAN' && link.alasan === 'tidak_sah') return { pesan: 'Link bukti pencairan arisan belum aktif di server.' };
  if (!link.url) return { alasan: link.alasan, pesan: PESAN[link.alasan] || 'Link bukti belum bisa dibuat. Periksa koneksi, lalu coba lagi.' };
  const penyetor = link.wargaId || wargaId;
  const warga = (wargaList || []).find(w => w.id === penyetor);
  try {
    const data = await lihatBukti(link.kode);
    if (!data.ada) return { pesan: PESAN.belum_tercatat };
    return {
      nomor: nomorWa(warga),
      teks: teksBukti({
        nama: warga?.nama || data.warga, tanggal: data.tanggal, metode: data.metode, total: data.total, kode: data.kode, url: link.url, arah: data.arah,
        baris: (data.item || []).map(item => ({ label: labelItemBukti(item), jumlah: item.jumlah })),
      }),
    };
  } catch {
    return { pesan: 'Link bukti belum bisa dibuat. Periksa koneksi, lalu coba lagi.' };
  }
};
