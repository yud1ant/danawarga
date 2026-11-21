import { normalizeAddress } from '../sinomanData';

export function mapSettingsRow(row = {}) {
  return {
    id: row.id,
    nama: row.nama,
    periode: row.periode,
    ketuaName: row.ketua_name,
    bendaharaName: row.bendahara_name,
    pin: row.pin,
    iuranBulanan: row.iuran_bulanan,
    monthlyDuesStartPeriod: row.monthly_dues_start_period,
    iuranPemeliharaan: row.iuran_pemeliharaan,
    maintenanceStartYear: row.maintenance_start_year,
    hargaLahan: row.harga_lahan,
    rtList: row.rt_list,
    users: row.users,
    developerMode: row.developer_mode ?? false,
    auditMetadata: row.audit_metadata || {},
  };
}

export function mapMemberRow(row = {}) {
  return {
    id: row.id,
    publicToken: row.public_token || row.id,
    number: row.number,
    name: row.name,
    nik: row.nik || '',
    gender: row.gender || '',
    birthPlace: row.birth_place || '',
    phone: row.phone,
    birthDate: row.birth_date,
    photo: row.photo,
    photoPublicId: row.photo_public_id,
    photoThumbUrl: row.photo_thumb_url,
    address: row.address,
    ktpAddress: normalizeAddress(row.ktp_address),
    domicileSameAsKtp: row.domicile_same_as_ktp,
    domicileAddress: normalizeAddress(row.domicile_address),
    status: row.status,
    wajibIuran: row.wajib_iuran,
    joinedAt: row.joined_at,
    deathDate: row.death_date,
    previousStatus: row.previous_status,
    santunanEligible: row.santunan_eligible,
    passiveReason: row.passive_reason || '',
    passiveNote: row.passive_note || '',
    passiveCurrentAddress: row.passive_current_address || '',
    heirs: Array.isArray(row.heirs) ? row.heirs : [],
    heirName: row.heir_name,
    heirPhone: row.heir_phone,
    verificationStatus: row.verification_status || 'approved',
    submittedByRole: row.submitted_by_role,
    submittedByRt: row.submitted_by_rt,
    submittedAt: row.submitted_at,
    verifiedByRole: row.verified_by_role,
    verifiedAt: row.verified_at,
    notes: row.notes,
    auditMetadata: row.audit_metadata || {},
  };
}

export function mapBlockRow(row = {}) {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    rows: row.rows,
    cols: row.cols,
    source: row.source,
    auditMetadata: row.audit_metadata || {},
  };
}

export function mapGraveRow(row = {}) {
  return {
    id: row.id,
    blockId: row.block_id,
    number: row.number,
    status: row.status,
    mapPlotId: row.map_plot_id,
    mapX: row.map_x,
    mapY: row.map_y,
    mapWidth: row.map_width,
    mapHeight: row.map_height,
    mapRotation: row.map_rotation,
    memberId: row.member_id,
    occupantType: row.occupant_type,
    deceasedName: row.deceased_name,
    deathDate: row.death_date,
    burialDate: row.burial_date,
    heirName: row.heir_name,
    heirPhone: row.heir_phone,
    responsibleMemberId: row.responsible_member_id,
    burialRecordId: row.burial_record_id,
    maintenanceRequired: row.maintenance_required,
    needsVerification: row.needs_verification ?? false,
    notes: row.notes,
    auditMetadata: row.audit_metadata || {},
  };
}

export function mapBurialRecordRow(row = {}) {
  return {
    id: row.id,
    graveId: row.grave_id,
    occupantType: row.occupant_type,
    memberId: row.member_id,
    deceasedName: row.deceased_name,
    burialDate: row.burial_date,
    responsibleMemberId: row.responsible_member_id,
    responsibleName: row.responsible_name,
    responsiblePhone: row.responsible_phone,
    responsibleAddress: row.responsible_address,
    maintenanceRequired: row.maintenance_required,
    source: row.source,
    notes: row.notes,
    auditMetadata: row.audit_metadata || {},
  };
}

export function mapMaintenanceBillRow(row = {}) {
  return {
    id: row.id,
    graveId: row.grave_id,
    burialRecordId: row.burial_record_id,
    period: row.period,
    amount: row.amount,
    status: row.status,
    responsibleMemberId: row.responsible_member_id,
    payerName: row.payer_name,
    responsiblePhone: row.responsible_phone,
    notes: row.notes,
    paidAt: row.paid_at,
    officer: row.officer,
    transactionId: row.transaction_id,
    auditMetadata: row.audit_metadata || {},
  };
}

