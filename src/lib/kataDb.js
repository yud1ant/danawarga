// ── Kata Warga (obrolan) & Kata Saya (pesan pribadi ke pengurus) ───
// Pengiriman di sini MENUNGGU jawaban server, supaya layar tidak bilang
// "terkirim" padahal ditolak atau koneksi putus.
// Kata Saya dijaga SQL 41: hanya penulis dan pengurus yang memegang kartu identitas.
// ──────────────────────────────────────────────────────────────

import { supabase, isSupabaseConfigured } from './supabase';
import { mapKataWargaRow, serializeKataWarga } from './supabaseSync';

const CHAT_PAGE = 100;

// 23505 = id sudah ada: kiriman sebelumnya ternyata sampai, jadi dianggap berhasil.
const hasil = (error) => (!error || error.code === '23505'
  ? { ok: true }
  : { ok: false, error: error.message || 'Gagal menyimpan', code: error.code });

const jalankan = async (fn) => {
  if (!isSupabaseConfigured()) return { ok: false, error: 'Server belum tersambung' };
  try {
    return await fn();
  } catch (err) {
    return { ok: false, error: err?.message || String(err) };
  }
};

export const insertKataWarga = (msg, tenantId) => jalankan(async () => {
  const { error } = await supabase.from('kata_warga').insert(serializeKataWarga(msg, tenantId));
  return hasil(error);
});

export const fetchKataWargaTerbaru = (tenantId) => jalankan(async () => {
  const { data, error } = await supabase.from('kata_warga').select('*')
    .eq('tenant_id', tenantId).order('timestamp', { ascending: false }).limit(CHAT_PAGE);
  return error ? hasil(error) : { ok: true, rows: (data || []).map(mapKataWargaRow) };
});

export const insertKataSaya = (item, tenantId) => jalankan(async () => {
  const row = { ...item, tenant_id: tenantId };
  delete row._status;
  const { error } = await supabase.from('kata_saya').insert(row);
  return hasil(error);
});

export const fetchKataSaya = (tenantId) => jalankan(async () => {
  const { data, error } = await supabase.from('kata_saya').select('*')
    .eq('tenant_id', tenantId).order('created_at', { ascending: false });
  return error ? hasil(error) : { ok: true, rows: data || [] };
});

// Baris yang tidak boleh diubah tidak menghasilkan error (RLS), hanya kosong.
export const updateKataSaya = (ids, perubahan, tenantId) => jalankan(async () => {
  const { data, error } = await supabase.from('kata_saya').update(perubahan)
    .eq('tenant_id', tenantId).in('id', ids).select('*');
  if (error) return hasil(error);
  return data?.length ? { ok: true, rows: data } : { ok: false, error: 'Tidak ada pesan yang boleh diubah' };
});

// Data server + pesan di HP ini yang belum sampai (supaya bisa dikirim ulang).
export const gabungBelumTerkirim = (cloud = [], lokal = []) => {
  const ada = new Set((cloud || []).map(r => r.id));
  return [...(cloud || []), ...(lokal || []).filter(r => r?._status && !ada.has(r.id))];
};
