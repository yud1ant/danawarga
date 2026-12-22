-- Pembatalan SQL 30: kembalikan policy "Allow All" dan hak anon seperti sebelum SQL 30.
-- Tidak menyentuh baris data.

BEGIN;
SET LOCAL lock_timeout = '5s';

DROP POLICY IF EXISTS pf_pemilik ON public.personal_finance_setups;
DROP POLICY IF EXISTS pf_pemilik ON public.personal_finance_monthly_targets;
DROP POLICY IF EXISTS pf_pemilik ON public.personal_finance_transactions;

DROP POLICY IF EXISTS "Allow All on setups" ON public.personal_finance_setups;
DROP POLICY IF EXISTS "Allow All on targets" ON public.personal_finance_monthly_targets;
DROP POLICY IF EXISTS "Allow All on transactions" ON public.personal_finance_transactions;
CREATE POLICY "Allow All on setups" ON public.personal_finance_setups FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow All on targets" ON public.personal_finance_monthly_targets FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow All on transactions" ON public.personal_finance_transactions FOR ALL USING (true) WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.personal_finance_setups TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.personal_finance_monthly_targets TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.personal_finance_transactions TO anon, authenticated;

COMMIT;
