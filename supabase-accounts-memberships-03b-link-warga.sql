-- ============================================================
-- DANAWARGA - Link Warga to Accounts
--
-- Run after 03a.
-- This fills warga.account_id from accounts.username = warga.hp.
-- ============================================================

UPDATE warga w
SET account_id = a.id
FROM accounts a
WHERE NULLIF(BTRIM(w.hp), '') IS NOT NULL
  AND a.username = BTRIM(w.hp)
  AND (w.account_id IS NULL OR w.account_id <> a.id);

SELECT
    COUNT(*) AS total_warga,
    COUNT(account_id) AS warga_with_account_id,
    COUNT(*) - COUNT(account_id) AS warga_without_account_id
FROM warga;

