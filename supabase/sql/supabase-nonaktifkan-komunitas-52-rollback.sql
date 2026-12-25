-- Pembatalan SQL 52: semua komunitas yang dinonaktifkan terbuka lagi. Data tidak berubah.
BEGIN;
SET LOCAL lock_timeout = '5s';
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['transaksi', 'funds', 'loans', 'payments', 'withdrawals', 'transfer_reports',
                           'dawis_collections', 'loan_unlocks', 'arisan', 'settings', 'warga', 'memberships'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS ab_komunitas_ditutup ON public.%I', t);
  END LOOP;
END $$;
DROP FUNCTION IF EXISTS danawarga_private.tolak_komunitas_ditutup();
DROP FUNCTION IF EXISTS public.dw_superadmin_nonaktif(text, text[], boolean, text);
DROP FUNCTION IF EXISTS public.dw_komunitas_ditutup(text[]);
DROP TABLE IF EXISTS danawarga_private.komunitas_nonaktif;
DROP TABLE IF EXISTS danawarga_private.komunitas_dilindungi;
NOTIFY pgrst, 'reload schema';
COMMIT;
