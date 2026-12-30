export const FUND_TRANSFER_TRANSACTION_TYPE = 'TRANSFER_ANTAR_DANA';

export const getFundEffectiveCash = (bookBalance = 0, receivable = 0) => (
  Math.max(0, (Number(bookBalance) || 0) - (Number(receivable) || 0))
);

export const createFundTransferIdempotencyKey = ({ tenantId, submissionId }) => {
  const tenant = String(tenantId || '').trim();
  const requestId = String(submissionId || '').trim();
  if (!tenant || !requestId) return '';
  return `FUND_TRANSFER:${tenant}:${requestId}`;
};

export const isFundTransferTransaction = (transaction = {}) => (
  transaction?.jenis_txn === FUND_TRANSFER_TRANSACTION_TYPE
  || Boolean(transaction?.metadata?.fund_transfer)
);

export const validateFundTransfer = (input = {}) => {
  const errors = [];
  const tenantId = String(input.tenantId || '').trim();
  const sourceFundId = String(input.sourceFundId || '').trim();
  const targetFundId = String(input.targetFundId || '').trim();
  const amount = Number(input.amount);
  const date = String(input.date || '').trim();
  const reason = String(input.reason || '').trim();
  const sourceEffectiveCash = Number(input.sourceEffectiveCash);

  if (!tenantId || ['default', 'local'].includes(tenantId)) errors.push('Komunitas belum valid.');
  if (!sourceFundId) errors.push('Pilih kas asal.');
  if (!targetFundId) errors.push('Pilih kas tujuan.');
  if (sourceFundId && sourceFundId === targetFundId) errors.push('Kas asal dan tujuan harus berbeda.');
  if (!Number.isFinite(amount) || amount <= 0) errors.push('Nominal harus lebih dari nol.');
  if (
    Number.isFinite(amount)
    && Number.isFinite(sourceEffectiveCash)
    && amount > sourceEffectiveCash
  ) {
    errors.push('Nominal transfer tidak boleh melebihi saldo yang bisa dipakai di kas asal.');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) errors.push('Tanggal transfer tidak valid.');
  if (reason.length < 5) errors.push('Alasan transfer wajib diisi minimal 5 karakter.');

  return { valid: errors.length === 0, errors };
};
