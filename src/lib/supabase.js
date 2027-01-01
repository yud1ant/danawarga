import { createClient } from '@supabase/supabase-js';
import { fetchDenganPenolakan } from './penolakanServer';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  global: { fetch: fetchDenganPenolakan },
});

// Helper: check if we have a real Supabase connection
export const isSupabaseConfigured = () => !!supabaseUrl && !!supabaseAnonKey;

// ── Helper Functions ──────────────────────────────────────────────

// Generic CRUD helpers
export const db = {
  // SELECT all with optional filters
  async select(table, { tenant_id, orderBy, limit, filters } = {}) {
    let query = supabase.from(table).select('*');
    if (tenant_id) query = query.eq('tenant_id', tenant_id);
    if (filters) filters.forEach(([col, op, val]) => query = query.filter(col, op, val));
    if (orderBy) query = query.order(orderBy.column, { ascending: orderBy.ascending ?? false });
    if (limit) query = query.limit(limit);
    const { data, error } = await query;
    if (error) throw error;
    return data;
  },

  async selectAll(table, { tenant_id, orderBy, filters, pageSize = 1000 } = {}) {
    const rows = [];
    const safePageSize = Math.min(1000, Math.max(1, Number(pageSize) || 1000));
    let from = 0;

    while (true) {
      let query = supabase.from(table).select('*');
      if (tenant_id) query = query.eq('tenant_id', tenant_id);
      if (filters) filters.forEach(([col, op, val]) => query = query.filter(col, op, val));
      if (orderBy) {
        const ascending = orderBy.ascending ?? false;
        query = query.order(orderBy.column, { ascending });
        if (orderBy.column !== 'id') query = query.order('id', { ascending });
      }
      query = query.range(from, from + safePageSize - 1);

      const { data, error } = await query;
      if (error) throw error;
      rows.push(...(data || []));
      if (!data || data.length < safePageSize) break;
      from += safePageSize;
    }

    return rows;
  },

  // SELECT single by id
  async selectById(table, id) {
    const { data, error } = await supabase.from(table).select('*').eq('id', id).single();
    if (error) throw error;
    return data;
  },

  // INSERT
  async insert(table, row) {
    const { data, error } = await supabase.from(table).insert(row).select().single();
    if (error) throw error;
    return data;
  },

  // INSERT multiple
  async insertMany(table, rows) {
    const { data, error } = await supabase.from(table).insert(rows).select();
    if (error) throw error;
    return data;
  },

  // UPDATE by id
  async update(table, id, updates) {
    const { data, error } = await supabase.from(table).update(updates).eq('id', id).select().single();
    if (error) throw error;
    return data;
  },

  // DELETE by id
  async delete(table, id) {
    const { error } = await supabase.from(table).delete().eq('id', id);
    if (error) throw error;
  },

  // UPSERT (insert or update)
  async upsert(table, row, onConflict = 'id') {
    const { data, error } = await supabase.from(table).upsert(row, { onConflict }).select().single();
    if (error) throw error;
    return data;
  },

  // COUNT
  async count(table, { tenant_id } = {}) {
    let query = supabase.from(table).select('*', { count: 'exact', head: true });
    if (tenant_id) query = query.eq('tenant_id', tenant_id);
    const { count, error } = await query;
    if (error) throw error;
    return count;
  }
};

// ── Specific Table Helpers ────────────────────────────────────────

export const komunitasDb = {
  async getAll() { return db.select('komunitas', { orderBy: { column: 'created_at' } }); },
  async getById(id) { return db.selectById('komunitas', id); },
  async getByIds(ids) { return ids?.length ? db.select('komunitas', { filters: [['id', 'in', `(${ids.map(id => `"${id}"`).join(',')})`]] }) : []; },
  async create(data) { return db.insert('komunitas', data); },
  async update(id, data) { return db.update('komunitas', id, data); },
  async delete(id) { return db.delete('komunitas', id); },
};

