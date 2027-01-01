const readJson = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const writeJson = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Cache writes are best-effort only.
  }
};

export const normalizeUsername = (value) => (value || '').toString().trim();

export const hasUsernameChanged = (previousUsername, nextUsername) => (
  normalizeUsername(previousUsername) !== normalizeUsername(nextUsername)
);

export const shouldValidateUsernameForWargaSave = ({ wargaId, previousUsername, nextUsername }) => {
  const cleanUsername = normalizeUsername(nextUsername);
  if (!cleanUsername) return false;
  return !wargaId || hasUsernameChanged(previousUsername, cleanUsername);
};

export const accountCache = {
  getAll() {
    return readJson('dw_accounts', []);
  },

  setAll(accounts = []) {
    writeJson('dw_accounts', accounts);
  },

  findByUsername(username) {
    const cleanUsername = normalizeUsername(username);
    if (!cleanUsername) return null;
    return accountCache.getAll().find(account => account.username === cleanUsername) || null;
  },

  findById(id) {
    if (!id) return null;
    return accountCache.getAll().find(account => account.id === id) || null;
  },
};

export const membershipCache = {
  getAll() {
    return readJson('dw_memberships', []);
  },

  setAll(memberships = []) {
    writeJson('dw_memberships', memberships);
  },

  findByAccount(accountId) {
    if (!accountId) return [];
    return membershipCache.getAll().filter(membership => membership.account_id === accountId);
  },

  findByAccountAndTenant(accountId, tenantId) {
    if (!accountId || !tenantId) return null;
    return membershipCache.getAll().find(membership =>
      membership.account_id === accountId && membership.tenant_id === tenantId
    ) || null;
  },
};

export const getTenantWargaList = (tenantId) => {
  if (!tenantId) return [];
  return readJson(`dw_${tenantId}_warga`, []);
};

export const findWargaForMembership = (membership) => {
  if (!membership?.tenant_id || !membership?.warga_id) return null;
  return getTenantWargaList(membership.tenant_id).find(warga => warga.id === membership.warga_id) || null;
};

export const isApprovedActiveMembership = (membership) => (
  !!membership &&
  membership.aktif !== false &&
  membership.status !== 'pending_join' &&
  membership.status !== 'pending' &&
  membership.status !== 'rejected' &&
  membership.status !== 'ditolak'
);

// Akses yang sengaja ditolak atau dinonaktifkan admin. Tidak boleh aktif lagi dengan
// sendirinya. Pendaftaran yang masih menunggu (pending) bukan pencabutan.
export const isRevokedMembership = (membership) => {
  if (!membership) return false;
  if (['rejected', 'ditolak'].includes(membership.status)) return true;
  return membership.aktif === false && !['pending', 'pending_join'].includes(membership.status);
};

// Password tidak pernah ikut disimpan di cache/sesi HP (Fase A keamanan password).
const withoutPassword = (obj) => {
  if (!obj || typeof obj !== 'object') return obj;
  if (!('password' in obj) && !('pin' in obj)) return obj;
  const next = { ...obj };
  delete next.password;
  delete next.pin;
  return next;
};

export const composeTenantSessionUser = ({ account, membership, warga }) => {
  if (!account || !membership) return null;

  const roles = membership.roles || warga?.roles || [warga?.role || 'warga'];
  return {
    ...withoutPassword(account),
    ...(withoutPassword(warga) || {}),
    account_id: account.id,
    membership_id: membership.id,
    tenant_id: membership.tenant_id,
    roles,
  };
};

export const composeTenantSession = ({ account, membership, warga }) => {
  const user = composeTenantSessionUser({ account, membership, warga });
  if (!user || !membership) return null;

  return {
    account: withoutPassword(account),
    user,
    tenant_id: membership.tenant_id,
    membership_id: membership.id,
    roles: user.roles || ['warga'],
    isLoggedIn: true,
  };
};

export const resolveTenantSessionFromCache = ({ accountId, username, tenantId }) => {
  const account = accountId ? accountCache.findById(accountId) : accountCache.findByUsername(username);
  if (!account || !tenantId) return null;

  const membership = membershipCache.findByAccountAndTenant(account.id, tenantId);
  if (!isApprovedActiveMembership(membership)) return null;

  const warga = findWargaForMembership(membership);
  if (!warga) return null;
  return composeTenantSession({ account, membership, warga });
};

export const persistTenantSession = (session) => {
  if (!session) return null;
  writeJson('dw_session', session);
  return session;
};

export const enrichLegacySessionFromCache = (session) => {
  const username = session?.user?.hp || session?.account?.username;
  const tenantId = session?.tenant_id;
  const account = session?.account || accountCache.findByUsername(username);
  if (!session || !account || !tenantId) return session;

  const membership = membershipCache.findByAccountAndTenant(account.id, tenantId);
  if (!membership) return {
    ...session,
    account,
    user: {
      ...session.user,
      account_id: account.id,
    },
  };

  return {
    ...session,
    account,
    membership_id: membership.id,
    roles: membership.roles || session.roles,
    user: {
      ...session.user,
      account_id: account.id,
      membership_id: membership.id,
      roles: membership.roles || session.user?.roles || session.roles,
    },
  };
};

