import { supabase, isSupabaseConfigured } from './supabase';

export const VAPID_PUBLIC_KEY = 'BBCw-JXLMgdXVHaIAULj4XHlkwnsG7OH4M9pzXjZoaUS3jolD9jbbqaVSUk3TRNkrF37nBHoqw800w2B2np9huQ';

const SUBSCRIPTION_TABLE = 'push_subscriptions';

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  return Uint8Array.from([...rawData].map(char => char.charCodeAt(0)));
}

function uint8ArrayToUrlBase64(value) {
  if (!value) return '';
  const bytes = value instanceof ArrayBuffer ? new Uint8Array(value) : new Uint8Array(value);
  let binary = '';
  bytes.forEach(byte => { binary += String.fromCharCode(byte); });
  return window.btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function resolvePushRole(user, role) {
  const roles = [role, ...(user?.roles || []), user?.role].filter(Boolean);
  return ['admin', 'bendahara', 'koordinator', 'kolektor', 'warga', 'penabung'].find(item => roles.includes(item))
    || roles[0]
    || 'warga';
}

export function isPushSupported() {
  return typeof window !== 'undefined'
    && 'serviceWorker' in navigator
    && 'PushManager' in window
    && 'Notification' in window;
}

export async function registerServiceWorker() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
  const host = window.location.hostname;
  if (host === 'localhost' || host === '127.0.0.1' || host === '::1') return null;
  return navigator.serviceWorker.register('/sw.js');
}

export async function getPushStatus() {
  if (!isPushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  const reg = await registerServiceWorker();
  if (!reg?.pushManager) return 'unsupported';
  const sub = await reg.pushManager.getSubscription();
  const existingKey = uint8ArrayToUrlBase64(sub?.options?.applicationServerKey);
  if (sub && existingKey && existingKey !== VAPID_PUBLIC_KEY) return 'needs_update';
  return sub ? 'enabled' : Notification.permission === 'granted' ? 'ready' : 'default';
}

export async function enablePushNotifications({ tenantId, user, role }) {
  if (!isSupabaseConfigured()) throw new Error('Supabase belum dikonfigurasi.');
  if (!isPushSupported()) throw new Error('Browser/perangkat ini belum mendukung push notification.');
  if (!tenantId || !user?.id) throw new Error('Data user atau komunitas belum lengkap.');

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error(permission === 'denied' ? 'Izin notifikasi ditolak di browser.' : 'Izin notifikasi belum diberikan.');
  }

  const reg = await registerServiceWorker();
  if (!reg?.pushManager) throw new Error('Push notification belum tersedia di environment ini.');
  const existing = await reg.pushManager.getSubscription();
  const existingKey = uint8ArrayToUrlBase64(existing?.options?.applicationServerKey);
  if (existing && existingKey && existingKey !== VAPID_PUBLIC_KEY) {
    await existing.unsubscribe();
  }

  const current = await reg.pushManager.getSubscription();
  const subscription = current || await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
  });

  const payload = subscription.toJSON();
  const { error } = await supabase.from(SUBSCRIPTION_TABLE).upsert({
    tenant_id: tenantId,
    user_id: user.id,
    role: resolvePushRole(user, role),
    endpoint: payload.endpoint,
    subscription: payload,
    user_agent: navigator.userAgent,
    aktif: true,
    last_seen_at: new Date().toISOString(),
  }, { onConflict: 'endpoint' });

  if (error) throw error;
  return payload;
}

export async function sendPushBroadcast(payload) {
  if (!isSupabaseConfigured()) throw new Error('Supabase belum dikonfigurasi.');
  const { data, error } = await supabase.functions.invoke('send-push', { body: payload });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return data;
}

export function notifyApprovers({ tenantId, sender, senderRole, roles, title, body, url, type = 'approval_needed', badgeCount }) {
  if (!tenantId || !title || !body) return Promise.resolve(null);
  return sendPushBroadcast({
    tenant_id: tenantId,
    sender_id: sender?.id || sender?.warga_id || null,
    sender_role: senderRole || sender?.roles?.[0] || sender?.role || null,
    type,
    target_mode: 'roles',
    roles: roles?.length ? roles : ['admin', 'bendahara'],
    title,
    body,
    url: url || '/transaksi',
    badgeCount,
  }).catch(err => {
    console.warn('[Push] Approval notification skipped:', err);
    return null;
  });
}
