import { isSupabaseConfigured, supabase } from '../../../lib/supabase';
import { normalizeState, sinomanInitialState } from '../sinomanData';
import { loadSinomanLocalState } from './sinomanStorage';
import {
  mapBlockRow,
  mapBurialRecordRow,
  mapDueRow,
  mapDuesCollectionRow,
  mapGraveRow,
  mapMaintenanceBillRow,
  mapMemberChangeRequestRow,
  mapMemberRow,
  mapOfficerRow,
  mapPurchaseRow,
  mapSettingsRow,
  mapTransactionRow,
  mapArchiveRow,
  mapInventoryRow,
  mapInventoryUsageLogRow,
  mapWorkPlanRow,
} from './sinomanAdapters';
import {
  serializeBlock,
  serializeBurialRecord,
  serializeDue,
  serializeDuesCollection,
  serializeGrave,
  serializeMaintenanceBill,
  serializeMemberChangeRequest,
  serializeMember,
  serializeOfficer,
  serializePurchase,
  serializeSettings,
  serializeTransaction,
  serializeArchive,
  serializeInventoryItem,
  serializeInventoryUsageLog,
  serializeWorkPlan,
} from './sinomanSerializers';

const TABLES = {
  settings: 'sinoman_settings',
  members: 'sinoman_members',
  blocks: 'sinoman_blocks',
  graves: 'sinoman_graves',
  burialRecords: 'sinoman_burial_records',
  maintenanceBills: 'sinoman_maintenance_bills',
  dues: 'sinoman_dues',
  duesCollections: 'sinoman_dues_collections',
  memberChangeRequests: 'sinoman_member_change_requests',
  purchases: 'sinoman_purchases',
  transactions: 'sinoman_transactions',
  officers: 'sinoman_officers',
  archives: 'sinoman_archives',
  inventory: 'sinoman_inventory',
  inventoryUsageLogs: 'sinoman_inventory_usage_logs',
  workPlans: 'sinoman_work_plans',
};

const REALTIME_TABLES = [
  TABLES.settings,
  TABLES.duesCollections,
  TABLES.transactions,
  TABLES.dues,
  TABLES.maintenanceBills,
];

function cloneInitialState() {
  return normalizeState(sinomanInitialState);
}

function isSnapshotEmpty(snapshot) {
  return !snapshot.members.length
    && !snapshot.blocks.length
    && !snapshot.graves.length
    && !snapshot.burialRecords.length
    && !snapshot.maintenanceBills.length
    && !snapshot.dues.length
    && !snapshot.duesCollections.length
    && !snapshot.purchases.length
    && !snapshot.transactions.length
    && !snapshot.officers.length
    && !snapshot.archives.length
    && !snapshot.inventory.length
    && !snapshot.inventoryUsageLogs.length
    && !snapshot.workPlans.length;
}

function isMissingTableError(error) {
  return error?.code === '42P01' || /does not exist/i.test(error?.message || '');
}

const SUPABASE_PAGE_SIZE = 1000;

async function selectAll(table, orderColumn) {
  const rows = [];

  for (let from = 0; ; from += SUPABASE_PAGE_SIZE) {
    const to = from + SUPABASE_PAGE_SIZE - 1;
    let query = supabase.from(table).select('*').range(from, to);

    if (orderColumn) {
      query = query.order(orderColumn, { ascending: true });
    }

    const { data, error } = await query;

    if (error) {
      throw error;
    }

    const page = data || [];
    rows.push(...page);

    if (page.length < SUPABASE_PAGE_SIZE) {
      break;
    }
  }

  return rows;
}

async function selectAllOptional(table, orderColumn) {
  try {
    return await selectAll(table, orderColumn);
  } catch (error) {
    if (isMissingTableError(error)) return [];
    throw error;
  }
}

