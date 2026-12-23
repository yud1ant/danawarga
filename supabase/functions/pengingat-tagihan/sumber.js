// Sumber fungsi server pengingat-tagihan. JANGAN edit index.ts langsung:
// ubah berkas ini / inti.js / src/lib, lalu jalankan `node scripts/build-pengingat-function.mjs`.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';
import { jalankanPengingat, waktuWib } from './inti.js';

const HALAMAN = 1000;
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const env = name => Deno.env.get(name) || '';
    const supabase = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });

    // Hanya penjadwal di database yang tahu kuncinya (SQL 45).
    const kunci = req.headers.get('x-pengingat-kunci') || '';
    const klaim = async (baris) => {
      const { data, error } = await supabase.rpc('dw_pengingat_klaim', { p_kunci: kunci, p_baris: baris });
      if (error) throw new Error(error.message);
      return data;
    };
    if (!kunci || (await klaim([])) === null) return json({ error: 'Tidak diizinkan' }, 401);

    const { uji = false } = await req.json().catch(() => ({}));
    const { today, jam } = waktuWib();
    if (!uji && (jam < 7 || jam >= 20)) return json({ dilewati: 'di luar jam 07-20 WIB' });

    webpush.setVapidDetails(env('VAPID_SUBJECT'), env('VAPID_PUBLIC_KEY'), env('VAPID_PRIVATE_KEY'));

    const db = {
      klaim,
      async ambil(tabel, kolom, filter) {
        const semua = [];
        for (let mulai = 0; ; mulai += HALAMAN) {
          let q = supabase.from(tabel).select(kolom);
          for (const [op, k, v] of filter) q = op === 'eq' ? q.eq(k, v) : op === 'in' ? q.in(k, v) : q.not(k, 'is', v);
          const { data, error } = await q.order(tabel === 'settings' ? 'tenant_id' : 'id').range(mulai, mulai + HALAMAN - 1);
          if (error) throw new Error(`${tabel}: ${error.message}`);
          semua.push(...data);
          if (data.length < HALAMAN) return semua;
        }
      },
      async matikan(id) {
        await supabase.from('push_subscriptions').update({ aktif: false }).eq('id', id);
      },
    };
    const kirim = async (subscription, isi) => {
      try {
        await webpush.sendNotification(subscription, JSON.stringify(isi), { TTL: 12 * 3600 });
        return { ok: true };
      } catch (err) {
        return { ok: false, status: Number(err?.statusCode || 0) };
      }
    };
    return json(await jalankanPengingat({ db, kirim, today, uji: uji === true }));
  } catch (err) {
    console.error('[pengingat]', err?.message || err);
    return json({ error: 'Gagal menjalankan pengingat' }, 500);
  }
});
