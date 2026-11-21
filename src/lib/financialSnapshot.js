import { supabase } from './supabase';
export {
  buildClientFinancialSnapshot,
  compareFinancialSnapshots,
} from './financialSnapshotCompare';

export const fetchFinancialSnapshot = async tenantId => {
  if (!tenantId || ['default', 'local'].includes(tenantId)) {
    throw new Error('Komunitas tidak valid.');
  }

  const { data, error } = await supabase.rpc('get_financial_snapshot', {
    p_tenant_id: tenantId,
  });
  if (error) throw error;
  if (!data || data.tenant_id !== tenantId) {
    throw new Error('Snapshot keuangan tidak valid.');
  }
  return data;
};