export const wargaDb = {
  async getByTenant(tenant_id) { return db.select('warga', { tenant_id, orderBy: { column: 'nama' } }); },
  async getById(id) { return db.selectById('warga', id); },
  async getByIds(ids) { return ids?.length ? db.select('warga', { filters: [['id', 'in', `(${ids.map(id => `"${id}"`).join(',')})`]] }) : []; },
  async create(data) { return db.insert('warga', data); },
  async update(id, data) { return db.update('warga', id, data); },
  async delete(id) { return db.delete('warga', id); },
  async upsertMany(rows) { return db.upsert('warga', rows); },
};

export const accountsDb = {
  // Akun untuk warga baru (SQL 74): 'ok' atau 'dipakai' (username milik orang lain).
  async tambahUntukWarga(akun, tenantId) {
    const { data, error } = await supabase.rpc('dw_tambah_akun_warga', { p_tenant: tenantId, p_akun: akun });
    if (error) throw error;
    return data;
  },

  async getByUsername(username) {
    const cleanUsername = (username || '').toString().trim();
    if (!cleanUsername) return null;

    const { data, error } = await supabase
      .from('accounts')
      .select('*')
      .eq('username', cleanUsername)
      .maybeSingle();

    if (error) throw error;
    return data || null;
  },

  async getById(id) {
    if (!id) return null;
    return db.selectById('accounts', id);
  },

  async updatePassword(id, password) {
    if (!id) return null;
    return db.update('accounts', id, { password });
  },

  async updateUsername(id, username) {
    const cleanUsername = (username || '').toString().trim();
    if (!id || !cleanUsername) return null;
    return db.update('accounts', id, { username: cleanUsername });
  },
};

