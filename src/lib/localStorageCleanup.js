const LARGE_DW_SUFFIXES = [
  '_warga',
  '_settings',
  '_funds',
  '_txns',
  '_loans',
  '_payments',
  '_withdrawals',
  '_arisans',
  '_kataWarga',
  '_nomorPenting',
  '_broadcasts',
  '_pollingList',
  '_familyGroups',
  '_galleryAlbums',
  '_archives',
  '_inventaris',
  '_barangWarga',
  '_adminNotifs',
  '_transferReports',
];

const LARGE_EXACT_KEYS = [
  'sinoman_local_v2',
];

export function cleanupLargeLocalCaches(tenantId = '') {
  if (typeof localStorage === 'undefined') return 0;
  let removed = 0;
  const keys = [];

  try {
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (key) keys.push(key);
    }
  } catch {
    return 0;
  }

  keys.forEach((key) => {
    const isExactLargeKey = LARGE_EXACT_KEYS.includes(key);
    const isTenantLargeKey = tenantId
      ? LARGE_DW_SUFFIXES.some((suffix) => key === `dw_${tenantId}${suffix}`)
      : /^dw_.+_(warga|settings|funds|txns|loans|payments|withdrawals|arisans|kataWarga|nomorPenting|broadcasts|pollingList|familyGroups|galleryAlbums|archives|inventaris|barangWarga|adminNotifs|transferReports)$/.test(key);

    if (!isExactLargeKey && !isTenantLargeKey) return;

    try {
      localStorage.removeItem(key);
      removed += 1;
    } catch {
      // Best-effort cleanup only.
    }
  });

  return removed;
}
