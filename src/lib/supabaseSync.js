import { supabase, db, isSupabaseConfigured } from './supabase';
import { EVENT_BACA_DITOLAK } from './penolakanServer';
import { denganBatasWaktu, tulisLaporanWarga } from './laporanTransfer';
import { createOrderedWriter } from './orderedWrites';
import { financialSyncToken, canApplyFinancialSnapshot, trackFinancialWrite } from './financialSyncState';
import { LOAN_COLS, cleanLoanRow, loanAfterPayment } from './loanSyncDiff';

const enqueueFundWrite = createOrderedWriter();
const enqueueRowPatch = createOrderedWriter();
// Perubahan yang gagal terkirim; ikut dikirim bersama simpanan berikutnya untuk baris yang sama.
const unsentPatches = new Map();
// Hanya yang masih sama dengan isi di HP; perubahan yang sudah dibatalkan tidak ikut terkirim.
const takeUnsent = (key, row) => Object.fromEntries(
  Object.entries(unsentPatches.get(key) || {}).filter(([k, v]) => JSON.stringify(row?.[k]) === JSON.stringify(v))
);
const WARGA_COLS = ['id','tenant_id','account_id','nama','hp','hp2','password','alamat','dawis','roles','aktif','status','is_sub_account','parent_id','source','registered_by','referred_by','invited_by','foto','nama_tabungan','target_nominal','penabung_external','custom_values','iuran','created_at','updated_at'];
const enqueueTransactionWrite = createOrderedWriter();
const guardedTenants = new Set();
const missingRpc = error => ['PGRST202', '42883'].includes(error?.code);

// Bila HP tidak berhak membaca, server menjawab daftar KOSONG, bukan galat. Jawaban kosong yang
// mencurigakan ditanyakan dulu, supaya data di HP tidak tertimpa (kas tampak Rp 0).
// Melempar error bila tidak berhak atau tidak bisa dipastikan.
async function pastikanBolehBaca(tenantId) {
  const { data, error } = await supabase.rpc('dw_boleh_baca', { p_tenant: tenantId });
  if (error) throw error;
  if (data === true) return;
  // Hanya jawaban "boleh" yang tegas diterima; tanpa kepastian data di HP dipertahankan dan dicoba lagi.
  if (data !== false) throw new Error('Izin membaca belum bisa dipastikan.');
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENT_BACA_DITOLAK));
  throw Object.assign(new Error('HP ini belum boleh membaca data komunitas.'), { bacaDitolak: true });
}

export const isGuardedTenant = tenantId => guardedTenants.has(tenantId);

async function checkBalanceGuard(tenantId) {
  if (guardedTenants.has(tenantId)) return true;
  const { data, error } = await supabase.rpc('is_financial_balance_guarded', { p_tenant_id: tenantId });
  if (error && !missingRpc(error)) throw error;
  if (data === true) guardedTenants.add(tenantId);
  return data === true;
}

// adaRiwayat: HP sudah punya transaksi, jadi jawaban tanpa transaksi juga mencurigakan.
export async function loadFinancialRows(tenantId, { adaRiwayat = false } = {}) {
  const hasil = await ambilKeuangan(tenantId);
  if (hasil.funds?.length && (hasil.txns?.length || !adaRiwayat)) return hasil;
  await pastikanBolehBaca(tenantId);
  // Izin bisa baru didapat di tengah muatan, jadi jawaban kosong tadi tidak dipakai.
  return ambilKeuangan(tenantId);
}

async function ambilKeuangan(tenantId) {
  const token = financialSyncToken(tenantId);
  const { data, error } = await supabase.rpc('get_financial_sync_snapshot', { p_tenant_id: tenantId });
  if (error && !missingRpc(error)) throw error;
  if (!error) {
    if (data?.tenant_id !== tenantId || !Array.isArray(data.funds) || !Array.isArray(data.txns)) {
      throw new Error('Snapshot keuangan tidak lengkap.');
    }
    if (data.guarded === true) guardedTenants.add(tenantId);
    return { ...data, token };
  }
  // Compatibility before SQL installation. A failed fetch must not look like an empty ledger.
  const funds = await db.select('funds', { tenant_id: tenantId });
  const txns = await db.selectAll('transaksi', { tenant_id: tenantId, orderBy: { column: 'created_at' } });
  return { funds, txns, token, guarded: false };
}

// ── Supabase Sync Layer ──────────────────────────────────────────
// This module provides functions to sync data between Zustand store and Supabase.
// It's designed to be imported into appStore.js without breaking existing logic.

// Check if Supabase is available
const canSync = () => {
  const ok = isSupabaseConfigured();
  if (!ok) console.warn('[Supabase Sync] Not configured — skipping sync');
  return ok;
};

const isValidTenantId = (tenantId = '') => {
  const clean = String(tenantId || '').trim();
  return !!clean && clean !== 'default' && clean !== 'local';
};

// Update sebagian kolom satu baris. expectStatus: update hanya berlaku kalau status di
// server masih sama (null = status kosong). Hasil { stale: true } berarti data di server
// sudah berubah dan HP perlu memuat ulang.
async function patchRow(table, id, row, tenant_id, { expectStatus } = {}) {
  if (!canSync()) return;
  try {
    const targetTenantId = resolveTenantId(tenant_id, tenant_id, `Patch ${table}`, { id });
    if (!targetTenantId || !id) return { success: false };
    if (!Object.keys(row || {}).length) return { success: true, count: 0 };
    let query = supabase.from(table).update(row).eq('id', id).eq('tenant_id', targetTenantId);
    if (expectStatus !== undefined) query = expectStatus === null ? query.is('status', null) : query.eq('status', expectStatus);
    const { data, error } = await query.select('id');
    if (error) {
      console.error(`[Sync] Patch ${table} error:`, error.message, id, row);
      return { success: false, error };
    }
    if (!data?.length) {
      console.warn(`[Sync] Patch ${table} dilewati: data di server sudah berubah.`, id, row);
      return { success: false, stale: true };
    }
    return { success: true, count: data.length };
  } catch (err) {
    console.error(`[Sync] Patch ${table} error:`, err);
    return { success: false, error: err };
  }
}

const resolveTenantId = (recordTenantId, fallbackTenantId, context, payload) => {
  const targetTenantId = isValidTenantId(recordTenantId) ? recordTenantId : fallbackTenantId;
  if (!isValidTenantId(targetTenantId)) {
    console.warn(`[Sync] ${context} skipped: tenant_id belum valid.`, payload);
    return null;
  }
  return targetTenantId;
};

export const mapDawisCollectionRow = (row = {}) => ({
  id: row.id,
  dawis: row.dawis || '',
  coordinatorId: row.coordinator_id || row.coordinatorId || '',
  coordinatorName: row.coordinator_name || row.coordinatorName || '',
  depositorName: row.depositor_name || row.depositorName || '',
  paymentMethod: row.payment_method || row.paymentMethod || 'cash',
  paymentProof: row.payment_proof || row.paymentProof || '',
  status: row.status || 'draft',
  items: Array.isArray(row.items) ? row.items : [],
  notes: row.notes || '',
  submittedAt: row.submitted_at || row.submittedAt || '',
  acceptedAt: row.accepted_at || row.acceptedAt || '',
  acceptedBy: row.accepted_by || row.acceptedBy || '',
  rejectedAt: row.rejected_at || row.rejectedAt || '',
  rejectedBy: row.rejected_by || row.rejectedBy || '',
  rejectReason: row.reject_reason || row.rejectReason || '',
  coordinatorReadAt: row.coordinator_read_at || row.coordinatorReadAt || (
    Array.isArray(row.items) ? (row.items.find(item => item?.coordinatorReadAt)?.coordinatorReadAt || '') : ''
  ),
  transactionIds: Array.isArray(row.transaction_ids)
    ? row.transaction_ids
    : (Array.isArray(row.transactionIds) ? row.transactionIds : []),
  created_at: row.created_at,
  updated_at: row.updated_at,
});

