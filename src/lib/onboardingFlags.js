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
