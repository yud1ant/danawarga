-- READ ONLY. Run after installation in the Supabase SQL Editor.
SELECT f.id, f.nama, f.saldo, b.balance AS saldo_terlindungi,
  f.balance_revision, b.revision,
  CASE WHEN b.fund_id IS NOT NULL AND f.saldo = b.balance
    AND f.balance_revision = b.revision THEN 'OK' ELSE 'PERIKSA' END AS hasil
FROM public.funds f
LEFT JOIN danawarga_private.fund_balances b ON b.tenant_id = f.tenant_id AND b.fund_id = f.id
WHERE f.tenant_id = 'mp5qe6rt1c1k'
ORDER BY f.nama;

SELECT t.tgname, t.tgenabled, c.relname AS tabel
FROM pg_catalog.pg_trigger t
JOIN pg_catalog.pg_class c ON c.oid = t.tgrelid
JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND t.tgname IN (
  'dw_guard_fund_balance', 'dw_track_fund_lifecycle', 'dw_post_transaction_balance'
);

SELECT public.is_financial_balance_guarded('mp5qe6rt1c1k') AS pengaman_aktif,
  to_regprocedure('public.get_financial_sync_snapshot(text)') IS NOT NULL AS snapshot_tersedia,
  to_regprocedure('public.save_fund_metadata(text,jsonb)') IS NOT NULL AS metadata_tersedia;
