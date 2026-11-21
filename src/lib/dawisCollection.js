const SUPPORTED_ITEM_TYPES = new Set(['iuran', 'arisan', 'lain_lain']);

export const isDawisBatchRpcEligible = (batch = {}) => (
  batch?.status === 'submitted'
  && Array.isArray(batch.items)
  && batch.items.length > 0
  && batch.items.every(item => SUPPORTED_ITEM_TYPES.has(item?.itemType || 'iuran'))
);

export const validateDawisBatchForRpc = (batch = {}) => {
  const errors = [];
  if (batch?.status !== 'submitted') errors.push('Status setoran Kas Dawis bukan submitted.');
  if (!Array.isArray(batch?.items) || batch.items.length === 0) errors.push('Batch Kas Dawis tidak memiliki item.');
  if ((batch?.items || []).length > 500) errors.push('Jumlah item Kas Dawis melebihi batas.');
  (batch?.items || []).forEach((item, index) => {
    const itemType = item?.itemType || 'iuran';
    if (!SUPPORTED_ITEM_TYPES.has(itemType)) errors.push(`Jenis item Dawis ke-${index + 1} belum didukung.`);
    if (!String(item?.id || '').trim()) errors.push(`ID item Dawis ke-${index + 1} tidak valid.`);
    if (!String(item?.dana || '').trim()) errors.push(`Fund item Dawis ke-${index + 1} tidak valid.`);
    if (!Number.isFinite(Number(item?.jumlah)) || Number(item.jumlah) <= 0) errors.push(`Nominal item Dawis ke-${index + 1} tidak valid.`);
    if (itemType !== 'lain_lain' && !String(item?.warga_id || '').trim()) errors.push(`Warga item Dawis ke-${index + 1} tidak valid.`);
    if (itemType === 'iuran' && !/^\d{4}-\d{2}$/.test(String(item?.bulan || ''))) errors.push(`Bulan iuran Dawis ke-${index + 1} tidak valid.`);
  });
  return { valid: errors.length === 0, errors };
};

