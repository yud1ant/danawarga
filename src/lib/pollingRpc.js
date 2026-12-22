// Polling lewat server (SQL 36): suara disimpan satu baris per warga,
// jadi tidak bisa saling menimpa. Bila SQL 36 belum dipasang, pemanggil
// mendapat { missingRpc: true } dan halaman memakai cara lama.
import { supabase, isSupabaseConfigured } from './supabase';

const isMissingFunction = (error) =>
  error?.code === 'PGRST202' || /could not find the function/i.test(error?.message || '');

const call = async (fn, params) => {
  if (!isSupabaseConfigured()) return { ok: false, missingRpc: true, offline: true };
  try {
    const { data, error } = await supabase.rpc(fn, params);
    if (error) {
      if (isMissingFunction(error)) return { ok: false, missingRpc: true };
      return { ok: false, error: 'Tidak dapat terhubung ke server. Coba lagi.' };
    }
    return data && typeof data === 'object' ? data : { ok: false, error: 'Respons server tidak dikenali.' };
  } catch {
    return { ok: false, error: 'Tidak dapat terhubung ke server. Coba lagi.' };
  }
};

export const fetchPollingResults = (tenantId, wargaId) =>
  call('dw_polling_results', { p_tenant_id: tenantId, p_warga_id: wargaId || null });

export const sendPollingVote = (tenantId, pollId, opsiId, wargaId) =>
  call('dw_polling_vote', { p_tenant_id: tenantId, p_poll_id: pollId, p_opsi_id: opsiId, p_warga_id: wargaId });

// Hasil cara lama (daftar pemilih di dalam opsi), untuk sebelum SQL 36.
export const legacyResults = (poll, wargaId) => {
  const opsi = {};
  let total = 0;
  let pilihan = null;
  for (const o of poll?.opsi || []) {
    const votes = Array.isArray(o.votes) ? o.votes : [];
    opsi[o.id] = votes.length;
    total += votes.length;
    if (wargaId && votes.includes(wargaId)) pilihan = o.id;
  }
  return { opsi, total, pilihan_saya: pilihan };
};

export const isPollingClosed = (poll, now = Date.now()) =>
  poll?.status === 'closed' || (!!poll?.berakhir_pada && Date.parse(poll.berakhir_pada) <= now);