export async function loadSinomanSnapshot() {
  const localState = loadSinomanLocalState();

  if (!isSupabaseConfigured()) {
    return {
      source: 'local',
      reason: 'Supabase belum dikonfigurasi, jadi modul memakai data lokal Sinoman.',
      state: localState,
    };
  }

  try {
    const [
      settingsRows,
      members,
      blocks,
      graves,
      burialRecords,
      maintenanceBills,
      dues,
      duesCollections,
      memberChangeRequests,
      purchases,
      transactions,
      officers,
      archives,
      inventory,
      inventoryUsageLogs,
      workPlans,
    ] = await Promise.all([
      selectAll(TABLES.settings, 'created_at'),
      selectAll(TABLES.members, 'name'),
      selectAll(TABLES.blocks, 'code'),
      selectAll(TABLES.graves, 'number'),
      selectAll(TABLES.burialRecords, 'created_at'),
      selectAll(TABLES.maintenanceBills, 'period'),
      selectAll(TABLES.dues, 'date'),
      selectAll(TABLES.duesCollections, 'submitted_at'),
      selectAllOptional(TABLES.memberChangeRequests, 'created_at'),
      selectAll(TABLES.purchases, 'date'),
      selectAll(TABLES.transactions, 'date'),
      selectAll(TABLES.officers, 'name'),
      selectAll(TABLES.archives, 'document_date'),
      selectAll(TABLES.inventory, 'name'),
      selectAllOptional(TABLES.inventoryUsageLogs, 'used_date'),
      selectAll(TABLES.workPlans, 'target_date'),
    ]);

    const mappedMemberChangeRequests = memberChangeRequests.map(mapMemberChangeRequestRow);
    const memberChangeRequestMap = new Map(
      (localState.memberChangeRequests || []).map((request) => [request.id, request]),
    );
    mappedMemberChangeRequests.forEach((request) => memberChangeRequestMap.set(request.id, request));

    const normalizedSnapshot = normalizeState({
      settings: settingsRows[0] ? mapSettingsRow(settingsRows[0]) : { ...sinomanInitialState.settings },
      members: members.map(mapMemberRow),
      blocks: blocks.map(mapBlockRow),
      graves: graves.map(mapGraveRow),
      burialRecords: burialRecords.map(mapBurialRecordRow),
      maintenanceBills: maintenanceBills.map(mapMaintenanceBillRow),
      dues: dues.map(mapDueRow),
      duesCollections: duesCollections.map(mapDuesCollectionRow),
      memberChangeRequests: Array.from(memberChangeRequestMap.values()),
      purchases: purchases.map(mapPurchaseRow),
      transactions: transactions.map(mapTransactionRow),
      officers: officers.map(mapOfficerRow),
      archives: archives.map(mapArchiveRow),
      inventory: inventory.map(mapInventoryRow),
      inventoryUsageLogs: inventoryUsageLogs.map(mapInventoryUsageLogRow),
      workPlans: workPlans.map(mapWorkPlanRow),
    });

    if (!settingsRows.length && isSnapshotEmpty(normalizedSnapshot)) {
      return {
        source: 'local',
        reason: 'Tabel Sinoman sudah ada, tapi masih kosong. Modul sementara memakai data lokal sampai migrasi diimpor.',
        state: localState || cloneInitialState(),
      };
    }

    return {
      source: 'supabase',
      reason: '',
      state: normalizedSnapshot,
    };
  } catch (error) {
    return {
      source: 'local',
      reason: isMissingTableError(error)
        ? 'Tabel sinoman_* belum tersedia di Supabase, jadi modul memakai data lokal Sinoman.'
        : error?.message || 'Gagal memuat data Sinoman dari Supabase.',
      state: localState || cloneInitialState(),
    };
  }
}

export function subscribeSinomanImportantRealtime(onChange) {
  if (!isSupabaseConfigured() || typeof onChange !== 'function') return () => {};

  const channel = supabase.channel('sinoman-important-realtime');
  REALTIME_TABLES.forEach((table) => {
    channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table },
      (payload) => onChange({ table, payload }),
    );
  });
  channel.subscribe((status) => {
    console.log('[Sinoman] Realtime status:', status);
  });

  return () => {
    supabase.removeChannel(channel);
  };
}


