// Laporan transfer yang disimpan di HP. Riwayat lama selalu dimuat dari server, jadi cukup
// simpan yang masih perlu: belum selesai, belum dibaca, atau masih baru. Ruang simpan HP
// (±5 MB) dipakai bersama riwayat transaksi, yang harus utuh karena dasar hitungan saldo.
// Hanya memengaruhi salinan di HP, tidak pernah mengubah daftar di layar atau di server.
const SELESAI = new Set(['DIPROSES', 'DICAIRKAN', 'DITOLAK']);
export const UMUR_CACHE_LAPORAN_MS = 45 * 24 * 60 * 60 * 1000;

export function laporanUntukCache(list, sekarang = Date.now()) {
  return (Array.isArray(list) ? list : []).filter(r => {
    if (!r || r.read === false) return Boolean(r);
    if (!SELESAI.has(String(r.status || '').trim().toUpperCase())) return true;
    const waktu = Date.parse(r.submitted_at || r.created_at || r.tanggal || '');
    return !Number.isFinite(waktu) || sekarang - waktu < UMUR_CACHE_LAPORAN_MS;
  });
}
