import { supabase } from './supabase';
import { validateMultiPaymentReport } from './multiPayment';

export const finalizeMultiPaymentReport = async (input = {}) => {
  const validation = validateMultiPaymentReport(input.report);
  if (!validation.valid) {
    const error = new Error(validation.errors[0]);
    error.validationErrors = validation.errors;
    throw error;
  }

  const { data, error } = await supabase.rpc('finalize_multi_payment_report', {
    p_tenant_id: input.tenantId,
    p_report_id: input.report.id,
    p_transaction_date: input.date,
    p_actor: input.actor || {},
  });

  if (error) throw error;
  if (!data?.success) throw new Error(data?.message || 'Approval multi-payment gagal diproses.');
  return data;
};
