// Fase B Tahap 2C: pendaftaran lewat loket server (SQL 24).
// Halaman undangan dan daftar komunitas tidak lagi membaca/menulis tabel langsung.
import { supabase, isSupabaseConfigured } from './supabase';

async function callRpc(name, params) {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Server belum terhubung. Coba lagi beberapa saat lagi.' };
  }
  try {
    const { data, error } = await supabase.rpc(name, params);
    if (error) {
      const missing = error.code === 'PGRST202' || /could not find the function/i.test(error.message || '');
      return {
        ok: false,
        error: missing
          ? 'Pendaftaran sedang diperbarui. Coba lagi beberapa saat lagi.'
          : `Gagal menghubungi server: ${error.message || 'coba lagi beberapa saat lagi.'}`,
      };
    }
    return data && typeof data === 'object' ? data : { ok: false, error: 'Jawaban server tidak dikenal.' };
  } catch (err) {
    return { ok: false, error: `Gagal menghubungi server: ${err?.message || err}` };
  }
}

// Saklar pendaftaran komunitas baru (SQL 47): { ok, dibuka, pesan }.
export const pendaftaranInfo = () => callRpc('dw_pendaftaran_info', {});

export const joinInfo = (tenantId, refId) =>
  callRpc('dw_join_info', { p_tenant: tenantId, p_ref: refId });

export const joinAsNewUser = ({ tenantId, refId, nama, username, noHp, password, customValues }) =>
  callRpc('dw_join', {
    p_tenant: tenantId,
    p_ref: refId,
    p_nama: nama,
    p_username: username,
    p_no_hp: noHp,
    p_password: password,
    p_custom_values: customValues || {},
  });

export const joinWithExistingAccount = ({ tenantId, refId, username, password }) =>
  callRpc('dw_join_existing', {
    p_tenant: tenantId,
    p_ref: refId,
    p_username: username || '',
    p_password: password || null,
  });

export const registerCommunity = ({ namaKomunitas, settings, namaAdmin, username, noHp, password, useLoggedInAccount }) =>
  callRpc('dw_register_community', {
    p_nama_komunitas: namaKomunitas,
    p_settings: settings || {},
    p_nama_admin: namaAdmin || '',
    p_username: username || '',
    p_no_hp: noHp || '',
    p_password: password || null,
    p_pakai_akun_login: !!useLoggedInAccount,
  });