const serializeDawisCollection = (batch = {}) => ({
  id: batch.id,
  dawis: batch.dawis || '',
  coordinator_id: batch.coordinatorId || null,
  coordinator_name: batch.coordinatorName || null,
  depositor_name: batch.depositorName || null,
  payment_method: batch.paymentMethod || 'cash',
  payment_proof: batch.paymentProof || null,
  status: batch.status || 'draft',
  items: Array.isArray(batch.items) ? batch.items : [],
  notes: batch.notes || null,
  submitted_at: batch.submittedAt || null,
  accepted_at: batch.acceptedAt || null,
  accepted_by: batch.acceptedBy || null,
  rejected_at: batch.rejectedAt || null,
  rejected_by: batch.rejectedBy || null,
  reject_reason: batch.rejectReason || null,
  transaction_ids: Array.isArray(batch.transactionIds) ? batch.transactionIds : [],
  created_at: batch.created_at || new Date().toISOString(),
  updated_at: batch.updated_at || new Date().toISOString(),
});

// ── READ: Load data from Supabase ────────────────────────────────

export const mapKataWargaRow = (row = {}) => ({
  id: row.id,
  tenant_id: row.tenant_id,
  senderId: row.sender_id || row.senderId || '',
  senderName: row.sender_name || row.senderName || 'Warga',
  text: row.text || '',
  timestamp: row.timestamp || row.created_at || new Date().toISOString(),
});

export const serializeKataWarga = (msg = {}, tenant_id) => ({
  id: msg.id,
  tenant_id,
  sender_id: msg.senderId || msg.sender_id || null,
  sender_name: msg.senderName || msg.sender_name || null,
  text: msg.text || '',
  timestamp: msg.timestamp || msg.created_at || new Date().toISOString(),
});

export const mapBroadcastDismissalRow = (row = {}) => ({
  id: row.id || `${row.tenant_id || ''}__${row.broadcast_id || ''}__${row.user_key || ''}`,
  tenant_id: row.tenant_id,
  broadcast_id: row.broadcast_id,
  user_key: row.user_key,
  dismissed_at: row.dismissed_at || row.created_at || new Date().toISOString(),
});

// Muat ulang data yang dibutuhkan halaman Pinjaman saja (pengganti muat ulang
// 21 tabel). Tabel yang gagal dimuat dikembalikan null (tidak dianggap kosong).
// Data keuangan (dana + transaksi) TIDAK dimuat di sini; pemanggil memakai
// refreshFinancialFromCloud yang sudah memeriksa token snapshot.
export async function loadLoanDataFromSupabase(tenant_id) {
  if (!canSync()) return null;
  const safe = promise => promise.catch(error => {
    console.warn('[Supabase Sync] Loan data load failed:', error?.message || error);
    return null;
  });
  const [loans, payments, withdrawals, transferReports, loanUnlocks] = await Promise.all([
    safe(db.select('loans', { tenant_id })),
    // Sekali lagi bila gagal: sisa pinjaman baru dengan pembayaran lama bisa membingungkan.
    safe(db.select('payments', { tenant_id })).then(rows => rows || safe(db.select('payments', { tenant_id }))),
    safe(db.select('withdrawals', { tenant_id })),
    safe(db.select('transfer_reports', { tenant_id })),
    safe(db.select('loan_unlocks', { tenant_id })),
  ]);
  // Keduanya kosong: pastikan memang belum ada, bukan karena tidak berhak membaca.
  if (loans && withdrawals && !loans.length && !withdrawals.length && await safe(pastikanBolehBaca(tenant_id).then(() => true)) !== true) return null;
  return { loans, payments, withdrawals, transferReports, loanUnlocks };
}

// Daftar warga saja. Melempar error bila gagal (dipakai untuk mencoba ulang).
export async function loadWargaFromSupabase(tenant_id) {
  const rows = await db.select('warga', { tenant_id });
  if (!rows?.length) await pastikanBolehBaca(tenant_id);
  return rows;
}

// Pinjaman baru boleh dianggap segar bila ketiga daftarnya benar-benar terbaca.
export const dataPinjamanLengkap = data => [data?.loans, data?.payments, data?.withdrawals].every(Array.isArray);

// Kas dan data yang ikut menentukan hitungannya. Dipasang bersama supaya angkanya selalu cocok.
async function muatInti(tenant_id, adaRiwayat) {
  const kosong = () => [];
  const [
    warga, settingsData, financialRows, loans, payments, withdrawals, arisans,
    familyGroups, transferReports, dawisCollections, loanUnlocks,
  ] = await Promise.all([
    db.select('warga', { tenant_id }).catch(kosong),
    db.select('settings', { tenant_id }).then(d => d[0] || null).catch(() => null),
    // Snapshot keuangan gagal (mis. statement timeout 57014) tidak boleh membuang
    // tabel lain. Token null -> canApplyFinancialSnapshot false -> data keuangan
    // tidak dipakai sama sekali, dan pemanggil mencoba ulang.
    loadFinancialRows(tenant_id, { adaRiwayat }).catch(error => {
      console.warn('[Supabase Sync] Financial snapshot failed:', error?.code || '', error?.message || error);
      return { funds: null, txns: null, token: null, failed: true };
    }),
    // null (bukan []) kalau gagal: HP tahu data pinjaman/penarikan belum segar.
    db.select('loans', { tenant_id }).catch(() => null),
    db.select('payments', { tenant_id }).catch(() => null),
    db.select('withdrawals', { tenant_id }).catch(() => null),
    db.select('arisan', { tenant_id }).catch(kosong),
    db.select('family_groups', { tenant_id }).catch(kosong),
    db.select('transfer_reports', { tenant_id }).catch(kosong),
    db.select('dawis_collections', { tenant_id }).catch(kosong),
    // Catatan buka kunci pinjaman (SQL 16). Bila tabel belum ada, dianggap kosong.
    db.select('loan_unlocks', { tenant_id }).catch(kosong),
  ]);
  if (!warga?.length) await pastikanBolehBaca(tenant_id);
  return { warga, settingsData, financialRows, loans, payments, withdrawals, arisans, familyGroups, transferReports, dawisCollections, loanUnlocks };
}

// Dipanggil saat dipakai, bukan saat diterima: perubahan keuangan yang terjadi di antaranya membuatnya batal.
const susunInti = (tenant_id, r) => {
  const berlaku = Boolean(canApplyFinancialSnapshot(tenant_id, r.financialRows.token));
  return {
    wargaList: r.warga,
    settings: r.settingsData,
    funds: berlaku ? r.financialRows.funds : null,
    txns: berlaku ? r.financialRows.txns : null,
    financialToken: r.financialRows.token,
    financialSnapshot: berlaku,
    financialFailed: r.financialRows.failed === true,
    loans: r.loans,
    payments: r.payments,
    withdrawals: r.withdrawals,
    arisans: r.arisans,
    familyGroups: r.familyGroups,
    transferReports: r.transferReports,
    dawisCollections: (r.dawisCollections || []).map(mapDawisCollectionRow),
    loanUnlocks: r.loanUnlocks,
  };
};

// Isi lain yang tidak menentukan saldo. Tidak pernah melempar error.
async function muatTambahan(tenant_id) {
  const aman = table => db.select(table, { tenant_id }).catch(() => []);
  const [kataWarga, kataSaya, nomorPenting, broadcasts, broadcastDismissals, pollingList, adminNotifs, inventaris, barangWarga, archives] = await Promise.all([
    aman('kata_warga'), aman('kata_saya'), aman('nomor_penting'),
    // null (bukan []) kalau gagal: daftar kosong berarti pengumumannya memang sudah dihapus.
    db.select('broadcasts', { tenant_id }).catch(() => null),
    aman('broadcast_dismissals'), aman('polling'), aman('admin_notifs'), aman('inventaris'), aman('barang_warga'), aman('community_archives'),
  ]);
  return {
    kataWarga: (kataWarga || []).map(mapKataWargaRow),
    kataSaya,
    nomorPenting,
    broadcasts,
    broadcastDismissals: (broadcastDismissals || []).map(mapBroadcastDismissalRow),
    pollingList,
    adminNotifs,
    inventaris,
    barangWarga,
    archives,
  };
}