export const cacheAccount = (account) => {
  if (!account?.id) return accountCache.getAll();

  const accounts = accountCache.getAll();
  const next = [
    ...accounts.filter(item => item.id !== account.id && item.username !== account.username),
    withoutPassword(account),
  ];
  accountCache.setAll(next);
  return next;
};

export const updateCachedAccountUsername = (accountId, username) => {
  const cleanUsername = normalizeUsername(username);
  if (!accountId || !cleanUsername) return accountCache.getAll();

  const next = accountCache.getAll().map(account =>
    account.id === accountId ? { ...account, username: cleanUsername } : account
  );
  accountCache.setAll(next);
  return next;
};

export const mirrorUsernameToCachedTenantWarga = (accountId, username) => {
  const cleanUsername = normalizeUsername(username);
  if (!accountId || !cleanUsername) return [];

  const touchedTenantIds = [];
  const communities = readJson('dw_communities', []);
  communities.forEach(community => {
    const tenantId = community?.id;
    if (!tenantId) return;

    const key = `dw_${tenantId}_warga`;
    const wargaList = readJson(key, []);
    let touched = false;
    const nextWargaList = wargaList.map(warga => {
      if (warga.account_id !== accountId) return warga;
      touched = true;
      return { ...warga, hp: cleanUsername };
    });

    if (touched) {
      writeJson(key, nextWargaList);
      touchedTenantIds.push(tenantId);
    }
  });

  return touchedTenantIds;
};

export const cacheMemberships = (memberships = []) => {
  const validMemberships = memberships.filter(membership => membership?.id);
  if (!validMemberships.length) return membershipCache.getAll();

  const incomingIds = new Set(validMemberships.map(membership => membership.id));
  const existing = membershipCache.getAll().filter(membership => !incomingIds.has(membership.id));
  const next = [...existing, ...validMemberships];
  membershipCache.setAll(next);
  return next;
};

export const updateCachedMembershipByAccountTenant = (accountId, tenantId, updates = {}) => {
  if (!accountId || !tenantId) return membershipCache.getAll();

  const next = membershipCache.getAll().map(membership =>
    membership.account_id === accountId && membership.tenant_id === tenantId
      ? { ...membership, ...updates, updated_at: new Date().toISOString() }
      : membership
  );
  membershipCache.setAll(next);
  return next;
};

export const loadAccountIdentityToCache = async (username, { accountsDb, membershipsDb, accountId = null } = {}) => {
  if (!accountsDb || !membershipsDb) {
    throw new Error('accountsDb and membershipsDb are required');
  }

  // accountId sudah dipastikan server saat login: daftar komunitasnya diminta bersamaan, tidak menunggu akun terbaca.
  const lebihDulu = accountId ? membershipsDb.getByAccount(accountId).catch(() => null) : null;
  const account = await accountsDb.getByUsername(username);
  if (!account) return { account: null, memberships: [] };

  const memberships = (account.id === accountId && await lebihDulu) || await membershipsDb.getByAccount(account.id);
  cacheAccount(account);
  cacheMemberships(memberships);

  return { account, memberships };
};

export const loadMembershipsToCache = async (accountId, { membershipsDb } = {}) => {
  if (!membershipsDb) {
    throw new Error('membershipsDb is required');
  }

  const memberships = await membershipsDb.getByAccount(accountId);
  cacheMemberships(memberships);
  return memberships;
};

const loadSettingsNames = async (tenantIds) => {
  try {
    const { isSupabaseConfigured, supabase } = await import('./supabase');
    if (!tenantIds.length || !isSupabaseConfigured()) return new Map();
    const { data } = await supabase.from('settings').select('tenant_id, nama_komunitas').in('tenant_id', tenantIds);
    return new Map((data || []).map(row => [row.tenant_id, row.nama_komunitas || '']));
  } catch {
    return new Map();
  }
};

// Hasil login (daftar komunitas + data diri) dipakai ulang di Hub, tidak diunduh dua kali.
const IDENTITAS_SEGAR_MS = 60 * 1000;
let identitasSegar = { akun: null, pada: 0 };
export const tandaiIdentitasSegar = (accountId) => { identitasSegar = { akun: accountId || null, pada: Date.now() }; };
export const identitasMasihSegar = (accountId) => (
  !!accountId && identitasSegar.akun === accountId && Date.now() - identitasSegar.pada < IDENTITAS_SEGAR_MS
);

