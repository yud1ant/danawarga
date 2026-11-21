export function serializeSettings(settings = {}) {
  return {
    id: settings.id || 'sinoman_settings_main',
    nama: settings.nama,
    periode: settings.periode,
    ketua_name: settings.ketuaName || null,
    bendahara_name: settings.bendaharaName || null,
    pin: settings.pin,
    iuran_bulanan: settings.iuranBulanan,
    monthly_dues_start_period: settings.monthlyDuesStartPeriod || null,
    iuran_pemeliharaan: settings.iuranPemeliharaan,
    maintenance_start_year: settings.maintenanceStartYear || null,
    harga_lahan: settings.hargaLahan,
    rt_list: settings.rtList || [],
    users: settings.users || [],
    developer_mode: settings.developerMode ?? false,
    audit_metadata: settings.auditMetadata || {},
  };
}

export function serializeOfficer(officer = {}) {
  return {
    id: officer.id,
    name: officer.name,
    role: officer.role,
    phone: officer.phone || null,
    active: officer.active ?? true,
  };
}

export function serializeMember(member = {}) {
  return {
    id: member.id,
    public_token: member.publicToken || member.id,
    number: member.number,
    name: member.name,
    nik: member.nik || null,
    gender: member.gender || null,
    birth_place: member.birthPlace || null,
    phone: member.phone || null,
    birth_date: member.birthDate || null,
    photo: member.photo || null,
    photo_public_id: member.photoPublicId || null,
    photo_thumb_url: member.photoThumbUrl || null,
    address: member.address || null,
    ktp_address: member.ktpAddress || {},
    domicile_same_as_ktp: member.domicileSameAsKtp ?? true,
    domicile_address: member.domicileAddress || {},
    status: member.status || 'aktif',
    wajib_iuran: member.wajibIuran ?? true,
    joined_at: member.joinedAt || null,
    death_date: member.deathDate || null,
    previous_status: member.previousStatus || null,
    santunan_eligible: member.santunanEligible ?? null,
    passive_reason: member.passiveReason || null,
    passive_note: member.passiveNote || null,
    passive_current_address: member.passiveCurrentAddress || null,
    heirs: Array.isArray(member.heirs) ? member.heirs : [],
    heir_name: member.heirName || null,
    heir_phone: member.heirPhone || null,
    verification_status: member.verificationStatus || 'approved',
    submitted_by_role: member.submittedByRole || null,
    submitted_by_rt: member.submittedByRt || null,
    submitted_at: member.submittedAt || null,
    verified_by_role: member.verifiedByRole || null,
    verified_at: member.verifiedAt || null,
    notes: member.notes || null,
    audit_metadata: member.auditMetadata || {},
  };
}

export function serializeBlock(block = {}) {
  return {
    id: block.id,
    code: block.code,
    name: block.name,
    rows: Number(block.rows || 0),
    cols: Number(block.cols || 0),
    source: block.source || null,
    audit_metadata: block.auditMetadata || {},
  };
}

export function serializeGrave(grave = {}) {
  return {
    id: grave.id,
    block_id: grave.blockId || null,
    number: grave.number || null,
    status: grave.status || 'tersedia',
    map_plot_id: grave.mapPlotId || null,
    map_x: grave.mapX ?? null,
    map_y: grave.mapY ?? null,
    map_width: grave.mapWidth ?? null,
    map_height: grave.mapHeight ?? null,
    map_rotation: grave.mapRotation ?? 0,
    member_id: grave.memberId || null,
    occupant_type: grave.occupantType || null,
    deceased_name: grave.deceasedName || null,
    death_date: grave.deathDate || null,
    burial_date: grave.burialDate || null,
    heir_name: grave.heirName || null,
    heir_phone: grave.heirPhone || null,
    responsible_member_id: grave.responsibleMemberId || null,
    burial_record_id: grave.burialRecordId || null,
    maintenance_required: grave.maintenanceRequired ?? false,
    needs_verification: grave.needsVerification ?? false,
    notes: grave.notes || null,
    audit_metadata: grave.auditMetadata || {},
  };
}

