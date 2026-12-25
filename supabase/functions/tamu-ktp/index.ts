// tamu-ktp: satu-satunya jalan ke foto KTP tamu di bucket tertutup "ktp-tamu" (SQL 51).
//
// GET                                         -> { siap: true }, dicek sebelum pilihan "Wajib foto KTP" dinyalakan.
// POST { aksi: 'simpan', kode | tenant_id + warga_id, foto } -> { ok, tiket }
//   foto = JPEG base64. Hak dan batas jumlah diperiksa dw_tamu_ktp_minta dengan identitas pemanggil.
// POST { aksi: 'lihat', tenant_id, id }       -> isi foto. Hanya admin & koordinator wilayahnya, setiap kali dicatat.
//   Tidak pernah memberi alamat foto, jadi tidak ada alamat yang bisa disebar.
// POST + header x-tamu-kunci                  -> menghapus foto yang sudah lewat waktunya (penjadwal SQL 51).
//
// Deploy: verify_jwt = false (sama seperti fungsi lain). Isi foto dan nama tamu tidak pernah ditulis ke log.

import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Cache-Control': 'no-store',
};
const BUCKET = 'ktp-tamu';
const MAKS = 1024 * 1024;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
const galat = (pesan: string) => json({ ok: false, galat: pesan });
const env = (nama: string) => Deno.env.get(nama) || '';

const bacaJpeg = (teks: unknown): Uint8Array | null => {
  if (typeof teks !== 'string' || teks.length > MAKS * 1.4) return null;
  try {
    const isi = Uint8Array.from(atob(teks), (c) => c.charCodeAt(0));
    const jpeg = isi[0] === 0xff && isi[1] === 0xd8 && isi[2] === 0xff;
    return jpeg && isi.length > 1000 && isi.length <= MAKS ? isi : null;
  } catch {
    return null;
  }
};

async function bersihkan(server: any, kunci: string) {
  let selesai: string[] = [];
  let jumlah = 0;
  for (let i = 0; i < 5; i += 1) {
    const { data, error } = await server.rpc('dw_tamu_ktp_bersih', { p_kunci: kunci, p_selesai: selesai });
    if (error) throw new Error(error.message);
    if (data === null) return json({ ok: false }, 403);
    selesai = [];
    if (!data.length) break;
    const hapus = await server.storage.from(BUCKET).remove(data.map((f: any) => f.path));
    if (hapus.error) throw new Error(hapus.error.message); // dicoba lagi satu jam kemudian
    selesai = data.map((f: any) => f.id);
    jumlah += selesai.length;
  }
  if (selesai.length) await server.rpc('dw_tamu_ktp_bersih', { p_kunci: kunci, p_selesai: selesai });
  return json({ ok: true, dihapus: jumlah });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method === 'GET') return json({ siap: true });
  if (req.method !== 'POST') return json({ ok: false }, 405);

  try {
    const opsi = { auth: { persistSession: false, autoRefreshToken: false } };
    const server = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), opsi);
    const kunci = req.headers.get('x-tamu-kunci');
    if (kunci) return await bersihkan(server, kunci);

    if (Number(req.headers.get('content-length') || 0) > MAKS * 1.5) return galat('Foto terlalu besar.');
    const isi = await req.json().catch(() => null);
    // Semua pemeriksaan hak terjadi di database memakai kartu identitas pemanggil, bukan kunci server.
    const pemanggil = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), {
      ...opsi,
      global: { headers: { Authorization: req.headers.get('authorization') || `Bearer ${env('SUPABASE_ANON_KEY')}` } },
    });

    if (isi?.aksi === 'simpan') {
      const foto = bacaJpeg(isi.foto);
      if (!foto) return galat('Foto tidak terbaca. Pilih foto lain.');
      const { data: izin, error } = await pemanggil.rpc('dw_tamu_ktp_minta', isi.kode
        ? { p_kode: String(isi.kode) }
        : { p_tenant_id: String(isi.tenant_id || ''), p_warga_id: String(isi.warga_id || '') });
      if (error) throw new Error(error.message);
      if (!izin?.ok) return galat(izin?.galat || 'Foto ditolak server.');
      const simpan = await server.storage.from(BUCKET).upload(izin.path, foto, { contentType: 'image/jpeg', upsert: false });
      if (simpan.error) throw new Error(simpan.error.message);
      return json({ ok: true, tiket: izin.tiket });
    }

    if (isi?.aksi === 'lihat') {
      const { data: izin, error } = await pemanggil.rpc('dw_tamu_ktp_lihat', { p_tenant_id: String(isi.tenant_id || ''), p_id: isi.id });
      if (error?.code === '42501') return galat('HP ini perlu konfirmasi password dulu. Tutup lalu buka lagi aplikasinya, masukkan password, kemudian ulangi.');
      if (error) throw new Error(error.message);
      if (!izin?.ok) return galat(izin?.galat || 'Foto tidak bisa dibuka.');
      const { data: berkas, error: gagal } = await server.storage.from(BUCKET).download(izin.path);
      if (gagal || !berkas) throw new Error(gagal?.message || 'berkas kosong');
      return new Response(await berkas.arrayBuffer(), { headers: { ...corsHeaders, 'Content-Type': 'application/octet-stream' } });
    }
    return json({ ok: false, galat: 'Perintah tidak dikenal.' }, 400);
  } catch (error) {
    console.error('[tamu-ktp]', error instanceof Error ? error.message : 'gagal');
    return json({ ok: false, galat: 'Server foto sedang bermasalah. Coba lagi sebentar.' }, 500);
  }
});
