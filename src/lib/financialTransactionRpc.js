import { supabase } from './supabase';
import {
  createFinancialRequestId,
  createFinancialTransactionKey,
  validateFinancialTransaction,
} from './financialTransactions';

export const postFinancialTransaction = async (input = {}) => {
  const validation = validateFinancialTransaction(input);
  if (!validation.valid) {
    const error = new Error(validation.errors[0]);
    error.validationErrors = validation.errors;
    throw error;
  }

  const idempotencyKey = createFinancialTransactionKey({
    tenantId: input.tenantId,
    transactionType: input.transactionType,
    requestId: input.requestId || createFinancialRequestId(),
  });

  const { data, error } = await supabase.rpc('post_financial_transaction', {
    p_tenant_id: input.tenantId,
    p_idempotency_key: idempotencyKey,
    p_transaction_date: input.date,
    p_transaction_type: input.transactionType,
    p_direction: input.direction,
    p_fund_id: input.fundId,
    p_amount: Number(input.amount),
    p_description: String(input.description || '').trim(),
    p_warga_id: input.wargaId || null,
    p_savings_type: input.savingsType || 'reguler',
    p_month: input.month || null,
    p_proof: input.proof || '',
    p_actor: input.actor || {},
    p_metadata: input.metadata || {},
  });

  if (error) throw error;
  if (!data?.success) throw new Error(data?.message || 'Transaksi gagal disimpan.');
  return data;
};
