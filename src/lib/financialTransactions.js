const VALID_DIRECTIONS = new Set(['MASUK', 'KELUAR']);

export const shouldDetectAutomaticTalangan = (options = {}) => options.skipAutoTalangan !== true;

export const createFinancialRequestId = () => (
  globalThis.crypto?.randomUUID?.()
  || `${Date.now()}-${Math.random().toString(36).slice(2)}`
);

export const createFinancialTransactionKey = ({ tenantId, transactionType, requestId }) => {
  const tenant = String(tenantId || '').trim();
  const type = String(transactionType || '').trim().toUpperCase();
  const request = String(requestId || '').trim();
  return tenant && type && request ? `FINANCIAL:${tenant}:${type}:${request}` : '';
};

export const validateFinancialTransaction = (input = {}) => {
  const errors = [];
  const tenantId = String(input.tenantId || '').trim();
  const transactionType = String(input.transactionType || '').trim().toUpperCase();
  const direction = String(input.direction || '').trim().toUpperCase();
  const fundId = String(input.fundId || '').trim();
  const amount = Number(input.amount);
  const date = String(input.date || '').trim();

  if (!tenantId || ['default', 'local'].includes(tenantId)) errors.push('Komunitas belum valid.');
  if (!transactionType) errors.push('Jenis transaksi wajib diisi.');
  if (!VALID_DIRECTIONS.has(direction)) errors.push('Arah transaksi tidak valid.');
  if (!fundId) errors.push('Dompet dana wajib dipilih.');
  if (!Number.isFinite(amount) || amount <= 0) errors.push('Nominal harus lebih dari nol.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) errors.push('Tanggal transaksi tidak valid.');

  return { valid: errors.length === 0, errors };
};
