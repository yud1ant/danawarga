export const MULTI_PAYMENT_ITEM_TYPES = new Set([
  'iuran',
  'arisan',
  'simpanan',
  'tabungan_keluarga',
  'simpanan_goal',
  'angsuran',
  'biaya_admin',
  'bunga',
  'donasi',
]);

export const isMultiPaymentRpcEligible = (report = {}) => (
  Array.isArray(report.items)
  && report.items.length > 0
  && report.items.some(item => item?.jenis !== 'iuran')
  && report.items.every(item => MULTI_PAYMENT_ITEM_TYPES.has(item?.jenis))
);

export const validateMultiPaymentReport = (report = {}) => {
  const errors = [];
  if (!Array.isArray(report.items) || report.items.length === 0) {
    errors.push('Laporan tidak memiliki item pembayaran.');
  } else if (report.items.length > 100) {
    errors.push('Jumlah item pembayaran melebihi batas.');
  }

  (report.items || []).forEach((item, index) => {
    if (!MULTI_PAYMENT_ITEM_TYPES.has(item?.jenis)) errors.push(`Jenis item ke-${index + 1} tidak didukung.`);
    if (!Number.isFinite(Number(item?.nominal)) || Number(item.nominal) <= 0) errors.push(`Nominal item ke-${index + 1} tidak valid.`);
    if (item?.jenis === 'angsuran' && !item?.meta?.loan_id) errors.push(`Pinjaman item ke-${index + 1} tidak valid.`);
    if (item?.jenis === 'biaya_admin' && !item?.meta?.loan_id) errors.push(`Referensi biaya admin item ke-${index + 1} tidak valid.`);
    if (item?.jenis === 'bunga' && !item?.meta?.loan_id) errors.push(`Referensi bunga item ke-${index + 1} tidak valid.`);
    if (item?.jenis === 'iuran' && !item?.meta?.dana) errors.push(`Dompet iuran item ke-${index + 1} tidak valid.`);
  });

  const calculatedTotal = (report.items || []).reduce((sum, item) => sum + Number(item?.nominal || 0), 0);
  if (Number(report.total || 0) !== calculatedTotal) errors.push('Total laporan tidak sama dengan jumlah seluruh item.');
  return { valid: errors.length === 0, errors };
};
