const states = new Map();
const listeners = new Set();
const stateFor = tenantId => {
  if (!states.has(tenantId)) states.set(tenantId, { revision: 0, pending: 0, dimulai: 0, terpasang: 0 });
  return states.get(tenantId);
};

export const financialSyncToken = tenantId => {
  const state = stateFor(tenantId);
  state.dimulai += 1;
  return { revision: state.revision, pending: state.pending, urut: state.dimulai };
};

export const observeFinancialChange = tenantId => { stateFor(tenantId).revision += 1; };

// Jawaban yang diminta lebih dulu tetapi datang belakangan: yang lebih baru sudah terpasang.
export const isFinancialSnapshotSuperseded = (tenantId, token) => Boolean(token) && token.urut < stateFor(tenantId).terpasang;
export const markFinancialSnapshotApplied = (tenantId, token) => {
  const state = stateFor(tenantId);
  state.terpasang = Math.max(state.terpasang, token.urut);
};

export const canApplyFinancialSnapshot = (tenantId, token) => {
  const current = stateFor(tenantId);
  return token && token.pending === 0 && current.pending === 0 && token.revision === current.revision
    && !isFinancialSnapshotSuperseded(tenantId, token);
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