// Semua permintaan dimulai bersamaan. saatInti(data) dipanggil begitu kas, warga, dan pinjaman lengkap,
// tanpa menunggu polling, arsip, inventaris, dan isi lain yang mungkin lambat.
export async function loadFromSupabase(tenant_id, { adaRiwayat = false, saatInti } = {}) {
  if (!canSync()) return null;

  try {
    const tambahan = muatTambahan(tenant_id);
    const inti = await muatInti(tenant_id, adaRiwayat);
    saatInti?.(susunInti(tenant_id, inti));
    const lainnya = await tambahan;
    return { ...susunInti(tenant_id, inti), ...lainnya };
  } catch (err) {
    console.error('[Supabase Sync] Load error:', err);
    return null;
  }
}

// ── WRITE: Save to Supabase (alongside localStorage) ─────────────

export async function saveToSupabase(table, data, tenant_id) {
  if (!canSync()) return;
  
  try {
    const targetTenantId = resolveTenantId(data?.tenant_id, tenant_id, `Save ${table}`, data);
    if (!targetTenantId) return;
    const row = { ...data, tenant_id: targetTenantId };
    
    // Upsert (insert or update based on id)
    await db.upsert(table, row);
  } catch (err) {
    console.error(`[Supabase Sync] Save error (${table}):`, err);
    // Don't throw — localStorage is still the source of truth for now
  }
}

export async function deleteFromSupabase(table, id) {
  if (!canSync()) return;
  
  try {
    await db.delete(table, id);
  } catch (err) {
    console.error(`[Supabase Sync] Delete error (${table}):`, err);
  }
}

// ── Specific Sync Functions ──────────────────────────────────────

