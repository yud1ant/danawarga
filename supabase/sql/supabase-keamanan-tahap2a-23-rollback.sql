-- Pembatalan SQL 23 (Fase B Tahap 2A, kamera pengawas).
-- Menghapus trigger kamera, penilai, fungsi bantu, saklar, dan catatan kamera.
-- Tidak menyentuh data aplikasi, saldo, atau transaksi.

BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'accounts','memberships','komunitas','settings','warga','funds','transaksi','loans','payments',
    'withdrawals','transfer_reports','dawis_collections','arisan','loan_unlocks','kata_warga','kata_saya',
    'broadcasts','broadcast_dismissals','polling','nomor_penting','family_groups','admin_notifs',
    'inventaris','barang_warga','gallery_albums','community_archives','push_subscriptions',
    'personal_finance_setups','personal_finance_transactions','personal_finance_monthly_targets']
  LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('DROP TRIGGER IF EXISTS zz_fase_b_shadow ON public.%I', t);
    END IF;
  END LOOP;
END $$;

DROP FUNCTION IF EXISTS danawarga_private.fase_b_shadow();
DROP FUNCTION IF EXISTS danawarga_private.fase_b_insert_conflicts(regclass, jsonb);
DROP FUNCTION IF EXISTS danawarga_private.fase_b_judge(text, text, jsonb, jsonb);
DROP FUNCTION IF EXISTS danawarga_private.fase_b_changed_cols(jsonb, jsonb);
DROP TABLE IF EXISTS danawarga_private.fase_b_shadow_detail;
DROP TABLE IF EXISTS danawarga_private.fase_b_shadow_stats;
DROP TABLE IF EXISTS danawarga_private.fase_b_legacy;
DROP SCHEMA IF EXISTS danawarga_rls CASCADE;

COMMIT;
