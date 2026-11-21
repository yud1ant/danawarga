-- FUTURE TRANSACTIONS ONLY. Target: mp5qe6rt1c1k.
-- Install before deploying the accompanying application update.
-- Does not rebuild balances or rewrite/delete historical transactions.
-- The private baseline preserves the current balance, including legacy opening funds.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
LOCK TABLE public.transaksi, public.funds IN SHARE ROW EXCLUSIVE MODE;

CREATE SCHEMA IF NOT EXISTS danawarga_private;
REVOKE ALL ON SCHEMA danawarga_private FROM PUBLIC, anon, authenticated;
CREATE TABLE IF NOT EXISTS danawarga_private.balance_guard_tenants (
  tenant_id text PRIMARY KEY,
  activated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS danawarga_private.fund_balances (
  tenant_id text NOT NULL,
  fund_id text NOT NULL,
  balance numeric NOT NULL,
  revision bigint NOT NULL DEFAULT 0,
  PRIMARY KEY (tenant_id, fund_id)
);
REVOKE ALL ON ALL TABLES IN SCHEMA danawarga_private FROM PUBLIC, anon, authenticated;

-- Captured only for verification; never used to overwrite existing records.
CREATE TEMP TABLE dw_guard_before ON COMMIT DROP AS
SELECT tenant_id, id, saldo FROM public.funds WHERE tenant_id = 'mp5qe6rt1c1k';
CREATE TEMP TABLE dw_guard_txns_before ON COMMIT DROP AS
SELECT count(*) AS n, md5(coalesce(string_agg(to_jsonb(t)::text, '' ORDER BY id), '')) AS digest
FROM public.transaksi t WHERE tenant_id = 'mp5qe6rt1c1k';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.komunitas WHERE id = 'mp5qe6rt1c1k') THEN
    RAISE EXCEPTION 'Komunitas target tidak ditemukan';
  END IF;
  IF EXISTS (SELECT 1 FROM dw_guard_before WHERE saldo IS NULL) THEN
    RAISE EXCEPTION 'Ada saldo kosong; audit dahulu. Tidak ada saldo yang diubah.';
  END IF;
END;
$$;

ALTER TABLE public.funds ADD COLUMN IF NOT EXISTS balance_revision bigint NOT NULL DEFAULT 0;
ALTER TABLE public.funds ADD COLUMN IF NOT EXISTS persen_cadangan numeric DEFAULT 0;
ALTER TABLE public.funds ADD COLUMN IF NOT EXISTS bisa_dipinjam boolean DEFAULT true;
INSERT INTO danawarga_private.balance_guard_tenants (tenant_id)
VALUES ('mp5qe6rt1c1k') ON CONFLICT DO NOTHING;
INSERT INTO danawarga_private.fund_balances (tenant_id, fund_id, balance, revision)
SELECT tenant_id, id, saldo, balance_revision FROM public.funds
WHERE tenant_id = 'mp5qe6rt1c1k'
ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION danawarga_private.guard_fund_balance()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, danawarga_private AS $$
DECLARE v_balance numeric; v_revision bigint;
BEGIN
  IF TG_OP = 'UPDATE' AND (NEW.tenant_id, NEW.id) IS DISTINCT FROM (OLD.tenant_id, OLD.id) THEN
    IF EXISTS (SELECT 1 FROM danawarga_private.balance_guard_tenants WHERE tenant_id IN (OLD.tenant_id, NEW.tenant_id)) THEN
      RAISE EXCEPTION 'Identitas dompet terlindungi tidak boleh dipindahkan';
    END IF;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM danawarga_private.balance_guard_tenants WHERE tenant_id = NEW.tenant_id) THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    -- New wallets start empty; SALDO_AWAL must be a real ledger transaction.
    NEW.saldo := 0;
    NEW.balance_revision := 0;
    RETURN NEW;
  END IF;
  SELECT balance, revision INTO STRICT v_balance, v_revision
  FROM danawarga_private.fund_balances WHERE tenant_id = OLD.tenant_id AND fund_id = OLD.id;
  IF current_setting('danawarga.reset_empty_funds', true) = OLD.tenant_id THEN
    IF EXISTS (SELECT 1 FROM public.transaksi WHERE tenant_id = OLD.tenant_id)
       OR EXISTS (SELECT 1 FROM public.loans WHERE tenant_id = OLD.tenant_id)
       OR EXISTS (SELECT 1 FROM public.payments WHERE tenant_id = OLD.tenant_id)
       OR EXISTS (SELECT 1 FROM public.withdrawals WHERE tenant_id = OLD.tenant_id) THEN
      RAISE EXCEPTION 'Reset saldo hanya boleh setelah data keuangan dikosongkan';
    END IF;
    v_balance := 0; v_revision := v_revision + 1;
    UPDATE danawarga_private.fund_balances SET balance = v_balance, revision = v_revision
    WHERE tenant_id = OLD.tenant_id AND fund_id = OLD.id;
  END IF;
  -- Existing RPCs may still attempt saldo + amount after inserting a transaction.
  -- The ledger trigger has already posted that amount; clamp to its authoritative result.
  NEW.saldo := v_balance;
  NEW.balance_revision := v_revision;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION danawarga_private.track_fund_lifecycle()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, danawarga_private AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM danawarga_private.fund_balances WHERE tenant_id = OLD.tenant_id AND fund_id = OLD.id;
    RETURN OLD;
  END IF;
  IF EXISTS (SELECT 1 FROM danawarga_private.balance_guard_tenants WHERE tenant_id = NEW.tenant_id) THEN
    INSERT INTO danawarga_private.fund_balances (tenant_id, fund_id, balance)
    VALUES (NEW.tenant_id, NEW.id, NEW.saldo) ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION danawarga_private.transaction_balance_effect(t public.transaksi)
RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path = pg_catalog, public AS $$
  SELECT CASE
    WHEN t.jenis_txn = 'ANGSURAN' THEN 0
    WHEN t.jenis_txn = 'PENGELUARAN' AND lower(coalesce(t.keterangan, '')) LIKE '%pencairan pinjaman%' THEN 0
    WHEN t.jenis = 'MASUK' THEN t.jumlah
    WHEN t.jenis = 'KELUAR' THEN -t.jumlah
    ELSE 0 END;
$$;

CREATE OR REPLACE FUNCTION danawarga_private.post_transaction_balance()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, danawarga_private AS $$
DECLARE
  v_old_tenant text; v_old_fund text; v_old_effect numeric := 0;
  v_new_tenant text; v_new_fund text; v_new_effect numeric := 0;
  r record;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
     AND EXISTS (SELECT 1 FROM danawarga_private.balance_guard_tenants WHERE tenant_id IN (NEW.tenant_id, OLD.tenant_id)) THEN
    RAISE EXCEPTION 'Transaksi tidak boleh dipindahkan antar-komunitas';
  END IF;
  IF TG_OP <> 'INSERT' AND EXISTS (SELECT 1 FROM danawarga_private.balance_guard_tenants WHERE tenant_id = OLD.tenant_id) THEN
    v_old_tenant := OLD.tenant_id; v_old_fund := OLD.dana;
    v_old_effect := danawarga_private.transaction_balance_effect(OLD);
  END IF;
  IF TG_OP <> 'DELETE' AND EXISTS (SELECT 1 FROM danawarga_private.balance_guard_tenants WHERE tenant_id = NEW.tenant_id) THEN
    IF NEW.jenis IS NULL OR NEW.jenis NOT IN ('MASUK', 'KELUAR') OR NEW.jumlah IS NULL
       OR NEW.jumlah < 0 OR NEW.jumlah::text IN ('NaN', 'Infinity', '-Infinity') OR NEW.dana IS NULL THEN
      RAISE EXCEPTION 'Transaksi tidak valid; saldo dan transaksi tidak disimpan';
    END IF;
    v_new_tenant := NEW.tenant_id; v_new_fund := NEW.dana;
    v_new_effect := danawarga_private.transaction_balance_effect(NEW);
  END IF;
  -- Stable lock order; lock funds before the private row, as existing RPCs do.
  FOR r IN
    SELECT tenant_id, fund_id, sum(effect) AS delta
    FROM (VALUES (v_old_tenant, v_old_fund, -v_old_effect), (v_new_tenant, v_new_fund, v_new_effect)) AS effects(tenant_id, fund_id, effect)
    WHERE tenant_id IS NOT NULL
    GROUP BY tenant_id, fund_id ORDER BY tenant_id, fund_id
  LOOP
    PERFORM 1 FROM public.funds WHERE tenant_id = r.tenant_id AND id = r.fund_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Dompet transaksi tidak ditemukan'; END IF;
    IF r.delta <> 0 THEN
      UPDATE danawarga_private.fund_balances
      SET balance = balance + r.delta, revision = revision + 1
      WHERE tenant_id = r.tenant_id AND fund_id = r.fund_id;
      IF NOT FOUND THEN RAISE EXCEPTION 'Baseline saldo tidak ditemukan; transaksi dibatalkan'; END IF;
      UPDATE public.funds SET updated_at = now()
      WHERE tenant_id = r.tenant_id AND id = r.fund_id;
    END IF;
  END LOOP;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS dw_guard_fund_balance ON public.funds;
