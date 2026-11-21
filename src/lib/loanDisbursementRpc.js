import { supabase } from './supabase';
import { trackFinancialWrite } from './financialSyncState';

export const disburseLoan = async ({ tenantId, loanId, date, proof = '', actor = {} }) => {
  return trackFinancialWrite(tenantId, async () => {
    const { data, error } = await supabase.rpc('disburse_loan', {
      p_tenant_id: tenantId,
      p_loan_id: loanId,
      p_date: date,
      p_proof: proof,
      p_actor: actor,
    });
    if (error) {
      if (error.code === 'PGRST202' || error.code === '42883') {
        throw new Error('Pengaman pencairan belum terpasang di database. Hubungi admin; pencairan tidak diproses.');
      }
      throw error;
    }
    if (!data?.success || !data.loan?.id || !Array.isArray(data.transactions) || !data.transactions.length) {
      throw new Error('Hasil pencairan tidak valid. Muat ulang data sebelum mencoba lagi.');
    }
    return data;
  });
};
