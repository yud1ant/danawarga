# Push Notification SQL Setup

Jalankan file SQL ini berurutan di Supabase Dashboard -> SQL Editor:

1. `supabase-push-01-tables.sql`
2. `supabase-push-02-indexes.sql`
3. `supabase-push-03-trigger.sql`
4. `supabase-push-04-rls.sql`
5. `supabase-push-05-check.sql`

Tambahkan juga Supabase Edge Function Secrets lewat Dashboard -> Edge Functions -> Secrets:

```txt
VAPID_PUBLIC_KEY=BHjHSdsUgvZ02y-uwi0URzQRZ5OGQ-UMY6COJnqijBsnLIOxiPJWsDChFoYWUbadph0Y7-CqDnA-GqHS01VS2kE
VAPID_PRIVATE_KEY=mc8-w_q6AOAvKvUYDlBT4cfrT-fnmFydR-oyMNfzzU0
VAPID_SUBJECT=mailto:email-admin-yang-valid
```

Ganti `email-admin-yang-valid` dengan email admin yang benar-benar ada.