export function serializeBurialRecord(record = {}) {
  return {
    id: record.id,
    grave_id: record.graveId,
    occupant_type: record.occupantType || 'belum_jelas',
    member_id: record.memberId || null,
    deceased_name: record.deceasedName,
    burial_date: record.burialDate || null,
    responsible_member_id: record.responsibleMemberId || null,
    responsible_name: record.responsibleName || null,
    responsible_phone: record.responsiblePhone || null,
    responsible_address: record.responsibleAddress || null,
    maintenance_required: record.maintenanceRequired ?? true,
    source: record.source || null,
    notes: record.notes || null,
    audit_metadata: record.auditMetadata || {},
  };
}

export function serializeMaintenanceBill(bill = {}) {
  return {
    id: bill.id,
    grave_id: bill.graveId,
    burial_record_id: bill.burialRecordId || null,
    period: bill.period,
    amount: Number(bill.amount || 0),
    status: bill.status || 'pending',
    responsible_member_id: bill.responsibleMemberId || null,
    payer_name: bill.payerName || null,
    responsible_phone: bill.responsiblePhone || null,
    notes: bill.notes || null,
    paid_at: bill.paidAt || null,
    officer: bill.officer || null,
    transaction_id: bill.transactionId || null,
    audit_metadata: bill.auditMetadata || {},
  };
}

export function serializeDue(due = {}) {
  return {
    id: due.id,
    date: due.date,
    member_id: due.memberId || null,
    grave_id: due.graveId || null,
    type: due.type || 'bulanan',
    period: due.period,
    amount: Number(due.amount || 0),
    payer: due.payer || null,
    officer: due.officer || null,
    notes: due.notes || null,
    audit_metadata: due.auditMetadata || {},
  };
}

export function serializeDuesCollection(batch = {}) {
  const collectorTags = Array.isArray(batch.collectorTags)
    ? batch.collectorTags
    : [...new Set((Array.isArray(batch.items) ? batch.items : [])
      .map((item) => String(item.collectorTag || '').trim())
      .filter(Boolean))];
  return {
    id: batch.id,
    rt: batch.rt || null,
    status: batch.status || 'submitted',
    coordinator: batch.coordinator || null,
    collector_tags: collectorTags,
    collected_at: batch.collectedAt || null,
    submitted_at: batch.submittedAt || null,
    accepted_at: batch.acceptedAt || null,
    accepted_by: batch.acceptedBy || null,
    depositor_name: batch.depositorName || null,
    payment_method: batch.paymentMethod || 'cash',
    transfer_bank: batch.transferBank || null,
    transfer_amount: batch.transferAmount === '' || batch.transferAmount == null ? null : Number(batch.transferAmount || 0),
    transfer_proof: batch.transferProof || null,
    rejected_at: batch.rejectedAt || null,
    rejected_by: batch.rejectedBy || null,
    transaction_id: batch.transactionId || null,
    accepted_items: batch.acceptedItems ?? null,
    skipped_items: batch.skippedItems ?? null,
    notes: batch.notes || null,
    items: Array.isArray(batch.items) ? batch.items : [],
    audit_metadata: {
      ...(batch.auditMetadata || {}),
      paymentMethod: batch.paymentMethod || 'cash',
      transferBank: batch.transferBank || '',
      transferAmount: batch.transferAmount === '' || batch.transferAmount == null ? null : Number(batch.transferAmount || 0),
      transferProof: batch.transferProof || null,
    },
  };
}

export function serializeMemberChangeRequest(request = {}) {
  return {
    id: request.id,
    type: request.type || 'member_update',
    status: request.status || 'pending',
    member_id: request.memberId || null,
    member_number: request.memberNumber || null,
    member_name: request.memberName || null,
    before_data: request.beforeData || {},
    proposed_data: request.proposedData || {},
    submitted_by_role: request.submittedByRole || null,
    submitted_by_rt: request.submittedByRt || null,
    submitted_by_name: request.submittedByName || null,
    reviewed_at: request.reviewedAt || null,
    reviewed_by: request.reviewedBy || null,
    reviewed_by_role: request.reviewedByRole || null,
    audit_metadata: request.auditMetadata || {},
    created_at: request.createdAt || new Date().toISOString(),
    updated_at: request.updatedAt || new Date().toISOString(),
  };
}

