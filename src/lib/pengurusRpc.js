// Tambah / Serahkan / Cabut admin lewat server (SQL 31). Server mengecek password admin,
// keanggotaan warga tujuan, dan selalu menyisakan minimal 1 admin. Tidak menyentuh saldo/transaksi.
import { supabase, isSupabaseConfigured } from './supabase';

const FN = { tambah: 'dw_admin_tambah', serahkan: 'dw_admin_serahkan', cabut: 'dw_admin_cabut' };

const isMissing = error => error?.code === 'PGRST202' || /could not find the function/i.test(error?.message || '');

export async function callPengurus(aksi, { tenantId, username, password, wargaId }) {
  if (!FN[aksi]) return { ok: false, error: 'Aksi tidak dikenal.' };
  if (!isSupabaseConfigured()) return { ok: false, error: 'Server belum terhubung. Coba lagi beberapa saat lagi.' };
  try {
    const { data, error } = await supabase.rpc(FN[aksi], {
      p_tenant: tenantId || '',
      p_username: username || '',
      p_password: password || '',
      p_warga_id: wargaId || '',
    });
    if (error) {
      return {
        ok: false,
        missing: isMissing(error),
        error: isMissing(error) ? 'Menu pengurus belum aktif di server.' : `Gagal menghubungi server: ${error.message || 'coba lagi.'}`,
      };
    }
    return data && typeof data === 'object' ? data : { ok: false, error: 'Jawaban server tidak dikenal.' };
  } catch (err) {
    return { ok: false, error: `Gagal menghubungi server: ${err?.message || err}` };
  }
}

// Cek apakah SQL 31 sudah terpasang, tanpa mengubah apa pun: isian kosong ditolak server
// sebelum password diperiksa ("Data tidak lengkap"). Fungsi belum ada → PGRST202.
export async function isPengurusReady() {
  if (!isSupabaseConfigured()) return false;
  try {
    const { error } = await supabase.rpc('dw_admin_tambah', { p_tenant: '', p_username: '', p_password: '', p_warga_id: '' });
    return !error || !isMissing(error);
  } catch {
    return false;
  }
}

export { pengurusCandidates } from './pengurusCandidates.js';
