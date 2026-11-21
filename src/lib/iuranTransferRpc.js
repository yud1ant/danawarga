import { supabase } from './supabase';
import { validateIuranTransferRows } from './iuranTransfer';

export const finalizeIuranTransfer = async (input = {}) => {
  const validation = validateIuranTransferRows(input.rows);
  if (!validation.valid) {
    const error = new Error(validation.errors[0]);
    error.validationErrors = validation.errors;
    throw error;
  }

  const { data, error } = await supabase.rpc('finalize_iuran_transfer_report', {
    p_tenant_id: input.tenantId,
    p_report_id: input.reportId,
    p_transaction_date: input.date,
    p_rows: input.rows,
    p_actor: input.actor || {},
  });

  if (error) throw error;
  if (!data?.success) throw new Error(data?.message || 'Approval transfer iuran gagal diproses.');
  return data;
};

export { isIuranOnlyTransferReport } from './iuranTransfer';
