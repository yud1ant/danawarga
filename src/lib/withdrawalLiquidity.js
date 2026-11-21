import { getFundEffectiveCash } from './fundTransfer.js';

export const ACTIVE_WITHDRAWAL_STATUSES = new Set(['PENDING', 'DISETUJUI']);

export const getSpEffectiveCash = (fin = {}) => {
  const spFund = (fin?.funds || []).find(fund => fund?.id === 'SP');
  return getFundEffectiveCash(spFund?.saldo, fin?.piutangByFund?.SP);
};

export const getReservedSpWithdrawalAmount = (withdrawals = [], excludeWithdrawalId = '') => (
  (withdrawals || []).reduce((total, withdrawal) => {
    if (!ACTIVE_WITHDRAWAL_STATUSES.has(withdrawal?.status)) return total;
    if (excludeWithdrawalId && withdrawal?.id === excludeWithdrawalId) return total;
    return total + Math.max(0, Number(withdrawal?.jumlah) || 0);
  }, 0)
);

export const getSpWithdrawalLiquidity = (fin = {}, withdrawals = [], excludeWithdrawalId = '') => {
  const effectiveCash = getSpEffectiveCash(fin);
  const reservedAmount = getReservedSpWithdrawalAmount(withdrawals, excludeWithdrawalId);
  return {
    effectiveCash,
    reservedAmount,
    availableCash: Math.max(0, effectiveCash - reservedAmount),
  };
};
