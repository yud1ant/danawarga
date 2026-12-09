// Pinjaman di atas batas ini wajib dicairkan lewat Transfer (Cash tidak boleh).
// Batas bisa diatur per komunitas lewat settings.pinjaman_batas_cash; default Rp500.000.
export const DEFAULT_BATAS_CASH_PINJAMAN = 500000;

export function getBatasCashPinjaman(settings) {
  const raw = Number(settings?.pinjaman_batas_cash);
  return Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_BATAS_CASH_PINJAMAN;
}

export function wajibTransferPinjaman(jumlah, settings) {
  return (Number(jumlah) || 0) > getBatasCashPinjaman(settings);
}