export function serializePurchase(purchase = {}) {
  return {
    id: purchase.id,
    member_id: purchase.memberId || null,
    grave_id: purchase.graveId || null,
    date: purchase.date,
    total: Number(purchase.total || 0),
    paid: Number(purchase.paid || 0),
    payment_mode: purchase.paymentMode || null,
    installments: Number(purchase.installments || 1),
    officer: purchase.officer || null,
    notes: purchase.notes || null,
    audit_metadata: purchase.auditMetadata || {},
  };
}

export function serializeTransaction(transaction = {}) {
  return {
    id: transaction.id,
    date: transaction.date,
    type: transaction.type || 'in',
    category: transaction.category,
    description: transaction.description || null,
    amount: Number(transaction.amount || 0),
    officer: transaction.officer || null,
    rt: transaction.rt || null,
    period: transaction.period || null,
    member_count: transaction.memberCount ?? null,
    item_count: transaction.itemCount ?? null,
    maintenance_count: transaction.maintenanceCount ?? null,
    coordinator: transaction.coordinator || null,
    receipt: transaction.receipt ?? false,
    audit_metadata: transaction.auditMetadata || {},
    created_at: transaction.createdAt || new Date().toISOString(),
    updated_at: transaction.updatedAt || new Date().toISOString(),
  };
}

export function serializeArchive(archive = {}) {
  return {
    id: archive.id,
    title: archive.title,
    category: archive.category || 'Surat',
    document_date: archive.documentDate || null,
    visibility: archive.visibility || 'public',
    description: archive.description || null,
    file: archive.file || null,
    created_by: archive.createdBy || null,
    created_by_name: archive.createdByName || null,
    audit_metadata: archive.auditMetadata || {},
    created_at: archive.createdAt || new Date().toISOString(),
    updated_at: archive.updatedAt || new Date().toISOString(),
  };
}

export function serializeInventoryItem(item = {}) {
  return {
    id: item.id,
    name: item.name,
    category: item.category || 'Umum',
    quantity: Number(item.quantity || 0),
    unit: item.unit || 'Unit',
    photo: item.photo || null,
    photo_public_id: item.photoPublicId || null,
    photo_thumb_url: item.photoThumbUrl || null,
    condition: item.condition || 'Bagus',
    source: item.source || 'Beli',
    donor_name: item.donorName || null,
    acquired_at: item.acquiredAt || null,
    value: Number(item.value || 0),
    location: item.location || null,
    responsible: item.responsible || null,
    status: item.status || 'aktif',
    notes: item.notes || null,
    audit_metadata: item.auditMetadata || {},
    created_at: item.createdAt || new Date().toISOString(),
    updated_at: item.updatedAt || new Date().toISOString(),
  };
}

export function serializeInventoryUsageLog(log = {}) {
  return {
    id: log.id,
    inventory_item_id: log.inventoryItemId,
    used_date: log.usedDate || null,
    start_time: log.startTime || null,
    end_time: log.endTime || null,
    purpose: log.purpose || 'Lainnya',
    served_name: log.servedName || null,
    address: log.address || null,
    rt: log.rt || null,
    destination: log.destination || null,
    officer: log.officer || null,
    notes: log.notes || null,
    audit_metadata: log.auditMetadata || {},
    created_at: log.createdAt || new Date().toISOString(),
    updated_at: log.updatedAt || new Date().toISOString(),
  };
}

export function serializeWorkPlan(plan = {}) {
  return {
    id: plan.id,
    title: plan.title,
    category: plan.category || 'Administrasi',
    priority: plan.priority || 'Normal',
    status: plan.status || 'Rencana',
    start_date: plan.startDate || null,
    target_date: plan.targetDate || null,
    completed_date: plan.completedDate || null,
    responsible: plan.responsible || null,
    estimated_cost: Number(plan.estimatedCost || 0),
    notes: plan.notes || null,
    result: plan.result || null,
    audit_metadata: plan.auditMetadata || {},
    created_at: plan.createdAt || new Date().toISOString(),
    updated_at: plan.updatedAt || new Date().toISOString(),
  };
}
