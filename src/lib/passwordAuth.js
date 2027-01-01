// ── Fase A keamanan password ───────────────────────────────────
// Semua pengecekan password dilakukan di SERVER (fungsi dw_* di Supabase).
// Browser tidak pernah lagi membandingkan atau menyimpan password.
// Lihat supabase-password-security-12-install.sql.
// ──────────────────────────────────────────────────────────────

const NETWORK_ERROR = 'Tidak dapat terhubung ke server. Periksa koneksi internet lalu coba lagi.';

// PostgREST: fungsi belum dibuat (SQL install belum dijalankan).
const isMissingFunction = (error) =>
  error?.code === 'PGRST202' || /could not find the function/i.test(error?.message || '');

const callRpc = async (fn, params) => {
  const { supabase, isSupabaseConfigured } = await import('./supabase');
  if (!isSupabaseConfigured()) return { ok: false, error: NETWORK_ERROR, offline: true };
  try {
    const { data, error } = await supabase.rpc(fn, params);
    if (error) {
      if (isMissingFunction(error)) return { ok: false, missingRpc: true, error: 'Fungsi di server belum dipasang. Jalankan file SQL terbaru di Supabase.' };
      console.warn(`[PasswordAuth] ${fn} gagal:`, error.message);
      return { ok: false, error: NETWORK_ERROR };
    }
    return data && typeof data === 'object' ? data : { ok: false, error: 'Respons server tidak dikenali.' };
  } catch (err) {
    console.warn(`[PasswordAuth] ${fn} gagal:`, err?.message || err);
    return { ok: false, error: NETWORK_ERROR };
  }
};

// Fase B Tahap 1: login lewat Edge Function dw-auth-login (dw_login + kartu identitas).
// Hanya bila function tidak bisa dihubungi, password dicek dw_login langsung seperti dulu.
// Jawaban "password salah" dari function TIDAK diulang ke dw_login (supaya tidak terhitung dua kali).
export const verifyLogin = async (username, password) => {
  try {
    const { loginViaIdentityFunction } = await import('./identitySession');
    const viaFunction = await loginViaIdentityFunction(username, password);
    if (viaFunction) return viaFunction;
  } catch (err) {
    console.warn('[PasswordAuth] Login lewat kartu identitas dilewati:', err?.message || err);
  }
  return callRpc('dw_login', { p_username: username, p_password: password });
};

export const changeOwnPassword = (username, oldPassword, newPassword) =>
  callRpc('dw_change_password', {
    p_username: username,
    p_old_password: oldPassword,
    p_new_password: newPassword,
  });

export const adminSetMemberPassword = ({ adminUsername, adminPassword, tenantId, targetUsername, newPassword }) =>
  callRpc('dw_admin_set_password', {
    p_admin_username: adminUsername,
    p_admin_password: adminPassword,
    p_tenant_id: tenantId,
    p_target_username: targetUsername,
    p_new_password: newPassword,
  });

export const superadminLogin = (username, password) =>
  callRpc('dw_superadmin_login', { p_username: username, p_password: password });

// ── Sesi superadmin (token dicek di server, lihat supabase-superadmin-dashboard-13-install.sql) ──
export const SA_SESSION_KEY = 'sa_session';

export const readSuperadminSession = () => {
  try {
    const session = JSON.parse(localStorage.getItem(SA_SESSION_KEY) || 'null');
    if (!session?.token) return null;
    if (session.expiresAt && Date.parse(session.expiresAt) <= Date.now()) return null;
    return session;
  } catch {
    return null;
  }
};

export const clearSuperadminSession = () => {
  try { localStorage.removeItem(SA_SESSION_KEY); } catch { /* best effort */ }
};

export const superadminOverview = (token) =>
  callRpc('dw_superadmin_overview', { p_token: token });

// ── Reset password admin komunitas oleh superadmin (SQL 35) ──
export const superadminTenantAdmins = (token, tenantId) =>
  callRpc('dw_superadmin_tenant_admins', { p_token: token, p_tenant_id: tenantId });

export const superadminResetAdminPassword = (token, tenantId, username) =>
  callRpc('dw_superadmin_reset_admin_password', { p_token: token, p_tenant_id: tenantId, p_username: username });

// ── Saklar pendaftaran komunitas baru (SQL 47). dibuka = null: hanya melihat ──
// ── Nonaktifkan / aktifkan lagi komunitas (SQL 52); nonaktif kosong = hanya melihat daftar ──
export const superadminNonaktif = (token, ids = null, nonaktif = null, alasan = null) =>
  callRpc('dw_superadmin_nonaktif', { p_token: token, p_ids: ids, p_nonaktif: nonaktif, p_alasan: alasan });

export const komunitasDitutup = (ids) => callRpc('dw_komunitas_ditutup', { p_ids: ids });

export const superadminPendaftaran = (token, dibuka = null, pesan = null) =>
  callRpc('dw_superadmin_pendaftaran', { p_token: token, p_dibuka: dibuka, p_pesan: pesan });

// Nomor WA pendaftar + rekap langkah yang membingungkan (SQL 71). aksi kosong = hanya melihat.
export const superadminSapa = (token, tenantId = null, aksi = null, jawaban = '') =>
  callRpc('dw_superadmin_sapa', { p_token: token, p_tenant: tenantId, p_aksi: aksi, p_jawaban: jawaban });

