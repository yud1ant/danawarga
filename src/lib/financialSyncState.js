const states = new Map();
const listeners = new Set();
const stateFor = tenantId => {
  if (!states.has(tenantId)) states.set(tenantId, { revision: 0, pending: 0 });
  return states.get(tenantId);
};

export const financialSyncToken = tenantId => {
  const state = stateFor(tenantId);
  return { revision: state.revision, pending: state.pending };
};

export const observeFinancialChange = tenantId => { stateFor(tenantId).revision += 1; };

export const canApplyFinancialSnapshot = (tenantId, token) => {
  const current = stateFor(tenantId);
  return token && token.pending === 0 && current.pending === 0 && token.revision === current.revision;
};

export const subscribeFinancialWrites = listener => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

// Kegagalan yang pesannya ditampilkan sendiri oleh pemanggil (tidak ditimpa pesan umum).
// Sinyal putus = jawaban tidak sampai; di server bisa saja sudah tersimpan.
export const financialServerError = (error, fallback = 'Proses gagal. Muat ulang data sebelum mencoba lagi.') => {
  const raw = String(error?.message || '');
  const putus = /failed to fetch|networkerror|network request failed|load failed|timeout|aborted/i.test(raw);
  const result = new Error(putus
    ? 'Jawaban server tidak diterima (sinyal putus). Bisa jadi sudah tersimpan. Data dimuat ulang; periksa dulu sebelum mengulang.'
    : raw || fallback);
  result.shownByCaller = true;
  return result;
};

export const trackFinancialWrite = async (tenantId, write) => {
  const state = stateFor(tenantId);
  state.pending += 1;
  state.revision += 1;
  let error = null;
  try {
    return await write();
  } catch (failure) {
    error = failure;
    throw failure;
  } finally {
    state.pending -= 1;
    state.revision += 1;
    listeners.forEach(listener => listener({ tenantId, pending: state.pending, error }));
  }
};
