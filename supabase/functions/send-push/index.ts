import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

type PushPayload = {
  tenant_id: string;
  sender_id?: string;
  sender_role?: string;
  type?: string;
  target_mode?: 'user_ids' | 'all_warga' | 'roles';
  user_ids?: string[];
  roles?: string[];
  title: string;
  body: string;
  url?: string;
  badgeCount?: number;
};

const PENGURUS = ['admin', 'bendahara', 'koordinator', 'kolektor'];
const PESAN_TANPA_KARTU = 'Notifikasi belum terkirim: HP ini perlu konfirmasi password dulu. Tutup lalu buka lagi aplikasinya, masukkan password, kemudian ulangi.';
const PESAN_BUKAN_ANGGOTA = 'Notifikasi tidak dikirim: akun ini bukan anggota aktif komunitas tersebut.';
const PESAN_TIDAK_BERHAK = 'Notifikasi tidak dikirim: peran Anda tidak bisa mengirim notifikasi ini.';

type Pengirim = { roles: string[]; warga_id: string | null };

// Siapa yang mengirim diambil dari kartu identitas (JWT) dan memberships, BUKAN dari isi permintaan.
// Kunci anon ada di dalam aplikasi, jadi memegang kunci itu saja tidak cukup.
async function kenaliPengirim(supabase: any, req: Request, tenantId: string): Promise<{ pengirim?: Pengirim; error?: string }> {
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) return { error: PESAN_TANPA_KARTU };
  const { data, error } = await supabase.auth.getUser(token);
  const accountId = String(data?.user?.app_metadata?.account_id || '').trim();
  if (error || !accountId) return { error: PESAN_TANPA_KARTU };

  const { data: rows, error: memberError } = await supabase
    .from('memberships')
    .select('warga_id, roles, aktif, status')
    .eq('account_id', accountId)
    .eq('tenant_id', tenantId);
  if (memberError) throw new Error(`Gagal memeriksa pengirim: ${memberError.message}`);
  const aktif = (rows || []).filter((m: any) => m.aktif !== false
    && !['pending', 'pending_join', 'rejected', 'ditolak'].includes(m.status || 'approved'));
  if (aktif.length === 0) return { error: PESAN_BUKAN_ANGGOTA };
  return {
    pengirim: {
      roles: [...new Set<string>(aktif.flatMap((m: any) => m.roles || ['warga']))],
      warga_id: aktif[0].warga_id || null,
    },
  };
}

// Aturan sama dengan tombol di aplikasi:
//   semua warga (pengumuman, polling)  : admin, bendahara
//   warga tertentu (pengingat iuran)   : admin, bendahara, koordinator
//   ke pengurus (pengajuan baru)       : semua anggota aktif
function bolehKirim(roles: string[], targetMode: string, targetRoles: string[]) {
  const punya = (...daftar: string[]) => daftar.some(role => roles.includes(role));
  if (punya('admin', 'bendahara')) return true;
  if (targetMode === 'user_ids') return punya('koordinator');
  if (targetMode === 'roles') return targetRoles.every(role => PENGURUS.includes(role));
  return false;
}

// Pendaftar lewat link undangan belum menjadi anggota, jadi siapa pun boleh mengetuk. Karena itu isi permintaannya
// diabaikan: penerima dan kalimatnya disusun di sini dari pendaftaran yang masih menunggu (10 menit terakhir), dan
// yang sudah pernah dikabarkan tidak dikirim lagi.
async function kabarPendaftar(supabase: any, tenantId: string) {
  const { data: menunggu, error } = await supabase.from('memberships').select('warga_id, joined_at')
    .eq('tenant_id', tenantId).eq('status', 'pending_join')
    .gt('joined_at', new Date(Date.now() - 10 * 60 * 1000).toISOString());
  if (error) throw new Error(error.message);
  if (!menunggu?.length) return null;
  const { data: lama, error: lamaError } = await supabase.from('notification_broadcasts').select('created_at')
    .eq('tenant_id', tenantId).eq('type', 'pendaftar_baru').order('created_at', { ascending: false }).limit(1);
  if (lamaError) throw new Error(lamaError.message);
  const batas = lama?.[0] ? Date.parse(lama[0].created_at) : 0;
  const baru = menunggu.filter((m: any) => Date.parse(m.joined_at) > batas);
  if (baru.length === 0) return null;
  const { data: orang } = await supabase.from('warga').select('nama').eq('tenant_id', tenantId).in('id', baru.map((m: any) => m.warga_id));
  const nama = String(orang?.[0]?.nama || '').replace(/\s+/g, ' ').trim().slice(0, 40);
  return {
    title: 'Ada pendaftar baru',
    body: baru.length === 1 && nama ? `${nama} ingin bergabung. Ketuk untuk memeriksa.` : `${baru.length} orang ingin bergabung. Ketuk untuk memeriksa.`,
  };
}

