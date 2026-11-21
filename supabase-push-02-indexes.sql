-- ============================================================
-- DanaWargaX Push Notifications - 02 Indexes
-- Jalankan setelah 01 Tables.
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_tenant
ON push_subscriptions(tenant_id);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user
ON push_subscriptions(user_id);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_tenant_user
ON push_subscriptions(tenant_id, user_id);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_aktif
ON push_subscriptions(aktif);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_role
ON push_subscriptions(role);

CREATE INDEX IF NOT EXISTS idx_notification_broadcasts_tenant
ON notification_broadcasts(tenant_id);

CREATE INDEX IF NOT EXISTS idx_notification_broadcasts_type
ON notification_broadcasts(type);

CREATE INDEX IF NOT EXISTS idx_notification_broadcasts_created_at
ON notification_broadcasts(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notification_broadcast_targets_broadcast
ON notification_broadcast_targets(broadcast_id);

CREATE INDEX IF NOT EXISTS idx_notification_broadcast_targets_user
ON notification_broadcast_targets(tenant_id, user_id);

