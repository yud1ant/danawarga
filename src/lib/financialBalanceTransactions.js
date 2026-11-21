export const BALANCE_TRANSACTION_TYPES = Object.freeze({
  OPENING: 'SALDO_AWAL',
  RECONCILIATION: 'PENYESUAIAN_REKONSILIASI',
});

export const BALANCE_DIRECTIONS = Object.freeze({
  IN: 'MASUK',
  OUT: 'KELUAR',
});

export const isOpeningBalanceSubmissionBlocked = (transactionType, existingOpening) => (
  String(transactionType || '').trim().toUpperCase() === BALANCE_TRANSACTION_TYPES.OPENING
  && Boolean(existingOpening)
);

export const getBalanceAfterAdjustment = (currentBalance = 0, direction, amount = 0) => {
  const balance = Number(currentBalance) || 0;
  const nominal = Number(amount) || 0;
  return direction === BALANCE_DIRECTIONS.OUT ? balance - nominal : balance + nominal;
};

export const createBalanceIdempotencyKey = ({ tenantId, transactionType, submissionId }) => {
  const tenant = String(tenantId || '').trim();
  const type = String(transactionType || '').trim().toUpperCase();
  const requestId = String(submissionId || '').trim();
  if (!tenant || !type || !requestId) return '';
  return `BALANCE:${tenant}:${type}:${requestId}`;
};

export const validateBalanceTransaction = (input = {}, existingTransactions = []) => {
  const errors = [];
  const tenantId = String(input.tenantId || '').trim();
  const transactionType = String(input.transactionType || '').trim().toUpperCase();
  const direction = String(input.direction || '').trim().toUpperCase();
  const fundId = String(input.fundId || '').trim();
  const amount = Number(input.amount);
  const date = String(input.date || '').trim();
  const reason = String(input.reason || '').trim();
  const currentBalance = Number(input.currentBalance);

  if (!tenantId || ['default', 'local'].includes(tenantId)) errors.push('Komunitas belum valid.');
  if (!Object.values(BALANCE_TRANSACTION_TYPES).includes(transactionType)) errors.push('Jenis transaksi saldo tidak valid.');
  if (!Object.values(BALANCE_DIRECTIONS).includes(direction)) errors.push('Arah transaksi tidak valid.');
  if (transactionType === BALANCE_TRANSACTION_TYPES.OPENING && direction !== BALANCE_DIRECTIONS.IN) {
    errors.push('Saldo awal hanya boleh berupa dana masuk.');
  }
  if (!fundId) errors.push('Pilih jenis iuran atau dompet dana.');
  if (!Number.isFinite(amount) || amount <= 0) errors.push('Nominal harus lebih dari nol.');
  if (
    transactionType === BALANCE_TRANSACTION_TYPES.RECONCILIATION
    && direction === BALANCE_DIRECTIONS.OUT
    && Number.isFinite(currentBalance)
    && amount > currentBalance
  ) {
    errors.push('Dana keluar tidak boleh melebihi saldo dompet saat ini.');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) errors.push('Tanggal transaksi tidak valid.');
  if (transactionType === BALANCE_TRANSACTION_TYPES.RECONCILIATION && reason.length < 5) {
    errors.push('Alasan penyesuaian wajib diisi minimal 5 karakter.');
  }

  const alreadyHasOpening = (existingTransactions || []).some(txn => (
    txn?.tenant_id === tenantId
    && txn?.dana === fundId
    && txn?.jenis_txn === BALANCE_TRANSACTION_TYPES.OPENING
  ));
  if (transactionType === BALANCE_TRANSACTION_TYPES.OPENING && alreadyHasOpening) {
    errors.push('Dompet ini sudah memiliki transaksi saldo awal. Gunakan Penyesuaian Saldo.');
  }

  return { valid: errors.length === 0, errors };
};
