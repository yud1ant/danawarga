import { sync } from './supabaseSync';
import { isSupabaseConfigured, supabase } from './supabase';

// ── Supabase Initialization ──────────────────────────────────────
// This module handles loading data from Supabase on app startup
// and provides a wrapper for syncing writes back to Supabase.

let currentTenantId = 'default';

const isValidTenantId = (tenantId = '') => {
  const clean = String(tenantId || '').trim();
  return !!clean && clean !== 'default' && clean !== 'local';
};

// Initialize: pastikan baris komunitas ada (kebutuhan foreign key).
//
// Catatan (7 Nov 2026): fungsi ini DULU juga memanggil loadFromSupabase(), menimpa
// store, lalu menghapus cache lokal komunitas (cleanupLargeLocalCaches). Itu
// menggandakan muatan data yang sudah dikerjakan setActiveCommunityId() di appStore
// (21 tabel + snapshot keuangan dimuat dua kali), memperbesar kemungkinan statement
// timeout (57014), dan membuat cache kosong saat aplikasi dibuka berikutnya
// (dashboard kosong). Pemuatan data sekarang hanya lewat setActiveCommunityId().
export async function initSupabase(store, tenantId = 'default') {
  void store;
  if (!isSupabaseConfigured()) {
    console.log('[Supabase] Not configured, using localStorage only');
    return false;
  }

  if (!isValidTenantId(tenantId)) {
    console.warn('[Supabase] Init skipped: tenant_id belum valid.', { tenantId });
    return false;
  }

  currentTenantId = tenantId;

  try {
    // Hanya INSERT kalau belum ada (ON CONFLICT DO NOTHING). Dulu upsert biasa
    // menimpa komunitas.nama dengan ID komunitas setiap kali aplikasi dibuka.
    const { error: tenantError } = await supabase
      .from('komunitas')
      .upsert({ id: tenantId, nama: tenantId }, { onConflict: 'id', ignoreDuplicates: true });
    if (tenantError) {
      console.error('[Supabase] Tenant creation failed:', tenantError.message);
    }
    return true;
  } catch (err) {
    console.error('[Supabase] Init error:', err);
    return false;
  }
}