export async function loadSinomanPublicMember(memberNumber, token = '') {
  const number = String(memberNumber || '').trim().toUpperCase();
  const publicToken = String(token || '').trim();
  const localState = loadSinomanLocalState();
  const findLocalMember = () => {
    const member = (localState.members || []).find((item) => String(item.number || '').trim().toUpperCase() === number);
    const expectedToken = member ? String(member.publicToken || member.id || '').trim() : '';
    const isValidToken = !!member && !!publicToken && publicToken === expectedToken;
    return {
      source: 'local',
      reason: 'Supabase belum tersedia untuk verifikasi publik, jadi data diambil dari cache lokal perangkat ini.',
      tokenValid: isValidToken,
      member: isValidToken ? member : null,
      settings: localState.settings,
      dues: isValidToken ? (localState.dues || []).filter((due) => due.memberId === member.id) : [],
      purchases: isValidToken ? (localState.purchases || []).filter((purchase) => purchase.memberId === member.id) : [],
    };
  };

  if (!number || !publicToken || !isSupabaseConfigured()) {
    return findLocalMember();
  }

  try {
    let memberQuery = supabase
      .from(TABLES.members)
      .select('*')
      .eq('number', number);

    const { data: memberRows, error: memberError } = await memberQuery;

    if (memberError) throw memberError;
    const memberRow = (memberRows || []).find((row) => String(row.public_token || row.id || '').trim() === publicToken);
    if (!memberRow) {
      return { source: 'supabase', reason: '', tokenValid: false, member: null, settings: null, dues: [], purchases: [] };
    }

    const [
      { data: settingsRows, error: settingsError },
      { data: dueRows, error: dueError },
      { data: purchaseRows, error: purchaseError },
    ] = await Promise.all([
      supabase.from(TABLES.settings).select('*').limit(1),
      supabase.from(TABLES.dues).select('*').eq('member_id', memberRow.id).eq('type', 'bulanan'),
      supabase.from(TABLES.purchases).select('*').eq('member_id', memberRow.id),
    ]);

    if (settingsError && !isMissingTableError(settingsError)) throw settingsError;
    if (dueError && !isMissingTableError(dueError)) throw dueError;
    if (purchaseError && !isMissingTableError(purchaseError)) throw purchaseError;

    return {
      source: 'supabase',
      reason: '',
      tokenValid: true,
      member: mapMemberRow(memberRow),
      settings: settingsRows?.[0] ? mapSettingsRow(settingsRows[0]) : null,
      dues: (dueRows || []).map(mapDueRow),
      purchases: (purchaseRows || []).map(mapPurchaseRow),
    };
  } catch (error) {
    const fallback = findLocalMember();
    return {
      ...fallback,
      reason: isMissingTableError(error)
        ? 'Tabel Sinoman belum tersedia untuk verifikasi publik.'
        : error?.message || fallback.reason,
    };
  }
}

const REQUIRED_COLUMNS_BY_TABLE = {
  [TABLES.settings]: new Set(['monthly_dues_start_period', 'ketua_name', 'bendahara_name']),
  [TABLES.graves]: new Set(['map_plot_id', 'map_x', 'map_y', 'map_width', 'map_height', 'map_rotation']),
};

async function upsertRows(table, rows, onConflict = 'id') {
  if (!rows?.length) return;
  let payload = rows;
  const removedColumns = new Set();
  const requiredColumns = REQUIRED_COLUMNS_BY_TABLE[table] || new Set();

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const { error } = await supabase.from(table).upsert(payload, { onConflict });
    if (!error) return;

    const missingColumn = error.code === 'PGRST204'
      ? error.message?.match(/'([^']+)' column/)?.[1]
      : '';
    if (!missingColumn || removedColumns.has(missingColumn)) {
      throw error;
    }

    if (requiredColumns.has(missingColumn)) {
      throw new Error(
        `Kolom wajib ${missingColumn} belum terbaca oleh Supabase untuk tabel ${table}. `
        + 'Refresh schema cache Supabase, lalu simpan ulang pengaturan.',
      );
    }

    removedColumns.add(missingColumn);
    payload = payload.map((row) => {
      const { [missingColumn]: _missingColumn, ...rest } = row;
      return rest;
    });
  }

  throw new Error(`Gagal menyimpan ${table}: schema Supabase tidak cocok.`);
}

async function upsertRowsOptional(table, rows, onConflict = 'id') {
  try {
    await upsertRows(table, rows, onConflict);
  } catch (error) {
    if (isMissingTableError(error)) return;
    throw error;
  }
}

export async function loadSinomanPublicSettings() {
  const localState = loadSinomanLocalState();

  if (!isSupabaseConfigured()) {
    return localState.settings;
  }

  try {
    const { data, error } = await supabase
      .from(TABLES.settings)
      .select('*')
      .order('created_at', { ascending: true })
      .limit(1);

    if (error) throw error;

    const row = data?.[0];
    return row ? { ...localState.settings, ...mapSettingsRow(row) } : localState.settings;
  } catch (error) {
    console.warn('[Sinoman] Gagal memuat setting publik:', error);
    return localState.settings;
  }
}

