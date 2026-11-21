-- ============================================================
-- DanaWargaX Push Notifications - 03 updated_at Trigger
-- Jalankan setelah 01 Tables.
-- ============================================================

CREATE OR REPLACE FUNCTION update_push_subscription_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS '
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
';

DROP TRIGGER IF EXISTS update_push_subscriptions_updated_at ON push_subscriptions;

CREATE TRIGGER update_push_subscriptions_updated_at
BEFORE UPDATE ON push_subscriptions
FOR EACH ROW
EXECUTE FUNCTION update_push_subscription_updated_at();

