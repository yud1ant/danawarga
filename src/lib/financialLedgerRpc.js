import { supabase } from './supabase';
import {
  BALANCE_TRANSACTION_TYPES,
  createBalanceIdempotencyKey,
  validateBalanceTransaction,
} from './financialBalanceTransactions';

export const postBalanceTransaction = async (input, existingTransactions = []) => {
  const validation = validateBalanceTransaction(input, existingTransactions);
  if (!validation.valid) {
    const error = new Error(validation.errors[0]);
    error.validationErrors = validation.errors;
    throw error;
  }

  const idempotencyKey = createBalanceIdempotencyKey({
    tenantId: input.tenantId,
    transactionType: input.transactionType,
    submissionId: input.submissionId,
  });
  if (!idempotencyKey) throw new Error('Kunci idempotency transaksi tidak valid.');

  const description = input.transactionType === BALANCE_TRANSACTION_TYPES.OPENING
    ? `Saldo awal: ${String(input.reason || 'Migrasi saldo awal').trim()}`
    : `Penyesuaian saldo: ${String(input.reason || '').trim()}`;

  const { data, error } = await supabase.rpc('post_balance_transaction', {
    p_tenant_id: input.tenantId,
    p_idempotency_key: idempotencyKey,
    p_transaction_date: input.date,
    p_transaction_type: input.transactionType,
    p_direction: input.direction,
    p_fund_id: input.fundId,
    p_amount: Number(input.amount),
    p_description: description,
    p_actor: input.actor || {},
    p_metadata: input.metadata || {},
  });

  if (error) throw error;
  if (!data?.success) throw new Error(data?.message || 'Transaksi saldo gagal disimpan.');
  return data;
};