export async function pushSinomanSnapshotToSupabase(state) {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase belum dikonfigurasi.');
  }

  const snapshot = normalizeState(state);

  await upsertRows(TABLES.settings, [serializeSettings(snapshot.settings)]);
  await upsertRows(TABLES.officers, snapshot.officers.map(serializeOfficer));
  await upsertRows(TABLES.members, snapshot.members.map(serializeMember));
  await upsertRows(TABLES.blocks, snapshot.blocks.map(serializeBlock));
  await upsertRows(TABLES.graves, snapshot.graves.map(serializeGrave));
  await upsertRows(TABLES.burialRecords, snapshot.burialRecords.map(serializeBurialRecord));
  await upsertRows(TABLES.transactions, snapshot.transactions.map(serializeTransaction));
  await upsertRows(TABLES.maintenanceBills, snapshot.maintenanceBills.map(serializeMaintenanceBill));
  await upsertRows(TABLES.dues, snapshot.dues.map(serializeDue));
  await upsertRows(TABLES.duesCollections, snapshot.duesCollections.map(serializeDuesCollection));
  await upsertRowsOptional(TABLES.memberChangeRequests, snapshot.memberChangeRequests.map(serializeMemberChangeRequest));
  await upsertRows(TABLES.purchases, snapshot.purchases.map(serializePurchase));
  await upsertRows(TABLES.archives, snapshot.archives.map(serializeArchive));
  await upsertRows(TABLES.inventory, snapshot.inventory.map(serializeInventoryItem));
  await upsertRowsOptional(TABLES.inventoryUsageLogs, snapshot.inventoryUsageLogs.map(serializeInventoryUsageLog));
  await upsertRows(TABLES.workPlans, snapshot.workPlans.map(serializeWorkPlan));

  return {
    ok: true,
    counts: {
      officers: snapshot.officers.length,
      members: snapshot.members.length,
      blocks: snapshot.blocks.length,
      graves: snapshot.graves.length,
      burialRecords: snapshot.burialRecords.length,
      transactions: snapshot.transactions.length,
      maintenanceBills: snapshot.maintenanceBills.length,
      dues: snapshot.dues.length,
      duesCollections: snapshot.duesCollections.length,
      memberChangeRequests: snapshot.memberChangeRequests.length,
      purchases: snapshot.purchases.length,
      archives: snapshot.archives.length,
      inventory: snapshot.inventory.length,
      inventoryUsageLogs: snapshot.inventoryUsageLogs.length,
      workPlans: snapshot.workPlans.length,
    },
  };
}

export async function saveSinomanMember(member) {
  if (!isSupabaseConfigured()) return { ok: false, mode: 'local' };
  await upsertRows(TABLES.members, [serializeMember(member)]);
  return { ok: true, mode: 'supabase' };
}

export async function saveSinomanSettings(settings) {
  if (!isSupabaseConfigured()) return { ok: false, mode: 'local' };
  await upsertRows(TABLES.settings, [serializeSettings(settings)]);
  return { ok: true, mode: 'supabase' };
}

export async function saveSinomanGrave(grave) {
  if (!isSupabaseConfigured()) return { ok: false, mode: 'local' };
  await upsertRows(TABLES.graves, [serializeGrave(grave)]);
  return { ok: true, mode: 'supabase' };
}

export async function saveSinomanGraves(graves) {
  if (!isSupabaseConfigured()) return { ok: false, mode: 'local' };
  await upsertRows(TABLES.graves, graves.map(serializeGrave));
  return { ok: true, mode: 'supabase' };
}

export async function saveSinomanBurialRecord(record) {
  if (!isSupabaseConfigured()) return { ok: false, mode: 'local' };
  await upsertRows(TABLES.burialRecords, [serializeBurialRecord(record)]);
  return { ok: true, mode: 'supabase' };
}

export async function saveSinomanBlock(block) {
  if (!isSupabaseConfigured()) return { ok: false, mode: 'local' };
  await upsertRows(TABLES.blocks, [serializeBlock(block)]);
  return { ok: true, mode: 'supabase' };
}

export async function saveSinomanDue(due) {
  if (!isSupabaseConfigured()) return { ok: false, mode: 'local' };
  await upsertRows(TABLES.dues, [serializeDue(due)]);
  return { ok: true, mode: 'supabase' };
}

export async function saveSinomanDues(dues) {
  if (!isSupabaseConfigured()) return { ok: false, mode: 'local' };
  await upsertRows(TABLES.dues, dues.map(serializeDue));
  return { ok: true, mode: 'supabase' };
}