CREATE TRIGGER dw_guard_fund_balance BEFORE INSERT OR UPDATE ON public.funds
FOR EACH ROW EXECUTE FUNCTION danawarga_private.guard_fund_balance();
DROP TRIGGER IF EXISTS dw_track_fund_lifecycle ON public.funds;
CREATE TRIGGER dw_track_fund_lifecycle AFTER INSERT OR DELETE ON public.funds
FOR EACH ROW EXECUTE FUNCTION danawarga_private.track_fund_lifecycle();
DROP TRIGGER IF EXISTS dw_post_transaction_balance ON public.transaksi;
CREATE TRIGGER dw_post_transaction_balance AFTER INSERT OR UPDATE OR DELETE ON public.transaksi
FOR EACH ROW EXECUTE FUNCTION danawarga_private.post_transaction_balance();
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA danawarga_private FROM PUBLIC, anon, authenticated;

-- One MVCC snapshot, preserving the caller's existing RLS permissions.
CREATE OR REPLACE FUNCTION public.is_financial_balance_guarded(p_tenant_id text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT EXISTS (SELECT 1 FROM danawarga_private.balance_guard_tenants WHERE tenant_id = p_tenant_id);
$$;
REVOKE ALL ON FUNCTION public.is_financial_balance_guarded(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_financial_balance_guarded(text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_financial_sync_snapshot(p_tenant_id text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog, public AS $$
  SELECT jsonb_build_object(
    'tenant_id', p_tenant_id,
    'guarded', public.is_financial_balance_guarded(p_tenant_id),
    'funds', coalesce((SELECT jsonb_agg(to_jsonb(f) ORDER BY f.id) FROM public.funds f WHERE f.tenant_id = p_tenant_id), '[]'::jsonb),
    'txns', coalesce((SELECT jsonb_agg(to_jsonb(t) ORDER BY t.created_at DESC, t.id) FROM public.transaksi t WHERE t.tenant_id = p_tenant_id), '[]'::jsonb)
  );
$$;
REVOKE ALL ON FUNCTION public.get_financial_sync_snapshot(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_financial_sync_snapshot(text) TO anon, authenticated;

-- Metadata writes never submit a browser-calculated balance.
CREATE OR REPLACE FUNCTION public.save_fund_metadata(p_tenant_id text, p_fund jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE f public.funds%rowtype;
BEGIN
  IF nullif(trim(p_tenant_id), '') IS NULL OR p_tenant_id IN ('default', 'local') OR nullif(p_fund->>'id', '') IS NULL THEN
    RAISE EXCEPTION 'Identitas dompet tidak valid';
  END IF;
  INSERT INTO public.funds (tenant_id, id, nama, saldo, is_arisan, arisan_id, persen_cadangan, bisa_dipinjam)
  VALUES (p_tenant_id, p_fund->>'id', p_fund->>'nama', 0,
    coalesce((p_fund->>'is_arisan')::boolean, false), nullif(p_fund->>'arisan_id', ''),
    coalesce((p_fund->>'persen_cadangan')::numeric, 0), coalesce((p_fund->>'bisa_dipinjam')::boolean, true))
  ON CONFLICT (tenant_id, id) DO UPDATE SET
    nama = EXCLUDED.nama, is_arisan = EXCLUDED.is_arisan, arisan_id = EXCLUDED.arisan_id,
    persen_cadangan = EXCLUDED.persen_cadangan, bisa_dipinjam = EXCLUDED.bisa_dipinjam, updated_at = now()
  RETURNING * INTO f;
  RETURN to_jsonb(f);
END;
$$;
REVOKE ALL ON FUNCTION public.save_fund_metadata(text, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_fund_metadata(text, jsonb) TO anon, authenticated;

-- Used only by the existing explicit "reset financial data" action, never on load.
CREATE OR REPLACE FUNCTION public.reset_empty_financial_funds(p_tenant_id text)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
BEGIN
  IF nullif(trim(p_tenant_id), '') IS NULL OR p_tenant_id IN ('default', 'local') THEN
    RAISE EXCEPTION 'Komunitas tidak valid';
  END IF;
  IF EXISTS (SELECT 1 FROM public.transaksi WHERE tenant_id = p_tenant_id)
     OR EXISTS (SELECT 1 FROM public.loans WHERE tenant_id = p_tenant_id)
     OR EXISTS (SELECT 1 FROM public.payments WHERE tenant_id = p_tenant_id)
     OR EXISTS (SELECT 1 FROM public.withdrawals WHERE tenant_id = p_tenant_id) THEN
    RAISE EXCEPTION 'Data keuangan belum kosong; reset saldo dibatalkan';
  END IF;
  PERFORM set_config('danawarga.reset_empty_funds', p_tenant_id, true);
  UPDATE public.funds SET saldo = 0, updated_at = now() WHERE tenant_id = p_tenant_id;
  PERFORM set_config('danawarga.reset_empty_funds', '', true);
END;
$$;
REVOKE ALL ON FUNCTION public.reset_empty_financial_funds(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reset_empty_financial_funds(text) TO anon, authenticated;

DO $$
DECLARE n_after bigint; digest_after text;
BEGIN
  IF EXISTS (
    SELECT 1 FROM dw_guard_before b FULL JOIN
      (SELECT tenant_id, id, saldo FROM public.funds WHERE tenant_id = 'mp5qe6rt1c1k') f USING (tenant_id, id)
    WHERE b.id IS NULL OR f.id IS NULL OR b.saldo IS DISTINCT FROM f.saldo
  ) THEN RAISE EXCEPTION 'Saldo berubah saat instalasi; seluruh instalasi dibatalkan'; END IF;
  SELECT count(*), md5(coalesce(string_agg(to_jsonb(t)::text, '' ORDER BY id), '')) INTO n_after, digest_after
  FROM public.transaksi t WHERE tenant_id = 'mp5qe6rt1c1k';
  IF NOT EXISTS (SELECT 1 FROM dw_guard_txns_before WHERE n = n_after AND digest = digest_after) THEN
    RAISE EXCEPTION 'Riwayat berubah saat instalasi; seluruh instalasi dibatalkan';
  END IF;
END;
$$;
COMMIT;

SELECT f.id, f.nama, f.saldo AS saldo_tetap, b.balance AS saldo_terlindungi,
  f.saldo - b.balance AS selisih, 'AKTIF - saldo dan transaksi lama dipertahankan' AS status
FROM public.funds f JOIN danawarga_private.fund_balances b ON b.tenant_id = f.tenant_id AND b.fund_id = f.id
WHERE f.tenant_id = 'mp5qe6rt1c1k' ORDER BY f.nama;
