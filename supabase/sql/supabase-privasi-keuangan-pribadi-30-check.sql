-- Cek SQL 30. Hasil yang diharapkan setelah dipasang:
-- terkunci = true, policy_terbuka = 0, policy_pemilik = 3, anon_punya_hak = 0, jumlah baris tidak berubah.
SELECT
  (SELECT count(*) FROM pg_policies WHERE schemaname = 'public' AND tablename LIKE 'personal_finance%' AND policyname LIKE 'Allow All%') AS policy_terbuka,
  (SELECT count(*) FROM pg_policies WHERE schemaname = 'public' AND tablename LIKE 'personal_finance%' AND policyname = 'pf_pemilik') AS policy_pemilik,
  (SELECT count(*) FROM unnest(ARRAY['personal_finance_setups', 'personal_finance_monthly_targets', 'personal_finance_transactions']) t
     WHERE has_table_privilege('anon', 'public.' || t, 'SELECT') OR has_table_privilege('anon', 'public.' || t, 'INSERT')
        OR has_table_privilege('anon', 'public.' || t, 'UPDATE') OR has_table_privilege('anon', 'public.' || t, 'DELETE')) AS anon_punya_hak,
  (SELECT count(*) FROM public.personal_finance_setups) AS baris_setup,
  (SELECT count(*) FROM public.personal_finance_monthly_targets) AS baris_target,
  (SELECT count(*) FROM public.personal_finance_transactions) AS baris_catatan,
  (
    (SELECT count(*) FROM pg_policies WHERE schemaname = 'public' AND tablename LIKE 'personal_finance%' AND policyname LIKE 'Allow All%') = 0
    AND (SELECT count(*) FROM pg_policies WHERE schemaname = 'public' AND tablename LIKE 'personal_finance%' AND policyname = 'pf_pemilik') = 3
  ) AS terkunci;
