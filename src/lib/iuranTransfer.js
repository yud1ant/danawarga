export const isIuranOnlyTransferReport = (report = {}) => (
  Array.isArray(report.items)
  && report.items.length > 0
  && report.items.every(item => item?.jenis === 'iuran')
);

export const validateIuranTransferRows = (rows = []) => {
  const errors = [];
  if (!Array.isArray(rows) || rows.length === 0) errors.push('Laporan tidak memiliki transaksi iuran.');
  if (rows.length > 100) errors.push('Jumlah transaksi dalam satu laporan melebihi batas.');
  (rows || []).forEach((row, index) => {
    if (!String(row?.row_key || '').trim()) errors.push(`Kunci baris iuran ke-${index + 1} tidak valid.`);
    if (!String(row?.fund_id || '').trim()) errors.push(`Fund iuran ke-${index + 1} tidak valid.`);
    if (!String(row?.warga_id || '').trim()) errors.push(`Warga iuran ke-${index + 1} tidak valid.`);
    if (!Number.isFinite(Number(row?.amount)) || Number(row.amount) <= 0) errors.push(`Nominal iuran ke-${index + 1} tidak valid.`);
    if (row?.month && !/^\d{4}-\d{2}$/.test(String(row.month))) errors.push(`Bulan iuran ke-${index + 1} tidak valid.`);
  });
  return { valid: errors.length === 0, errors };
};