// Batch sync all local data to Supabase (for initial migration)
export async function migrateToSupabase(state) {
  if (!isSupabaseConfigured()) {
    console.log('[Supabase] Not configured, cannot migrate');
    return false;
  }

  // state can be either the store object (with getState) or the raw state
  const data = state.getState ? state.getState() : state;
  const targetTenantId = isValidTenantId(currentTenantId) ? currentTenantId : data.activeCommunityId;
  if (!isValidTenantId(targetTenantId)) {
    console.warn('[Supabase] Migration skipped: tenant_id belum valid.', { currentTenantId, activeCommunityId: data.activeCommunityId });
    return false;
  }
  currentTenantId = targetTenantId;
  
  try {
    console.log('[Supabase] Starting migration...');
    console.log('[Supabase] Tenant:', currentTenantId);
    console.log('[Supabase] Data keys:', Object.keys(data));
    console.log('[Supabase] Warga count:', (data.wargaList || []).length);
    console.log('[Supabase] Txns count:', (data.txns || []).length);
    console.log('[Supabase] Loans count:', (data.loans || []).length);
    
    // Test connection and check each table
    console.log('[Supabase] Testing connection...');
    const tables = ['komunitas', 'warga', 'settings', 'funds', 'transaksi', 'loans', 'payments', 'withdrawals', 'arisan', 'kata_warga', 'nomor_penting', 'broadcasts', 'polling', 'family_groups', 'admin_notifs', 'transfer_reports', 'gallery_albums', 'community_archives', 'inventaris', 'barang_warga'];
    
    for (const table of tables) {
      const { error } = await supabase.from(table).select('id').limit(1);
      if (error) {
        console.error(`[Supabase] ✗ Table '${table}' error:`, error.message, error.code);
      } else {
        console.log(`[Supabase] ✓ Table '${table}' OK`);
      }
    }
    
    // Ensure tenant exists
    const { error: tenantError } = await supabase
      .from('komunitas')
      .upsert({ id: currentTenantId, nama: data.settings?.nama_komunitas || currentTenantId }, { onConflict: 'id' });
    if (tenantError) {
      console.error('[Supabase] Tenant creation failed:', tenantError);
      return false;
    }
    console.log('[Supabase] ✓ Tenant ensured');
    
    await sync.settings(data.settings, currentTenantId);
    console.log('[Supabase] ✓ Settings migrated');
    
    await sync.warga(data.wargaList, currentTenantId);
    console.log('[Supabase] ✓ Warga migrated');
    
    await sync.funds(data.funds, currentTenantId);
    console.log('[Supabase] ✓ Funds migrated');
    
    for (const txn of (data.txns || [])) {
      await sync.txn(txn, currentTenantId);
    }
    console.log('[Supabase] ✓ Transaksi migrated');
    
    for (const loan of (data.loans || [])) {
      await sync.loan(loan, currentTenantId);
    }
    console.log('[Supabase] ✓ Loans migrated');
    
    for (const pay of (data.payments || [])) {
      await sync.payments([pay], currentTenantId);
    }
    console.log('[Supabase] ✓ Payments migrated');
    
    for (const wd of (data.withdrawals || [])) {
      await sync.withdrawal(wd, currentTenantId);
    }
    console.log('[Supabase] ✓ Withdrawals migrated');
    
    for (const a of (data.arisans || [])) {
      await sync.arisan(a, currentTenantId);
    }
    console.log('[Supabase] ✓ Arisan migrated');
    
    for (const msg of (data.kataWarga || [])) {
      await sync.kataWarga(msg, currentTenantId);
    }
    console.log('[Supabase] ✓ KataWarga migrated');
    
    for (const b of (data.broadcasts || [])) {
      await sync.broadcast(b, currentTenantId);
    }
    console.log('[Supabase] ✓ Broadcasts migrated');
    
    for (const p of (data.pollingList || [])) {
      await sync.polling(p, currentTenantId);
    }
    console.log('[Supabase] ✓ Polling migrated');
    
    for (const n of (data.nomorPenting || [])) {
      await sync.nomorPenting(n, currentTenantId);
    }
    console.log('[Supabase] ✓ NomorPenting migrated');
    
    for (const fg of (data.familyGroups || [])) {
      await sync.familyGroup(fg, currentTenantId);
    }
    console.log('[Supabase] ✓ FamilyGroups migrated');
    
    for (const album of (data.galleryAlbums || [])) {
      await sync.galleryAlbum(album, currentTenantId);
    }
    console.log('[Supabase] GalleryAlbums migrated');

    for (const item of (data.archives || [])) {
      await sync.archiveItem(item, currentTenantId);
    }
    console.log('[Supabase] Archives migrated');

    for (const inv of (data.inventaris || [])) {
      await sync.inventarisItem(inv, currentTenantId);
    }
    console.log('[Supabase] Inventaris migrated');

    for (const item of (data.barangWarga || [])) {
      await sync.barangWargaItem(item, currentTenantId);
    }
    console.log('[Supabase] Barang warga migrated');

    for (const an of (data.adminNotifs || [])) {
      await sync.adminNotif(an, currentTenantId);
    }
    console.log('[Supabase] ✓ AdminNotifs migrated');
    
    for (const tr of (data.transferReports || [])) {
      await sync.transferReport(tr, currentTenantId);
    }
    console.log('[Supabase] ✓ TransferReports migrated');
    
    console.log('[Supabase] Migration complete!');
    return true;
  } catch (err) {
    console.error('[Supabase] Migration error:', err);
    return false;
  }
}

// Get current tenant ID
export function getCurrentTenantId() {
  return currentTenantId;
}

// Set tenant ID
export function setTenantId(tenantId) {
  if (!isValidTenantId(tenantId)) {
    console.warn('[Supabase] setTenantId skipped: tenant_id belum valid.', { tenantId });
    return;
  }
  currentTenantId = tenantId;
}