export const sync = {
  async warga(wargaList, tenant_id) {
    if (!canSync()) return;
    try {
      console.log('[Sync] Syncing warga:', wargaList?.length || 0, 'items');
      for (const w of (wargaList || [])) {
        const targetTenantId = resolveTenantId(w?.tenant_id, tenant_id, 'Warga', w);
        if (!targetTenantId) continue;
        // Filter only known columns
        const filtered = {};
        for (const k of WARGA_COLS) {
          if (w[k] !== undefined) filtered[k] = w[k];
        }
        filtered.tenant_id = targetTenantId;
        const { error } = await supabase.from('warga').upsert(filtered, { onConflict: 'id' });
        if (error) console.error('[Sync] Warga upsert error:', error.message, w);
      }
      console.log('[Sync] ✓ Warga synced');
    } catch (err) {
      console.error('[Sync] Warga error:', err);
    }
  },

  // Satu warga BARU, dengan jawaban server. Id yang sudah ada dibiarkan (aman diulang).
  async wargaBaru(row, tenant_id) {
    if (!canSync()) return { success: true, offline: true };
    const targetTenantId = resolveTenantId(tenant_id, tenant_id, 'Warga baru', row);
    if (!targetTenantId || !row?.id) return { success: false };
    try {
      const filtered = {};
      for (const k of WARGA_COLS) if (row[k] !== undefined) filtered[k] = row[k];
      const { error } = await supabase.from('warga')
        .upsert({ ...filtered, tenant_id: targetTenantId }, { onConflict: 'id', ignoreDuplicates: true });
      if (error) throw error;
      return { success: true };
    } catch (error) {
      console.error('[Sync] Warga baru error:', error?.message || error, row.id);
      return { success: false, error };
    }
  },

  // Kirim hanya kolom warga yang berubah. Baris yang belum ada di server dikirim utuh.
  async wargaPatch(row, patch, tenant_id) {
    if (!canSync()) return { success: true, offline: true };
    const targetTenantId = resolveTenantId(row?.tenant_id, tenant_id, 'Warga patch', row);
    if (!targetTenantId || !row?.id) return { success: false };
    const key = JSON.stringify(['warga', targetTenantId, row.id]);
    const clean = {};
    for (const k of WARGA_COLS) {
      if (!['id', 'tenant_id', 'created_at'].includes(k) && patch?.[k] !== undefined) clean[k] = patch[k];
    }
    return enqueueRowPatch(key, async () => {
      const send = { ...takeUnsent(key, row), ...clean };
      if (!Object.keys(send).length) return { success: true };
      try {
        const { data, error } = await supabase.from('warga').update(send)
          .eq('id', row.id).eq('tenant_id', targetTenantId).select('id');
        if (error) throw error;
        if (!data?.length) {
          const full = {};
          for (const k of WARGA_COLS) if (row[k] !== undefined) full[k] = row[k];
          const { error: insertError } = await supabase.from('warga')
            .upsert({ ...full, ...send, tenant_id: targetTenantId }, { onConflict: 'id' });
          if (insertError) throw insertError;
        }
        unsentPatches.delete(key);
        return { success: true };
      } catch (error) {
        unsentPatches.set(key, send);
        console.error('[Sync] Warga patch error:', error?.message || error, row.id);
        return { success: false, error };
      }
    });
  },

  // Kirim hanya pengaturan yang berubah. Komunitas tanpa baris settings dikirim utuh.
  async settingsPatch(patch, settings, tenant_id) {
    if (!canSync()) return { success: true, offline: true };
    const targetTenantId = resolveTenantId(settings?.tenant_id, tenant_id, 'Settings patch', settings);
    if (!targetTenantId) return { success: false };
    const key = JSON.stringify(['settings', targetTenantId]);
    return enqueueRowPatch(key, async () => {
      const send = { ...takeUnsent(key, settings), ...patch };
      ['id', 'tenant_id', 'created_at', 'updated_at'].forEach(k => delete send[k]);
      const wanted = { ...send };
      try {
        let rows = null;
        while (Object.keys(send).length) {
          const { data, error } = await supabase.from('settings').update(send).eq('tenant_id', targetTenantId).select('tenant_id');
          if (!error) { rows = data || []; break; }
          // Kolom yang hanya ada di HP dilewati, sama seperti simpanan utuh.
          const missingColumn = error.message?.match(/'([^']+)' column/)?.[1];
          if (!missingColumn || !(missingColumn in send)) throw error;
          delete send[missingColumn];
        }
        if (rows && !rows.length) {
          const utuh = await sync.settings({ ...settings, ...wanted }, targetTenantId);
          if (!utuh?.success) throw utuh?.error || new Error('Pengaturan belum tersimpan');
        }
        else if (rows && send.nama_komunitas) {
          const { error } = await supabase.from('komunitas').upsert({ id: targetTenantId, nama: send.nama_komunitas }, { onConflict: 'id' });
          if (error) console.error('[Sync] Komunitas name update error:', error.message);
        }
        unsentPatches.delete(key);
        return { success: true };
      } catch (error) {
        unsentPatches.set(key, wanted);
        console.error('[Sync] Settings patch error:', error?.message || error);
        return { success: false, error };
      }
    });
  },

  async settings(settings, tenant_id) {
    if (!canSync()) return { success: true, offline: true };
    try {
      console.log('[Sync] Syncing settings...');

      const targetTenantId = resolveTenantId(settings?.tenant_id, tenant_id, 'Settings', settings);
      if (!targetTenantId) return { success: false };
      const payload = { ...settings, tenant_id: targetTenantId };
      const skippedColumns = [];
      let error = null;

      for (let attempt = 0; attempt < 12; attempt += 1) {
        const result = await supabase.from('settings').upsert(payload, { onConflict: 'tenant_id' });
        error = result.error;
        if (!error) break;

        const missingColumn = error.message?.match(/'([^']+)' column/)?.[1];
        if (!missingColumn || !(missingColumn in payload)) break;

        delete payload[missingColumn];
        skippedColumns.push(missingColumn);
      }

      if (error) {
        console.error('[Sync] Settings upsert error:', error.message);
        return { success: false, error };
      } else {
        if (skippedColumns.length > 0) {
          console.warn('[Sync] Settings skipped missing columns:', skippedColumns.join(', '));
        }
        console.log('[Sync] Settings synced');

        // Update the community name in 'komunitas' table so HubPage displays it correctly for new logins
        if (settings.nama_komunitas) {
          const { error: commErr } = await supabase.from('komunitas').upsert(
            { id: targetTenantId, nama: settings.nama_komunitas },
            { onConflict: 'id' }
          );
          if (commErr) console.error('[Sync] Komunitas name update error:', commErr.message);
        }
      }
      return { success: true };
    } catch (err) {
      console.error('[Sync] Settings error:', err);
      return { success: false, error: err };
    }
  },

  async funds(funds, tenant_id) {
    if (!canSync()) return { success: true, offline: true };
    try {
      console.log('[Sync] Syncing funds:', funds?.length || 0, 'items');
      const writes = (funds || []).map(f => {
        const targetTenantId = resolveTenantId(f?.tenant_id, tenant_id, 'Funds', f);
        if (!targetTenantId) return Promise.resolve();
        const row = { ...f, tenant_id: targetTenantId };
        // Enqueue every row now so overlapping batches preserve invocation order.
        return trackFinancialWrite(targetTenantId, () => enqueueFundWrite(JSON.stringify([targetTenantId, f.id]), async () => {
          const guarded = await checkBalanceGuard(targetTenantId);
          const { error } = guarded
            ? await supabase.rpc('save_fund_metadata', {
                p_tenant_id: targetTenantId,
                p_fund: Object.fromEntries(Object.entries(row).filter(([key]) => !['saldo', 'balance_revision'].includes(key))),
              })
            : await supabase.from('funds').upsert(row, { onConflict: 'tenant_id,id' });
          if (error) throw error;
        }));
      });
      const results = await Promise.allSettled(writes);
      const failed = results.find(result => result.status === 'rejected');
      if (failed) throw failed.reason;
      console.log('[Sync] ✓ Funds synced');
      return { success: true };
    } catch (err) {
      console.error('[Sync] Funds error:', err);
      return { success: false, error: err };
    }
  },

  // Buat dompet sistem (Jasa Admin / Pendapatan Bunga) HANYA bila belum ada di server.
  // Dompet yang sudah ada tidak pernah dikirim ulang, jadi saldonya tidak bisa tertimpa.
  async ensureFund(fund, tenant_id) {
    if (!canSync() || !fund?.id) return { success: false };
    try {
      const targetTenantId = resolveTenantId(fund?.tenant_id, tenant_id, 'EnsureFund', fund);
      if (!targetTenantId) return { success: false };
      const { data: existing, error: readError } = await supabase.from('funds')
        .select('id').eq('tenant_id', targetTenantId).eq('id', fund.id).maybeSingle();
      if (readError) throw readError;
      if (existing) return { success: true, existed: true };
      const guarded = await checkBalanceGuard(targetTenantId);
      const { error } = guarded
        ? await supabase.rpc('save_fund_metadata', { p_tenant_id: targetTenantId, p_fund: { id: fund.id, nama: fund.nama } })
        : await supabase.from('funds').upsert({ id: fund.id, nama: fund.nama, saldo: 0, tenant_id: targetTenantId }, { onConflict: 'tenant_id,id', ignoreDuplicates: true });
      if (error) throw error;
      return { success: true, created: true };
    } catch (err) {
      console.error('[Sync] Ensure fund error:', err);
      return { success: false, error: err };
    }
  },

  async txn(txn, tenant_id) {
    if (!canSync()) return;
    try {
      const targetTenantId = resolveTenantId(txn?.tenant_id, tenant_id, 'Txn', txn);
      if (!targetTenantId) return;
      const TXN_COLS = ['id','tenant_id','tanggal','jenis_txn','jenis','dana','jumlah','keterangan','warga_id','jenis_simpanan','bulan','bukti','bukti_url','loan_id','talangan','metode','created_by','created_at','arisan_id','round_no','metadata'];
      const filtered = {};
      TXN_COLS.forEach(k => { if (txn[k] !== undefined) filtered[k] = txn[k]; });
      filtered.tenant_id = targetTenantId;
      await trackFinancialWrite(targetTenantId, () => enqueueTransactionWrite(JSON.stringify([targetTenantId, txn.id]), async () => {
        const { error } = await supabase.from('transaksi').upsert(filtered, { onConflict: 'id' });
        if (error) throw error;
      }));
      return { success: true };
    } catch (err) {
      console.error('[Sync] Txn error:', err);
      return { success: false, error: err };
    }
  },

  async deleteTxn(txnId, tenant_id) {
    if (!canSync() || !txnId) return;
    try {
      const targetTenantId = resolveTenantId(null, tenant_id, 'Txn delete', { id: txnId });
      if (!targetTenantId) return;
      await trackFinancialWrite(targetTenantId, () => enqueueTransactionWrite(JSON.stringify([targetTenantId, txnId]), async () => {
        const { error } = await supabase.from('transaksi').delete().eq('id', txnId).eq('tenant_id', targetTenantId);
        if (error) throw error;
      }));
      return { success: true };
    } catch (err) {
      console.error('[Sync] Txn delete error:', err);
      return { success: false, error: err };
    }
  },

  async txns(txns, tenant_id) {
    if (!canSync()) return;
    try {
      await trackFinancialWrite(tenant_id, async () => {
        for (const t of (txns || [])) {
          const result = await sync.txn(t, tenant_id);
          if (result?.success === false) throw result.error;
        }
      });
    } catch (err) {
      console.error('[Sync] Txns error:', err);
    }
  },

  // Hanya menambah pinjaman yang belum ada; pinjaman yang sudah ada di server tidak ditimpa.
  async loan(loan, tenant_id) {
    return sync.loans([loan], tenant_id, { insertOnly: true });
  },

  // Ubah sebagian kolom satu pinjaman. Bila expectStatus diisi, update hanya berlaku
  // kalau status di server masih sama (mencegah salinan lama menimpa pinjaman).
  async loanPatch(loanId, patch, tenant_id, { expectStatus } = {}) {
    const row = cleanLoanRow(patch, LOAN_COLS.filter(k => !['id', 'tenant_id', 'created_at'].includes(k)));
    return patchRow('loans', loanId, row, tenant_id, { expectStatus });
  },

  // Ubah sebagian kolom satu penarikan, dengan syarat status di server masih sama.
  async withdrawalPatch(withdrawalId, patch, tenant_id, { expectStatus } = {}) {
    const row = { ...patch };
    ['id', 'tenant_id', 'created_at'].forEach(k => { delete row[k]; });
    return patchRow('withdrawals', withdrawalId, row, tenant_id, { expectStatus });
  },

  // Kurangi sisa pinjaman setelah angsuran, dihitung dari data TERBARU di server.
  // Update bersyarat (sisa & status belum berubah); dicoba ulang bila bentrok.
  async loanPayment(loanId, tenant_id, pokok = 0, adminPaid = 0, bungaPaid = 0) {
    if (!canSync()) return;
    try {
      const targetTenantId = resolveTenantId(tenant_id, tenant_id, 'LoanPayment', { id: loanId });
      if (!targetTenantId || !loanId) return { success: false };
      for (let attempt = 0; attempt < 3; attempt++) {
        // Kolom bunga hanya dibaca untuk pinjaman berbunga (kolom ada sejak SQL 34).
        const cols = bungaPaid > 0 ? 'id, sisa, status, admin_fee_lunas, bunga_total, bunga_terbayar' : 'id, sisa, status, admin_fee_lunas';
        const { data: current, error: readError } = await supabase.from('loans')
          .select(cols).eq('id', loanId).eq('tenant_id', targetTenantId).maybeSingle();
        if (readError) throw readError;
        if (!current) return { success: false, missing: true };
        const next = loanAfterPayment(current, pokok, adminPaid, bungaPaid);
        let query = supabase.from('loans').update(next).eq('id', loanId).eq('tenant_id', targetTenantId);
        query = current.sisa === null ? query.is('sisa', null) : query.eq('sisa', current.sisa);
        query = current.status === null ? query.is('status', null) : query.eq('status', current.status);
        const { data, error } = await query.select(cols);
        if (error) throw error;
        if (data?.length) return { success: true, loan: data[0] };
      }
      console.warn('[Sync] Loan payment: sisa pinjaman terus berubah, tidak diperbarui.', loanId);
      return { success: false, stale: true };
    } catch (err) {
      console.error('[Sync] Loan payment error:', err);
      return { success: false, error: err };
    }
  },

  async withdrawal(withdrawal, tenant_id) {
    if (!canSync()) return;
    try {
      const targetTenantId = resolveTenantId(withdrawal?.tenant_id, tenant_id, 'Withdrawal', withdrawal);
      if (!targetTenantId) return;
      // Hanya menambah; penarikan yang sudah ada di server tidak ditimpa.
      const { error } = await supabase.from('withdrawals').upsert({ ...withdrawal, tenant_id: targetTenantId }, { onConflict: 'id', ignoreDuplicates: true });
      if (error) console.error('[Sync] Withdrawal upsert error:', error.message, withdrawal);
    } catch (err) {
      console.error('[Sync] Withdrawal error:', err);
    }
  },

  async arisan(arisan, tenant_id) {
    if (!canSync()) return;
    try {
      const targetTenantId = resolveTenantId(arisan?.tenant_id, tenant_id, 'Arisan', arisan);
      if (!targetTenantId) return;
      const { error } = await supabase.from('arisan').upsert({ ...arisan, tenant_id: targetTenantId }, { onConflict: 'id' });
      if (error) console.error('[Sync] Arisan upsert error:', error.message, arisan);
    } catch (err) {
      console.error('[Sync] Arisan error:', err);
    }
  },

  async kataWarga(msg, tenant_id) {
    if (!canSync()) return;
    try {
      const targetTenantId = resolveTenantId(msg?.tenant_id, tenant_id, 'KataWarga', msg);
      if (!targetTenantId) return;
      const { error } = await supabase.from('kata_warga').upsert(serializeKataWarga(msg, targetTenantId), { onConflict: 'id' });
      if (error) console.error('[Sync] KataWarga upsert error:', error.message, msg);
    } catch (err) {
      console.error('[Sync] KataWarga error:', err);
    }
  },

  async broadcast(broadcast, tenant_id) {
    if (!canSync()) return;
    try {
      const targetTenantId = resolveTenantId(broadcast?.tenant_id, tenant_id, 'Broadcast', broadcast);
      if (!targetTenantId) return;
      const { error } = await supabase.from('broadcasts').upsert({ ...broadcast, tenant_id: targetTenantId }, { onConflict: 'id' });
      if (error) console.error('[Sync] Broadcast upsert error:', error.message, broadcast);
    } catch (err) {
      console.error('[Sync] Broadcast error:', err);
    }
  },

  async polling(poll, tenant_id) {
    if (!canSync()) return;
    try {
      const targetTenantId = resolveTenantId(poll?.tenant_id, tenant_id, 'Polling', poll);
      if (!targetTenantId) return;
      const { error } = await supabase.from('polling').upsert({ ...poll, tenant_id: targetTenantId }, { onConflict: 'id' });
      if (error) console.error('[Sync] Polling upsert error:', error.message, poll);
    } catch (err) {
      console.error('[Sync] Polling error:', err);
    }
  },

  async nomorPenting(nomor, tenant_id) {
    if (!canSync()) return;
    try {
      const targetTenantId = resolveTenantId(nomor?.tenant_id, tenant_id, 'NomorPenting', nomor);
      if (!targetTenantId) return;
      const { error } = await supabase.from('nomor_penting').upsert({ ...nomor, tenant_id: targetTenantId }, { onConflict: 'id' });
      if (error) console.error('[Sync] NomorPenting upsert error:', error.message, nomor);
    } catch (err) {
      console.error('[Sync] NomorPenting error:', err);
    }
  },

  async familyGroup(group, tenant_id) {
    if (!canSync()) return;
    try {
      const targetTenantId = resolveTenantId(group?.tenant_id, tenant_id, 'FamilyGroup', group);
      if (!targetTenantId) return;
      const { error } = await supabase.from('family_groups').upsert({ ...group, tenant_id: targetTenantId }, { onConflict: 'id' });
      if (error) console.error('[Sync] FamilyGroup upsert error:', error.message, group);
    } catch (err) {
      console.error('[Sync] FamilyGroup error:', err);
    }
  },

  async adminNotif(notif, tenant_id) {
    if (!canSync()) return;
    try {
      const targetTenantId = resolveTenantId(notif?.tenant_id, tenant_id, 'AdminNotif', notif);
      if (!targetTenantId) return;
      const clean = { ...notif };
      delete clean.isNew;
      const { error } = await supabase.from('admin_notifs').upsert({ ...clean, tenant_id: targetTenantId }, { onConflict: 'id' });
      if (error) console.error('[Sync] AdminNotif upsert error:', error.message, notif);
    } catch (err) {
      console.error('[Sync] AdminNotif error:', err);
    }
  },

  async transferReport(report, tenant_id) {
    if (!canSync()) return;
    try {
      const targetTenantId = resolveTenantId(report?.tenant_id, tenant_id, 'TransferReport', report);
      if (!targetTenantId) return;
      const { error } = await supabase.from('transfer_reports').upsert({ ...report, tenant_id: targetTenantId }, { onConflict: 'id' });
      if (error) console.error('[Sync] TransferReport upsert error:', error.message, report);
    } catch (err) {
      console.error('[Sync] TransferReport error:', err);
    }
  },

  // Draf & kiriman laporan milik warga: menunggu jawaban server, tidak pernah memundurkan status.
  async laporanWarga(laporan, tenant_id) {
    if (!canSync()) return { success: true, offline: true, status: laporan?.status };
    try {
      const targetTenantId = resolveTenantId(laporan?.tenant_id, tenant_id, 'LaporanWarga', laporan);
      if (!targetTenantId) return { success: false };
      const hasil = await denganBatasWaktu(tulisLaporanWarga(supabase, { ...laporan, tenant_id: targetTenantId }));
      return { success: true, ...hasil };
    } catch (error) {
      console.error('[Sync] LaporanWarga error:', error?.message || error);
      return { success: false, error };
    }
  },

  async claimTransferReport(reportId, tenant_id) {
    if (!canSync()) return { success: true, skipped: true };
    if (!reportId) return { success: false, reason: 'missing_id' };
    try {
      const targetTenantId = resolveTenantId(tenant_id, tenant_id, 'ClaimTransferReport', { id: reportId });
      if (!targetTenantId) return { success: false, reason: 'invalid_tenant' };
      const { data, error } = await supabase
        .from('transfer_reports')
        .update({ status: 'DIPROSES', read: false })
        .eq('id', reportId)
        .eq('tenant_id', targetTenantId)
        .eq('status', 'MENUNGGU_KONFIRMASI')
        .select('id, tenant_id, status, read')
        .maybeSingle();
      if (error) {
        console.error('[Sync] TransferReport claim error:', error.message, reportId);
        return { success: false, reason: 'error', error };
      }
      if (!data) return { success: false, reason: 'already_processed' };
      return { success: true, report: data };
    } catch (err) {
      console.error('[Sync] TransferReport claim error:', err);
      return { success: false, reason: 'error', error: err };
    }
  },

  async deleteTransferReport(reportId, tenant_id) {
    if (!canSync() || !reportId) return;
    try {
      const targetTenantId = resolveTenantId(tenant_id, tenant_id, 'DeleteTransferReport', { id: reportId });
      if (!targetTenantId) return;
      const { error } = await supabase
        .from('transfer_reports')
        .delete()
        .eq('id', reportId)
        .eq('tenant_id', targetTenantId);
      if (error) console.error('[Sync] TransferReport delete error:', error.message, reportId);
    } catch (err) {
      console.error('[Sync] TransferReport delete error:', err);
    }
  },

  async dawisCollections(collections, tenant_id) {
    if (!canSync()) return;
    try {
      for (const batch of (collections || [])) {
        const targetTenantId = resolveTenantId(batch?.tenant_id, tenant_id, 'DawisCollections', batch);
        if (!targetTenantId) continue;
        const { error } = await supabase.from('dawis_collections').upsert({ ...serializeDawisCollection(batch), tenant_id: targetTenantId }, { onConflict: 'id' });
        if (error) console.error('[Sync] DawisCollections upsert error:', error.message, batch);
      }
    } catch (err) {
      console.error('[Sync] DawisCollections error:', err);
    }
  },

  async inventarisItem(item, tenant_id) {
    if (!canSync()) return;
    try {
      const targetTenantId = resolveTenantId(item?.tenant_id, tenant_id, 'Inventaris', item);
      if (!targetTenantId) return;
      const { error } = await supabase.from('inventaris').upsert({ ...item, tenant_id: targetTenantId }, { onConflict: 'id' });
      if (error) console.error('[Sync] Inventaris upsert error:', error.message, item);
      else console.log('[Sync] ✓ Inventaris item synced:', item.id);
    } catch (err) {
      console.error('[Sync] Inventaris error:', err);
    }
  },

  async inventarisList(items, tenant_id) {
    if (!canSync()) return;
    try {
      for (const item of (items || [])) {
        const targetTenantId = resolveTenantId(item?.tenant_id, tenant_id, 'InventarisList', item);
        if (!targetTenantId) continue;
        const { error } = await supabase.from('inventaris').upsert({ ...item, tenant_id: targetTenantId }, { onConflict: 'id' });
        if (error) console.error('[Sync] InventarisList upsert error:', error.message, item);
      }
      console.log('[Sync] ✓ Inventaris list synced');
    } catch (err) {
      console.error('[Sync] InventarisList error:', err);
    }
  },

  // ── Batch sync functions (for set* actions) ────────────────────
  async deleteInventaris(id) {
    await deleteFromSupabase('inventaris', id);
  },

  async barangWargaItem(item, tenant_id) {
    if (!canSync()) return;
    try {
      const targetTenantId = resolveTenantId(item?.tenant_id, tenant_id, 'BarangWarga', item);
      if (!targetTenantId) return;
      const { error } = await supabase.from('barang_warga').upsert({ ...item, tenant_id: targetTenantId }, { onConflict: 'id' });
      if (error) console.error('[Sync] BarangWarga upsert error:', error.message, item);
      else console.log('[Sync] BarangWarga item synced:', item.id);
    } catch (err) {
      console.error('[Sync] BarangWarga error:', err);
    }
  },

  async barangWargaList(items, tenant_id) {
    if (!canSync()) return;
    try {
      for (const item of (items || [])) {
        const targetTenantId = resolveTenantId(item?.tenant_id, tenant_id, 'BarangWargaList', item);
        if (!targetTenantId) continue;
        const { error } = await supabase.from('barang_warga').upsert({ ...item, tenant_id: targetTenantId }, { onConflict: 'id' });
        if (error) console.error('[Sync] BarangWargaList upsert error:', error.message, item);
      }
      console.log('[Sync] BarangWarga list synced');
    } catch (err) {
      console.error('[Sync] BarangWargaList error:', err);
    }
  },

  async deleteBarangWarga(id) {
    await deleteFromSupabase('barang_warga', id);
  },

  // Kirim pinjaman BARU. Default insertOnly: baris yang sudah ada di server tidak pernah
  // ditimpa (perubahan pinjaman lama lewat loanPatch/loanPayment).
  async loans(loans, tenant_id, { insertOnly = true } = {}) {
    if (!canSync()) return;
    const errors = [];
    try {
      for (const l of (loans || [])) {
        const targetTenantId = resolveTenantId(l?.tenant_id, tenant_id, 'Loans', l);
        if (!targetTenantId) continue;
        const filtered = cleanLoanRow(l);
        filtered.tenant_id = targetTenantId;
        const { error } = await supabase.from('loans').upsert(filtered, { onConflict: 'id', ignoreDuplicates: insertOnly });
        if (error) {
          errors.push({ id: l.id, nama: l.nama_peminjam, error: error.message });
          console.error('[Sync] Loans upsert error:', error.message, l);
        }
      }
      return { success: errors.length === 0, count: (loans || []).length - errors.length, errors };
    } catch (err) {
      console.error('[Sync] Loans error:', err);
      return { success: false, count: 0, errors: [{ error: err.message }] };
    }
  },

  async payments(payments, tenant_id) {
    if (!canSync()) return;
    const errors = [];
    try {
      const PAYMENT_COLS = [
        'id', 'tenant_id', 'loan_id', 'warga_id', 'jumlah', 'tanggal',
        'metode', 'bukti_url', 'keterangan', 'created_at'
      ];
      for (const p of (payments || [])) {
        const targetTenantId = resolveTenantId(p?.tenant_id, tenant_id, 'Payments', p);
        if (!targetTenantId) continue;
        const filtered = {};
        for (const k of PAYMENT_COLS) {
          if (p[k] !== undefined) filtered[k] = p[k];
        }
        filtered.jumlah = p.jumlah ?? p.jumlah_bayar ?? p.total_bayar ?? 0;
        if (filtered.tanggal === '') filtered.tanggal = null;
        filtered.tenant_id = targetTenantId;
        const { error } = await supabase.from('payments').upsert(filtered, { onConflict: 'id' });
        if (error) {
          errors.push({ id: p.id, loan_id: p.loan_id, error: error.message });
          console.error('[Sync] Payments upsert error:', error.message, p);
        }
      }
      return { success: errors.length === 0, count: (payments || []).length - errors.length, errors };
    } catch (err) {
      console.error('[Sync] Payments error:', err);
      return { success: false, count: 0, errors: [{ error: err.message }] };
    }
  },

  // Kirim penarikan BARU. Default insertOnly: baris yang sudah ada tidak pernah ditimpa
  // (perubahan penarikan lama lewat withdrawalPatch).
  async withdrawals(withdrawals, tenant_id, { insertOnly = true } = {}) {
    if (!canSync()) return;
    try {
      for (const w of (withdrawals || [])) {
        const targetTenantId = resolveTenantId(w?.tenant_id, tenant_id, 'Withdrawals', w);
        if (!targetTenantId) continue;
        const { error } = await supabase.from('withdrawals').upsert({ ...w, tenant_id: targetTenantId }, { onConflict: 'id', ignoreDuplicates: insertOnly });
        if (error) console.error('[Sync] Withdrawals upsert error:', error.message, w);
      }
    } catch (err) {
      console.error('[Sync] Withdrawals error:', err);
    }
  },

  async transferReports(reports, tenant_id) {
    if (!canSync()) return;
    try {
      for (const r of (reports || [])) {
        const targetTenantId = resolveTenantId(r?.tenant_id, tenant_id, 'TransferReports', r);
        if (!targetTenantId) continue;
        const { error } = await supabase.from('transfer_reports').upsert({ ...r, tenant_id: targetTenantId }, { onConflict: 'id' });
        if (error) console.error('[Sync] TransferReports upsert error:', error.message, r);
      }
    } catch (err) {
      console.error('[Sync] TransferReports error:', err);
    }
  },

  // baseUpdatedAt[id] = updated_at versi server yang menjadi dasar perubahan lokal.
  // Bila ada, update hanya ditulis kalau server masih di versi itu; kalau server sudah
  // diubah perangkat lain, perubahan tidak ditulis dan onStale(barisServer) dipanggil.
  async arisans(arisans, tenant_id, { baseUpdatedAt = {}, onSaved, onStale } = {}) {
    if (!canSync()) return;
    try {
      for (const a of (arisans || [])) {
        const targetTenantId = resolveTenantId(a?.tenant_id, tenant_id, 'Arisans', a);
        if (!targetTenantId) continue;
        const row = { ...a, tenant_id: targetTenantId };
        const base = baseUpdatedAt[a.id];
        if (base) {
          const { updated_at: _localStamp, ...changes } = row;
          const { data, error } = await supabase.from('arisan').update(changes)
            .eq('id', a.id).eq('tenant_id', targetTenantId).eq('updated_at', base)
            .select('updated_at');
          if (error) {
            console.error('[Sync] Arisans update error:', error.message, a);
          } else if (data?.length) {
            onSaved?.(a.id, data[0].updated_at);
          } else {
            const { data: serverRow } = await supabase.from('arisan').select('*')
              .eq('id', a.id).eq('tenant_id', targetTenantId).maybeSingle();
            console.warn('[Sync] Arisan berubah di perangkat lain; perubahan lokal tidak ditulis.', a.id);
            onStale?.(serverRow || null, a.id);
          }
          continue;
        }
        const { data, error } = await supabase.from('arisan').upsert(row, { onConflict: 'id' }).select('updated_at');
        if (error) console.error('[Sync] Arisans upsert error:', error.message, a);
        else if (data?.[0]?.updated_at) onSaved?.(a.id, data[0].updated_at);
      }
    } catch (err) {
      console.error('[Sync] Arisans error:', err);
    }
  },

  // Simpan satu grup arisan dan tunggu jawaban server. Dipakai saat pemenang disahkan.
  // Hasil: { status: 'ok', updated_at } | { status: 'basi', row } | { status: 'gagal' }.
  async arisanTunggu(row, tenant_id, base, batasMs = 15000) {
    if (!canSync()) return { status: 'ok' }; // tanpa server, data memang hanya di perangkat ini
    const targetTenantId = resolveTenantId(row?.tenant_id, tenant_id, 'Arisan', row);
    if (!targetTenantId) return { status: 'gagal' };
    const kirim = async () => {
      const { updated_at: _lokal, ...changes } = { ...row, tenant_id: targetTenantId };
      const { data, error } = base
        ? await supabase.from('arisan').update(changes).eq('id', row.id).eq('tenant_id', targetTenantId).eq('updated_at', base).select('updated_at')
        : await supabase.from('arisan').upsert({ ...row, tenant_id: targetTenantId }, { onConflict: 'id' }).select('updated_at');
      if (error) throw error;
      if (data?.length) return { status: 'ok', updated_at: data[0].updated_at };
      const lama = await supabase.from('arisan').select('*').eq('id', row.id).eq('tenant_id', targetTenantId).maybeSingle();
      if (lama.error || !lama.data) throw lama.error || new Error('Grup arisan tidak ditemukan di server');
      return { status: 'basi', row: lama.data };
    };
    let jam;
    try {
      return await Promise.race([kirim(), new Promise((_, tolak) => { jam = setTimeout(() => tolak(new Error('Server terlalu lama menjawab')), batasMs); })]);
    } catch (err) {
      console.error('[Sync] Arisan belum tersimpan:', err?.message || err);
      return { status: 'gagal' };
    } finally {
      clearTimeout(jam);
    }
  },

  async deleteArisan(id) {
    await deleteFromSupabase('arisan', id);
  },

  async kataWargaList(messages, tenant_id) {
    if (!canSync()) return;
    try {
      for (const m of (messages || [])) {
        const targetTenantId = resolveTenantId(m?.tenant_id, tenant_id, 'KataWargaList', m);
        if (!targetTenantId) continue;
        const { error } = await supabase.from('kata_warga').upsert(serializeKataWarga(m, targetTenantId), { onConflict: 'id' });
        if (error) console.error('[Sync] KataWargaList upsert error:', error.message, m);
      }
    } catch (err) {
      console.error('[Sync] KataWargaList error:', err);
    }
  },

  async nomorPentingList(nomors, tenant_id) {
    if (!canSync()) return;
    try {
      for (const n of (nomors || [])) {
        const targetTenantId = resolveTenantId(n?.tenant_id, tenant_id, 'NomorPentingList', n);
        if (!targetTenantId) continue;
        const { error } = await supabase.from('nomor_penting').upsert({ ...n, tenant_id: targetTenantId }, { onConflict: 'id' });
        if (error) console.error('[Sync] NomorPentingList upsert error:', error.message, n);
      }
    } catch (err) {
      console.error('[Sync] NomorPentingList error:', err);
    }
  },

  async broadcastsList(broadcasts, tenant_id) {
    if (!canSync()) return;
    try {
      for (const b of (broadcasts || [])) {
        const targetTenantId = resolveTenantId(b?.tenant_id, tenant_id, 'BroadcastsList', b);
        if (!targetTenantId) continue;
        const { error } = await supabase.from('broadcasts').upsert({ ...b, tenant_id: targetTenantId }, { onConflict: 'id' });
        if (error) console.error('[Sync] BroadcastsList upsert error:', error.message, b);
      }
    } catch (err) {
      console.error('[Sync] BroadcastsList error:', err);
    }
  },

  async broadcastDismissal(item, tenant_id) {
    if (!canSync()) return;
    try {
      const targetTenantId = resolveTenantId(item?.tenant_id, tenant_id, 'BroadcastDismissal', item);
      if (!targetTenantId || !item?.broadcast_id || !item?.user_key) return;
      const row = {
        tenant_id: targetTenantId,
        broadcast_id: item.broadcast_id,
        user_key: item.user_key,
        dismissed_at: item.dismissed_at || new Date().toISOString(),
      };
      const { error } = await supabase
        .from('broadcast_dismissals')
        .upsert(row, { onConflict: 'tenant_id,broadcast_id,user_key' });
      if (error) console.error('[Sync] BroadcastDismissal upsert error:', error.message, item);
    } catch (err) {
      console.error('[Sync] BroadcastDismissal error:', err);
    }
  },

  // Catatan buka kunci pinjaman: hanya tambah (tidak ada ubah/hapus). Mengembalikan hasil
  // supaya pemanggil tahu catatan benar-benar tersimpan di server.
  async loanUnlock(item, tenant_id) {
    if (!canSync()) return { success: false, msg: 'Tidak terhubung ke server.' };
    try {
      const targetTenantId = resolveTenantId(item?.tenant_id, tenant_id, 'LoanUnlock', item);
      if (!targetTenantId || !item?.id || !item?.warga_id) return { success: false, msg: 'Data buka kunci tidak lengkap.' };
      const row = {
        id: item.id,
        tenant_id: targetTenantId,
        warga_id: item.warga_id,
        tanggal: item.tanggal,
        alasan: item.alasan,
        created_by: item.created_by || null,
        created_by_nama: item.created_by_nama || null,
      };
      const { error } = await supabase.from('loan_unlocks').insert(row);
      if (error) {
        console.error('[Sync] LoanUnlock insert error:', error.message, item);
        const belumAda = /loan_unlocks/.test(error.message || '') && /(does not exist|schema cache|not find)/i.test(error.message || '');
        return { success: false, msg: belumAda ? 'Tabel catatan buka kunci belum ada. Jalankan SQL 16 dulu.' : error.message };
      }
      return { success: true };
    } catch (err) {
      console.error('[Sync] LoanUnlock error:', err);
      return { success: false, msg: err?.message || 'Gagal menyimpan.' };
    }
  },

  async pollingList(polls, tenant_id) {
    if (!canSync()) return;
    try {
      for (const p of (polls || [])) {
        const targetTenantId = resolveTenantId(p?.tenant_id, tenant_id, 'PollingList', p);
        if (!targetTenantId) continue;
        const { error } = await supabase.from('polling').upsert({ ...p, tenant_id: targetTenantId }, { onConflict: 'id' });
        if (error) console.error('[Sync] PollingList upsert error:', error.message, p);
      }
    } catch (err) {
      console.error('[Sync] PollingList error:', err);
    }
  },

  async familyGroups(groups, tenant_id) {
    if (!canSync()) return;
    try {
      for (const g of (groups || [])) {
        const targetTenantId = resolveTenantId(g?.tenant_id, tenant_id, 'FamilyGroups', g);
        if (!targetTenantId) continue;
        const { error } = await supabase.from('family_groups').upsert({ ...g, tenant_id: targetTenantId }, { onConflict: 'id' });
        if (error) console.error('[Sync] FamilyGroups upsert error:', error.message, g);
      }
    } catch (err) {
      console.error('[Sync] FamilyGroups error:', err);
    }
  },

  async galleryAlbum(album, tenant_id) {
    if (!canSync()) return;
    try {
      const targetTenantId = resolveTenantId(album?.tenant_id, tenant_id, 'GalleryAlbum', album);
      if (!targetTenantId) return;
      const { error } = await supabase.from('gallery_albums').upsert({ ...album, tenant_id: targetTenantId }, { onConflict: 'id' });
      if (error) console.error('[Sync] GalleryAlbum upsert error:', error.message, album);
    } catch (err) {
      console.error('[Sync] GalleryAlbum error:', err);
    }
  },

  async galleryAlbums(albums, tenant_id) {
    if (!canSync()) return;
    try {
      for (const album of (albums || [])) {
        const targetTenantId = resolveTenantId(album?.tenant_id, tenant_id, 'GalleryAlbums', album);
        if (!targetTenantId) continue;
        const { error } = await supabase.from('gallery_albums').upsert({ ...album, tenant_id: targetTenantId }, { onConflict: 'id' });
        if (error) console.error('[Sync] GalleryAlbums upsert error:', error.message, album);
      }
    } catch (err) {
      console.error('[Sync] GalleryAlbums error:', err);
    }
  },

  async deleteGalleryAlbum(id) {
    await deleteFromSupabase('gallery_albums', id);
  },

  async archiveItem(item, tenant_id) {
    if (!canSync()) return;
    try {
      const targetTenantId = resolveTenantId(item?.tenant_id, tenant_id, 'Archive', item);
      if (!targetTenantId) return;
      const { error } = await supabase.from('community_archives').upsert({ ...item, tenant_id: targetTenantId }, { onConflict: 'id' });
      if (error) console.error('[Sync] Archive upsert error:', error.message, item);
    } catch (err) {
      console.error('[Sync] Archive error:', err);
    }
  },

  async archivesList(items, tenant_id) {
    if (!canSync()) return;
    try {
      for (const item of (items || [])) {
        const targetTenantId = resolveTenantId(item?.tenant_id, tenant_id, 'ArchivesList', item);
        if (!targetTenantId) continue;
        const { error } = await supabase.from('community_archives').upsert({ ...item, tenant_id: targetTenantId }, { onConflict: 'id' });
        if (error) console.error('[Sync] ArchivesList upsert error:', error.message, item);
      }
    } catch (err) {
      console.error('[Sync] ArchivesList error:', err);
    }
  },

  async deleteArchive(id) {
    await deleteFromSupabase('community_archives', id);
  },

  async adminNotifs(notifs, tenant_id) {
    if (!canSync()) return;
    try {
      for (const n of (notifs || [])) {
        const targetTenantId = resolveTenantId(n?.tenant_id, tenant_id, 'AdminNotifs', n);
        if (!targetTenantId) continue;
        const clean = { ...n };
        delete clean.isNew;
        const { error } = await supabase.from('admin_notifs').upsert({ ...clean, tenant_id: targetTenantId }, { onConflict: 'id' });
        if (error) console.error('[Sync] AdminNotifs upsert error:', error.message, n);
      }
    } catch (err) {
      console.error('[Sync] AdminNotifs error:', err);
    }
  },
};

