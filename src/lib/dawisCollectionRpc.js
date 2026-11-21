import { supabase } from './supabase';
import { validateDawisBatchForRpc } from './dawisCollection';

export const finalizeDawisCollection = async (input = {}) => {
  const validation = validateDawisBatchForRpc(input.batch);
  if (!validation.valid) {
    const error = new Error(validation.errors[0]);
    error.validationErrors = validation.errors;
    throw error;
  }

  const { data, error } = await supabase.rpc('finalize_dawis_collection', {
    p_tenant_id: input.tenantId,
    p_batch_id: input.batch.id,
    p_transaction_date: input.date,
    p_receiver_name: input.receiverName || '',
    p_actor: input.actor || {},
  });

  if (error) throw error;
  if (!data?.success) throw new Error(data?.message || 'Setoran Kas Dawis gagal diterima.');
  return data;
};

