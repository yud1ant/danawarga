import { supabase } from './supabase';
import { financialServerError, trackFinancialWrite } from './financialSyncState';

const NOT_INSTALLED = 'Fitur ini belum terpasang di database. Hubungi admin; tidak ada yang diproses.';

const callTalanganRpc = (tenantId, name, params) => trackFinancialWrite(tenantId, async () => {
  const { data, error } = await supabase.rpc(name, params);
  if (error) {
    if (error.code === 'PGRST202' || error.code === '42883') throw financialServerError({ message: NOT_INSTALLED });
    throw financialServerError(error);
  }
  if (!data?.success || !Array.isArray(data.transactions)) {
    throw financialServerError({ message: 'Hasil dari server tidak valid. Muat ulang data sebelum mencoba lagi.' });
  }
  return data;
});

// Penarikan tanpa talangan: status dan transaksi keluar tersimpan bersamaan (SQL 44).
export const cairkanPenarikan = ({ tenantId, withdrawalId, date, proof, actor = {} }) => (
  callTalanganRpc(tenantId, 'dw_cairkan_penarikan', {
    p_tenant_id: tenantId,
    p_withdrawal_id: withdrawalId,
    p_date: date,
    p_proof: proof,
    p_actor: actor,
  })
);

// Talangan + penarikan dalam satu transaksi database (SQL 15).
export const cairkanPenarikanTalangan = ({ tenantId, withdrawalId, date, proof, actor = {} }) => (
  callTalanganRpc(tenantId, 'dw_cairkan_penarikan_talangan', {
    p_tenant_id: tenantId,
    p_withdrawal_id: withdrawalId,
    p_date: date,
    p_proof: proof,
    p_actor: actor,
  })
);

// Pelunasan talangan manual oleh admin (SQL 15).
export const lunasiTalanganSp = ({ tenantId, requestId, fundId, amount, date, actor = {} }) => (
  callTalanganRpc(tenantId, 'dw_lunasi_talangan_sp', {
    p_tenant_id: tenantId,
    p_request_id: requestId,
    p_fund_id: fundId,
    p_amount: Number(amount),
    p_date: date,
    p_actor: actor,
  })
);
