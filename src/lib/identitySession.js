// ── Fase B Tahap 1: kartu identitas (sesi Supabase Auth) ───────────
// Lihat ANALISIS-FASE-B-TAHAP1-IDENTITAS-2026-12-19.md.
//
// - Password tetap dicek oleh dw_login (lewat Edge Function dw-auth-login).
// - Bila benar, function mengirim token_hash sekali pakai; HP menukarnya dengan sesi
//   Supabase Auth yang berisi app_metadata.account_id. supabase-js menyimpan dan
//   memperpanjang sesi itu sendiri, dan memasangnya ke Realtime.
// - Di Tahap 1 hak role authenticated = anon, jadi sesi ini belum mengubah akses apa pun.
// - Semua fungsi di sini TIDAK PERNAH melempar error: kegagalan kartu tidak boleh
//   menggagalkan login atau pemakaian aplikasi.
// ──────────────────────────────────────────────────────────────

import { supabase, isSupabaseConfigured } from './supabase';

export const IDENTITY_FUNCTION = 'dw-auth-login';
const LOGIN_TIMEOUT_MS = 10000;
const APPLY_TIMEOUT_MS = 8000;
const FEATURE_TIMEOUT_MS = 6000;

const TIMED_OUT = Symbol('timeout');
const withTimeout = (promise, ms) => Promise.race([
  promise,
  new Promise(resolve => setTimeout(() => resolve(TIMED_OUT), ms)),
]);

const cleanId = (value) => (value === null || value === undefined ? '' : String(value).trim());

// account_id pada sesi Supabase Auth yang sedang tersimpan di HP ini (null bila tidak ada).
export async function identityAccountId() {
  if (!isSupabaseConfigured()) return null;
  try {
    const { data } = await supabase.auth.getSession();
    return cleanId(data?.session?.user?.app_metadata?.account_id) || null;
  } catch {
    return null;
  }
}

// Buang kartu di HP ini saja (HP lain milik akun yang sama tidak ikut keluar).
export async function clearIdentity() {
  if (!isSupabaseConfigured()) return;
  try {
    const { data } = await supabase.auth.getSession();
    if (!data?.session) return;
    await supabase.auth.signOut({ scope: 'local' });
  } catch (err) {
    console.warn('[Identity] Gagal membuang kartu lama:', err?.message || err);
  }
}

// Kartu yang ada harus milik akun yang sedang login; selain itu dibuang.
export async function reconcileIdentity(accountId) {
  const expected = cleanId(accountId);
  const current = await identityAccountId();
  if (current && current !== expected) await clearIdentity();
}

const verifyTokenHash = async (tokenHash) => {
  // 'email' adalah tipe baru untuk token magic link; 'magiclink' untuk versi Auth lama.
  for (const type of ['email', 'magiclink']) {
    const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error && data?.session) return data.session;
  }
  return null;
};

// Pasang kartu dari hasil dw-auth-login. Mengembalikan true bila HP kini memegang kartu
// untuk expectedAccountId.
export async function applyIdentity(identity, expectedAccountId) {
  const expected = cleanId(expectedAccountId);
  if (!isSupabaseConfigured()) return false;
  try {
    await reconcileIdentity(expected);
    if (!expected) return false;

    const tokenHash = cleanId(identity?.token_hash);
    if (!tokenHash || cleanId(identity?.account_id) !== expected) {
      return (await identityAccountId()) === expected;
    }

    const session = await withTimeout(verifyTokenHash(tokenHash), APPLY_TIMEOUT_MS);
    if (session === TIMED_OUT || !session) {
      console.warn('[Identity] Kartu identitas belum terpasang (lanjut tanpa kartu).');
      return false;
    }
    if (cleanId(session.user?.app_metadata?.account_id) !== expected) {
      console.warn('[Identity] Kartu tidak cocok dengan akun; dibuang.');
      await clearIdentity();
      return false;
    }
    return true;
  } catch (err) {
    console.warn('[Identity] Kartu identitas dilewati:', err?.message || err);
    return false;
  }
}

// Login lewat Edge Function. Mengembalikan jawaban berbentuk dw_login (+ identity),
// atau null bila function tidak bisa dihubungi (pemanggil lalu memakai dw_login langsung).
export async function loginViaIdentityFunction(username, password) {
  if (!isSupabaseConfigured()) return null;
  try {
    const result = await withTimeout(
      supabase.functions.invoke(IDENTITY_FUNCTION, { body: { username, password } }),
      LOGIN_TIMEOUT_MS,
    );
    if (result === TIMED_OUT) {
      console.warn('[Identity] dw-auth-login terlalu lama; memakai dw_login langsung.');
      return null;
    }
    const { data, error } = result || {};
    if (error || !data || typeof data !== 'object' || typeof data.ok !== 'boolean') return null;
    return data;
  } catch {
    return null;
  }
}

// Saklar "wajib kartu" (SQL 29: public.app_min_version.wajib_kartu). Dibaca ulang tiap
// dipanggil supaya bos bisa menyalakan/mematikan tanpa deploy. Kolom belum ada, gagal
// baca, atau timeout = false (tidak pernah memblokir karena gangguan).
export async function identityRequired() {
  if (!isSupabaseConfigured()) return false;
  try {
    const result = await withTimeout(
      supabase.from('app_min_version').select('wajib_kartu').eq('id', 1).maybeSingle(),
      FEATURE_TIMEOUT_MS,
    );
    if (result === TIMED_OUT || result?.error) return false;
    return result?.data?.wajib_kartu === true;
  } catch {
    return false;
  }
}

// Saklar IDENTITY_ENABLED di Edge Function. Jawaban pasti diingat selama aplikasi terbuka; kegagalan
// (sinyal putus, terlalu lama) dianggap mati untuk saat itu saja dan ditanyakan lagi pada pemeriksaan berikutnya.
let featurePromise = null;
export function identityFeatureEnabled() {
  if (!isSupabaseConfigured()) return Promise.resolve(false);
  if (!featurePromise) {
    featurePromise = withTimeout(
      supabase.functions.invoke(IDENTITY_FUNCTION, { method: 'GET' }),
      FEATURE_TIMEOUT_MS,
    )
      .then(result => (result === TIMED_OUT || result?.error ? undefined : result?.data?.enabled))
      .catch(() => undefined)
      .then(enabled => {
        if (typeof enabled !== 'boolean') featurePromise = null;
        return enabled === true;
      });
  }
  return featurePromise;
}