export async function saveSinomanDuesCollections(collections) {
  if (!isSupabaseConfigured()) return { ok: false, mode: 'local' };
  await upsertRows(TABLES.duesCollections, collections.map(serializeDuesCollection));
  return { ok: true, mode: 'supabase' };
}

export async function deleteSinomanDuesCollections(ids = []) {
  const cleanIds = [...new Set((ids || []).filter(Boolean))];
  if (!isSupabaseConfigured() || !cleanIds.length) return { ok: false, mode: 'local' };
  const { error } = await supabase.from(TABLES.duesCollections).delete().in('id', cleanIds);
  if (error) throw error;
  return { ok: true, mode: 'supabase' };
}

export async function saveSinomanMemberChangeRequest(request) {
  if (!isSupabaseConfigured()) return { ok: false, mode: 'local' };
  await upsertRows(TABLES.memberChangeRequests, [serializeMemberChangeRequest(request)]);
  return { ok: true, mode: 'supabase' };
}

export async function saveSinomanMaintenanceBill(bill) {
  if (!isSupabaseConfigured()) return { ok: false, mode: 'local' };
  await upsertRows(TABLES.maintenanceBills, [serializeMaintenanceBill(bill)]);
  return { ok: true, mode: 'supabase' };
}

export async function saveSinomanMaintenanceBills(bills) {
  if (!isSupabaseConfigured()) return { ok: false, mode: 'local' };
  await upsertRows(TABLES.maintenanceBills, bills.map(serializeMaintenanceBill));
  return { ok: true, mode: 'supabase' };
}

export async function saveSinomanPurchase(purchase) {
  if (!isSupabaseConfigured()) return { ok: false, mode: 'local' };
  await upsertRows(TABLES.purchases, [serializePurchase(purchase)]);
  return { ok: true, mode: 'supabase' };
}

export async function deleteSinomanBurialRecord(id) {
  if (!isSupabaseConfigured() || !id) return { ok: false, mode: 'local' };
  const { error } = await supabase.from(TABLES.burialRecords).delete().eq('id', id);
  if (error) throw error;
  return { ok: true, mode: 'supabase' };
}

export async function deleteSinomanMember(id) {
  if (!isSupabaseConfigured() || !id) return { ok: false, mode: 'local' };
  const { error: purchaseError } = await supabase.from(TABLES.purchases).delete().eq('member_id', id);
  if (purchaseError) throw purchaseError;
  const { error } = await supabase.from(TABLES.members).delete().eq('id', id);
  if (error) throw error;
  return { ok: true, mode: 'supabase' };
}

export async function deleteSinomanMemberWithOperationalData(id) {
  if (!isSupabaseConfigured() || !id) return { ok: false, mode: 'local' };

  const { data: directGraves, error: directGravesError } = await supabase
    .from(TABLES.graves)
    .select('id')
    .eq('member_id', id);
  if (directGravesError) throw directGravesError;

  const { data: burialRecords, error: burialRecordsLookupError } = await supabase
    .from(TABLES.burialRecords)
    .select('id, grave_id')
    .eq('member_id', id);
  if (burialRecordsLookupError) throw burialRecordsLookupError;

  const graveIds = [
    ...(directGraves || []).map((grave) => grave.id),
    ...(burialRecords || []).map((record) => record.grave_id),
  ].filter(Boolean);
  const uniqueGraveIds = [...new Set(graveIds)];

  if (uniqueGraveIds.length) {
    const { error: maintenanceError } = await supabase
      .from(TABLES.maintenanceBills)
      .delete()
      .in('grave_id', uniqueGraveIds);
    if (maintenanceError) throw maintenanceError;

    const { error: graveDueError } = await supabase
      .from(TABLES.dues)
      .delete()
      .in('grave_id', uniqueGraveIds);
    if (graveDueError) throw graveDueError;
  }

  const { error: memberDueError } = await supabase.from(TABLES.dues).delete().eq('member_id', id);
  if (memberDueError) throw memberDueError;

  const { error: purchaseError } = await supabase.from(TABLES.purchases).delete().eq('member_id', id);
  if (purchaseError) throw purchaseError;

  const { error: burialRecordsError } = await supabase.from(TABLES.burialRecords).delete().eq('member_id', id);
  if (burialRecordsError) throw burialRecordsError;

  if (uniqueGraveIds.length) {
    const { error: gravesError } = await supabase
      .from(TABLES.graves)
      .update({
        status: 'tersedia',
        member_id: null,
        occupant_type: null,
        deceased_name: null,
        death_date: null,
        burial_date: null,
        heir_name: null,
        heir_phone: null,
        responsible_member_id: null,
        burial_record_id: null,
        maintenance_required: false,
        needs_verification: false,
        notes: null,
      })
      .in('id', uniqueGraveIds);
    if (gravesError) throw gravesError;
  }

  const { error } = await supabase.from(TABLES.members).delete().eq('id', id);
  if (error) throw error;
  return { ok: true, mode: 'supabase' };
}

