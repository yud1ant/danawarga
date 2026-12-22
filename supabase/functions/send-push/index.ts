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
    const payload = await req.json() as PushPayload;

    const tenantId = payload.tenant_id;
    const title = (payload.title || '').trim();
    const body = (payload.body || '').trim();
    const targetMode = payload.target_mode || 'user_ids';
    const targetUserIds = [...new Set(payload.user_ids || [])].filter(Boolean);

    if (!tenantId) return json({ error: 'tenant_id wajib diisi.' }, 400);
    if (!title || !body) return json({ error: 'title dan body wajib diisi.' }, 400);

    let internalCount = 0;

    const supabase = createClient(supabaseUrl, supabaseKey);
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
        sender_id: payload.sender_id || null,
        sender_role: payload.sender_role || null,
        type: payload.type || 'announcement',
        title,
        body,
        url: payload.url || '/',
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
      url: payload.url || '/',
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