// ── Tabel ringan: tidak dipantau realtime, dimuat ulang saat kembali ke aplikasi ──
export async function loadLightTablesFromSupabase(tenant_id) {
  if (!canSync()) return null;
  const safe = table => db.select(table, { tenant_id }).catch(() => []);
  const [kataWarga, kataSaya, nomorPenting, broadcastDismissals, pollingList, familyGroups, inventaris, barangWarga, archives] = await Promise.all([
    safe('kata_warga'), safe('kata_saya'), safe('nomor_penting'), safe('broadcast_dismissals'), safe('polling'),
    safe('family_groups'), safe('inventaris'), safe('barang_warga'), safe('community_archives'),
  ]);
  return {
    kataWarga: (kataWarga || []).map(mapKataWargaRow),
    kataSaya,
    nomorPenting,
    broadcastDismissals: (broadcastDismissals || []).map(mapBroadcastDismissalRow),
    pollingList,
    familyGroups,
    inventaris,
    barangWarga,
    archives,
  };
}

// ── Realtime Subscription Manager ────────────────────────────────
const realtimeChannelKeys = new Set();

// onReconnect(table): dipanggil saat channel tersambung lagi setelah sempat
// putus (CHANNEL_ERROR / TIMED_OUT / CLOSED). Event selama putus tidak dikirim
// ulang oleh Supabase, jadi pemanggil perlu sinkron ulang.
export function subscribeToChanges(tenant_id, onUpdate, { onReconnect } = {}) {
  if (!canSync()) return () => {};
  let closing = false;

  // Hanya tabel yang perlu tampil detik itu juga (uang, data warga, setting, notifikasi).
  // Tabel lain (LIGHT_TABLES) dimuat ulang saat aplikasi dibuka / kembali dari background
  // lewat loadLightTablesFromSupabase (ANALISIS-SKALA-BANYAK-KOMUNITAS-2026-12-19.md).
  const tables = [
    'warga', 'funds', 'transaksi', 'loans', 'payments', 'withdrawals',
    'arisan', 'broadcasts', 'admin_notifs', 'transfer_reports', 'dawis_collections', 'settings',
  ];

  const channels = tables.map(table => {
    const channelKey = `${table}-${tenant_id}`;
    if (realtimeChannelKeys.has(channelKey)) {
      const existing = supabase.getChannels?.().find(channel => channel.topic === `realtime:${channelKey}`);
      if (existing) supabase.removeChannel(existing);
      realtimeChannelKeys.delete(channelKey);
    }
    realtimeChannelKeys.add(channelKey);
    let wasDisconnected = false;
    return supabase
      .channel(channelKey)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table,
        filter: `tenant_id=eq.${tenant_id}`,
      }, (payload) => {
        console.log(`[Realtime] ${table}:`, payload.eventType);
        onUpdate(table, payload.eventType, payload.new, payload.old);
      })
      .subscribe((status) => {
        if (closing) return;
        if (status === 'SUBSCRIBED') {
          if (wasDisconnected && typeof onReconnect === 'function') onReconnect(table);
          wasDisconnected = false;
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          wasDisconnected = true;
        }
      });
  });

  // Return cleanup function
  return () => {
    closing = true;
    channels.forEach(ch => {
      realtimeChannelKeys.delete(ch.topic?.replace(/^realtime:/, '') || '');
      supabase.removeChannel(ch);
    });
  };
}


