// dw-auth-login: login + kartu identitas (Fase B Tahap 1).
// Analisa: ANALISIS-FASE-B-TAHAP1-IDENTITAS-2026-12-19.md
//
// POST { username, password }
//   1. Password dicek oleh RPC dw_login (sumber kebenaran tetap danawarga_private.credentials,
//      termasuk batas 5x salah). Hasilnya dikirim balik apa adanya.
//   2. Bila benar, saklar IDENTITY_ENABLED = 'on', dan ada account_id: buat/temukan user
//      Supabase Auth dengan email sintetis <account_id>@akun.danawarga.invalid
//      (app_metadata.account_id), lalu kirim token_hash sekali pakai untuk verifyOtp di HP.
//   Kegagalan langkah 2 TIDAK menggagalkan login: identity = null.
// GET -> { enabled } untuk banner "konfirmasi password".
//
// Deploy: verify_jwt = false (sama seperti send-push).
// Password tidak pernah ditulis ke log.

import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

const EMAIL_DOMAIN = 'akun.danawarga.invalid';
const ACCOUNT_ID_PATTERN = /^[a-z0-9_-]{1,64}$/;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

const identityEnabled = () => (Deno.env.get('IDENTITY_ENABLED') || '').trim().toLowerCase() === 'on';

type IdentityResult = { token_hash: string; account_id: string } | null;

async function issueIdentity(admin: any, accountId: string): Promise<IdentityResult> {
  const email = `${accountId}@${EMAIL_DOMAIN}`;

  let link = await admin.auth.admin.generateLink({ type: 'magiclink', email });
  if (link.error) {
    // User belum ada: buat dulu (pendaftaran publik dimatikan; admin API tetap bisa).
    const created = await admin.auth.admin.createUser({
      email,
      email_confirm: true,
      app_metadata: { account_id: accountId, sumber: 'danawarga' },
    });
    if (created.error && !/already|exists|registered/i.test(created.error.message || '')) {
      console.warn('[dw-auth-login] createUser gagal:', created.error.message);
      return null;
    }
    link = await admin.auth.admin.generateLink({ type: 'magiclink', email });
    if (link.error) {
      console.warn('[dw-auth-login] generateLink gagal:', link.error.message);
      return null;
    }
  }

  const user = link.data?.user;
  const tokenHash = link.data?.properties?.hashed_token;
  if (!user?.id || !tokenHash) return null;

  // Pastikan kartu memuat account_id yang benar (app_metadata tidak bisa diubah pengguna).
  if (user.app_metadata?.account_id !== accountId) {
    const updated = await admin.auth.admin.updateUserById(user.id, {
      app_metadata: { ...(user.app_metadata || {}), account_id: accountId, sumber: 'danawarga' },
    });
    if (updated.error) {
      console.warn('[dw-auth-login] updateUserById gagal:', updated.error.message);
      return null;
    }
  }

  return { token_hash: tokenHash, account_id: accountId };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method === 'GET') return json({ enabled: identityEnabled() });
  if (req.method !== 'POST') return json({ ok: false, error: 'Method not allowed' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (!supabaseUrl || !anonKey) return json({ ok: false, error: 'Konfigurasi server belum lengkap.' }, 500);

  let username = '';
  let password = '';
  try {
    const body = await req.json();
    username = typeof body?.username === 'string' ? body.username : '';
    password = typeof body?.password === 'string' ? body.password : '';
  } catch {
    return json({ ok: false, error: 'Permintaan tidak valid.' }, 400);
  }
  if (!username.trim() || !password) {
    return json({ ok: false, error: 'Username dan password wajib diisi.' }, 200);
  }

  // 1. Cek password dengan RPC yang sama seperti HP (role anon).
  const publicClient = createClient(supabaseUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: login, error: loginError } = await publicClient.rpc('dw_login', {
    p_username: username,
    p_password: password,
  });
  if (loginError || !login || typeof login !== 'object') {
    // 502: HP akan mencoba dw_login langsung.
    console.warn('[dw-auth-login] dw_login gagal dipanggil:', loginError?.message || 'respons kosong');
    return json({ ok: false, error: 'Server login sedang bermasalah.' }, 502);
  }
  if (login.ok !== true) return json({ ...login, identity: null });

  // 2. Kartu identitas (tidak pernah menggagalkan login).
  let identity: IdentityResult = null;
  const accountId = String(login.account_id || '').trim();
  if (identityEnabled() && serviceRoleKey && ACCOUNT_ID_PATTERN.test(accountId)) {
    try {
      const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
      // Hanya akun yang benar-benar ada di tabel accounts yang diberi kartu.
      const { data: account, error: accountError } = await admin
        .from('accounts').select('id').eq('id', accountId).maybeSingle();
      if (accountError) {
        console.warn('[dw-auth-login] cek akun gagal:', accountError.message);
      } else if (account?.id) {
        identity = await issueIdentity(admin, accountId);
      }
    } catch (err) {
      console.warn('[dw-auth-login] kartu identitas dilewati:', (err as Error)?.message || err);
    }
  }

  return json({ ...login, identity });
});