export function mapDueRow(row = {}) {
  return {
    id: row.id,
    date: row.date,
    memberId: row.member_id,
    graveId: row.grave_id,
    type: row.type,
    period: row.period,
    amount: row.amount,
    payer: row.payer,
    officer: row.officer,
    notes: row.notes,
    auditMetadata: row.audit_metadata || {},
  };
}

export function mapDuesCollectionRow(row = {}) {
  return {
    id: row.id,
    rt: row.rt,
    status: row.status || 'submitted',
    coordinator: row.coordinator,
    collectorTags: Array.isArray(row.collector_tags) ? row.collector_tags : [],
    collectedAt: row.collected_at,
    submittedAt: row.submitted_at,
    acceptedAt: row.accepted_at,
    acceptedBy: row.accepted_by,
    depositorName: row.depositor_name,
    paymentMethod: row.payment_method || row.audit_metadata?.paymentMethod || 'cash',
    transferBank: row.transfer_bank || row.audit_metadata?.transferBank || '',
    transferAmount: row.transfer_amount ?? row.audit_metadata?.transferAmount ?? '',
    transferProof: row.transfer_proof || row.audit_metadata?.transferProof || null,
    rejectedAt: row.rejected_at,
    rejectedBy: row.rejected_by,
    transactionId: row.transaction_id,
    acceptedItems: row.accepted_items,
    skippedItems: row.skipped_items,
    notes: row.notes,
    items: Array.isArray(row.items) ? row.items : [],
    auditMetadata: row.audit_metadata || {},
  };
}

export function mapMemberChangeRequestRow(row = {}) {
  return {
    id: row.id,
    type: row.type || 'member_update',
    status: row.status || 'pending',
    memberId: row.member_id,
    memberNumber: row.member_number || '',
    memberName: row.member_name || '',
    beforeData: row.before_data || {},
    proposedData: row.proposed_data || {},
    submittedByRole: row.submitted_by_role || '',
    submittedByRt: row.submitted_by_rt || '',
    submittedByName: row.submitted_by_name || '',
    reviewedAt: row.reviewed_at || '',
    reviewedBy: row.reviewed_by || '',
    reviewedByRole: row.reviewed_by_role || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    auditMetadata: row.audit_metadata || {},
  };
}

export function mapPurchaseRow(row = {}) {
  return {
    id: row.id,
    memberId: row.member_id,
    graveId: row.grave_id,
    date: row.date,
    total: row.total,
    paid: row.paid,
    paymentMode: row.payment_mode,
    installments: row.installments,
    officer: row.officer,
    notes: row.notes,
    auditMetadata: row.audit_metadata || {},
  };
}

export function mapTransactionRow(row = {}) {
  return {
    id: row.id,
    date: row.date,
    type: row.type,
    category: row.category,
    description: row.description,
    amount: row.amount,
    officer: row.officer,
    rt: row.rt,
    period: row.period,
    memberCount: row.member_count,
    itemCount: row.item_count,
    maintenanceCount: row.maintenance_count,
    coordinator: row.coordinator,
    receipt: row.receipt,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    auditMetadata: row.audit_metadata || {},
  };
}

export function mapArchiveRow(row = {}) {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    documentDate: row.document_date,
    visibility: row.visibility,
    description: row.description,
    file: row.file || null,
    createdBy: row.created_by,
    createdByName: row.created_by_name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    auditMetadata: row.audit_metadata || {},
  };
}

export function mapInventoryRow(row = {}) {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    quantity: row.quantity,
    unit: row.unit,
    photo: row.photo,
    photoPublicId: row.photo_public_id,
    photoThumbUrl: row.photo_thumb_url,
    condition: row.condition,
    source: row.source,
    donorName: row.donor_name,
    acquiredAt: row.acquired_at,
    value: row.value,
    location: row.location,
    responsible: row.responsible,
    status: row.status,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    auditMetadata: row.audit_metadata || {},
  };
}

export function mapInventoryUsageLogRow(row = {}) {
  return {
    id: row.id,
    inventoryItemId: row.inventory_item_id,
    usedDate: row.used_date,
    startTime: row.start_time,
    endTime: row.end_time,
    purpose: row.purpose,
    servedName: row.served_name,
    address: row.address,
    rt: row.rt,
    destination: row.destination,
    officer: row.officer,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    auditMetadata: row.audit_metadata || {},
  };
}

export function mapWorkPlanRow(row = {}) {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    priority: row.priority,
    status: row.status,
    startDate: row.start_date,
    targetDate: row.target_date,
    completedDate: row.completed_date,
    responsible: row.responsible,
    estimatedCost: row.estimated_cost,
    notes: row.notes,
    result: row.result,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    auditMetadata: row.audit_metadata || {},
  };
}

export function mapOfficerRow(row = {}) {
  return {
    id: row.id,
    name: row.name,
    role: row.role,
    phone: row.phone,
    active: row.active,
  };
}
