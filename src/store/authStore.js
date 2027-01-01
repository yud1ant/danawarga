import { buangKas } from '../lib/kasTersimpan';
import { create } from 'zustand';
import { EVENT_BACA_DITOLAK } from '../lib/penolakanServer';
import { ls, uid } from '../utils';
import { isApprovedActiveMembership, membershipCache } from '../lib/accountMembership';
import { INIT_SETTINGS, DEFAULT_JENIS_IURAN } from '../constants';

// ── Auth Store ─────────────────────────────────────────────────
// Local-first: simpan di localStorage, tanpa Supabase saat offline
// ──────────────────────────────────────────────────────────────

// Kembali ke aplikasi berkali-kali tidak perlu bertanya ke server setiap saat.
const JEDA_CEK_AKSES_MS = 60 * 1000;
let cekAksesTerakhir = 0;

const useAuthStore = create((set, get) => ({
  user: null,
  tenant_id: null,
  roles: [],
  isLoggedIn: false,
  isLoading: false,

  // ── Login: cari user dari wargaList di semua tenant ──────────────
  login: async (hp, password, _wargaList = [], _settings = {}) => {
    void _wargaList;
    void _settings;
    set({ isLoading: true, pesanKeluar: '' });
      try {
        // Password dicek di server (dw_login). Browser tidak membandingkan password lagi.
        // Hanya jika fungsi server belum dipasang (SQL install belum dijalankan),
        // pakai cara lama supaya login tidak putus.
        const { verifyLogin, stripPasswordFields, stripSessionPasswords, securityFromLogin } = await import('../lib/passwordAuth');
        const serverCheck = await verifyLogin(hp, password);
        const serverVerified = serverCheck.ok === true;
        // Untuk pop-up pengingat ganti password (true/false + alasan saja).
        const security = securityFromLogin(serverCheck);
        if (!serverVerified && !serverCheck.missingRpc) {
          set({ isLoading: false });
          return { error: serverCheck.error || 'Username atau password salah.' };
        }

        // Fase B Tahap 1: pasang kartu identitas (sesi Supabase Auth) bila server memberikannya.
        // Kartu akun lain di HP ini dibuang. Gagal pasang kartu tidak menggagalkan login.
        if (serverVerified) {
          try {
            const { applyIdentity } = await import('../lib/identitySession');
            await applyIdentity(serverCheck.identity, serverCheck.account_id || null);
          } catch (identityErr) {
            console.warn('[Auth] Kartu identitas dilewati:', identityErr);
          }
        }

        try {
          const [
            { isSupabaseConfigured, accountsDb, membershipsDb, komunitasDb, wargaDb, supabase },
            {
              cacheMemberships,
              cacheCommunitiesForMemberships,
              cacheDiriForMemberships,
              composeTenantSession,
              isApprovedActiveMembership,
              isRevokedMembership,
              loadAccountIdentityToCache,
              resolveTenantSessionFromCache,
              tandaiIdentitasSegar,
            },
          ] = await Promise.all([
            import('../lib/supabase'),
            import('../lib/accountMembership'),
          ]);

          if (isSupabaseConfigured()) {
            const { account, memberships } = await loadAccountIdentityToCache(hp, {
              accountsDb, membershipsDb, accountId: serverVerified ? serverCheck.account_id : null,
            });
            // Password benar tetapi akunnya tidak terbaca: kartu identitas gagal terpasang di HP ini.
            if (!account && serverVerified && serverCheck.account_id) {
              const { identityAccountId } = await import('../lib/identitySession');
              if (!(await identityAccountId())) {
                set({ isLoading: false });
                return { error: 'Password benar, tetapi sambungan aman ke server belum berhasil. Periksa sinyal, lalu coba masuk lagi.' };
              }
            }

            if (account) {
              if (!serverVerified) {
                const storedPass = account.password ?? '';
                if (storedPass !== password) {
                  set({ isLoading: false });
                  return { error: 'Password salah' };
                }
              }

              let loginMemberships = memberships;

              let activeMembership = loginMemberships.find(isApprovedActiveMembership);
              if (!activeMembership) {
                // Akses yang ditolak/dinonaktifkan admin tidak diaktifkan lagi oleh login.
                const aksesDicabut = tenantId => loginMemberships.some(item =>
                  item.tenant_id === tenantId && isRevokedMembership(item)
                );
                const { data: accountWargaList, error: accountWargaError } = await supabase
                  .from('warga')
                  .select('*')
                  .eq('account_id', account.id);

                if (accountWargaError) throw accountWargaError;

                let approvedWarga = (accountWargaList || []).find(warga =>
                  !aksesDicabut(warga.tenant_id) &&
                  warga.aktif !== false &&
                  warga.status !== 'pending_join' &&
                  warga.status !== 'pending' &&
                  warga.status !== 'rejected' &&
                  warga.status !== 'ditolak'
                );

                if (!approvedWarga && account.username) {
                  const { data: usernameWargaList, error: usernameWargaError } = await supabase
                    .from('warga')
                    .select('*')
                    .eq('hp', account.username);

                  if (usernameWargaError) throw usernameWargaError;
                  approvedWarga = (usernameWargaList || []).find(warga =>
                    !aksesDicabut(warga.tenant_id) &&
                    warga.aktif !== false &&
                    warga.status !== 'pending_join' &&
                    warga.status !== 'pending' &&
                    warga.status !== 'rejected' &&
                    warga.status !== 'ditolak'
                  );
                }

                if (approvedWarga?.tenant_id) {
                  const now = new Date().toISOString();
                  const existingMembership = loginMemberships.find(item => item.tenant_id === approvedWarga.tenant_id);
                  const repairedMembership = {
                    ...(existingMembership || {}),
                    id: existingMembership?.id || `mem_${uid()}`,
                    account_id: account.id,
                    tenant_id: approvedWarga.tenant_id,
                    warga_id: existingMembership?.warga_id || approvedWarga.id,
                    roles: existingMembership?.roles || approvedWarga.roles || [approvedWarga.role || 'warga'],
                    status: 'approved',
                    aktif: true,
                    joined_at: existingMembership?.joined_at || approvedWarga.created_at || now,
                    created_at: existingMembership?.created_at || approvedWarga.created_at || now,
                    updated_at: now,
                  };

                  try {
                    const syncedMembership = await membershipsDb.upsert(repairedMembership);
                    activeMembership = syncedMembership || repairedMembership;
                  } catch (repairErr) {
                    console.warn('[Auth] Membership repair sync skipped:', repairErr);
                    activeMembership = repairedMembership;
                  }

                  cacheMemberships([activeMembership]);
                  loginMemberships = [
                    ...loginMemberships.filter(item => !(item.account_id === account.id && item.tenant_id === activeMembership.tenant_id)),
                    activeMembership,
                  ];
                }
              }

              await Promise.all([
                cacheCommunitiesForMemberships(loginMemberships, { komunitasDb }),
                cacheDiriForMemberships(loginMemberships, { wargaDb }),
              ]);

              let sessionData = resolveTenantSessionFromCache({
                accountId: account.id,
                tenantId: activeMembership?.tenant_id,
              });

              if (!sessionData && activeMembership?.tenant_id) {
                const isApprovedWarga = (warga) => (
                  !!warga &&
                  warga.aktif !== false &&
                  warga.status !== 'pending_join' &&
                  warga.status !== 'pending' &&
                  warga.status !== 'rejected' &&
                  warga.status !== 'ditolak'
                );

                const tenantId = activeMembership.tenant_id;
                let repairedWarga = null;

                const { data: tenantAccountWarga, error: tenantAccountWargaError } = await supabase
                  .from('warga')
                  .select('*')
                  .eq('tenant_id', tenantId)
                  .eq('account_id', account.id);

                if (tenantAccountWargaError) throw tenantAccountWargaError;
                repairedWarga = (tenantAccountWarga || []).find(isApprovedWarga) || null;

                if (!repairedWarga && account.username) {
                  const { data: tenantUsernameWarga, error: tenantUsernameWargaError } = await supabase
                    .from('warga')
                    .select('*')
                    .eq('tenant_id', tenantId)
                    .eq('hp', account.username);

                  if (tenantUsernameWargaError) throw tenantUsernameWargaError;
                  repairedWarga = (tenantUsernameWarga || []).find(isApprovedWarga) || null;
                }

                if (repairedWarga?.id) {
                  const repairedMembership = {
                    ...activeMembership,
                    warga_id: repairedWarga.id,
                    roles: activeMembership.roles || repairedWarga.roles || [repairedWarga.role || 'warga'],
                    status: 'approved',
                    aktif: true,
                    updated_at: new Date().toISOString(),
                  };

                  try {
                    const syncedMembership = await membershipsDb.upsert(repairedMembership);
                    activeMembership = syncedMembership || repairedMembership;
                  } catch (repairErr) {
                    console.warn('[Auth] Active membership warga repair sync skipped:', repairErr);
                    activeMembership = repairedMembership;
                  }

                  cacheMemberships([activeMembership]);
                  loginMemberships = [
                    ...loginMemberships.filter(item => !(item.account_id === account.id && item.tenant_id === tenantId)),
                    activeMembership,
                  ];

                  await cacheDiriForMemberships([activeMembership], { wargaDb });
                  sessionData = resolveTenantSessionFromCache({
                    accountId: account.id,
                    tenantId,
                  }) || composeTenantSession({
                    account,
                    membership: activeMembership,
                    warga: repairedWarga,
                  });
                }
              }

              if (!sessionData) {
                set({ isLoading: false });
                if (!activeMembership && loginMemberships.some(isRevokedMembership)) {
                  const { PESAN_AKSES_DICABUT } = await import('../lib/cekAksesSesi');
                  return { error: PESAN_AKSES_DICABUT };
                }
                return { error: 'Akun belum memiliki komunitas aktif.' };
              }

              sessionData = { ...stripSessionPasswords(sessionData), ...(security ? { security } : {}) };
              ls.s('session', sessionData);
              set({ ...sessionData, isLoading: false });

              tandaiIdentitasSegar(account.id);
              // Satu komunitas: datanya langsung dimuat selagi Hub tampil. Lebih dari satu:
              // tunggu sampai dipilih, supaya komunitas yang tidak dibuka tidak ikut diunduh.
              const muat = loginMemberships.filter(isApprovedActiveMembership).length <= 1;
              import('./appStore').then(({ default: useAppStore }) => {
                useAppStore.getState().setActiveCommunityId(sessionData.tenant_id, { muat });
              });

              return { success: true };
            }
          }
        } catch (accountLoginErr) {
          console.warn('[Auth] Account-first login skipped, trying legacy fallback:', accountLoginErr);
        }

        console.warn('[Auth] Using legacy warga login fallback. Account path did not complete this login.');

        // Cari di semua tenant yang terdaftar
        let user = null;
        let foundTenantId = null;
        let passwordAlreadyMatched = false;
      
      const rawComms = localStorage.getItem('dw_communities');
      const communities = rawComms ? JSON.parse(rawComms) : [];

      // Loop semua tenant untuk mencari user dengan username tersebut
      for (const comm of communities) {
        const rawWarga = localStorage.getItem(`dw_${comm.id}_warga`);
        if (rawWarga) {
          const tenantWargaList = JSON.parse(rawWarga);
          const found = tenantWargaList.find(w => w.hp === hp && w.aktif !== false);
          if (found) {
            if (comm.status === 'suspended') {
              set({ isLoading: false });
              return { error: 'Komunitas Anda sedang dibekukan oleh sistem.' };
            }
            user = found;
            foundTenantId = comm.id;
            break;
          }
        }
      }

      if (!user) {
        // Coba cari di Supabase jika tidak ketemu di lokal (cross-device login)
        try {
          const { isSupabaseConfigured, supabase } = await import('../lib/supabase');
          console.log('[Auth] Supabase configured?', isSupabaseConfigured());
          if (isSupabaseConfigured()) {
            console.log('[Auth] Searching in Supabase for username:', hp);
            // FIX: Gunakan .neq('aktif', false) bukan .eq('aktif', true)
            // karena di Postgres, NULL != TRUE sehingga user dengan aktif=null tidak akan ditemukan
            const { data: dbUsers, error: dbErr } = await supabase
              .from('warga')
              .select('*')
              .eq('hp', hp)
              .neq('aktif', false);

            console.log('[Auth] Supabase query result:', {
              count: dbUsers?.length || 0,
              firstUser: dbUsers?.[0] ? { id: dbUsers[0].id, nama: dbUsers[0].nama, tenant_id: dbUsers[0].tenant_id } : null,
              error: dbErr?.message,
            });

            if (dbErr) {
              console.error('[Auth] Supabase warga query error:', dbErr.message);
            }
              
            if (dbUsers?.length) {
              const sortedUsers = [...dbUsers].sort((a, b) => {
                const aApproved = a.status === 'approved' ? 0 : 1;
                const bApproved = b.status === 'approved' ? 0 : 1;
                if (aApproved !== bApproved) return aApproved - bApproved;
                return String(a.created_at || a.id || '').localeCompare(String(b.created_at || b.id || ''));
              });
              const matchedUser = sortedUsers.find(row => (row.password ?? row.pin ?? '') === password);
              user = matchedUser || sortedUsers[0];
              foundTenantId = user.tenant_id;
              passwordAlreadyMatched = !!matchedUser;
              console.log('[Auth] User found in Supabase! tenant_id:', foundTenantId);
              
              // Daftarkan komunitasnya ke local storage agar bisa diload
              const { data: commInfo, error: commErr } = await supabase
                .from('komunitas')
                .select('id, nama')
                .eq('id', foundTenantId)
                .maybeSingle();
              
              console.log('[Auth] Community lookup result:', { commInfo, error: commErr?.message });
                
              if (commInfo || foundTenantId) {
                const cId = commInfo ? commInfo.id : foundTenantId;
                const cNama = commInfo ? commInfo.nama : 'Komunitas Saya';
                const newComm = { id: cId, nama: cNama, role: user.roles?.[0] || user.role || 'warga' };
                
                // Hindari duplikasi
                const existingComms = communities.filter(c => c.id !== cId);
                const newCommsList = [...existingComms, newComm];
                localStorage.setItem('dw_communities', JSON.stringify(newCommsList));
                console.log('[Auth] dw_communities saved:', JSON.stringify(newCommsList));
                
                // FIX BUG 2: Cache warga entry ke localStorage agar HubPage bisa mendeteksi keanggotaan
                // tanpa harus menunggu Supabase async load
                try {
                  const wargaKey = `dw_${cId}_warga`;
                  const existingRaw = localStorage.getItem(wargaKey);
                  const existingList = existingRaw ? JSON.parse(existingRaw) : [];
                  if (!existingList.find(w => w.hp === user.hp)) {
                    existingList.push({ ...stripPasswordFields(user), tenant_id: cId, aktif: true });
                    localStorage.setItem(wargaKey, JSON.stringify(existingList));
                  }
                  console.log('[Auth] Warga cached to', wargaKey, '- total entries:', existingList.length);
                } catch (cacheErr) {
                  console.warn('[Auth] Failed to cache warga to localStorage:', cacheErr);
                }
              } else {
                console.warn('[Auth] Community not found and no tenant_id found');
              }
            } else {
              console.log('[Auth] No user found in Supabase with username:', hp);
            }
          }
        } catch (err) {
          console.error('[Auth] Supabase lookup error:', err);
        }
      }

      if (!user) {
        set({ isLoading: false });
        return { error: 'Username tidak ditemukan' };
      }

      // Password sudah dicek server (serverVerified). Perbandingan lokal hanya
      // untuk masa sebelum SQL install dijalankan.
      const storedPass = user.password ?? user.pin ?? '';
      const match = serverVerified || passwordAlreadyMatched || storedPass === password;
      if (!match) {
        set({ isLoading: false });
        return { error: 'Password salah' };
      }

      const roles = user.roles || [user.role || 'warga'];
      const sessionData = {
        user: stripPasswordFields({ ...user }),
        tenant_id: foundTenantId || 'local',
        roles,
        isLoggedIn: true,
        ...(security ? { security } : {}),
      };

      ls.s('session', sessionData);
      set({ ...sessionData, isLoading: false });

      // Best-effort enrichment when the emergency legacy path is used.
      try {
        const [
          { isSupabaseConfigured, accountsDb, membershipsDb, komunitasDb, wargaDb },
          {
            cacheAccount,
            cacheCommunitiesForMemberships,
            cacheDiriForMemberships,
            enrichLegacySessionFromCache,
            loadAccountIdentityToCache,
            loadMembershipsToCache,
          },
        ] = await Promise.all([
          import('../lib/supabase'),
          import('../lib/accountMembership'),
        ]);
        if (isSupabaseConfigured()) {
          let memberships = [];
          if (user?.account_id) {
            const account = await accountsDb.getById(user.account_id);
            if (account) cacheAccount(account);
            memberships = await loadMembershipsToCache(user.account_id, { membershipsDb });
          } else {
            const identity = await loadAccountIdentityToCache(hp, { accountsDb, membershipsDb });
            memberships = identity.memberships || [];
          }
          await cacheCommunitiesForMemberships(memberships, { komunitasDb });
          await cacheDiriForMemberships(memberships, { wargaDb });
          const enrichedSession = stripSessionPasswords(enrichLegacySessionFromCache(ls.g('session', sessionData)));
          ls.s('session', enrichedSession);
          set({
            account: enrichedSession.account,
            user: enrichedSession.user,
            membership_id: enrichedSession.membership_id,
            roles: enrichedSession.roles,
          });
        }
      } catch (identityCacheErr) {
        console.warn('[Auth] Account/membership cache skipped:', identityCacheErr);
      }
      
      // Auto-switch context ke tenant user tersebut
      import('./appStore').then(({ default: useAppStore }) => {
        useAppStore.getState().setActiveCommunityId(foundTenantId);
      });

      return { success: true };
    } catch (e) {
      set({ isLoading: false });
      return { error: 'Terjadi kesalahan: ' + e.message };
    }
  },

  // ── Logout ────────────────────────────────────────────────────
  logout: () => {
    ls.r('session');
    buangKas();
    set({ user: null, tenant_id: null, roles: [], isLoggedIn: false, security: null });
    // Buang kartu identitas di HP ini (Fase B Tahap 1).
    import('../lib/identitySession')
      .then(({ clearIdentity }) => clearIdentity())
      .catch(() => {});
  },

  // ── Check session dari localStorage ──────────────────────────
  checkSession: () => {
    try {
      import('../lib/accountMembership').then(({ backfillLocalIdentityFromWarga }) => {
        backfillLocalIdentityFromWarga();
      });
    } catch (err) {
      console.warn('[Auth] Local identity backfill skipped:', err);
    }

    const session = ls.g('session', null);

    // Kartu identitas harus milik akun sesi ini; kartu akun lain / tanpa sesi dibuang.
    const sessionAccountId = session?.isLoggedIn
      ? (session.account?.id || session.user?.account_id || null)
      : null;
    import('../lib/identitySession')
      .then(({ reconcileIdentity }) => reconcileIdentity(sessionAccountId))
      .catch(() => {});

    if (session?.isLoggedIn) {
      set(session);
      // Dibuka di halaman pilih komunitas dan komunitasnya lebih dari satu: tunggu sampai dipilih, sama seperti
      // sesudah login. Halaman lain (termasuk tautan langsung) tetap memuat seperti biasa.
      const diPilihan = /^\/(login|hub)\/?$/.test(globalThis.location?.pathname || '');
      const muat = !diPilihan || membershipCache.findByAccount(sessionAccountId).filter(isApprovedActiveMembership).length <= 1;
      if (session.tenant_id && session.tenant_id !== 'default' && session.tenant_id !== 'local') {
        import('./appStore').then(({ default: useAppStore }) => {
          useAppStore.getState().setActiveCommunityId(session.tenant_id, { muat });
        });
      }
      get().cekAksesServer();
    }
  },

  // ── Cek peran & akses ke server (saat dibuka / kembali ke aplikasi) ──
  // Tidak menunda tampilan, dan tidak pernah mengeluarkan orang karena offline atau error.
  pesanKeluar: '',
  cekAksesServer: async () => {
    const awal = get();
    const accountId = awal.account?.id || awal.user?.account_id;
    const tenantId = awal.tenant_id;
    if (!awal.isLoggedIn || !accountId || !tenantId || tenantId === 'default' || tenantId === 'local') return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    if (Date.now() - cekAksesTerakhir < JEDA_CEK_AKSES_MS) return;
    cekAksesTerakhir = Date.now();
    try {
      const [{ isSupabaseConfigured, membershipsDb }, { cacheMemberships }, { putuskanAksesSesi, PESAN_AKSES_DICABUT }] = await Promise.all([
        import('../lib/supabase'),
        import('../lib/accountMembership'),
        import('../lib/cekAksesSesi'),
      ]);
      if (!isSupabaseConfigured()) return;
      const memberships = await membershipsDb.getByAccount(accountId);

      // Selama menunggu jawaban, akun atau komunitas bisa sudah berganti.
      const kini = get();
      if (!kini.isLoggedIn || kini.tenant_id !== tenantId || (kini.account?.id || kini.user?.account_id) !== accountId) return;
      cacheMemberships(memberships || []);
      const hasil = putuskanAksesSesi(kini, memberships);
      if (hasil.aksi === 'keluar') {
        get().logout();
        set({ pesanKeluar: PESAN_AKSES_DICABUT });
      } else if (hasil.aksi === 'peran') {
        const user = { ...kini.user, roles: hasil.roles, role: hasil.roles[0] };
        const session = ls.g('session', null);
        if (session?.isLoggedIn) ls.s('session', { ...session, roles: hasil.roles, user: { ...session.user, roles: hasil.roles, role: hasil.roles[0] } });
        set({ roles: hasil.roles, user });
      }
    } catch (err) {
      cekAksesTerakhir = 0; // boleh dicoba lagi saat aplikasi dibuka berikutnya
      console.warn('[Auth] Cek akses ke server dilewati:', err?.message || err);
    }
  },

  // ── Update user data (misal setelah ganti password atau profil) ──────────
  updateUser: (data) => {
    const current = get();
    const updatedUser = { ...current.user, ...data };
    delete updatedUser.password;
    delete updatedUser.pin;
    const sessionData = {
      user: updatedUser,
      tenant_id: current.tenant_id,
      roles: current.roles,
      isLoggedIn: true,
      ...(current.security ? { security: current.security } : {}),
    };

    ls.s('session', sessionData);
    set({ user: updatedUser });
  },

  // ── Setelah berhasil ganti password: matikan pengingat untuk sesi ini ──
  markPasswordChanged: () => {
    const security = { perlu_ganti_password: false, alasan: null, dicek_pada: new Date().toISOString() };
    const session = ls.g('session', null);
    if (session?.isLoggedIn) ls.s('session', { ...session, security });
    set({ security });
  },
}));

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') useAuthStore.getState().cekAksesServer();
  });
  window.addEventListener('online', () => useAuthStore.getState().cekAksesServer());
  // Tidak boleh membaca dan tidak punya kartu. Warga biasa diminta password oleh IdentityGate;
  // akun demo dan sesi lama tanpa akun tidak melewati layar itu, jadi diminta masuk lagi.
  window.addEventListener(EVENT_BACA_DITOLAK, async () => {
    const { isLoggedIn, account, user, logout } = useAuthStore.getState();
    const username = String(user?.username || user?.hp || '').trim().toLowerCase();
    if (!isLoggedIn || (user?.account_id && user?.username && username !== 'demo')) return;
    const { identityAccountId } = await import('../lib/identitySession');
    if (await identityAccountId()) return;
    if ((useAuthStore.getState().account || null) !== (account || null) || !useAuthStore.getState().isLoggedIn) return;
    logout();
    useAuthStore.setState({ pesanKeluar: 'Demi keamanan data, silakan masuk lagi.' });
  });
}

export default useAuthStore;