export const membershipsDb = {
  async upsert(data) {
    return db.upsert('memberships', data, 'account_id,tenant_id');
  },

  async getByAccount(account_id) {
    if (!account_id) return [];
    return db.select('memberships', {
      filters: [['account_id', 'eq', account_id]],
      orderBy: { column: 'created_at', ascending: true },
    });
  },

  async getByAccountAndTenant(account_id, tenant_id) {
    if (!account_id || !tenant_id) return null;

    const { data, error } = await supabase
      .from('memberships')
      .select('*')
      .eq('account_id', account_id)
      .eq('tenant_id', tenant_id)
      .maybeSingle();

    if (error) throw error;
    return data || null;
  },

  async updateStatusByAccountTenant(account_id, tenant_id, { status, aktif }) {
    if (!account_id || !tenant_id) return null;

    const updates = {
      updated_at: new Date().toISOString(),
    };
    if (status !== undefined) updates.status = status;
    if (aktif !== undefined) updates.aktif = aktif;

    const { data, error } = await supabase
      .from('memberships')
      .update(updates)
      .eq('account_id', account_id)
      .eq('tenant_id', tenant_id)
      .select()
      .maybeSingle();

    if (error) throw error;
    return data || null;
  },

  async updateByAccountTenant(account_id, tenant_id, updates = {}) {
    if (!account_id || !tenant_id) return null;

    const nextUpdates = {
      ...updates,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from('memberships')
      .update(nextUpdates)
      .eq('account_id', account_id)
      .eq('tenant_id', tenant_id)
      .select()
      .maybeSingle();

    if (error) throw error;
    return data || null;
  },
};

export const settingsDb = {
  async getByTenant(tenant_id) {
    const data = await db.select('settings', { tenant_id });
    return data[0] || null;
  },
  async upsert(data) { return db.upsert('settings', data, 'tenant_id'); },
};

export const fundsDb = {
  async getByTenant(tenant_id) { return db.select('funds', { tenant_id, orderBy: { column: 'nama' } }); },
  async create(data) { return db.insert('funds', data); },
  async update(id, data) { return db.update('funds', id, data); },
  async delete(id) { return db.delete('funds', id); },
  async upsertMany(rows) {
    if (!Array.isArray(rows)) return db.upsert('funds', rows, 'tenant_id,id');
    const results = [];
    for (const row of rows) {
      results.push(await db.upsert('funds', row, 'tenant_id,id'));
    }
    return results;
  },
};

export const transaksiDb = {
  async getByTenant(tenant_id, { limit } = {}) {
    return db.select('transaksi', { tenant_id, orderBy: { column: 'created_at' }, limit });
  },
  async create(data) { return db.insert('transaksi', data); },
  async update(id, data) { return db.update('transaksi', id, data); },
  async delete(id) { return db.delete('transaksi', id); },
};

export const loansDb = {
  async getByTenant(tenant_id) { return db.select('loans', { tenant_id, orderBy: { column: 'created_at' } }); },
  async create(data) { return db.insert('loans', data); },
  async update(id, data) { return db.update('loans', id, data); },
  async delete(id) { return db.delete('loans', id); },
};

export const paymentsDb = {
  async getByLoan(loan_id) { return db.select('payments', { filters: [['loan_id', 'eq', loan_id]], orderBy: { column: 'created_at' } }); },
  async create(data) { return db.insert('payments', data); },
  async delete(id) { return db.delete('payments', id); },
};

export const withdrawalsDb = {
  async getByTenant(tenant_id) { return db.select('withdrawals', { tenant_id, orderBy: { column: 'created_at' } }); },
  async create(data) { return db.insert('withdrawals', data); },
  async update(id, data) { return db.update('withdrawals', id, data); },
};

export const arisanDb = {
  async getByTenant(tenant_id) { return db.select('arisan', { tenant_id, orderBy: { column: 'created_at' } }); },
  async getById(id) { return db.selectById('arisan', id); },
  async create(data) { return db.insert('arisan', data); },
  async update(id, data) { return db.update('arisan', id, data); },
  async delete(id) { return db.delete('arisan', id); },
};

export const kataWargaDb = {
  async getByTenant(tenant_id) { return db.select('kata_warga', { tenant_id, orderBy: { column: 'created_at' } }); },
  async create(data) { return db.insert('kata_warga', data); },
  async update(id, data) { return db.update('kata_warga', id, data); },
  async delete(id) { return db.delete('kata_warga', id); },
};

export const broadcastsDb = {
  async getByTenant(tenant_id) { return db.select('broadcasts', { tenant_id, orderBy: { column: 'created_at' } }); },
  async create(data) { return db.insert('broadcasts', data); },
  async delete(id) { return db.delete('broadcasts', id); },
};

export const pollingDb = {
  async getByTenant(tenant_id) { return db.select('polling', { tenant_id, orderBy: { column: 'created_at' } }); },
  async create(data) { return db.insert('polling', data); },
  async update(id, data) { return db.update('polling', id, data); },
  async delete(id) { return db.delete('polling', id); },
};

export const nomorPentingDb = {
  async getByTenant(tenant_id) { return db.select('nomor_penting', { tenant_id, orderBy: { column: 'nama' } }); },
  async create(data) { return db.insert('nomor_penting', data); },
  async update(id, data) { return db.update('nomor_penting', id, data); },
  async delete(id) { return db.delete('nomor_penting', id); },
};

export const familyGroupsDb = {
  async getByTenant(tenant_id) { return db.select('family_groups', { tenant_id, orderBy: { column: 'created_at' } }); },
  async create(data) { return db.insert('family_groups', data); },
  async update(id, data) { return db.update('family_groups', id, data); },
  async delete(id) { return db.delete('family_groups', id); },
};

export const adminNotifsDb = {
  async getByTenant(tenant_id) { return db.select('admin_notifs', { tenant_id, orderBy: { column: 'created_at' } }); },
  async create(data) { return db.insert('admin_notifs', data); },
  async markRead(id) { return db.update('admin_notifs', id, { read: true }); },
  async delete(id) { return db.delete('admin_notifs', id); },
};

export const transferReportsDb = {
  async getByTenant(tenant_id) { return db.select('transfer_reports', { tenant_id, orderBy: { column: 'created_at' } }); },
  async create(data) { return db.insert('transfer_reports', data); },
  async markRead(id) { return db.update('transfer_reports', id, { read: true }); },
};

export const platformDonationsDb = {
  async getAll() { return db.select('platform_donations', { orderBy: { column: 'created_at' } }); },
  async create(data) { return db.insert('platform_donations', data); },
};

export const superSettingsDb = {
  async get() {
    const data = await db.select('super_settings');
    return data[0] || null;
  },
  async upsert(data) { return db.upsert('super_settings', data); },
};

// ── Realtime Subscriptions ────────────────────────────────────────

export const realtime = {
  // Subscribe to changes on a table
  subscribe(table, tenant_id, callback) {
    const channel = supabase
      .channel(`${table}-changes`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table,
        filter: tenant_id ? `tenant_id=eq.${tenant_id}` : undefined,
      }, (payload) => {
        callback(payload.eventType, payload.new, payload.old);
      })
      .subscribe();

    return () => supabase.removeChannel(channel);
  },

  // Subscribe to specific row
  subscribeRow(table, id, callback) {
    const channel = supabase
      .channel(`${table}-${id}-changes`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table,
        filter: `id=eq.${id}`,
      }, (payload) => {
        callback(payload.eventType, payload.new, payload.old);
      })
      .subscribe();

    return () => supabase.removeChannel(channel);
  }
};