// Hanya halaman di dalam aplikasi, supaya notifikasi tidak bisa dipakai membuka situs lain.
const halamanAplikasi = (url?: string) => (
  typeof url === 'string' && /^\/(?![\/\\])/.test(url) ? url : '/'
);

async function createInternalBroadcast(
  supabase: any,
  payload: PushPayload,
  tenantId: string,
  title: string,
  body: string,
  targetUserIds: string[],
) {
  const type = payload.type || 'announcement';
  const targetMode = payload.target_mode || 'user_ids';
  const now = new Date().toISOString();

  if (type === 'announcement' && targetMode === 'all_warga') {
    const { error } = await supabase.from('broadcasts').upsert({
      id: crypto.randomUUID(),
      tenant_id: tenantId,
      judul: title,
      pesan: body,
      tipe: 'info',
      target: 'warga_only',
      target_user_ids: [],
      created_at: now,
    }, { onConflict: 'id' });
    if (error) throw new Error(`Gagal menyimpan notifikasi internal: ${error.message}`);
    return 1;
  }

  if (type === 'iuran_reminder' && targetMode === 'user_ids' && targetUserIds.length > 0) {
    const { error } = await supabase.from('broadcasts').upsert({
      id: crypto.randomUUID(),
      tenant_id: tenantId,
      judul: title,
      pesan: body,
      tipe: 'warning',
      target: 'user_ids',
      target_user_ids: targetUserIds,
      created_at: now,
    }, { onConflict: 'id' });
    if (error) throw new Error(`Gagal menyimpan notifikasi internal: ${error.message}`);
    return targetUserIds.length;
  }

  return 0;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') {
    return json({ error: 'Method not allowed' }, 405);
  }

  try {
    const vapidPublicKey = Deno.env.get('VAPID_PUBLIC_KEY') || '';
    const vapidPrivateKey = Deno.env.get('VAPID_PRIVATE_KEY') || '';
    const vapidSubject = Deno.env.get('VAPID_SUBJECT') || '';
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
    const supabaseKey = serviceRoleKey || anonKey;

    if (!vapidPublicKey || !vapidPrivateKey || !vapidSubject) {
      return json({ error: 'VAPID secrets belum lengkap.' }, 500);
    }
    if (!supabaseUrl || !supabaseKey) {
      return json({ error: 'Supabase runtime secrets belum tersedia.' }, 500);
    }

    webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);
    let payload = await req.json() as PushPayload;

    const tenantId = payload.tenant_id;
    const dariPendaftar = payload.type === 'pendaftar_baru';
    const supabase = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false, autoRefreshToken: false } });
    if (dariPendaftar) {
      if (!tenantId || typeof tenantId !== 'string') return json({ error: 'tenant_id wajib diisi.' }, 400);
      const kabar = await kabarPendaftar(supabase, tenantId);
      if (!kabar) return json({ ok: true });
      payload = { ...kabar, tenant_id: tenantId, type: 'pendaftar_baru', target_mode: 'roles', roles: ['admin'], url: '/warga?buka=persetujuan' };
    }

    const title = (payload.title || '').trim();
    const body = (payload.body || '').trim();
    const targetMode = payload.target_mode || 'user_ids';
    const targetUserIds = [...new Set(payload.user_ids || [])].filter(Boolean);

    if (!tenantId) return json({ error: 'tenant_id wajib diisi.' }, 400);
    if (!title || !body) return json({ error: 'title dan body wajib diisi.' }, 400);

    let internalCount = 0;

    // Diperiksa sebelum apa pun dibaca atau ditulis. Status 200 supaya pesannya terbaca di aplikasi.
    const { pengirim, error: penolakan } = dariPendaftar
      ? { pengirim: { roles: ['warga'], warga_id: null } as Pengirim, error: '' }
      : await kenaliPengirim(supabase, req, tenantId);
    if (!pengirim) return json({ ok: false, error: penolakan });
    if (!bolehKirim(pengirim.roles, targetMode, payload.roles || [])) return json({ ok: false, error: PESAN_TIDAK_BERHAK });
    const url = halamanAplikasi(payload.url);

    let query = supabase
      .from('push_subscriptions')
      .select('id, tenant_id, user_id, endpoint, subscription')
      .eq('tenant_id', tenantId)
      .eq('aktif', true);

    if (targetMode === 'user_ids') {
      if (targetUserIds.length === 0) return json({ error: 'user_ids kosong.' }, 400);
      query = query.in('user_id', targetUserIds);
    } else if (targetMode === 'roles') {
      const roles = [...new Set(payload.roles || [])].filter(Boolean);
      if (roles.length === 0) return json({ error: 'roles kosong.' }, 400);
      query = query.in('role', roles);
    } else if (targetMode === 'all_warga') {
      // Langganan HP menyimpan SATU peran (prioritas admin > bendahara > ...). Pengurus juga warga,
      // jadi pengumuman ke semua warga ikut dikirim ke HP pengurus. Penabung tetap tidak.
      query = query.in('role', ['warga', 'admin', 'bendahara', 'koordinator', 'kolektor']);
    }

    const { data: subscriptions, error: subError } = await query;
    if (subError) return json({ error: subError.message }, 500);

    const uniqueByEndpoint = new Map<string, any>();
    for (const sub of subscriptions || []) uniqueByEndpoint.set(sub.endpoint, sub);
    const targets = [...uniqueByEndpoint.values()];

    try {
      internalCount = await createInternalBroadcast(supabase, payload, tenantId, title, body, targetUserIds);
    } catch (err) {
      return json({
        ok: false,
        error: (err as Error).message,
        target_count: targets.length,
        success_count: 0,
        failed_count: 0,
        internal_count: 0,
      }, 200);
    }

    if (targets.length === 0) {
      return json({
        ok: internalCount > 0,
        error: internalCount > 0 ? null : 'Belum ada perangkat yang mengaktifkan notifikasi untuk target ini.',
        target_count: 0,
        success_count: 0,
        failed_count: 0,
        internal_count: internalCount,
      }, 200);
    }

    const { data: broadcast, error: logError } = await supabase
      .from('notification_broadcasts')
      .insert({
        tenant_id: tenantId,
        sender_id: pengirim.warga_id,
        sender_role: PENGURUS.find(role => pengirim.roles.includes(role)) || 'warga',
        type: payload.type || 'announcement',
        title,
        body,
        url,
        target_mode: targetMode,
        target_count: targets.length,
      })
      .select('id')
      .single();

    if (logError) {
      return json({
        ok: false,
        error: `Gagal menyimpan log broadcast: ${logError.message}`,
        target_count: targets.length,
        success_count: 0,
        failed_count: 0,
      }, 200);
    }

    let successCount = 0;
    let failedCount = 0;
    const targetRows = [];
    const notification = JSON.stringify({
      title,
      body,
      url,
      type: payload.type || 'announcement',
      icon: '/logo.webp',
      badge: '/logo.webp',
      badgeCount: payload.badgeCount || 1,
    });

    for (const sub of targets) {
      try {
        await webpush.sendNotification(sub.subscription, notification);
        successCount += 1;
        targetRows.push({
          broadcast_id: broadcast.id,
          tenant_id: tenantId,
          user_id: sub.user_id,
          status: 'sent',
          sent_at: new Date().toISOString(),
        });
      } catch (err) {
        failedCount += 1;
        const statusCode = Number((err as any)?.statusCode || 0);
        if ([400, 401, 403, 404, 410].includes(statusCode)) {
          await supabase.from('push_subscriptions').update({ aktif: false }).eq('id', sub.id);
        }
        const responseBody = (err as any)?.body ? `: ${(err as any).body}` : '';
        targetRows.push({
          broadcast_id: broadcast.id,
          tenant_id: tenantId,
          user_id: sub.user_id,
          status: 'failed',
          error_message: `${statusCode || 'NO_STATUS'} ${(err as Error)?.message || 'Gagal mengirim push'}${responseBody}`,
        });
      }
    }

    if (targetRows.length > 0) {
      const { error: targetLogError } = await supabase.from('notification_broadcast_targets').insert(targetRows);
      if (targetLogError) {
        await supabase
          .from('notification_broadcasts')
          .update({
            success_count: successCount,
            failed_count: failedCount,
            error_summary: `Target log error: ${targetLogError.message}`,
          })
          .eq('id', broadcast.id);

        return json({
          ok: false,
          error: `Gagal menyimpan target broadcast: ${targetLogError.message}`,
          broadcast_id: broadcast.id,
          target_count: targets.length,
          success_count: successCount,
          failed_count: failedCount,
          internal_count: internalCount,
        }, 200);
      }
    }

    const { error: updateLogError } = await supabase
      .from('notification_broadcasts')
      .update({
        success_count: successCount,
        failed_count: failedCount,
        error_summary: failedCount > 0 ? `${failedCount} subscription gagal dikirim.` : null,
      })
      .eq('id', broadcast.id);

    if (updateLogError) {
      return json({
        ok: false,
        error: `Gagal memperbarui ringkasan broadcast: ${updateLogError.message}`,
        broadcast_id: broadcast.id,
        target_count: targets.length,
        success_count: successCount,
        failed_count: failedCount,
        internal_count: internalCount,
      }, 200);
    }

    return json({
      ok: successCount > 0 || internalCount > 0,
      broadcast_id: broadcast.id,
      target_count: targets.length,
      success_count: successCount,
      failed_count: failedCount,
      internal_count: internalCount,
      error: (successCount > 0 || internalCount > 0) ? null : 'Push tidak berhasil dikirim ke target mana pun.',
    });
  } catch (err) {
    return json({ error: (err as Error).message || 'Unexpected error' }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}
