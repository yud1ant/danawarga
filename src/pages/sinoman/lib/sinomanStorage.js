import { normalizeState, sinomanInitialState } from '../sinomanData';

export const SINOMAN_STORAGE_KEY = 'sinoman_local_v2';
export const SINOMAN_SESSION_KEY = 'sinoman_session_v1';
export const SINOMAN_SESSION_MAX_AGE_MS = 12 * 60 * 60 * 1000;

let localStateCacheEnabled = true;

export function setSinomanLocalStateCacheEnabled(enabled) {
  localStateCacheEnabled = Boolean(enabled);
  if (localStateCacheEnabled) return;
  try {
    localStorage.removeItem(SINOMAN_STORAGE_KEY);
  } catch {
    // Ignore unavailable localStorage.
  }
}

export function loadSinomanLocalState() {
  try {
    const raw = localStorage.getItem(SINOMAN_STORAGE_KEY);
    return raw ? normalizeState(JSON.parse(raw)) : normalizeState(sinomanInitialState);
  } catch {
    return normalizeState(sinomanInitialState);
  }
}

export function saveSinomanLocalState(state) {
  if (!localStateCacheEnabled) {
    try {
      localStorage.removeItem(SINOMAN_STORAGE_KEY);
    } catch {
      // Ignore unavailable localStorage.
    }
    return false;
  }
  try {
    localStorage.setItem(SINOMAN_STORAGE_KEY, JSON.stringify(normalizeState(state)));
    return true;
  } catch (error) {
    try {
      localStorage.removeItem(SINOMAN_STORAGE_KEY);
    } catch {
      // Ignore unavailable localStorage.
    }
    console.warn('[Sinoman] Local cache skipped:', error?.message || error);
    return false;
  }
}

export function loadSinomanSession() {
  try {
    const session = JSON.parse(localStorage.getItem(SINOMAN_SESSION_KEY) || 'null');
    if (!session) return null;
    const savedAt = Number(session.savedAt || 0);
    if (!savedAt || Date.now() - savedAt > SINOMAN_SESSION_MAX_AGE_MS) {
      clearSinomanSession();
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

export function saveSinomanSession(session) {
  try {
    localStorage.setItem(SINOMAN_SESSION_KEY, JSON.stringify({ ...session, savedAt: Date.now() }));
  } catch (error) {
    console.warn('[Sinoman] Session cache skipped:', error?.message || error);
  }
}

export function clearSinomanSession() {
  localStorage.removeItem(SINOMAN_SESSION_KEY);
}