export async function deleteSinomanBlock(id) {
  if (!isSupabaseConfigured() || !id) return { ok: false, mode: 'local' };
  const { error: graveError } = await supabase.from(TABLES.graves).delete().eq('block_id', id);
  if (graveError) throw graveError;
  const { error } = await supabase.from(TABLES.blocks).delete().eq('id', id);
  if (error) throw error;
  return { ok: true, mode: 'supabase' };
}

export async function saveSinomanTransaction(transaction) {
  if (!isSupabaseConfigured()) return { ok: false, mode: 'local' };
  await upsertRows(TABLES.transactions, [serializeTransaction(transaction)]);
  return { ok: true, mode: 'supabase' };
}

export async function saveSinomanArchive(archive) {
  if (!isSupabaseConfigured()) return { ok: false, mode: 'local' };
  await upsertRows(TABLES.archives, [serializeArchive(archive)]);
  return { ok: true, mode: 'supabase' };
}

export async function deleteSinomanArchive(id) {
  if (!isSupabaseConfigured() || !id) return { ok: false, mode: 'local' };
  const { error } = await supabase.from(TABLES.archives).delete().eq('id', id);
  if (error) throw error;
  return { ok: true, mode: 'supabase' };
}

export async function saveSinomanInventoryItem(item) {
  if (!isSupabaseConfigured()) return { ok: false, mode: 'local' };
  await upsertRows(TABLES.inventory, [serializeInventoryItem(item)]);
  return { ok: true, mode: 'supabase' };
}

export async function saveSinomanInventoryUsageLog(log) {
  if (!isSupabaseConfigured()) return { ok: false, mode: 'local' };
  await upsertRows(TABLES.inventoryUsageLogs, [serializeInventoryUsageLog(log)]);
  return { ok: true, mode: 'supabase' };
}

export async function deleteSinomanInventoryItem(id) {
  if (!isSupabaseConfigured() || !id) return { ok: false, mode: 'local' };
  await deleteSinomanInventoryUsageLogsForItem(id);
  const { error } = await supabase.from(TABLES.inventory).delete().eq('id', id);
  if (error) throw error;
  return { ok: true, mode: 'supabase' };
}

export async function deleteSinomanInventoryUsageLog(id) {
  if (!isSupabaseConfigured() || !id) return { ok: false, mode: 'local' };
  const { error } = await supabase.from(TABLES.inventoryUsageLogs).delete().eq('id', id);
  if (error) throw error;
  return { ok: true, mode: 'supabase' };
}

export async function deleteSinomanInventoryUsageLogsForItem(itemId) {
  if (!isSupabaseConfigured() || !itemId) return { ok: false, mode: 'local' };
  const { error } = await supabase.from(TABLES.inventoryUsageLogs).delete().eq('inventory_item_id', itemId);
  if (error && !isMissingTableError(error)) throw error;
  return { ok: true, mode: 'supabase' };
}

export async function saveSinomanWorkPlan(plan) {
  if (!isSupabaseConfigured()) return { ok: false, mode: 'local' };
  await upsertRows(TABLES.workPlans, [serializeWorkPlan(plan)]);
  return { ok: true, mode: 'supabase' };
}

export async function deleteSinomanWorkPlan(id) {
  if (!isSupabaseConfigured() || !id) return { ok: false, mode: 'local' };
  const { error } = await supabase.from(TABLES.workPlans).delete().eq('id', id);
  if (error) throw error;
  return { ok: true, mode: 'supabase' };
}

async function deleteAllRows(table) {
  const { error } = await supabase.from(table).delete().neq('id', '__keep_none__');
  if (error) throw error;
}

