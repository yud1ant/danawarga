-- Kas Dawis / koordinator: koleksi iuran sementara sebelum disetor ke bendahara.
-- Jalankan di Supabase SQL Editor untuk mengaktifkan flow kas Dawis.

BEGIN;

CREATE TABLE IF NOT EXISTS public.dawis_collections (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  dawis TEXT NOT NULL,
  coordinator_id TEXT,
  coordinator_name TEXT,
  depositor_name TEXT,
  payment_method TEXT NOT NULL DEFAULT 'cash'
    CHECK (payment_method IN ('cash', 'qris', 'transfer')),
  payment_proof TEXT,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'submitted', 'accepted', 'rejected')),
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  notes TEXT,
  submitted_at TIMESTAMPTZ,
  accepted_at TIMESTAMPTZ,
  accepted_by TEXT,
  rejected_at TIMESTAMPTZ,
  rejected_by TEXT,
  reject_reason TEXT,
  transaction_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_dawis_collections_tenant_status
  ON public.dawis_collections(tenant_id, status);

CREATE INDEX IF NOT EXISTS idx_dawis_collections_tenant_dawis
  ON public.dawis_collections(tenant_id, dawis);

ALTER TABLE public.dawis_collections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all operations on dawis_collections" ON public.dawis_collections;
CREATE POLICY "Allow all operations on dawis_collections" ON public.dawis_collections
  FOR ALL USING (true) WITH CHECK (true);

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE 'plpgsql';

DROP TRIGGER IF EXISTS update_dawis_collections_updated_at ON public.dawis_collections;
CREATE TRIGGER update_dawis_collections_updated_at
  BEFORE UPDATE ON public.dawis_collections
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.dawis_collections;
EXCEPTION
  WHEN duplicate_object THEN NULL;
  WHEN undefined_object THEN NULL;
END $$;

COMMIT;
