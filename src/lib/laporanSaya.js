// Laporan transfer milik warga, untuk ditampilkan di Home, Iuran, dan Riwayat.
// Hanya membaca: laporan yang menunggu TIDAK pernah dihitung lunas.
const status = r => String(r?.status || '').trim().toUpperCase().replace(/\s+/g, '_');
const sudahDicatat = (txns, id) => (txns || []).some(t => (
  t?.source_report_id === id || t?.metadata?.source_report_id === id || String(t?.keterangan || '').includes(`[TR:${id}]`)
));

// [{ laporan, keadaan: 'menunggu' | 'ditolak' | 'draf' }], yang menunggu lebih dulu.
export function laporanSaya({ transferReports, txns, wargaId }) {
  if (!wargaId) return [];
  const urutan = { menunggu: 0, ditolak: 1, draf: 2 };
  return (transferReports || [])
    .filter(r => r?.warga_id === wargaId && (r.items || []).length > 0)
    .map(r => {
      const s = status(r);
      const keadaan = s === 'MENUNGGU_KONFIRMASI' ? 'menunggu' : s !== 'DRAFT' ? '' : String(r.catatan_admin || '').trim() ? 'ditolak' : 'draf';
      return { laporan: r, keadaan };
    })
    .filter(x => x.keadaan && !sudahDicatat(txns, x.laporan.id))
    .sort((a, b) => urutan[a.keadaan] - urutan[b.keadaan]);
}

export const kunciIuran = (wargaId, dana, bulan) => `${wargaId}__${dana}__${bulan}`;

// Bulan iuran yang buktinya sedang diperiksa. Hanya warga, jenis iuran, dan bulan yang tertulis di laporannya.
export function iuranMenunggu({ transferReports, txns }) {
  const hasil = new Set();
  (transferReports || []).forEach(r => {
    if (status(r) !== 'MENUNGGU_KONFIRMASI' || sudahDicatat(txns, r.id)) return;
    (r.items || []).filter(it => it?.jenis === 'iuran').forEach(it => {
      [].concat(it.meta?.bulan || []).forEach(b => hasil.add(kunciIuran(it.meta.target_warga_id || r.warga_id, it.meta.dana || it.meta.fund_id, b)));
    });
  });
  return hasil;
}
