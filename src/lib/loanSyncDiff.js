// Aturan kirim data pinjaman dari HP ke Supabase.
// HP hanya boleh mengirim pinjaman yang berubah, dan hanya kolom yang berubah.
// Sisa dan status lunas biaya admin milik server setelah pinjaman cair
// (diubah oleh RPC pencairan/pembayaran), sehingga salinan lama di HP
// tidak bisa menimpanya lagi (kasus 11 Des 2026: angsuran dobel).

export const LOAN_COLS = [
  'id', 'tenant_id', 'warga_id', 'nama_peminjam', 'jumlah', 'sisa', 'status',
  'tanggal', 'tgl_lunas', 'tujuan', 'jenis_pelunasan', 'jumlah_cicilan',
  'penjamin_nama', 'penjamin_hp', 'metode', 'admin_fee', 'admin_fee_lunas',
  'proporsi', 'keterangan', 'rek_bank', 'rek_nomor', 'rek_nama',
  'tanggal_disetujui', 'tanggal_disetujui_admin', 'tanggal_dicairkan',
  'bukti_pencairan', 'bukti_cair_url', 'alasan_tolak', 'tanggal_ditolak',
  'created_at', 'updated_at',
  // Bunga flat (SQL 34). Hanya ada di pinjaman berbunga; kunci kosong tidak pernah dikirim.
  'bunga_persen', 'bunga_per_bulan', 'bunga_total', 'bunga_terbayar',
  // Jasa admin dipotong saat cair (SQL 37). Hanya dikirim bila bernilai.
  'admin_fee_dipotong',
];
export const LOAN_DATE_COLS = ['tanggal', 'tgl_lunas', 'tanggal_disetujui', 'tanggal_disetujui_admin', 'tanggal_dicairkan', 'tanggal_ditolak'];

// Kolom yang tidak pernah dikirim lewat patch (identitas baris).
const IDENTITY_COLS = ['id', 'tenant_id', 'created_at'];
// Kolom milik server begitu pinjaman sudah cair.
export const LOAN_SERVER_OWNED_COLS = ['sisa', 'admin_fee_lunas', 'bunga_terbayar'];
// Status sebelum dana cair: sisa masih boleh diatur dari HP (pengajuan/edit/setujui).
export const LOAN_PRE_DISBURSEMENT_STATUSES = ['PENDING', 'MENUNGGU_BENDAHARA', 'DISETUJUI'];

const same = (a, b) => {
  if (a === b) return true;
  if (a == null || b == null) return (a ?? null) === (b ?? null);
  if (typeof a === 'object' || typeof b === 'object') return JSON.stringify(a) === JSON.stringify(b);
  return false;
};

export function cleanLoanRow(loan = {}, cols = LOAN_COLS) {
  const row = {};
  cols.forEach(k => { if (loan[k] !== undefined) row[k] = loan[k]; });
  LOAN_DATE_COLS.forEach(k => { if (row[k] === '') row[k] = null; });
  return row;
}

// Bandingkan daftar sebelum & sesudah aksi di HP (aturan umum).
// inserts: baris baru (belum ada sebelumnya) dikirim utuh.
// patches: baris lama hanya kolom yang berubah; bila salah satu guardCols berubah,
//          update hanya berlaku kalau status di server masih sama (expectStatus).
// Baris yang hilang dari daftar tidak dihapus di server (perilaku lama).
//   cols: daftar kolom yang boleh dikirim (null = semua kunci objek)
//   serverOwnedCols + freeStatuses: kolom milik server, hanya boleh dikirim saat
//          status lama termasuk freeStatuses.
export function diffRecords(prevRows = [], nextRows = [], {
  cols = null, dateCols = [], serverOwnedCols = [], freeStatuses = [], guardCols = ['status'],
} = {}) {
  const prevById = new Map((prevRows || []).filter(r => r?.id).map(r => [r.id, r]));
  const inserts = [];
  const patches = [];
  (nextRows || []).forEach(next => {
    if (!next?.id) return;
    const prev = prevById.get(next.id);
    if (!prev) { inserts.push(next); return; }
    if (prev === next) return;
    const free = freeStatuses.includes(prev.status);
    const keys = cols || [...new Set([...Object.keys(prev), ...Object.keys(next)])];
    const patch = {};
    keys.forEach(k => {
      if (IDENTITY_COLS.includes(k)) return;
      if (next[k] === undefined || same(prev[k], next[k])) return;
      if (serverOwnedCols.includes(k) && !free) return;
      patch[k] = next[k];
    });
    dateCols.forEach(k => { if (patch[k] === '') patch[k] = null; });
    if (!Object.keys(patch).length) return;
    const guarded = guardCols.some(k => k in patch);
    patches.push({ id: next.id, tenant_id: next.tenant_id, patch, expectStatus: guarded ? (prev.status ?? null) : undefined });
  });
  return { inserts, patches };
}

export function diffLoans(prevLoans = [], nextLoans = []) {
  return diffRecords(prevLoans, nextLoans, {
    cols: LOAN_COLS,
    dateCols: LOAN_DATE_COLS,
    serverOwnedCols: LOAN_SERVER_OWNED_COLS,
    freeStatuses: LOAN_PRE_DISBURSEMENT_STATUSES,
    guardCols: ['status', 'sisa', 'admin_fee_lunas'],
  });
}

// Penarikan: semua kolom objek boleh dikirim (sama seperti sebelumnya), tetapi
// perubahan status hanya berlaku kalau status di server masih sama.
export const WITHDRAWAL_DATE_COLS = ['tanggal', 'tanggal_proses', 'tanggal_approve', 'tanggal_dicairkan', 'tanggal_ditolak'];
export function diffWithdrawals(prevRows = [], nextRows = []) {
  return diffRecords(prevRows, nextRows, { dateCols: WITHDRAWAL_DATE_COLS, guardCols: ['status', 'jumlah', 'allocation'] });
}

// Hitung pinjaman setelah angsuran, dari data TERBARU di server (bukan salinan HP).
// Bunga (bungaPaid) menambah bunga_terbayar; pinjaman berbunga baru LUNAS bila pokok DAN
// bunga sudah lunas. Tanpa bunga hasilnya sama persis dengan sebelumnya.
export function loanAfterPayment(row = {}, pokok = 0, adminPaid = 0, bungaPaid = 0) {
  const sisaNow = Number(row.sisa) || 0;
  const sisa = Math.max(0, sisaNow - (Number(pokok) || 0));
  const bunga = Math.max(0, Number(bungaPaid) || 0);
  const bungaTotal = Number(row.bunga_total) || 0;
  const bungaTerbayar = (Number(row.bunga_terbayar) || 0) + bunga;
  const status = sisa <= 0 && bungaTerbayar >= bungaTotal ? 'LUNAS' : row.status;
  const admin_fee_lunas = (Number(adminPaid) || 0) > 0 ? true : !!row.admin_fee_lunas;
  return bunga > 0
    ? { sisa, status, admin_fee_lunas, bunga_terbayar: bungaTerbayar }
    : { sisa, status, admin_fee_lunas };
}
