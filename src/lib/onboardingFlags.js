// Penanda lokal kartu "Mulai di sini" per komunitas (hanya di perangkat ini, bukan data keuangan).
export const onboardingKey = tenantId => `dw_${tenantId}_onboarding`;

export const readOnboardingFlags = tenantId => {
  try {
    return JSON.parse(localStorage.getItem(onboardingKey(tenantId)) || '{}') || {};
  } catch {
    return {};
  }
};

export const writeOnboardingFlags = (tenantId, patch) => {
  const next = { ...readOnboardingFlags(tenantId), ...patch, touched: true };
  localStorage.setItem(onboardingKey(tenantId), JSON.stringify(next));
  window.dispatchEvent(new Event('dw-onboarding-change'));
  return next;
};

export const showOnboardingAgain = tenantId => {
  const flags = readOnboardingFlags(tenantId);
  delete flags.hidden;
  localStorage.setItem(onboardingKey(tenantId), JSON.stringify({ ...flags, touched: true }));
  window.dispatchEvent(new Event('dw-onboarding-change'));
};

// Tinggi kartu saat terakhir tampil (0 = tidak tampil), hanya untuk menyiapkan tempatnya.
const tinggiKey = tenantId => `dw_${tenantId}_onboarding_tinggi`;

export const tinggiKartu = tenantId => {
  try {
    return readOnboardingFlags(tenantId).hidden ? 0 : Number(localStorage.getItem(tinggiKey(tenantId))) || 0;
  } catch {
    return 0;
  }
};

export const simpanTinggiKartu = (tenantId, tinggi) => {
  try {
    if (tinggi > 0) localStorage.setItem(tinggiKey(tenantId), String(tinggi));
    else localStorage.removeItem(tinggiKey(tenantId));
  } catch { /* hanya tampilan */ }
};