export const cacheCommunitiesForMemberships = async (memberships = [], { komunitasDb } = {}) => {
  if (!komunitasDb) {
    throw new Error('komunitasDb is required');
  }

  const activeMemberships = memberships.filter(isApprovedActiveMembership);
  if (!activeMemberships.length) return readJson('dw_communities', []);

  const existingCommunities = readJson('dw_communities', []);
  const existingById = new Map(existingCommunities.map(community => [community.id, community]));
  const nextById = new Map(existingById);

  // Satu permintaan untuk semua komunitas (dulu dua permintaan per komunitas, berurutan).
  const tenantIds = [...new Set(activeMemberships.map(membership => membership.tenant_id).filter(Boolean))];
  const belumDikenal = tenantIds.filter(id => !existingById.has(id));
  const [serverCommunities, settingsNames] = await Promise.all([
    belumDikenal.length ? komunitasDb.getByIds(belumDikenal).catch(() => []) : [],
    loadSettingsNames(tenantIds),
  ]);
  const serverById = new Map((serverCommunities || []).map(community => [community.id, community]));

  for (const membership of activeMemberships) {
    const tenantId = membership.tenant_id;
    if (!tenantId) continue;

    const community = existingById.get(tenantId) || serverById.get(tenantId) || null;
    const settingsName = settingsNames.get(tenantId) || '';

    const existingName = existingById.get(tenantId)?.nama || '';
    const communityName = community?.nama || '';
    const resolvedName = settingsName || (
      communityName && communityName.toLowerCase() !== tenantId.toLowerCase()
        ? communityName
        : ''
    ) || (
      existingName && existingName.toLowerCase() !== tenantId.toLowerCase()
        ? existingName
        : ''
    ) || 'Komunitas Saya';

    nextById.set(tenantId, {
      ...(community || {}),
      id: tenantId,
      nama: resolvedName,
      role: membership.roles?.[0] || 'warga',
    });
  }

  const nextCommunities = Array.from(nextById.values());
  writeJson('dw_communities', nextCommunities);
  return nextCommunities;
};

// Hanya baris warga milik akun ini di tiap komunitasnya, bukan daftar warga lengkap.
// Daftar lengkap dimuat (dan disimpan) saat komunitasnya dibuka, lihat setActiveCommunityId.
export const cacheDiriForMemberships = async (memberships = [], { wargaDb } = {}) => {
  if (!wargaDb) {
    throw new Error('wargaDb is required');
  }

  const milikSaya = memberships.filter(m => isApprovedActiveMembership(m) && m.tenant_id && m.warga_id);
  if (!milikSaya.length) return;
  let rows;
  try {
    rows = await wargaDb.getByIds([...new Set(milikSaya.map(m => m.warga_id))]);
  } catch {
    return; // gagal membaca: salinan di HP dibiarkan
  }
  if (!rows?.length) return; // tidak satu pun terbaca: belum boleh membaca, bukan dihapus

  milikSaya.forEach(({ tenant_id: tenantId, warga_id: wargaId }) => {
    const saya = withoutPassword((rows || []).find(row => row.id === wargaId && row.tenant_id === tenantId));
    const lama = getTenantWargaList(tenantId);
    const ada = lama.some(row => row?.id === wargaId);
    if (!saya && !ada) return;
    const baru = saya
      ? (ada ? lama.map(row => (row?.id === wargaId ? saya : row)) : [...lama, saya])
      : lama.filter(row => row?.id !== wargaId); // sudah tidak ada di server
    writeJson(`dw_${tenantId}_warga`, baru);
  });
};

export const backfillLocalIdentityFromWarga = () => {
  const communities = readJson('dw_communities', []);
  const accountsByUsername = new Map(accountCache.getAll().map(account => [account.username, account]));
  const membershipsByAccountTenant = new Map(
    membershipCache.getAll().map(membership => [`${membership.account_id}:${membership.tenant_id}`, membership])
  );
  const touchedTenantIds = [];

  communities.forEach(community => {
    const tenantId = community?.id;
    if (!tenantId) return;

    const key = `dw_${tenantId}_warga`;
    const wargaList = readJson(key, []);
    let tenantTouched = false;

    const nextWargaList = wargaList.map(warga => {
      const username = normalizeUsername(warga?.hp);
      if (!username) return warga;

      let account = warga.account_id
        ? Array.from(accountsByUsername.values()).find(item => item.id === warga.account_id)
        : accountsByUsername.get(username);

      if (!account) {
        account = {
          id: `acc_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
          username,
          nama: warga.nama || '',
          no_hp: warga.hp2 || username,
          created_at: warga.created_at || new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        accountsByUsername.set(username, account);
      }

      const membershipKey = `${account.id}:${tenantId}`;
      if (!membershipsByAccountTenant.has(membershipKey)) {
        membershipsByAccountTenant.set(membershipKey, {
          id: `mem_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
          account_id: account.id,
          tenant_id: tenantId,
          warga_id: warga.id,
          roles: warga.roles || [warga.role || 'warga'],
          status: warga.status || 'approved',
          aktif: warga.aktif !== false,
          joined_at: warga.created_at || new Date().toISOString(),
          created_at: warga.created_at || new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
      }

      if (warga.account_id === account.id) return warga;
      tenantTouched = true;
      return { ...warga, account_id: account.id };
    });

    if (tenantTouched) {
      writeJson(key, nextWargaList);
      touchedTenantIds.push(tenantId);
    }
  });

  const accounts = Array.from(accountsByUsername.values());
  const memberships = Array.from(membershipsByAccountTenant.values());
  accountCache.setAll(accounts);
  membershipCache.setAll(memberships);

  return {
    accounts,
    memberships,
    touchedTenantIds,
  };
};
