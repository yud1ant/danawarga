import { supabase } from './supabase';
import { sumItems, validateAdminMultiItems } from './adminMultiPayment';

// Satu panggilan = satu transaksi database (SQL 17). batchId dibuat sekali per form,
// jadi kirim ulang (tombol ketekan dua kali / sinyal putus) tidak membuat setoran dobel.
export const postAdminMultiPayment = async (input = {}) => {
  const validation = validateAdminMultiItems(input.items, {
    wargaId: input.wargaId,
    date: input.date,
    method: input.method,
  });
  if (!input.tenantId || ['default', 'local'].includes(input.tenantId)) validation.errors.unshift('Komunitas belum terbaca.');
  if (!input.batchId) validation.errors.unshift('ID setoran tidak valid.');
  if (validation.errors.length) {
    const error = new Error(validation.errors[0]);
    error.validationErrors = validation.errors;
    throw error;
  }

  const items = input.items.map(item => ({ ...item, nominal: Number(item.nominal) }));
  const { data, error } = await supabase.rpc('post_admin_multi_payment', {
    p_tenant_id: input.tenantId,
    p_batch_id: input.batchId,
    p_warga_id: input.wargaId,
    p_transaction_date: input.date,
    p_method: input.method,
    p_items: items,
    p_proof: input.proof || '',
    p_actor: input.actor || {},
  });

  if (error) throw error;
  if (!data?.success) throw new Error(data?.message || 'Setoran gagal disimpan.');
  if (!data.duplicate && Number(data.total) !== sumItems(items)) {
    console.warn('[Setoran gabungan] Total server berbeda dengan total form.', { server: data.total, form: sumItems(items) });
  }
  return data;
};
