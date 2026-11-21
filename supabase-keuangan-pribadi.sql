-- ============================================================
-- DANAWARGA - Keuangan Pribadi
-- Fitur pencatatan pribadi warga, terpisah dari kas komunitas.
-- Jalankan di Supabase SQL Editor.
-- ============================================================

CREATE TABLE IF NOT EXISTS personal_finance_setups (
  id TEXT PRIMARY KEY,
  tenant_id TEXT REFERENCES komunitas(id) ON DELETE CASCADE,
  owner_key TEXT NOT NULL,
  warga_id TEXT,
  last_month TEXT NOT NULL,
  current_month TEXT NOT NULL,
  last_month_expense_estimate NUMERIC NOT NULL DEFAULT 0,
  current_month_expense_estimate NUMERIC NOT NULL DEFAULT 0,
  current_month_expense_before_app NUMERIC NOT NULL DEFAULT 0,
  last_month_income_estimate NUMERIC NOT NULL DEFAULT 0,
  current_month_income_estimate NUMERIC NOT NULL DEFAULT 0,
  note TEXT DEFAULT '',
  saved_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (tenant_id, owner_key)
);

CREATE TABLE IF NOT EXISTS personal_finance_monthly_targets (
  id TEXT PRIMARY KEY,
  tenant_id TEXT REFERENCES komunitas(id) ON DELETE CASCADE,
  owner_key TEXT NOT NULL,
  warga_id TEXT,
  month TEXT NOT NULL,
  target_expense NUMERIC NOT NULL DEFAULT 0,
  opening_expense NUMERIC NOT NULL DEFAULT 0,
  income_estimate NUMERIC NOT NULL DEFAULT 0,
  source TEXT DEFAULT 'monthly',
  saved_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (tenant_id, owner_key, month)
);

CREATE TABLE IF NOT EXISTS personal_finance_transactions (
  id TEXT PRIMARY KEY,
  tenant_id TEXT REFERENCES komunitas(id) ON DELETE CASCADE,
  owner_key TEXT NOT NULL,
  warga_id TEXT,
  type TEXT NOT NULL CHECK (type IN ('expense', 'income')),
  date DATE NOT NULL,
  amount NUMERIC NOT NULL DEFAULT 0,
  category TEXT NOT NULL,
  note TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pfinance_setups_owner
  ON personal_finance_setups (tenant_id, owner_key);

CREATE INDEX IF NOT EXISTS idx_pfinance_targets_owner_month
  ON personal_finance_monthly_targets (tenant_id, owner_key, month);

CREATE INDEX IF NOT EXISTS idx_pfinance_txns_owner_date
  ON personal_finance_transactions (tenant_id, owner_key, date DESC);