// AI Pembaca Surat (SQL 66). data kosong = hanya melihat; kunci API tidak pernah dikirim balik.
export const superadminAiSurat = (token, data = null) =>
  callRpc('dw_superadmin_ai_surat', { p_token: token, p_data: data });

// ── Info platform (saklar pengingat + pengumuman global), lihat file SQL 14 ──
export const platformInfo = () => callRpc('dw_platform_info', {});

export const superadminAnnouncements = (token) =>
  callRpc('dw_superadmin_announcements', { p_token: token });

export const superadminSetPasswordReminder = (token, enabled) =>
  callRpc('dw_superadmin_set_password_reminder', { p_token: token, p_enabled: !!enabled });

export const superadminAnnounce = (token, { judul, pesan, tipe, target }) =>
  callRpc('dw_superadmin_announce', { p_token: token, p_judul: judul, p_pesan: pesan, p_tipe: tipe, p_target: target });

export const superadminWithdrawAnnouncement = (token, id) =>
  callRpc('dw_superadmin_withdraw_announcement', { p_token: token, p_id: id });

// Status keamanan dari dw_login (hanya true/false + alasan, tanpa password).
export const securityFromLogin = (loginResult) => (
  loginResult?.ok
    ? {
        perlu_ganti_password: !!loginResult.perlu_ganti_password,
        alasan: loginResult.alasan || null,
        dicek_pada: new Date().toISOString(),
      }
    : null
);

export const superadminLogout = async () => {
  const session = readSuperadminSession();
  clearSuperadminSession();
  if (session?.token) await callRpc('dw_superadmin_logout', { p_token: session.token });
};

// ── Penilaian password baru (sama dengan danawarga_private.password_weakness di SQL 14) ──
const COMMON_WEAK_PASSWORDS = new Set([
  '1234567', '12345678', '123456789', '1234567890', '123123', '654321',
  '111111', '000000', '121212', '112233', 'abcdef', 'abc123', 'qwerty',
  'password', 'password1', 'admin123', 'admin', 'danawarga', 'bismillah', 'iloveyou',
]);

export const WEAK_PASSWORD_MESSAGE =
  'Password terlalu mudah ditebak (misalnya 123456, angka berurutan, atau sama dengan username). Pilih password lain.';

// null = cukup kuat; 'default' = 123456; 'lemah' = mudah ditebak.
export const passwordWeakness = (password, username = '') => {
  const value = String(password ?? '');
  if (value === '123456') return 'default';
  if (
    value.trim().length < 6
    || value.trim().toLowerCase() === String(username ?? '').trim().toLowerCase()
    || /^(.)\1*$/s.test(value)
    || COMMON_WEAK_PASSWORDS.has(value.toLowerCase())
  ) return 'lemah';
  return null;
};

// ── Membersihkan password dari data yang disimpan di HP ─────────
const SECRET_FIELDS = ['password', 'pin'];

export const stripPasswordFields = (obj) => {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return obj;
  if (!SECRET_FIELDS.some(key => key in obj)) return obj;
  const next = { ...obj };
  SECRET_FIELDS.forEach(key => { delete next[key]; });
  return next;
};

export const stripSessionPasswords = (session) => {
  if (!session || typeof session !== 'object') return session;
  return {
    ...session,
    ...(session.user ? { user: stripPasswordFields(session.user) } : {}),
    ...(session.account ? { account: stripPasswordFields(session.account) } : {}),
  };
};

const DAY_MS = 24 * 60 * 60 * 1000;

// Baris warga di cache boleh dibersihkan jika passwordnya pasti sudah tidak diperlukan:
// terhubung ke akun (password diatur lewat akun) atau sudah lama tersinkron ke server.
// Baris yang baru dibuat (mis. dari import CSV) dibiarkan sampai tersinkron, supaya
// server sempat membuatkan hash-nya.
const isSafeToStripWarga = (warga, now) => {
  if (!warga || typeof warga !== 'object') return false;
  if (warga.account_id) return true;
  const created = Date.parse(warga.created_at || warga.updated_at || '');
  return Number.isFinite(created) && now - created > DAY_MS;
};

const readJson = (key) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const writeJson = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* best effort */ }
};

// Dijalankan setiap aplikasi dibuka (sebelum render pertama). Murah dan aman diulang.
export const scrubStoredPasswords = () => {
  try {
    const session = readJson('dw_session');
    if (session) {
      const clean = stripSessionPasswords(session);
      if (JSON.stringify(clean) !== JSON.stringify(session)) writeJson('dw_session', clean);
    }

    const accounts = readJson('dw_accounts');
    if (Array.isArray(accounts) && accounts.some(a => a && ('password' in a || 'pin' in a))) {
      writeJson('dw_accounts', accounts.map(stripPasswordFields));
    }

    const now = Date.now();
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !/^dw_.+_warga$/.test(key)) continue;
      const list = readJson(key);
      if (!Array.isArray(list)) continue;
      let touched = false;
      const next = list.map(warga => {
        if (warga && ('password' in warga || 'pin' in warga) && isSafeToStripWarga(warga, now)) {
          touched = true;
          return stripPasswordFields(warga);
        }
        return warga;
      });
      if (touched) writeJson(key, next);
    }
  } catch (err) {
    console.warn('[PasswordAuth] Pembersihan password lokal dilewati:', err);
  }
};
