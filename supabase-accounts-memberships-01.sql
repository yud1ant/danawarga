-- ============================================================
-- DANAWARGA - Accounts & Memberships Additive Migration
-- Safe first step for global account / multi-community identity.
--
-- Scope:
-- - Adds accounts and memberships tables.
-- - Adds account_id to warga.
-- - Adds created_by_account_id to komunitas.
-- - Does not drop or rename existing columns.
-- - Does not change business tables or existing business logic.
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- 1. ACCOUNTS (Global login identity)
-- ============================================================

CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL,
    password TEXT DEFAULT '123456',
    nama TEXT DEFAULT '',
    no_hp TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT accounts_username_unique UNIQUE (username)
);

-- ============================================================
-- 2. NON-BREAKING EXISTING TABLE EXTENSIONS
-- ============================================================

ALTER TABLE warga
    ADD COLUMN IF NOT EXISTS account_id TEXT REFERENCES accounts(id) ON DELETE SET NULL;

ALTER TABLE komunitas
    ADD COLUMN IF NOT EXISTS created_by_account_id TEXT REFERENCES accounts(id) ON DELETE SET NULL;

-- ============================================================
-- 3. MEMBERSHIPS (Account relation to community)
-- ============================================================

CREATE TABLE IF NOT EXISTS memberships (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    tenant_id TEXT NOT NULL REFERENCES komunitas(id) ON DELETE CASCADE,
    warga_id TEXT REFERENCES warga(id) ON DELETE SET NULL,
    roles TEXT[] DEFAULT '{warga}',
    status TEXT DEFAULT 'approved',
    aktif BOOLEAN DEFAULT true,
    invited_by_account_id TEXT REFERENCES accounts(id) ON DELETE SET NULL,
    invited_by_warga_id TEXT REFERENCES warga(id) ON DELETE SET NULL,
    joined_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT memberships_account_tenant_unique UNIQUE (account_id, tenant_id)
);

-- ============================================================
-- 4. INDEXES
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_accounts_username ON accounts(username);
CREATE INDEX IF NOT EXISTS idx_warga_account_id ON warga(account_id);
CREATE INDEX IF NOT EXISTS idx_komunitas_created_by_account ON komunitas(created_by_account_id);
CREATE INDEX IF NOT EXISTS idx_memberships_account ON memberships(account_id);
CREATE INDEX IF NOT EXISTS idx_memberships_tenant ON memberships(tenant_id);
CREATE INDEX IF NOT EXISTS idx_memberships_warga ON memberships(warga_id);
CREATE INDEX IF NOT EXISTS idx_memberships_status ON memberships(status);

-- ============================================================
-- 5. RLS
-- ============================================================

ALTER TABLE accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE memberships ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all for anon" ON accounts;
CREATE POLICY "Allow all for anon" ON accounts FOR ALL USING (true);

DROP POLICY IF EXISTS "Allow all for anon" ON memberships;
CREATE POLICY "Allow all for anon" ON memberships FOR ALL USING (true);

-- ============================================================
-- 6. UPDATED_AT TRIGGERS
-- ============================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

DROP TRIGGER IF EXISTS update_accounts_updated_at ON accounts;
CREATE TRIGGER update_accounts_updated_at
BEFORE UPDATE ON accounts
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_memberships_updated_at ON memberships;
CREATE TRIGGER update_memberships_updated_at
BEFORE UPDATE ON memberships
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();
