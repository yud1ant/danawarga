import { uid } from '../utils';
import { cacheMemberships, membershipCache, updateCachedMembershipByAccountTenant } from './accountMembership';

// Simpan persetujuan/penolakan ke server. Melempar error bila gagal.
export async function simpanStatusWarga(warga, status, aktif, tenantId) {
  const { isSupabaseConfigured, membershipsDb, wargaDb, supabase } = await import('./supabase');
  const online = isSupabaseConfigured();
  const now = new Date().toISOString();
  let accountId = warga.account_id;
  let existing = accountId
    ? membershipCache.findByAccountAndTenant(accountId, tenantId)
    : membershipCache.getAll().find(item => item.tenant_id === tenantId && item.warga_id === warga.id);
  if (!accountId) accountId = existing?.account_id;

  if (online && !accountId) {
    const { data, error } = await supabase.from('memberships').select('*')
      .eq('tenant_id', tenantId).eq('warga_id', warga.id).maybeSingle();
    if (error) throw error;
    if (data) {
      existing = data;
      accountId = data.account_id;
    }
  }

  if (!accountId) {
    console.warn('[Warga] Approval membership skipped: account_id not found for warga', warga.id);
    if (online) await wargaDb.update(warga.id, { status, aktif });
    return null;
  }

  const membership = {
    ...(existing || {}),
    id: existing?.id || `mem_${uid()}`,
    account_id: accountId,
    tenant_id: tenantId,
    warga_id: existing?.warga_id || warga.id,
    roles: existing?.roles || warga.roles || [warga.role || 'warga'],
    status,
    aktif,
    joined_at: existing?.joined_at || warga.created_at || now,
    created_at: existing?.created_at || warga.created_at || now,
    updated_at: now,
  };
  let saved = membership;
  if (online) {
    saved = await membershipsDb.updateStatusByAccountTenant(accountId, tenantId, { status, aktif })
      || await membershipsDb.upsert(membership) || membership;
    await wargaDb.update(warga.id, { status, aktif, account_id: accountId });
  }
  cacheMemberships([saved]);
  updateCachedMembershipByAccountTenant(accountId, tenantId, { status, aktif });
  return accountId;
}