// ── Auth Helpers (simple PIN-based) ──────────────────────────────

export const auth = {
  // Login with HP + PIN
  async login(hp, pin) {
    const { data, error } = await supabase
      .from('warga')
      .select('*')
      .eq('hp', hp)
      .eq('pin', pin)
      .single();
    
    if (error) return { success: false, msg: 'Nomor HP atau PIN salah' };
    if (!data.aktif) return { success: false, msg: 'Akun Anda dinonaktifkan' };
    
    return { success: true, user: data };
  },

  // Register new warga
  async register(data) {
    const { data: existing } = await supabase
      .from('warga')
      .select('id')
      .eq('hp', data.hp)
      .single();
    
    if (existing) return { success: false, msg: 'Nomor HP sudah terdaftar' };
    
    const { data: newUser, error } = await supabase
      .from('warga')
      .insert(data)
      .select()
      .single();
    
    if (error) return { success: false, msg: error.message };
    return { success: true, user: newUser };
  },

  // Update PIN
  async updatePin(wargaId, newPin) {
    return db.update('warga', wargaId, { pin: newPin });
  }
};

// ── Migration Helper (localStorage → Supabase) ──────────────────

export const migrate = {
  async migrateAll(tenant_id, localData) {
    const results = {};
    
    // Migrate warga
    if (localData.warga?.length) {
      results.warga = await wargaDb.upsertMany(
        localData.warga.map(w => ({ ...w, tenant_id }))
      );
    }
    
    // Migrate settings
    if (localData.settings) {
      results.settings = await settingsDb.upsert({ ...localData.settings, tenant_id });
    }
    
    // Migrate funds
    if (localData.funds?.length) {
      results.funds = await fundsDb.upsertMany(
        localData.funds.map(f => ({ ...f, tenant_id }))
      );
    }
    
    // Migrate transaksi
    if (localData.txns?.length) {
      results.txns = await transaksiDb.getByTenant(tenant_id); // Check existing
      const existingIds = new Set(results.txns.map(t => t.id));
      const newTxns = localData.txns.filter(t => !existingIds.has(t.id));
      if (newTxns.length) {
        await db.insertMany('transaksi', newTxns.map(t => ({ ...t, tenant_id })));
      }
    }
    
    // Migrate loans
    if (localData.loans?.length) {
      results.loans = await db.insertMany('loans', localData.loans.map(l => ({ ...l, tenant_id })));
    }
    
    // Migrate kata_warga
    if (localData.kataWarga?.length) {
      results.kataWarga = await db.insertMany('kata_warga', localData.kataWarga.map(k => ({ ...k, tenant_id })));
    }
    
    return results;
  }
};
