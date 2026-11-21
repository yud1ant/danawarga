-- ============================================================
-- DanaWargaX Push Notifications - 05 Check
-- Jalankan terakhir untuk memastikan tabel sudah dibuat.
-- ============================================================

SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN (
    'push_subscriptions',
    'notification_broadcasts',
    'notification_broadcast_targets'
  )
ORDER BY table_name;

SELECT indexname
FROM pg_indexes
WHERE schemaname = 'public'
  AND tablename IN (
    'push_subscriptions',
    'notification_broadcasts',
    'notification_broadcast_targets'
  )
ORDER BY tablename, indexname;