async function deleteAllRowsOptional(table) {
  try {
    await deleteAllRows(table);
  } catch (error) {
    if (isMissingTableError(error)) return;
    throw error;
  }
}

export async function resetSinomanOperationalData(cleanState) {
  if (!isSupabaseConfigured()) return { ok: false, mode: 'local' };

  await deleteAllRows(TABLES.maintenanceBills);
  await deleteAllRows(TABLES.dues);
  await deleteAllRows(TABLES.duesCollections);
  await deleteAllRowsOptional(TABLES.memberChangeRequests);
  await deleteAllRows(TABLES.purchases);
  await deleteAllRows(TABLES.transactions);
  await deleteAllRows(TABLES.archives);
  await deleteAllRowsOptional(TABLES.inventoryUsageLogs);
  await deleteAllRows(TABLES.inventory);
  await deleteAllRows(TABLES.workPlans);
  await deleteAllRows(TABLES.burialRecords);
  await deleteAllRows(TABLES.graves);
  await deleteAllRows(TABLES.blocks);
  await deleteAllRows(TABLES.members);
  await deleteAllRows(TABLES.officers);

  await upsertRows(TABLES.settings, [serializeSettings(cleanState.settings)]);
  return { ok: true, mode: 'supabase' };
}

export async function resetSinomanFinancialData() {
  if (!isSupabaseConfigured()) return { ok: false, mode: 'local' };

  await deleteAllRows(TABLES.maintenanceBills);
  await deleteAllRows(TABLES.dues);
  await deleteAllRows(TABLES.duesCollections);
  await deleteAllRows(TABLES.purchases);
  await deleteAllRows(TABLES.transactions);

  return { ok: true, mode: 'supabase' };
}

export async function replaceSinomanSnapshotInSupabase(state) {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase belum dikonfigurasi.');
  }

  await deleteAllRows(TABLES.maintenanceBills);
  await deleteAllRows(TABLES.dues);
  await deleteAllRows(TABLES.duesCollections);
  await deleteAllRowsOptional(TABLES.memberChangeRequests);
  await deleteAllRows(TABLES.purchases);
  await deleteAllRows(TABLES.transactions);
  await deleteAllRows(TABLES.archives);
  await deleteAllRowsOptional(TABLES.inventoryUsageLogs);
  await deleteAllRows(TABLES.inventory);
  await deleteAllRows(TABLES.workPlans);
  await deleteAllRows(TABLES.burialRecords);
  await deleteAllRows(TABLES.graves);
  await deleteAllRows(TABLES.blocks);
  await deleteAllRows(TABLES.members);
  await deleteAllRows(TABLES.officers);
  await deleteAllRows(TABLES.settings);

  return pushSinomanSnapshotToSupabase(state);
}

export const sinomanDb = {
  tables: TABLES,
  loadSnapshot: loadSinomanSnapshot,
  pushSnapshot: pushSinomanSnapshotToSupabase,
  replaceSnapshot: replaceSinomanSnapshotInSupabase,
  saveMember: saveSinomanMember,
  saveGrave: saveSinomanGrave,
  saveGraves: saveSinomanGraves,
  saveBurialRecord: saveSinomanBurialRecord,
  saveBlock: saveSinomanBlock,
  saveDue: saveSinomanDue,
  saveDues: saveSinomanDues,
  saveDuesCollections: saveSinomanDuesCollections,
  saveMemberChangeRequest: saveSinomanMemberChangeRequest,
  saveMaintenanceBill: saveSinomanMaintenanceBill,
  saveMaintenanceBills: saveSinomanMaintenanceBills,
  savePurchase: saveSinomanPurchase,
  deleteMember: deleteSinomanMemberWithOperationalData,
  deleteBlock: deleteSinomanBlock,
  deleteBurialRecord: deleteSinomanBurialRecord,
  saveTransaction: saveSinomanTransaction,
  saveArchive: saveSinomanArchive,
  deleteArchive: deleteSinomanArchive,
  saveInventoryItem: saveSinomanInventoryItem,
  deleteInventoryItem: deleteSinomanInventoryItem,
  saveInventoryUsageLog: saveSinomanInventoryUsageLog,
  deleteInventoryUsageLog: deleteSinomanInventoryUsageLog,
  saveWorkPlan: saveSinomanWorkPlan,
  deleteWorkPlan: deleteSinomanWorkPlan,
  resetOperationalData: resetSinomanOperationalData,
  resetFinancialData: resetSinomanFinancialData,
};
